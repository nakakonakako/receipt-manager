import assert from 'node:assert/strict'
import { it } from 'node:test'
import { createStoreSorter } from '../src/features/storeCategories/storeSorter.ts'

const setup = (results: (number | Error)[]) => {
  const calls = { batches: 0, sorted: 0 }
  const sorter = createStoreSorter({
    sortBatch: async () => {
      const result = results[calls.batches++]
      if (result instanceof Error) throw result
      return result
    },
    onSorted: () => (calls.sorted += 1),
  })
  return { calls, sorter }
}
const getHeaders = async () => ({ token: 'x' })

it('repeats until nothing remains and reports the progress', async () => {
  const { calls, sorter } = setup([120, 20, 0])
  const seen: (number | null)[] = []
  sorter.subscribe(() => seen.push(sorter.getStatus().remaining))
  const first = sorter.start(getHeaders)
  assert.equal(sorter.getStatus().isRunning, true)
  assert.equal(sorter.start(getHeaders), first)
  await first
  assert.deepEqual(calls, { batches: 3, sorted: 3 })
  assert.deepEqual(seen, [null, 120, 20, 0, null])
  assert.equal(sorter.getStatus().isRunning, false)
})

it('stops when the rest does not shrink, and can be started again after an error', async () => {
  const stuck = setup([5, 5, 5])
  await stuck.sorter.start(getHeaders)
  assert.equal(stuck.calls.batches, 2)

  const failing = setup([30, new Error('limit'), 0])
  await assert.rejects(failing.sorter.start(getHeaders), /limit/)
  assert.deepEqual(failing.sorter.getStatus(), { isRunning: false, remaining: null })
  await failing.sorter.start(getHeaders)
  assert.deepEqual(failing.calls, { batches: 3, sorted: 2 })
})

it('sends nothing without a login', async () => {
  const { calls, sorter } = setup([0])
  await sorter.start(async () => null)
  assert.equal(calls.batches, 0)
})
