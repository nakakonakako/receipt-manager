import type { HistoryCsvTransaction, HistoryReceipt } from '../../history/types/index.ts'
import { withoutMatched } from './matchStatements.ts'

export interface StatRow {
  name: string
  value: number
}

export interface StoreRow extends StatRow {
  count: number
  /** 名前のない支払い先は分類できない */
  canCategorize?: boolean
}

export interface CategoryStatRow extends StatRow {
  /** この行に入っているカード明細の支払い先（金額の多い順）。レシートの分は引く前の金額 */
  payees?: StoreRow[]
}

export interface MonthlyStats {
  total: number
  /** 金額の多い順 */
  categories: CategoryStatRow[]
  /** カテゴリではない金額。順位に入れず、カテゴリの下に置く */
  uncategorized: CategoryStatRow[]
  /** 金額の多い順 */
  stores: StoreRow[]
  /** まだAIでも手でも分類していない支払い先があるか */
  hasUnsorted: boolean
}

const NO_STORE = '支払い先なし'

const sumOf = <T>(rows: T[], amount: (row: T) => number) => rows.reduce((sum, row) => sum + amount(row), 0)

const byValue = (a: StatRow, b: StatRow) => b.value - a.value

const addTo = <K>(map: Map<K, number>, key: K, value: number) => map.set(key, (map.get(key) ?? 0) + value)

const createStoreTotals = () => {
  const totals = new Map<string, { value: number; count: number }>()
  return {
    add: (name: string, value: number) => {
      const current = totals.get(name) ?? { value: 0, count: 0 }
      totals.set(name, { value: current.value + value, count: current.count + 1 })
    },
    rows: (): StoreRow[] => [...totals].map(([name, row]) => ({ name, ...row })).sort(byValue),
  }
}

/**
 * カード明細を支払い先のカテゴリに分け、カードのレシートの分を引く。
 * まず同じ買い物の明細を除く。組にできなかったレシートは、同じカテゴリの明細、未分類の明細、金額の多いカテゴリの順に引く。
 */
const splitStatements = (allStatements: HistoryCsvTransaction[], allCardReceipts: HistoryReceipt[]) => {
  const { receipts: cardReceipts, statements } = withoutMatched(allCardReceipts, allStatements)
  const sorted = new Map<string, number>()
  let unsorted = 0
  statements.forEach((row) => {
    if (row.store_category) addTo(sorted, row.store_category, row.price)
    else unsorted += row.price
  })
  let shortage = sumOf(cardReceipts, (receipt) => receipt.total_amount)
  const receiptItems = new Map<string, number>()
  cardReceipts
    .flatMap((receipt) => receipt.receipt_items)
    .forEach((item) => addTo(receiptItems, item.main_category || 'その他', item.price))
  const take = (name: string, limit: number) => {
    const amount = Math.max(Math.min(shortage, sorted.get(name) ?? 0, limit), 0)
    addTo(sorted, name, -amount)
    shortage -= amount
  }
  const names = [...sorted.keys()]
  names.forEach((name) => take(name, receiptItems.get(name) ?? 0))
  // 返金で未分類がマイナスのときは、その分もほかのカテゴリから引いて合計を合わせる
  const fromUnsorted = Math.min(shortage, unsorted)
  unsorted -= fromUnsorted
  shortage -= fromUnsorted
  names.sort((a, b) => (sorted.get(b) ?? 0) - (sorted.get(a) ?? 0)).forEach((name) => take(name, Infinity))
  return { sorted, unsorted }
}

/**
 * 1か月分の支出をまとめる（docs/spec-spending-totals.md）。
 * キャッシュレスのレシートとカード明細は同じ買い物を含むので、合計の大きいほうだけを数える。
 * 明細のほうが多い分は、支払い先のカテゴリに足す。決まらない分は「未分類」にする。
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
      addTo(categoryMap, item.main_category || 'その他', item.price)
      itemTotal += item.price
    })

  const stores = createStoreTotals()
  receipts
    .filter((receipt) => !usesStatements || receipt.payment_method !== 'cashless')
    .forEach((receipt) => stores.add(receipt.store_name || '店名なし', receipt.total_amount))

  const payees = new Map<string | null, ReturnType<typeof createStoreTotals>>()
  let unsorted = 0
  if (usesStatements) {
    statements.forEach((row) => {
      const category = row.store_category || null
      const totals = payees.get(category) ?? createStoreTotals()
      payees.set(category, totals)
      ;[stores, totals].forEach((target) => target.add(row.store || NO_STORE, row.price))
    })
    const split = splitStatements(statements, cardReceipts)
    split.sorted.forEach((value, name) => addTo(categoryMap, name, value))
    unsorted = split.unsorted
  }
  const withPayees = (row: StatRow, category: string | null): CategoryStatRow => {
    const rows = payees.get(category)?.rows()
    return rows ? { ...row, payees: rows.map((payee) => ({ ...payee, canCategorize: payee.name !== NO_STORE })) } : row
  }

  return {
    total: receiptTotal + Math.max(withoutReceipt, 0),
    categories: [...categoryMap].map(([name, value]) => withPayees({ name, value }, name)).sort(byValue),
    uncategorized: [
      { name: '消費税・調整額', value: receiptTotal - itemTotal },
      withPayees({ name: '未分類', value: unsorted }, null),
    ].filter((row) => row.value !== 0),
    stores: stores.rows(),
    hasUnsorted: usesStatements && statements.some((row) => row.store_category === undefined),
  }
}
