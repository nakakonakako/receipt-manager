import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { NOTICE_SETTLE_MS, subscribeToChanges } from '../src/lib/changeNotice.ts'

type Client = Parameters<typeof subscribeToChanges>[0]

const setup = () => {
  const log: unknown[] = []
  let onMessage: (message: { payload?: unknown }) => void = () => {}
  let onStatus: (status: string) => void = () => {}
  const channel = {
    on: (_type: string, filter: { event: string }, callback: typeof onMessage) => {
      log.push(filter.event)
      onMessage = callback
      return channel
    },
    subscribe: (callback: typeof onStatus) => {
      onStatus = callback
      return channel
    },
  }
  const client = {
    channel: (topic: string, options: unknown) => {
      log.push([topic, options])
      return channel
    },
    removeChannel: async () => {
      log.push('removed')
      return 'ok'
    },
  }
  const live: boolean[] = []
  const changes: string[][] = []
  const unsubscribe = subscribeToChanges(client as unknown as Client, 'ABC', {
    onLiveChange: (isLive) => live.push(isLive),
    onTablesChange: (tables) => changes.push([...tables]),
  })
  return {
    log,
    live,
    changes,
    unsubscribe,
    status: (status: string) => onStatus(status),
    send: (payload: unknown) => onMessage({ payload }),
  }
}

describe('change notices', () => {
  it('joins the private topic of the user only', () => {
    const { log } = setup()
    assert.deepEqual(log, [
      ['receipt-manager:user:abc', { config: { private: true } }],
      'receipt-manager-change',
    ])
  })

  it('reports every connection, but a failure only after being connected', () => {
    const { live, status } = setup()
    ;['CHANNEL_ERROR', 'TIMED_OUT', 'SUBSCRIBED', 'CHANNEL_ERROR', 'CHANNEL_ERROR', 'SUBSCRIBED', 'SUBSCRIBED'].forEach(status)
    assert.deepEqual(live, [true, false, true, true])
  })

  it('puts the notices of one save together and ignores broken ones', (context) => {
    context.mock.timers.enable({ apis: ['setTimeout'] })
    const { changes, send } = setup()
    send({ table: 'receipts', operation: 'UPDATE' })
    context.mock.timers.tick(NOTICE_SETTLE_MS - 1)
    send({ table: 'receipt_items', operation: 'DELETE' })
    send({ table: 'receipt_items', operation: 'INSERT' })
    ;[null, 'receipts', {}, { table: 1 }].forEach(send)
    context.mock.timers.tick(NOTICE_SETTLE_MS - 1)
    assert.deepEqual(changes, [])
    context.mock.timers.tick(1)
    assert.deepEqual(changes, [['receipts', 'receipt_items']])
    send({ table: 'chat_messages', operation: 'INSERT' })
    context.mock.timers.tick(NOTICE_SETTLE_MS)
    assert.deepEqual(changes[1], ['chat_messages'])
  })

  it('stops completely when the user leaves', (context) => {
    context.mock.timers.enable({ apis: ['setTimeout'] })
    const { log, live, changes, unsubscribe, send, status } = setup()
    status('SUBSCRIBED')
    send({ table: 'receipts' })
    unsubscribe()
    status('CLOSED')
    status('SUBSCRIBED')
    send({ table: 'receipts' })
    context.mock.timers.tick(NOTICE_SETTLE_MS * 2)
    assert.deepEqual(changes, [])
    assert.deepEqual(live, [true, false])
    assert.equal(log.at(-1), 'removed')
  })
})
