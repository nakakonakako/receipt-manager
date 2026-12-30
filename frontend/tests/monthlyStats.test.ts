import { strict as assert } from 'node:assert'
import { getMonthlyStats } from '../src/features/dashboard/utils/monthlyStats.ts'
import type { HistoryCsvTransaction, HistoryReceipt } from '../src/features/history/types/index.ts'

const receipt = (store_name: string, payment_method: string, total_amount: number, items: [string, number][]): HistoryReceipt => ({
  id: store_name,
  date: '2026-12-01',
  store_name,
  total_amount,
  payment_method,
  receipt_items: items.map(([main_category, price], index) => ({
    id: `${store_name}-${index}`,
    item_name: '品目',
    price,
    main_category,
  })),
})
const statement = (store: string, price: number): HistoryCsvTransaction => ({ id: store, date: '2026-12-01', store, price })
const sum = (rows: { value: number }[]) => rows.reduce((total, row) => total + row.value, 0)
const stats = (receipts: HistoryReceipt[], statements: HistoryCsvTransaction[]) => {
  const result = getMonthlyStats(receipts, statements)
  // 内訳はどちらも合計と一致する
  assert.equal(sum([...result.categories, ...result.uncategorized]), result.total)
  assert.equal(sum(result.stores), result.total)
  return result
}

const cash = receipt('八百屋', 'cash', 540, [['食費', 500]])
const unknown = receipt('雑貨店', 'unknown', 300, [['日用品', 300]])
const card = receipt('スーパー', 'cashless', 3000, [['食費', 1000], ['日用品', 2000]])

// カードのレシートは明細に含まれるものとして、残りだけを足す
const both = stats([cash, unknown, card], [statement('SUPER', 3000), statement('電力', 5000)])
assert.equal(both.total, 8840)
assert.deepEqual(both.categories, [{ name: '日用品', value: 2300 }, { name: '食費', value: 1500 }])
assert.deepEqual(both.uncategorized, [
  { name: '消費税・調整額', value: 40 },
  { name: 'レシートのないカード払い', value: 5000 },
])
assert.deepEqual(both.stores.map((row) => row.name), ['電力', 'SUPER', '八百屋', '雑貨店'])

// 明細を取り込む前や、明細のほうが少ない月は、カードのレシートを数える
for (const statements of [[], [statement('電力', 1000)], [statement('SUPER', 3000)]]) {
  const result = stats([cash, card], statements)
  assert.equal(result.total, 3540)
  assert.deepEqual(result.uncategorized, [{ name: '消費税・調整額', value: 40 }])
  assert.deepEqual(result.stores.map((row) => row.name), ['スーパー', '八百屋'])
}

// 「数えない」は品目も含めて除く。「必ず数える」は大きいほうの比較に入れずに足す
const chosen = stats(
  [{ ...cash, include_in_totals: false }, unknown, card, { ...card, store_name: '別のカード', include_in_totals: true }],
  [
    statement('SUPER', 3000),
    { ...statement('チャージ', 9000), include_in_totals: false },
    { ...statement('家賃', 7000), include_in_totals: true },
  ]
)
assert.equal(chosen.total, 300 + 3000 + 3000 + 7000)
assert.deepEqual(chosen.categories, [{ name: '日用品', value: 4300 }, { name: '食費', value: 2000 }])
assert.deepEqual(chosen.uncategorized, [{ name: 'レシートのないカード払い', value: 7000 }])
assert.deepEqual(chosen.stores.map((row) => row.name), ['家賃', 'スーパー', '別のカード', '雑貨店'])

// 明細だけの月、記録のない月
assert.deepEqual(stats([], [statement('電力', 5000)]).categories, [])
assert.equal(stats([], [statement('電力', 5000)]).total, 5000)
assert.deepEqual(stats([], []), { total: 0, categories: [], uncategorized: [], stores: [] })
