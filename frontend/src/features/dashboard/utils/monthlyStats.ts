import type { HistoryCsvTransaction, HistoryReceipt } from '../../history/types/index.ts'

export interface StatRow {
  name: string
  value: number
}

export interface StoreRow extends StatRow {
  count: number
}

export interface MonthlyStats {
  total: number
  /** 金額の多い順 */
  categories: StatRow[]
  /** カテゴリではない金額。順位に入れず、カテゴリの下に置く */
  uncategorized: StatRow[]
  /** 金額の多い順 */
  stores: StoreRow[]
}

const sumOf = <T>(rows: T[], amount: (row: T) => number) => rows.reduce((sum, row) => sum + amount(row), 0)

const byValue = (a: StatRow, b: StatRow) => b.value - a.value

/**
 * 1か月分の支出をまとめる（docs/spec-spending-totals.md）。
 * キャッシュレスのレシートとカード明細は同じ買い物を含むので、合計の大きいほうだけを数える。
 * 集計に「入れない」にした行は、品目も含めて除く。
 */
export const getMonthlyStats = (
  allReceipts: HistoryReceipt[],
  allStatements: HistoryCsvTransaction[]
): MonthlyStats => {
  const receipts = allReceipts.filter((receipt) => receipt.include_in_totals !== false)
  const statements = allStatements.filter((row) => row.include_in_totals !== false)
  const cardReceipts = receipts.filter((receipt) => receipt.payment_method === 'cashless')
  const receiptTotal = sumOf(receipts, (receipt) => receipt.total_amount)
  const withoutReceipt =
    sumOf(statements, (row) => row.price) - sumOf(cardReceipts, (receipt) => receipt.total_amount)
  const usesStatements = withoutReceipt > 0

  const categoryMap = new Map<string, number>()
  let itemTotal = 0
  receipts
    .flatMap((receipt) => receipt.receipt_items)
    .forEach((item) => {
      const name = item.main_category || 'その他'
      categoryMap.set(name, (categoryMap.get(name) ?? 0) + item.price)
      itemTotal += item.price
    })

  const storeMap = new Map<string, { value: number; count: number }>()
  const addStore = (name: string, value: number) => {
    const current = storeMap.get(name) ?? { value: 0, count: 0 }
    storeMap.set(name, { value: current.value + value, count: current.count + 1 })
  }
  receipts
    .filter((receipt) => !usesStatements || receipt.payment_method !== 'cashless')
    .forEach((receipt) => addStore(receipt.store_name || '店名なし', receipt.total_amount))
  if (usesStatements) statements.forEach((row) => addStore(row.store || '支払い先なし', row.price))

  return {
    total: receiptTotal + Math.max(withoutReceipt, 0),
    categories: [...categoryMap].map(([name, value]) => ({ name, value })).sort(byValue),
    uncategorized: [
      { name: '消費税・調整額', value: receiptTotal - itemTotal },
      { name: 'レシートのないカード払い', value: Math.max(withoutReceipt, 0) },
    ].filter((row) => row.value !== 0),
    stores: [...storeMap].map(([name, row]) => ({ name, ...row })).sort(byValue),
  }
}
