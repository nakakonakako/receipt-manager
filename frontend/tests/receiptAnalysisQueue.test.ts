import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import axios from 'axios'
import {
  classifyReceiptAnalysisError,
  RECEIPT_ANALYSIS_CONCURRENCY_LIMIT_MESSAGE,
  RECEIPT_ANALYSIS_DAILY_LIMIT_MESSAGE,
  RECEIPT_ANALYSIS_RATE_LIMIT_MESSAGE,
} from '../src/features/receipt/hooks/receiptAnalysisError.ts'
import {
  createReceiptAnalysisQueue,
  selectIdleTaskIds,
} from '../src/features/receipt/hooks/receiptAnalysisQueue.ts'
import { createReceiptUploaderStateCache } from '../src/features/receipt/hooks/receiptUploaderStateCache.ts'
import type { ReceiptUploaderRequestContext } from '../src/features/receipt/hooks/receiptUploaderStateCache.ts'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const axiosError = (status: number, data: unknown = {}) => {
  const error = new axios.AxiosError('request failed')
  error.response = {
    status,
    data,
    statusText: 'error',
    headers: {},
    config: { headers: new axios.AxiosHeaders() },
  }
  return error
}

describe('receipt analysis queue', () => {
  it('snapshots idle task ids in registration order', () => {
    assert.deepEqual(
      selectIdleTaskIds([
        { id: 'done', status: 'success' },
        { id: 'first', status: 'idle' },
        { id: 'running', status: 'analyzing' },
        { id: 'failed', status: 'error' },
        { id: 'second', status: 'idle' },
      ]),
      ['first', 'second']
    )
  })

  it('excludes an unfinished combine draft from idle selection', () => {
    assert.deepEqual(
      selectIdleTaskIds(
        [
          { id: 'draft', status: 'idle' },
          { id: 'ready', status: 'idle' },
        ],
        'draft'
      ),
      ['ready']
    )
  })

  it('appends ids enqueued while running and still runs one at a time', async () => {
    const context = { userId: 'user-a', generation: 1 }
    const queue = createReceiptAnalysisQueue(() => true)
    const events: string[] = []
    let releaseFirst: () => void = () => {}
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve
    })
    const runTask = async (taskId: string) => {
      events.push(`start:${taskId}`)
      if (taskId === 'a') {
        await firstGate
      }
      events.push(`end:${taskId}`)
    }

    queue.enqueue(context, ['a'], runTask)
    queue.enqueue(context, ['b'], runTask)
    queue.enqueue(context, ['a', 'b', 'c'], async (taskId) => {
      events.push(`other-runner:${taskId}`)
    })

    assert.deepEqual(events, ['start:a'])
    releaseFirst()
    await flush()
    assert.deepEqual(events, [
      'start:a',
      'end:a',
      'start:b',
      'end:b',
      'start:c',
      'end:c',
    ])

    queue.enqueue(context, ['d'], runTask)
    await flush()
    assert.deepEqual(events.slice(-2), ['start:d', 'end:d'])
  })

  it('continues the same snapshot after one task fails', async () => {
    const context = { userId: 'user-a', generation: 1 }
    const queue = createReceiptAnalysisQueue(() => true)
    const started: string[] = []

    queue.enqueue(context, ['a', 'b'], async (taskId) => {
      started.push(taskId)
      if (taskId === 'a') throw new Error('analysis failed')
    })
    await flush()

    assert.deepEqual(started, ['a', 'b'])
  })

  it('does not start later tasks after the captured context is no longer current', async () => {
    const context = { userId: 'user-a', generation: 1 }
    let currentGeneration = 1
    const queue = createReceiptAnalysisQueue(
      (candidate) => candidate.generation === currentGeneration
    )
    const started: string[] = []
    let releaseFirst: () => void = () => {}
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve
    })

    queue.enqueue(context, ['a', 'b'], async (taskId) => {
      started.push(taskId)
      if (taskId === 'a') await firstGate
    })
    currentGeneration = 2
    releaseFirst()
    await flush()

    assert.deepEqual(started, ['a'])
  })

  it('keeps a new generation running when an older in-flight task finishes', async () => {
    let current: ReceiptUploaderRequestContext = {
      userId: 'user-a',
      generation: 1,
    }
    const queue = createReceiptAnalysisQueue(
      (candidate) =>
        candidate.userId === current.userId &&
        candidate.generation === current.generation
    )
    const started: string[] = []
    let releaseOld: () => void = () => {}
    const oldGate = new Promise<void>((resolve) => {
      releaseOld = resolve
    })
    const oldContext = current

    queue.enqueue(oldContext, ['old-1', 'old-2'], async (taskId) => {
      started.push(taskId)
      if (taskId === 'old-1') await oldGate
    })
    current = { userId: 'user-b', generation: 2 }
    queue.cancel()
    queue.enqueue(current, ['new-1'], async (taskId) => {
      started.push(taskId)
    })
    releaseOld()
    await flush()

    assert.deepEqual(started, ['old-1', 'new-1'])
  })
})

