import { strict as assert } from 'node:assert'
import { getPurchaseDateNotice } from '../src/features/receipt/utils/purchaseDate.ts'

const today = new Date(2026, 11, 30)
assert.equal(getPurchaseDateNotice('2026-12-30', today), null)
assert.equal(getPurchaseDateNotice('2026-09-26', today), null)
assert.match(getPurchaseDateNotice('2020-09-26', today) ?? '', /かなり前/)
assert.match(getPurchaseDateNotice('2025-12-30', today) ?? '', /かなり前/)
assert.match(getPurchaseDateNotice('2026-12-31', today) ?? '', /先の日付/)
// 年明けに前年のレシートを登録しても知らせない
assert.equal(getPurchaseDateNotice('2026-12-31', new Date(2027, 0, 2)), null)
assert.equal(getPurchaseDateNotice('', today), null)
