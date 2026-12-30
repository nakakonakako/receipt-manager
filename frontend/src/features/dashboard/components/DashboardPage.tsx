import axios from 'axios'
import { ChevronDown } from 'lucide-react'
import React, { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { MonthPicker } from '@/components/MonthPicker'
import { LoadError } from '@/components/ui/LoadError'
import { useAvailableMonths, useMonthTransactions } from '@/features/history/hooks/useTransactions'
import { storeSorter } from '@/features/storeCategories/storeCategoryApi'
import { useStoreSorter } from '@/features/storeCategories/useStoreSorter'
import { useApiConfig } from '@/hooks/useApiConfig'
import { getMonthlyStats, type CategoryStatRow } from '../utils/monthlyStats'
import { PayeeList } from './PayeeList'
import type {
  HistoryReceipt,
  HistoryCsvTransaction,
} from '@/features/history/types'

const STORE_LIMIT = 10
const NO_RECEIPTS: HistoryReceipt[] = []
const NO_STATEMENTS: HistoryCsvTransaction[] = []

// 棒が伸びる動きは、アプリを開いてから最初に統計を見たときだけ見せる
const INTRO_MS = 900
const MAX_INTRO_ORDER = 10
let hasPlayedIntro = false

const useIntro = (hasContent: boolean) => {
  const [isIntro, setIsIntro] = useState(() => !hasPlayedIntro)
  useEffect(() => {
    if (!isIntro || !hasContent) return
    hasPlayedIntro = true
    // 続けて月を変えたり「ほかN件を表示」を開いたりしたときに動かさない
    const timer = setTimeout(() => setIsIntro(false), INTRO_MS)
    return () => clearTimeout(timer)
  }, [isIntro, hasContent])
  return isIntro
}

/** `introOrder` があるときは、その順番に少しずつ遅れて左から伸びる */
const ShareBar: React.FC<{ share: number; muted?: boolean; introOrder?: number }> = ({
  share,
  muted = false,
  introOrder,
}) => (
  <span aria-hidden="true" className="mt-2 block h-2 w-full rounded-full bg-[var(--rm-surface-muted)]">
    <span
      className={`block h-full rounded-full ${muted ? 'bg-[var(--rm-text-muted)]' : 'bg-[var(--rm-primary)]'} ${introOrder === undefined ? '' : 'rm-bar-grow'}`}
      style={{
        width: `${Math.max(share * 100, 0.5)}%`,
        animationDelay: introOrder === undefined ? undefined : `${Math.min(introOrder, MAX_INTRO_ORDER) * 30}ms`,
      }}
    />
  </span>
)

const CategoryRow: React.FC<{ row: CategoryStatRow; total: number; muted?: boolean; introOrder?: number }> = ({
  row,
  total,
  muted,
  introOrder,
}) => {
  const share = total > 0 ? row.value / total : 0
  const [isOpen, setIsOpen] = useState(false)
  const payees = row.payees
  const summary = (
    <>
      <span className="flex min-w-0 items-baseline justify-between gap-3">
        <span className="min-w-0 break-words font-semibold text-[var(--rm-text-primary)]">
          {row.name}
          {payees && (
            <ChevronDown
              aria-hidden="true"
              className={`ml-1 inline h-4 w-4 text-[var(--rm-text-muted)] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
            />
          )}
        </span>
        <span className="flex shrink-0 items-baseline gap-3">
          <span className="rm-amount w-14 text-right text-sm text-[var(--rm-text-muted)]">
            {(share * 100).toFixed(1)}%
          </span>
          <span className="rm-amount min-w-24 text-right font-bold text-[var(--rm-text-primary)]">
            ¥{row.value.toLocaleString()}
          </span>
        </span>
      </span>
      <ShareBar share={share} muted={muted} introOrder={introOrder} />
    </>
  )
  return (
    <li className={payees ? '' : 'py-3'}>
      {payees ? (
        <button
          type="button"
          onClick={() => setIsOpen((value) => !value)}
          aria-expanded={isOpen}
          className="block w-full rounded-md py-3 text-left hover:bg-[var(--rm-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
        >
          {summary}
        </button>
      ) : (
        summary
      )}
      {payees && isOpen && (
        <div className="pb-3">
          <PayeeList payees={payees} category={muted ? null : row.name} />
        </div>
      )}
    </li>
  )
}

/** まだ分類していない支払い先があるときだけ出す */
const SortStoresButton: React.FC = () => {
  const { getHeaders } = useApiConfig()
  const { isRunning, remaining } = useStoreSorter()

  const start = async () => {
    try {
      await storeSorter.start(getHeaders)
    } catch (error) {
      const detail: unknown = axios.isAxiosError(error) ? error.response?.data?.detail : undefined
      const isUserMessage = axios.isAxiosError(error) && [429, 503].includes(error.response?.status ?? 0)
      toast.error(
        isUserMessage && typeof detail === 'string' ? detail : '分類できませんでした。時間をおいてもう一度お試しください。'
      )
    }
  }

  return isRunning ? (
    <p role="status" className="py-3 text-sm text-[var(--rm-text-secondary)]">
      支払い先を分類しています{remaining ? `（残り${remaining.toLocaleString()}件）` : ''}
    </p>
  ) : (
    <button
      type="button"
      onClick={() => void start()}
      className="mt-2 min-h-11 rounded-md border border-[var(--rm-border-field)] px-4 text-sm font-semibold text-[var(--rm-primary)] hover:bg-[var(--rm-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
    >
      支払い先をAIで分類
    </button>
  )
}

export const DashboardPage: React.FC<{ onGoToRegister?: () => void }> = ({ onGoToRegister }) => {
  const { months, hasError: hasMonthsError, retry: retryMonths } = useAvailableMonths()
  const allMonths = useMemo(
    () => [...new Set([...(months?.receipts ?? []), ...(months?.csv ?? [])])].sort().reverse(),
    [months]
  )
  const [selectedMonth, setSelectedMonth] = useState('')
  const currentMonth = selectedMonth || (allMonths[0] ?? '')
  const { data, isReady, hasError: hasDataError, retry: retryData } = useMonthTransactions(currentMonth)
  const receipts = data?.receipts ?? NO_RECEIPTS
  const csvData = data?.csv_transactions ?? NO_STATEMENTS
  // 取得できなかったときは「データがない」と区別して、再試行を出す
  const hasError = hasMonthsError || hasDataError
  const isLoading = !hasError && (!months || (currentMonth !== '' && !isReady))

  const { total, categories, uncategorized, stores, hasUnsorted } = useMemo(
    () => getMonthlyStats(receipts, csvData),
    [receipts, csvData]
  )
  const [showAllStores, setShowAllStores] = useState(false)
  const topStores = showAllStores ? stores : stores.slice(0, STORE_LIMIT)
  const otherStores = stores.slice(STORE_LIMIT)
  const isIntro = useIntro(!isLoading && !hasError && receipts.length + csvData.length > 0)

  if (isLoading && allMonths.length === 0) {
    return (
      <div
        role="status"
        className="text-center py-20 text-[var(--rm-text-secondary)] font-semibold flex flex-col items-center gap-3"
      >
        <span className="w-8 h-8 border-4 border-[var(--rm-primary)] border-t-transparent rounded-full animate-spin"></span>
        データを読み込み中...
      </div>
    )
  }

  return (
    <div className="rm-card p-4 sm:p-5 flex flex-col">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-[var(--rm-border-subtle)] pb-3 mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-[var(--rm-text-primary)]">
          統計
        </h2>

        {allMonths.length > 0 && (
          <MonthPicker
            months={allMonths}
            value={currentMonth}
            onChange={setSelectedMonth}
          />
        )}
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-label="月のデータを読み込み中"
          className="text-center py-20"
        >
          <span className="w-8 h-8 border-4 border-[var(--rm-primary)] border-t-transparent rounded-full animate-spin inline-block"></span>
        </div>
      ) : hasError ? (
        <LoadError onRetry={hasMonthsError ? retryMonths : retryData} />
      ) : receipts.length + csvData.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-[var(--rm-radius-panel)] border border-dashed border-[var(--rm-border)] bg-[var(--rm-surface-subtle)] px-4 py-16 text-center text-sm text-[var(--rm-text-secondary)]">
          この月のデータはありません
          {onGoToRegister && (
            <button
              type="button"
              onClick={onGoToRegister}
              className="min-h-11 rounded-md bg-[var(--rm-primary)] px-5 font-semibold text-white hover:bg-[var(--rm-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
            >
              レシートを登録する
            </button>
          )}
        </div>
      ) : (
        <div>
          <div className="flex items-baseline justify-between gap-3 border-b-2 border-[var(--rm-text-primary)] pb-2">
            <p className="text-sm font-semibold text-[var(--rm-text-secondary)]">
              月間合計支出
            </p>
            <p className="rm-amount text-2xl sm:text-3xl font-bold text-[var(--rm-text-primary)]">
              ¥{total.toLocaleString()}
            </p>
          </div>

          <div className="grid gap-2 lg:grid-cols-2 lg:gap-10">
          <section>
          <h3 className="mt-6 mb-1 text-sm font-semibold text-[var(--rm-text-secondary)]">
            カテゴリ別内訳（金額の多い順）
          </h3>
          {/* One hue, largest first: parts are compared on a shared baseline. */}
          <ul className="divide-y divide-[var(--rm-border-subtle)]">
            {categories.map((row, index) => (
              <CategoryRow key={row.name} row={row} total={total} introOrder={isIntro ? index : undefined} />
            ))}
          </ul>
          {uncategorized.length > 0 && (
            <ul className={`divide-y divide-[var(--rm-border-subtle)] ${categories.length > 0 ? 'border-t-2 border-[var(--rm-border)]' : ''}`}>
              {uncategorized.map((row, index) => (
                <CategoryRow
                  key={row.name}
                  row={row}
                  total={total}
                  muted
                  introOrder={isIntro ? categories.length + index : undefined}
                />
              ))}
            </ul>
          )}
          {hasUnsorted && <SortStoresButton />}
          </section>

          <section>
            <h3 className="mt-6 mb-1 text-sm font-semibold text-[var(--rm-text-secondary)]">
              店・支払い先別（金額の多い順）
            </h3>
            <ul className="divide-y divide-[var(--rm-border-subtle)]">
              {topStores.map((store, index) => {
                const share = total > 0 ? store.value / total : 0
                return (
                  <li key={store.name} className="py-3">
                    <div className="flex min-w-0 items-baseline justify-between gap-3">
                      <span className="min-w-0 break-words font-semibold text-[var(--rm-text-primary)]">
                        {store.name}
                      </span>
                      <span className="flex shrink-0 items-baseline gap-3">
                        <span className="rm-amount w-14 text-right text-sm text-[var(--rm-text-muted)]">
                          {store.count}件
                        </span>
                        <span className="rm-amount min-w-24 text-right font-bold text-[var(--rm-text-primary)]">
                          ¥{store.value.toLocaleString()}
                        </span>
                      </span>
                    </div>
                    <ShareBar share={share} introOrder={isIntro ? index : undefined} />
                  </li>
                )
              })}
              {otherStores.length > 0 && (
                <li>
                  <button
                    type="button"
                    onClick={() => setShowAllStores((v) => !v)}
                    aria-expanded={showAllStores}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md py-3 text-left text-sm font-semibold text-[var(--rm-primary)] hover:bg-[var(--rm-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
                  >
                    <span className="flex items-center gap-1">
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-4 w-4 transition-transform duration-200 ${showAllStores ? 'rotate-180' : ''}`}
                      />
                      {showAllStores ? `上位${STORE_LIMIT}件だけ表示` : `ほか${otherStores.length}件を表示`}
                    </span>
                    {!showAllStores && (
                      <span className="rm-amount text-[var(--rm-text-secondary)]">
                        ¥{otherStores.reduce((sum, store) => sum + store.value, 0).toLocaleString()}
                      </span>
                    )}
                  </button>
                </li>
              )}
            </ul>
          </section>
          </div>
        </div>
      )}
    </div>
  )
}
