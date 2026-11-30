import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  getPresetIcon,
  PRESET_ICON_OPTIONS,
} from '../src/features/csv/utils/presetIcons.ts'

describe('preset icons', () => {
  it('maps every suggested emoji to its own icon and label', () => {
    const labels = new Set(PRESET_ICON_OPTIONS.map((option) => option.label))
    assert.equal(labels.size, PRESET_ICON_OPTIONS.length)
    for (const option of PRESET_ICON_OPTIONS) {
      assert.equal(getPresetIcon(option.value).label, option.label)
    }
  })

  it('matches saved values with or without the variation selector', () => {
    assert.equal(getPresetIcon('✈').label, '旅行')
    assert.equal(getPresetIcon('✈️').label, '旅行')
    assert.equal(getPresetIcon(' 🛒 ').label, '買い物')
  })

  it('falls back to the receipt icon for unknown or empty values', () => {
    for (const value of ['🦄', '', null, undefined]) {
      assert.equal(getPresetIcon(value).label, 'レシート')
    }
  })
})
