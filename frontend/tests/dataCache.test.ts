import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { type CacheKey, createDataCache, RECHECK_INTERVAL_MS } from '../src/lib/dataCache.ts'

const LIST: CacheKey<string[]> = { id: 'list', tables: ['receipts', 'receipt_items'] }
const OTHER: CacheKey<string[]> = { id: 'other', tables: ['chat_messages'] }

const setup = () => {
  let time = 0
  const cache = createDataCache(() => time)
  let redraws = 0
  cache.subscribe(() => {
    redraws++
  })
  const server = { data: ['a'], calls: 0 }
  const fetchList = async () => {
    server.calls++
    return [...server.data]
  }
  return {
    cache,
    server,
    fetchList,
    redraws: () => redraws,
    advance: (ms: number) => {
      time += ms
    },
  }
}

/** 好きなときに完了させられる読み込み */
const deferred = <T>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe('data cache', () => {
  it('reads once and does not ask again right after', async () => {
    const { cache, server, fetchList } = setup()
    await Promise.all([cache.load(LIST, fetchList), cache.load(LIST, fetchList)])
    await cache.load(LIST, fetchList)
    assert.equal(server.calls, 1)
    assert.deepEqual(cache.get(LIST), { data: ['a'], isStale: false })
  })

  it('rechecks later and redraws only when the data differs', async () => {
    const { cache, server, fetchList, redraws, advance } = setup()
    await cache.load(LIST, fetchList)
    const entry = cache.get(LIST)
    advance(RECHECK_INTERVAL_MS)
    await cache.load(LIST, fetchList, { onlyIfMissing: true })
    assert.equal(server.calls, 1)
    await cache.load(LIST, fetchList)
    assert.equal(server.calls, 2)
    assert.equal(redraws(), 1)
    assert.equal(cache.get(LIST), entry)

    server.data = ['a', 'from phone']
    advance(RECHECK_INTERVAL_MS)
    await cache.load(LIST, fetchList)
    assert.equal(redraws(), 2)
    assert.deepEqual(cache.get(LIST)?.data, ['a', 'from phone'])
  })

  it('keeps the old data when a recheck fails', async () => {
    const { cache, fetchList, advance } = setup()
    await cache.load(LIST, fetchList)
    advance(RECHECK_INTERVAL_MS)
    await assert.rejects(cache.load(LIST, async () => Promise.reject(new Error('offline'))))
    assert.deepEqual(cache.get(LIST), { data: ['a'], isStale: false })
  })

  it('reloads only what was changed', async () => {
    const { cache, server, fetchList } = setup()
    await cache.load(LIST, fetchList)
    await cache.load(OTHER, fetchList)
    cache.invalidate((id) => id === LIST.id)
    assert.equal(cache.get(LIST)?.isStale, true)
    assert.equal(cache.get(OTHER)?.isStale, false)
    await cache.load(LIST, fetchList, { onlyIfMissing: true })
    await cache.load(OTHER, fetchList)
    assert.equal(server.calls, 3)
    assert.equal(cache.get(LIST)?.isStale, false)
  })

  it('discards a read that started before a change', async () => {
    const { cache } = setup()
    const before = deferred<string[]>()
    const results = [before.promise, Promise.resolve(['after save'])]
    const loading = cache.load(LIST, () => results.shift()!)
    cache.invalidate(() => true)
    before.resolve(['before save'])
    await loading
    assert.deepEqual(cache.get(LIST)?.data, ['after save'])
    assert.equal(results.length, 0)
  })

  it('applies a saved edit at once and verifies it on the next load', async () => {
    const { cache, server, fetchList } = setup()
    await cache.load(LIST, fetchList)
    cache.update(LIST, (list) => [...list, 'b'])
    assert.deepEqual(cache.get(LIST), { data: ['a', 'b'], isStale: false })
    cache.update(OTHER, (list) => [...list, 'b'])
    assert.equal(cache.get(OTHER), undefined)
    server.data = ['a', 'b']
    await cache.load(LIST, fetchList)
    assert.equal(server.calls, 2)
  })

  it('asks only after a notice while notices arrive', async () => {
    const { cache, server, fetchList, redraws, advance } = setup()
    await cache.load(LIST, fetchList)
    await cache.load(OTHER, fetchList)
    // つながるまでの変更は届いていないので、一度だけ確かめる
    cache.setLive(true)
    await Promise.all([cache.load(LIST, fetchList), cache.load(OTHER, fetchList)])
    assert.equal(server.calls, 4)
    advance(RECHECK_INTERVAL_MS * 100)
    await cache.load(LIST, fetchList)
    assert.equal(server.calls, 4)

    const requests = cache.getCheckRequestCount()
    cache.requestCheck((table) => table === 'price_records')
    assert.equal(cache.getCheckRequestCount(), requests)
    cache.requestCheck((table) => table === 'receipt_items')
    assert.equal(cache.getCheckRequestCount(), requests + 1)
    assert.equal(cache.get(LIST)?.isStale, false)
    server.data = ['a', 'from phone']
    const before = redraws()
    await cache.load(LIST, fetchList, { onlyIfMissing: true })
    await cache.load(OTHER, fetchList)
    assert.equal(server.calls, 5)
    assert.equal(redraws(), before + 1)
    assert.deepEqual(cache.get(LIST)?.data, ['a', 'from phone'])
  })

  it('goes back to the interval while notices do not arrive', async () => {
    const { cache, server, fetchList, advance } = setup()
    cache.setLive(true)
    await cache.load(LIST, fetchList)
    cache.setLive(false)
    await cache.load(LIST, fetchList)
    assert.equal(server.calls, 1)
    advance(RECHECK_INTERVAL_MS)
    await cache.load(LIST, fetchList)
    assert.equal(server.calls, 2)
  })

  it('shows a read that a notice overtook, then reads again', async () => {
    const { cache } = setup()
    cache.setLive(true)
    const first = deferred<string[]>()
    const second = deferred<string[]>()
    const results = [first.promise, second.promise]
    const loading = cache.load(LIST, () => results.shift()!)
    cache.requestCheck(() => true)
    first.resolve(['a'])
    await new Promise((done) => setTimeout(done))
    assert.deepEqual(cache.get(LIST)?.data, ['a'])
    assert.equal(results.length, 0)
    second.resolve(['a', 'b'])
    await loading
    assert.deepEqual(cache.get(LIST)?.data, ['a', 'b'])
  })

  it('checks again after a failed check', async () => {
    const { cache, server, fetchList } = setup()
    cache.setLive(true)
    await cache.load(LIST, fetchList)
    cache.requestCheck(() => true)
    await assert.rejects(cache.load(LIST, async () => Promise.reject(new Error('offline'))))
    assert.deepEqual(cache.get(LIST), { data: ['a'], isStale: false })
    await cache.load(LIST, fetchList)
    assert.equal(server.calls, 2)
  })

  it('never shows one user the data of another', async () => {
    const { cache, fetchList } = setup()
    cache.setOwner('user-1')
    await cache.load(LIST, fetchList)
    cache.setOwner('user-1')
    assert.deepEqual(cache.get(LIST)?.data, ['a'])
    const late = deferred<string[]>()
    const loading = cache.load(OTHER, () => late.promise)
    cache.setOwner('user-2')
    assert.equal(cache.get(LIST), undefined)
    late.resolve(['user-1 data'])
    await loading
    assert.equal(cache.get(OTHER), undefined)
  })
})
