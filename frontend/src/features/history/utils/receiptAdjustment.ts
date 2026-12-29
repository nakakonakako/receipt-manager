import type { HistoryReceipt } from '../types'

/** 品目の合計と合計金額の差（消費税・値引きなど）。品目がないレシートは差を出さない */
export const getReceiptAdjustment = ({ receipt_items, total_amount }: HistoryReceipt): number =>
  receipt_items.length === 0 ? 0 : total_amount - receipt_items.reduce((sum, item) => sum + item.price, 0)

export const formatAdjustment = (amount: number): string =>
  `${amount < 0 ? '-' : ''}¥${Math.abs(amount).toLocaleString()}`
