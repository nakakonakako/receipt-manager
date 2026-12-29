import { Pencil, ReceiptText, Trash2 } from 'lucide-react'
import React from 'react'
import type { HistoryCsvTransaction, HistoryReceipt } from '../types'
import { formatAdjustment, getReceiptAdjustment } from '../utils/receiptAdjustment'

interface HistoryDetailPanelProps {
  activeTab: 'receipts' | 'csv'
  receipt: HistoryReceipt | null
  csvTransactions: HistoryCsvTransaction[]
  highlightedItemName: string
  onEditReceipt: (receipt: HistoryReceipt, e: React.MouseEvent) => void
  onDeleteReceipt: (id: string, e: React.MouseEvent) => void
}

const summarizeByStore = (rows: HistoryCsvTransaction[]) => {
  const totals = new Map<string, { total: number; count: number }>()
  for (const row of rows) {
    const current = totals.get(row.store) ?? { total: 0, count: 0 }
    totals.set(row.store, { total: current.total + row.price, count: current.count + 1 })
  }
  return [...totals.entries()]
    .map(([store, value]) => ({ store, ...value }))
    .sort((a, b) => b.total - a.total)
}

/** PCで履歴一覧の右に置く明細。スマホでは一覧の行を開いて明細を見る */
export const HistoryDetailPanel: React.FC<HistoryDetailPanelProps> = ({
  activeTab,
  receipt,
  csvTransactions,
  highlightedItemName,
  onEditReceipt,
  onDeleteReceipt,
}) => {
  if (activeTab === 'csv') {
    const stores = summarizeByStore(csvTransactions)
    return (
      <section aria-labelledby="history-detail-title" className="flex min-h-0 flex-col">
        <h2 id="history-detail-title" className="text-base font-bold text-[var(--rm-text-primary)]">
          支払い先ごとの合計
        </h2>
        <p className="mt-1 text-sm text-[var(--rm-text-muted)]">一覧に表示している期間の合計です。</p>
        {stores.length === 0 ? (
          <p className="mt-8 text-center text-sm text-[var(--rm-text-secondary)]">表示できる履歴がありません。</p>
        ) : (
          <ul className="mt-3 min-h-0 flex-1 divide-y divide-[var(--rm-border-subtle)] overflow-y-auto">
            {stores.map(({ store, total, count }) => (
              <li key={store} className="flex items-baseline gap-3 py-2.5">
                <span className="min-w-0 flex-1 truncate font-semibold text-[var(--rm-text-primary)]">{store}</span>
                <span className="shrink-0 text-sm text-[var(--rm-text-muted)]">{count}件</span>
                <span className="rm-amount min-w-24 text-right font-bold text-[var(--rm-text-primary)]">
                  ¥{total.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    )
  }

  if (!receipt) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center text-sm text-[var(--rm-text-secondary)]">
        <ReceiptText aria-hidden="true" className="h-8 w-8 text-[var(--rm-text-muted)]" />
        一覧からレシートを選ぶと、ここに明細を表示します。
      </div>
    )
  }

  const adjustment = getReceiptAdjustment(receipt)

  return (
    <section aria-labelledby="history-detail-title" className="flex min-h-0 flex-col">
      {/* 店名が長くても操作と重ならないよう、操作は日付の行に置き、店名は全幅で折り返す */}
      <div className="flex items-center justify-between gap-3">
        <p className="rm-amount text-sm text-[var(--rm-text-muted)]">{receipt.date}</p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={(e) => onEditReceipt(receipt, e)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--rm-border)] px-3 text-sm font-semibold text-[var(--rm-text-secondary)] hover:bg-[var(--rm-primary-subtle)] hover:text-[var(--rm-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
          >
            <Pencil aria-hidden="true" className="h-4 w-4" />
            編集する
          </button>
          <button
            type="button"
            onClick={(e) => onDeleteReceipt(receipt.id, e)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--rm-border)] px-3 text-sm font-semibold text-[var(--rm-text-secondary)] hover:bg-[var(--rm-danger-subtle)] hover:text-[var(--rm-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-danger)]"
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
            削除する
          </button>
        </div>
      </div>
      <h2 id="history-detail-title" className="mt-1 break-words text-lg font-bold text-[var(--rm-text-primary)] [overflow-wrap:anywhere]">
        {receipt.store_name}
      </h2>

      <ul className="mt-4 min-h-0 flex-1 divide-y divide-[var(--rm-border-subtle)] overflow-y-auto border-t border-[var(--rm-border-subtle)]">
        {receipt.receipt_items.map((item) => (
          <li
            key={item.id || item.item_name}
            className={`flex items-baseline gap-3 px-1 py-2.5 ${
              highlightedItemName === item.item_name ? 'bg-[var(--rm-primary-subtle)]' : ''
            }`}
          >
            <span className="min-w-0 flex-1 break-words text-[var(--rm-text-primary)]">{item.item_name}</span>
            {item.main_category && (
              <span className="shrink-0 text-xs text-[var(--rm-text-muted)]">
                {item.sub_category ? `${item.main_category} / ${item.sub_category}` : item.main_category}
              </span>
            )}
            <span className="rm-amount min-w-20 text-right text-[var(--rm-text-primary)]">
              ¥{item.price.toLocaleString()}
            </span>
          </li>
        ))}
        {adjustment !== 0 && (
          <li className="flex items-baseline justify-between gap-3 px-1 py-2.5 text-[var(--rm-text-secondary)]">
            <span>消費税・調整額</span>
            <span className="rm-amount text-right">{formatAdjustment(adjustment)}</span>
          </li>
        )}
      </ul>

      <div className="mt-auto flex items-baseline justify-between border-t-2 border-[var(--rm-text-primary)] px-1 pt-3">
        <span className="text-sm font-semibold text-[var(--rm-text-secondary)]">合計</span>
        <span className="rm-amount text-xl font-bold text-[var(--rm-text-primary)]">
          ¥{receipt.total_amount.toLocaleString()}
        </span>
      </div>
    </section>
  )
}
