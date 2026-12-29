import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  csvHeaderSignature,
  findMatchingPreset,
  toRequestMapping,
  withSourceHeader,
} from '../src/features/csv/utils/presetMatch.ts'
import type { CsvPreset } from '../src/features/csv/types/index.ts'

const base = { has_header: true, date_col_index: 0, store_col_index: 1, price_col_index: 2 }
const csv = '\uFEFF"利用日", 利用店名 ,利用金額\n2026/12/01,店,100\n'

describe('extraction rule matching', () => {
  it('normalizes the header line', () => {
    assert.equal(csvHeaderSignature(csv), '利用日,利用店名,利用金額')
  })

  it('picks only a rule whose saved header matches exactly, most recent first', () => {
    const presets: CsvPreset[] = [
      { id: 'old-format', name: 'A', mapping: { ...base } },
      { id: 'other', name: 'B', mapping: { ...base, source_header: '日付,店,金額' } },
      { id: 'match', name: 'C', mapping: { ...base, source_header: '利用日,利用店名,利用金額' } },
      { id: 'match-older', name: 'D', mapping: { ...base, source_header: '利用日,利用店名,利用金額' } },
    ]
    assert.equal(findMatchingPreset(presets, csv)?.id, 'match')
    assert.equal(findMatchingPreset(presets, '日付,店名\n'), undefined)
    assert.equal(findMatchingPreset(presets, ''), undefined)
  })

  it('sends only column positions to the server', () => {
    assert.deepEqual(toRequestMapping({ ...base, source_header: 'x' }), base)
    assert.equal(toRequestMapping(undefined), undefined)
  })

  it('remembers the header only for header-based rules and only when it changed', () => {
    assert.deepEqual(withSourceHeader(base, csv), { ...base, source_header: '利用日,利用店名,利用金額' })
    assert.equal(withSourceHeader({ ...base, has_header: false }, csv), undefined)
    assert.equal(withSourceHeader({ ...base, source_header: '利用日,利用店名,利用金額' }, csv), undefined)
  })
})
