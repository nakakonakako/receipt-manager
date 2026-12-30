import { type CacheKey, dataCache } from '@/lib/dataCache'
import type { HistoryCsvTransaction, HistoryReceipt, TransactionsResponse } from '../types'
import { fetchAvailableMonths, fetchTransactions } from './historyApi'

type GetHeaders = () => Promise<Record<string, string> | null>

export interface AvailableMonths {
  receipts: string[]
  csv: string[]
}

const MONTH_PREFIX = 'transactions:'
export const AVAILABLE_MONTHS: CacheKey<AvailableMonths> = {
  id: 'available-months',
  tables: ['receipts', 'csv_transactions'],
}
export const monthTransactions = (month: string): CacheKey<TransactionsResponse> => ({
  id: `${MONTH_PREFIX}${month}`,
  tables: ['receipts', 'receipt_items', 'csv_transactions', 'receipt_store_categories'],
})

const requireHeaders = async (getHeaders: GetHeaders) => {
  const headers = await getHeaders()
  if (!headers) throw new Error('認証情報を取得できませんでした')
  return headers
}

export const loadAvailableMonths = (getHeaders: GetHeaders) =>
  dataCache.load(AVAILABLE_MONTHS, async () => fetchAvailableMonths(await requireHeaders(getHeaders)))

export const loadMonthTransactions = (month: string, getHeaders: GetHeaders, options?: { onlyIfMissing?: boolean }) =>
  dataCache.load(
    monthTransactions(month),
    async () => {
      const data = await fetchTransactions(month, await requireHeaders(getHeaders))
      return { receipts: data.receipts ?? [], csv_transactions: data.csv_transactions ?? [] }
    },
    options
  )

/** レシートかカード明細を登録したとき（どの月に入ったかによらず読み直す） */
export const invalidateTransactions = () =>
  dataCache.invalidate((id) => id === AVAILABLE_MONTHS.id || id.startsWith(MONTH_PREFIX))

type CacheSnapshot = ReturnType<typeof dataCache.getSnapshot>

const cachedMonths = (snapshot: CacheSnapshot = dataCache.getSnapshot()) =>
  [...snapshot.keys()].filter((id) => id.startsWith(MONTH_PREFIX)).map((id) => id.slice(MONTH_PREFIX.length))

/** 手元にあるすべての月の記録 */
export const cachedTransactions = (snapshot: CacheSnapshot) =>
  cachedMonths(snapshot).flatMap((month) => dataCache.get(monthTransactions(month))?.data ?? [])

const withMonth = (months: string[], month: string) =>
  months.includes(month) ? months : [...months, month].sort().reverse()

/** 直した内容を入れ替える。日付の月が変わったら、その月へ移す */
const replaceIn = <T extends { id: string; date: string }>(items: T[], target: T, month: string) => {
  if (!target.date.startsWith(month)) return items.filter(({ id }) => id !== target.id)
  return items.some(({ id }) => id === target.id)
    ? items.map((item) => (item.id === target.id ? target : item))
    : [...items, target]
}

export const applyReceiptEdit = (target: HistoryReceipt) => {
  cachedMonths().forEach((month) =>
    dataCache.update(monthTransactions(month), (data) => ({
      ...data,
      receipts: replaceIn(data.receipts, target, month),
    }))
  )
  dataCache.update(AVAILABLE_MONTHS, (months) => ({
    ...months,
    receipts: withMonth(months.receipts, target.date.slice(0, 7)),
  }))
}

export const applyStatementEdit = (target: HistoryCsvTransaction) => {
  cachedMonths().forEach((month) =>
    dataCache.update(monthTransactions(month), (data) => ({
      ...data,
      csv_transactions: replaceIn(data.csv_transactions, target, month),
    }))
  )
  dataCache.update(AVAILABLE_MONTHS, (months) => ({ ...months, csv: withMonth(months.csv, target.date.slice(0, 7)) }))
}

/** 支払い先の分類は、その支払い先のすべての明細に効く */
export const applyStoreCategory = (store: string, category: string | null) =>
  cachedMonths().forEach((month) =>
    dataCache.update(monthTransactions(month), (data) => ({
      ...data,
      csv_transactions: data.csv_transactions.map((row) =>
        row.store === store ? { ...row, store_category: category } : row
      ),
    }))
  )

export const applyDeletion = (type: 'receipt' | 'csv', id: string) => {
  cachedMonths().forEach((month) =>
    dataCache.update(monthTransactions(month), (data) =>
      type === 'receipt'
        ? { ...data, receipts: data.receipts.filter((receipt) => receipt.id !== id) }
        : { ...data, csv_transactions: data.csv_transactions.filter((csv) => csv.id !== id) }
    )
  )
  dataCache.update(AVAILABLE_MONTHS, (months) => months)
}
