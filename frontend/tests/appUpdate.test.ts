import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  decideUpdateAction,
  fetchServerBuildId,
  parseBuildId,
} from '../src/lib/appUpdate.ts'

const base = {
  currentBuildId: 'old',
  serverBuildId: 'new',
  trigger: 'resume' as const,
  isBusy: false,
  reloadedFor: null,
}

describe('app update decision', () => {
  it('does nothing when the server build is unknown or the same', () => {
    assert.equal(decideUpdateAction({ ...base, serverBuildId: null }), 'none')
    assert.equal(decideUpdateAction({ ...base, serverBuildId: 'old' }), 'none')
  })

  it('reloads only when resuming with nothing in progress', () => {
    assert.equal(decideUpdateAction(base), 'reload')
    assert.equal(decideUpdateAction({ ...base, isBusy: true }), 'prompt')
    assert.equal(decideUpdateAction({ ...base, trigger: 'interval' }), 'prompt')
  })

  it('prompts instead of reloading twice for the same server build', () => {
    assert.equal(decideUpdateAction({ ...base, reloadedFor: 'new' }), 'prompt')
    assert.equal(decideUpdateAction({ ...base, reloadedFor: 'older' }), 'reload')
  })
})

describe('server build id', () => {
  it('accepts only a non-empty string build id', () => {
    assert.equal(parseBuildId({ buildId: 'abc' }), 'abc')
    for (const body of [null, 'abc', {}, { buildId: '' }, { buildId: 1 }]) {
      assert.equal(parseBuildId(body), null)
    }
  })

  it('bypasses the HTTP cache and treats failures as unknown', async () => {
    const calls: RequestInit[] = []
    const ok = (async (_url: string, init: RequestInit) => {
      calls.push(init)
      return new Response(JSON.stringify({ buildId: 'b1' }), { status: 200 })
    }) as typeof fetch
    assert.equal(await fetchServerBuildId(ok), 'b1')
    assert.equal(calls[0].cache, 'no-store')

    const missing = (async () =>
      new Response('<!doctype html>', { status: 404 })) as typeof fetch
    assert.equal(await fetchServerBuildId(missing), null)
    const html = (async () =>
      new Response('<!doctype html>', { status: 200 })) as typeof fetch
    assert.equal(await fetchServerBuildId(html), null)
    const offline = (async () => {
      throw new TypeError('offline')
    }) as typeof fetch
    assert.equal(await fetchServerBuildId(offline), null)
  })
})
