export interface HistoryReceiptItem {
  id: string
  item_name: string
  price: number
  main_category?: string
  sub_category?: string
  search_tags?: string[]
}

export interface HistoryReceipt {
  id: string
  date: string
  store_name: string
  total_amount: number
  payment_method: string
  /** 集計に入れないとき false */
  include_in_totals?: boolean | null
  receipt_items: HistoryReceiptItem[]
}

export interface HistoryCsvTransaction {
  id: string
  date: string
  store: string
  price: number
  /** 集計に入れないとき false */
  include_in_totals?: boolean | null
  /** 支払い先のカテゴリ。null は未分類のままと決めたもの、項目がなければまだ分類していない */
  store_category?: string | null
}

export interface TransactionsResponse {
  receipts: HistoryReceipt[]
  csv_transactions: HistoryCsvTransaction[]
}
export interface HistoryEditModalProps {
  editTarget: HistoryReceipt | HistoryCsvTransaction
  editType: 'receipt' | 'csv'
  isSaving: boolean
  setEditTarget: (target: HistoryReceipt | HistoryCsvTransaction | null) => void
  onClose: () => void
  onSave: (target: HistoryReceipt | HistoryCsvTransaction) => Promise<void>
}
