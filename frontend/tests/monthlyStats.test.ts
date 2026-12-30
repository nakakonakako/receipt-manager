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
const statement = (store: string, price: number, store_category?: string | null): HistoryCsvTransaction => ({
  id: store,
  date: '2026-12-01',
  store,
  price,
  ...(store_category !== undefined && { store_category }),
})
const sum = (rows: { value: number }[]) => rows.reduce((total, row) => total + row.value, 0)
const values = (rows: { name: string; value: number }[]) => rows.map(({ name, value }) => ({ name, value }))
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
assert.deepEqual(values(both.uncategorized), [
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

// 集計に入れない行は、品目も含めて除く
const chosen = stats(
  [{ ...cash, include_in_totals: false }, { ...unknown, include_in_totals: null }, card],
  [statement('SUPER', 3000), statement('電力', 5000), { ...statement('チャージ', 9000), include_in_totals: false }]
)
assert.equal(chosen.total, 300 + 3000 + 5000)
assert.deepEqual(chosen.categories, [{ name: '日用品', value: 2300 }, { name: '食費', value: 1000 }])
assert.deepEqual(values(chosen.uncategorized), [{ name: 'レシートのないカード払い', value: 5000 }])
assert.deepEqual(chosen.stores.map((row) => row.name), ['電力', 'SUPER', '雑貨店'])

// 明細だけの月、記録のない月
assert.deepEqual(stats([], [statement('電力', 5000)]).categories, [])
assert.equal(stats([], [statement('電力', 5000)]).total, 5000)
assert.deepEqual(stats([], []), { total: 0, categories: [], uncategorized: [], stores: [], hasUnsorted: false })

// 支払い先のカテゴリに足す。カードのレシートは、まず未分類の明細から引く
const sorted = stats(
  [cash, card],
  [statement('SUPER', 3500, null), statement('電力', 5000, '水道・光熱'), statement('ガス', 2000, '水道・光熱'), statement('食堂', 800, '食費')]
)
assert.equal(sorted.total, 540 + 11300)
assert.deepEqual(values(sorted.categories), [
  { name: '水道・光熱', value: 7000 },
  { name: '食費', value: 2300 },
  { name: '日用品', value: 2000 },
])
assert.deepEqual(sorted.uncategorized, [
  { name: '消費税・調整額', value: 40 },
  { name: 'レシートのないカード払い', value: 500, payees: [{ name: 'SUPER', value: 3500, count: 1, canCategorize: true }] },
])
assert.deepEqual(sorted.categories[0].payees?.map((row) => row.name), ['電力', 'ガス'])
assert.equal(sorted.categories[2].payees, undefined)
assert.equal(sorted.hasUnsorted, false)

// 未分類で足りない分は、同じカテゴリの明細、金額の多いカテゴリの順に引く
const covered = stats(
  [card],
  [statement('SUPER', 500, null), statement('食堂', 1500, '食費'), statement('電力', 5000, '水道・光熱')]
)
assert.equal(covered.total, 7000)
// 引くのは3000円。未分類500、食費1000（レシートの食費と同じ額まで）、水道・光熱1500
assert.deepEqual(values(covered.categories), [
  { name: '水道・光熱', value: 3500 },
  { name: '日用品', value: 2000 },
  { name: '食費', value: 1500 },
])
assert.deepEqual(covered.uncategorized, [])

// 返金があっても合計と合う。名前のない支払い先は分類できない。明細を使わない月は分類を求めない
stats([card], [statement('返金', -500, '日用品'), statement('SUPER', -200), statement('電力', 9000, '水道・光熱')])
stats([card], [statement('返金', -4000, null), statement('電力', 9000, '水道・光熱')])
const unnamed = stats([], [statement('', 100, null), statement('新しい店', 50)])
assert.deepEqual(unnamed.uncategorized[0].payees?.map((row) => row.canCategorize), [false, true])
assert.equal(unnamed.hasUnsorted, true)
assert.equal(stats([card], [statement('新しい店', 50)]).hasUnsorted, false)