describe('receipt uploader cache analysis queue', () => {
  it('keeps the current queue across a same-user owner refresh', async () => {
    const cache = createReceiptUploaderStateCache(() => {})
    cache.setOwner('user-a')
    const context = cache.getRequestContext('user-a')
    assert.ok(context)

    const started: string[] = []
    let releaseFirst: () => void = () => {}
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve
    })

    cache.enqueueAnalysis(context, ['a', 'b'], async (taskId) => {
      started.push(taskId)
      if (taskId === 'a') await firstGate
    })
    cache.setOwner('user-a')
    releaseFirst()
    await flush()

    assert.equal(cache.isCurrent(context), true)
    assert.deepEqual(started, ['a', 'b'])
  })

  it('stops unstarted tasks on logout and lets the next owner start once', async () => {
    const cache = createReceiptUploaderStateCache(() => {})
    cache.setOwner('user-a')
    const oldContext = cache.getRequestContext('user-a')
    assert.ok(oldContext)

    const started: string[] = []
    let releaseOld: () => void = () => {}
    const oldGate = new Promise<void>((resolve) => {
      releaseOld = resolve
    })

    cache.enqueueAnalysis(oldContext, ['old-1', 'old-2'], async (taskId) => {
      started.push(taskId)
      if (taskId === 'old-1') await oldGate
    })
    cache.enqueueAnalysis(oldContext, ['old-1', 'old-2'], async (taskId) => {
      started.push(`duplicate:${taskId}`)
    })

    cache.setOwner('user-a')
    cache.setOwner(null)
    assert.equal(cache.isCurrent(oldContext), false)

    cache.setOwner('user-b')
    const nextContext = cache.getRequestContext('user-b')
    assert.ok(nextContext)
    cache.enqueueAnalysis(nextContext, ['new-1'], async (taskId) => {
      started.push(taskId)
    })
    releaseOld()
    await flush()

    assert.deepEqual(started, ['old-1', 'new-1'])
    assert.equal(
      cache.update(oldContext, (state) => ({
        ...state,
        tasks: [
          ...state.tasks,
          {
            id: 'stale',
            files: [],
            previewUrls: [],
            status: 'idle',
            results: [],
          },
        ],
      })),
      false
    )
  })
})

const DAILY_LIMIT_DETAIL =
  '本日のAI利用回数の上限に達しました。明日再度お試しください。'
const CONCURRENCY_LIMIT_DETAIL =
  'ほかのAI処理が実行中です。時間をおいて再度お試しください。'

describe('receipt analysis error classification', () => {
  it('distinguishes service, proxy, timeout and network failures without exposing details', () => {
    const cases = [
      [axiosError(503, { detail: 'secret' }), /AI機能/],
      [axiosError(502), /サーバー/],
      [axiosError(504), /サーバー/],
      [new axios.AxiosError('secret', 'ECONNABORTED'), /タイムアウト/],
      [new axios.AxiosError('secret', 'ERR_NETWORK'), /ネットワーク/],
    ] as const
    for (const [error, expected] of cases) {
      const failure = classifyReceiptAnalysisError(error)
      assert.equal(failure.kind, 'unavailable')
      if (failure.kind === 'unavailable')
        assert.match(failure.message, expected)
      assert.doesNotMatch(JSON.stringify(failure), /secret/)
    }
  })
  it('classifies an exact daily-limit detail without echoing it', () => {
    const failure = classifyReceiptAnalysisError(
      axiosError(429, { detail: DAILY_LIMIT_DETAIL })
    )
    assert.deepEqual(failure, {
      kind: 'rate_limit',
      message: RECEIPT_ANALYSIS_DAILY_LIMIT_MESSAGE,
    })
    assert.equal(
      failure.kind === 'rate_limit' && failure.message.includes('本日'),
      true
    )
    assert.notEqual(
      failure.kind === 'rate_limit' ? failure.message : '',
      DAILY_LIMIT_DETAIL
    )
  })

  it('classifies an exact concurrency-limit detail without echoing it', () => {
    const failure = classifyReceiptAnalysisError(
      axiosError(429, { detail: CONCURRENCY_LIMIT_DETAIL })
    )
    assert.deepEqual(failure, {
      kind: 'rate_limit',
      message: RECEIPT_ANALYSIS_CONCURRENCY_LIMIT_MESSAGE,
    })
    assert.match(RECEIPT_ANALYSIS_CONCURRENCY_LIMIT_MESSAGE, /同時/)
    assert.notEqual(
      failure.kind === 'rate_limit' ? failure.message : '',
      CONCURRENCY_LIMIT_DETAIL
    )
  })

  it('hides unknown, missing, and non-string 429 details behind a fixed message', () => {
    const leaked = '内部情報: db.internal の資格情報 leaked-token'
    const cases: unknown[] = [
      {},
      { detail: leaked },
      { detail: `${DAILY_LIMIT_DETAIL} ` },
      { detail: DAILY_LIMIT_DETAIL.slice(0, -1) },
      { detail: null },
      { detail: 429 },
      { detail: ['rate limited'] },
      { detail: { message: leaked } },
      'plain text',
      null,
    ]

    for (const data of cases) {
      const failure = classifyReceiptAnalysisError(axiosError(429, data))
      assert.deepEqual(failure, {
        kind: 'rate_limit',
        message: RECEIPT_ANALYSIS_RATE_LIMIT_MESSAGE,
      })
      assert.equal(JSON.stringify(failure).includes(leaked), false)
      assert.equal(JSON.stringify(failure).includes('db.internal'), false)
    }
  })

  it('keeps validation and auth failures distinct from other errors', () => {
    assert.deepEqual(
      classifyReceiptAnalysisError(
        axiosError(422, { detail: '画像が大きすぎます。' })
      ),
      { kind: 'validation', message: '画像が大きすぎます。' }
    )
    assert.deepEqual(classifyReceiptAnalysisError(axiosError(401)), {
      kind: 'auth',
    })
    assert.deepEqual(classifyReceiptAnalysisError(axiosError(403)), {
      kind: 'auth',
    })
    assert.deepEqual(classifyReceiptAnalysisError(new Error('network')), {
      kind: 'generic',
    })
  })
})
