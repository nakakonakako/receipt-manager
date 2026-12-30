import { strict as assert } from 'node:assert'
import { emptyLineItem, toSavedItem } from '../src/features/receipt/utils/receiptItems.ts'
import {
  getReceiptAdjustment,
  getReceiptTotal,
  getUnexplainedDifference,
  updateReceiptTotal,
} from '../src/features/receipt/utils/receiptTotal.ts'

let adjustment = 0
const total = (prices: (number | '')[]) => getReceiptTotal('manual', prices.reduce<number>((sum, price) => sum + Number(price || 0), 0), adjustment)
assert.equal(total([]), 0)
assert.equal(total([100, 200]), 300)
assert.equal(total([150, 200]), 350)
assert.equal(total([150]), 150)
assert.equal(total([]), 0)
assert.equal(total([100, '', 200]), 300)
adjustment = updateReceiptTotal('manual', 300, 330)
assert.equal(getReceiptAdjustment('manual', 400, adjustment), 30)
assert.equal(total([100, 200, 100]), 430)
assert.equal(updateReceiptTotal('manual', 300, 300), 0)
assert.equal(getReceiptAdjustment('manual', 300, 0), 0)
assert.equal(getReceiptTotal('ocr', 300, 330), 330)
assert.equal(getReceiptTotal('ocr', 400, 330), 330)
assert.equal(getReceiptAdjustment('ocr', 400, 330), -70)
assert.equal(updateReceiptTotal('ocr', 400, 450), 450)
assert.equal(getReceiptAdjustment('ocr', 400, 0), 0)

assert.equal(getUnexplainedDifference(1205, 1117, 88), 0)
assert.equal(getUnexplainedDifference(1207, 1117, 88), 0) // 端数のずれは知らせない
assert.equal(getUnexplainedDifference(1205, 1057, 88), 60)
assert.equal(getUnexplainedDifference(1205, 1265, 0), 60)
assert.equal(getUnexplainedDifference(1205, 1000, undefined), 0) // 保存済みのレシートと手動入力

const added = emptyLineItem()
assert.equal(added.price, '')
assert.equal(total([added.price]), 30) // the current manual adjustment remains intact
assert.equal(toSavedItem({ ...added, item_name: '商品' }).price, 0)
assert.equal(toSavedItem({ ...added, item_name: '商品', price: 125 }).price, 125)
