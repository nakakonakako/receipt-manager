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
 * 「数えない」にした行は除き、「必ず数える」にした行は大きいほうの比較に入れずに足す。
 */
export const getMonthlyStats = (
  allReceipts: HistoryReceipt[],
  allStatements: HistoryCsvTransaction[]
): MonthlyStats => {
  const receipts = allReceipts.filter((receipt) => receipt.include_in_totals !== false)
  const statements = allStatements.filter((row) => row.include_in_totals !== false)
  const isCardReceipt = (receipt: HistoryReceipt) =>
    receipt.payment_method === 'cashless' && receipt.include_in_totals !== true
  const autoStatements = statements.filter((row) => row.include_in_totals !== true)
  const receiptTotal = sumOf(receipts, (receipt) => receipt.total_amount)
  const autoStatementTotal = sumOf(autoStatements, (row) => row.price)
  const statementTotal = sumOf(statements, (row) => row.price)
  const cardReceiptTotal = sumOf(receipts.filter(isCardReceipt), (receipt) => receipt.total_amount)
  const usesStatements = autoStatementTotal > cardReceiptTotal
  const withoutReceipt =
    statementTotal - autoStatementTotal + Math.max(autoStatementTotal - cardReceiptTotal, 0)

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
    .filter((receipt) => !usesStatements || !isCardReceipt(receipt))
    .forEach((receipt) => addStore(receipt.store_name || '店名なし', receipt.total_amount))
  statements
    .filter((row) => usesStatements || row.include_in_totals === true)
    .forEach((row) => addStore(row.store || '支払い先なし', row.price))

  return {
    total: receiptTotal + withoutReceipt,
    categories: [...categoryMap].map(([name, value]) => ({ name, value })).sort(byValue),
    uncategorized: [
      { name: '消費税・調整額', value: receiptTotal - itemTotal },
      { name: 'レシートのないカード払い', value: withoutReceipt },
    ].filter((row) => row.value !== 0),
    stores: [...storeMap].map(([name, row]) => ({ name, ...row })).sort(byValue),
  }
}
