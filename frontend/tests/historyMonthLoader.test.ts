import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { loadMonths } from '../src/features/history/hooks/monthLoader.ts'

describe('history month loading', () => {
  it('stops at a failed month and stops fetching after a view is replaced', async () => {
    const seen: string[] = []
    await assert.rejects(
      loadMonths(
        ['2025-02', '2025-01'],
        async (month) => {
          seen.push(month)
          throw new Error('offline')
        },
        () => true
      )
    )
    assert.deepEqual(seen, ['2025-02'])

    let active = true
    await loadMonths(
      ['2025-01', '2024-12'],
      async (month) => {
        seen.push(month)
        active = false
      },
      () => active
    )
    assert.deepEqual(seen, ['2025-02', '2025-01'])
  })
})
