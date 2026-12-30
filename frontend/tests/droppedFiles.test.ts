import assert from 'node:assert/strict'
import test from 'node:test'
import { isCsvFile, isImageFile } from '../src/lib/droppedFiles.ts'

test('画像は種類で判定し、種類が空のときだけ拡張子を見る', () => {
  assert.equal(isImageFile({ name: 'a.jpg', type: 'image/jpeg' }), true)
  assert.equal(isImageFile({ name: 'IMG_1.HEIC', type: '' }), true)
  assert.equal(isImageFile({ name: 'a.jpg', type: 'text/plain' }), false)
  assert.equal(isImageFile({ name: 'フォルダ', type: '' }), false)
})

test('CSVは種類がExcel扱いや空でも拡張子で判定する', () => {
  assert.equal(isCsvFile({ name: '明細.csv', type: 'application/vnd.ms-excel' }), true)
  assert.equal(isCsvFile({ name: '明細.CSV', type: '' }), true)
  assert.equal(isCsvFile({ name: '明細', type: 'text/csv' }), true)
  assert.equal(isCsvFile({ name: '明細.xlsx', type: '' }), false)
})
