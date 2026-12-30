import { ChevronRight } from 'lucide-react'
import React from 'react'
import { useMonthTransactions } from '../hooks/useTransactions'

const RECENT_LIMIT = 5

const currentMonth = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

const TotalRow: React.FC<{ label: string; count: number; total: number }> = ({ label, count, total }) => (
  <div className="flex items-baseline gap-3 py-1">
    <dt className="flex-1 text-[var(--rm-text-primary)]">
      {label} <span className="text-[var(--rm-text-muted)]">{count}件</span>
    </dt>
    <dd className="rm-amount font-bold text-[var(--rm-text-primary)]">¥{total.toLocaleString()}</dd>
  </div>
)

/**
 * 登録の開始画面（PC）に出す今月の登録。撮る前に登録済みかを確かめ、保存した結果を見られるようにする。
 * 登録・編集・削除のあとに再び表示したときだけ読み直す。
 */
export const RecentRegistrations: React.FC<{
  isVisible: boolean
  onOpenHistory?: () => void
}> = ({ isVisible, onOpenHistory }) => {
  const month = currentMonth()
  const { data, hasError } = useMonthTransactions(month, isVisible)
  // 保存のあとに読み直す間は、前の内容を出しておく
  const status = hasError ? 'error' : data ? 'ready' : 'loading'
  const receipts = data?.receipts ?? []
  const statements = data?.csv_transactions ?? []

  const monthLabel = `${parseInt(month.slice(5), 10)}月`

  return (
    <section aria-labelledby="recent-title" className="rm-card p-5 xl:p-6">
      <div className="mb-1 flex items-center gap-3">
        <h2 id="recent-title" className="flex-1 text-lg font-bold text-[var(--rm-text-primary)]">
          {monthLabel}の登録
        </h2>
        {onOpenHistory && (
          <button
            type="button"
            onClick={onOpenHistory}
            className="flex min-h-9 items-center gap-0.5 rounded-md px-1.5 text-sm text-[var(--rm-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
          >
            履歴
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>

      {status === 'loading' && (
        <div role="status" aria-label="今月の登録を読み込み中" className="space-y-2">
          <div className="h-10 animate-pulse rounded-md bg-[var(--rm-surface-muted)]" />
          <div className="h-10 animate-pulse rounded-md bg-[var(--rm-surface-muted)]" />
        </div>
      )}
      {status === 'error' && (
        <p className="text-sm text-[var(--rm-text-secondary)]">読み込めませんでした。履歴画面で確認してください。</p>
      )}
      {status === 'ready' && (
        <>
          {receipts.length === 0 ? (
            <p className="py-2 text-sm text-[var(--rm-text-muted)]">今月のレシートはまだありません</p>
          ) : (
            <ul>
              {[...receipts]
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, RECENT_LIMIT)
                .map((receipt) => (
                  <li key={receipt.id} className="flex items-baseline gap-3 py-2 text-sm">
                    <span className="rm-amount shrink-0 text-[var(--rm-text-muted)]">{receipt.date.slice(5).replace('-', '/')}</span>
                    <span className="min-w-0 flex-1 truncate text-[var(--rm-text-primary)]">{receipt.store_name}</span>
                    <span className="rm-amount shrink-0 text-[var(--rm-text-primary)]">
                      ¥{receipt.total_amount.toLocaleString()}
                    </span>
                  </li>
                ))}
            </ul>
          )}
          {/* レシートと同じく、明細の下に破線を引いて合計を右にそろえる */}
          <dl className="mt-2 border-t border-dashed border-[var(--rm-border-field)] pt-2 text-sm">
            <TotalRow
              label="レシート"
              count={receipts.length}
              total={receipts.reduce((sum, r) => sum + r.total_amount, 0)}
            />
            <TotalRow
              label="カード明細"
              count={statements.length}
              total={statements.reduce((sum, c) => sum + c.price, 0)}
            />
          </dl>
        </>
      )}
    </section>
  )
}
