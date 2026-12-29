import { ChevronDown } from 'lucide-react'
import React, { useState, useEffect, useEffectEvent, useMemo } from 'react'
import { useApiConfig } from '@/hooks/useApiConfig'
import { MonthPicker } from '@/components/MonthPicker'
import { LoadError } from '@/components/ui/LoadError'
import {
  fetchAvailableMonths,
  fetchTransactions,
} from '@/features/history/api/historyApi'
import type {
  HistoryReceipt,
  HistoryCsvTransaction,
} from '@/features/history/types'

const STORE_LIMIT = 10

const ShareBar: React.FC<{ share: number }> = ({ share }) => (
  <div aria-hidden="true" className="mt-2 h-2 w-full rounded-full bg-[var(--rm-surface-muted)]">
    <div
      className="h-full rounded-full bg-[var(--rm-primary)]"
      style={{ width: `${Math.max(share * 100, 0.5)}%` }}
    />
  </div>
)

export const DashboardPage: React.FC<{ onGoToRegister?: () => void }> = ({ onGoToRegister }) => {
  const { getHeaders } = useApiConfig()
  const [allMonths, setAllMonths] = useState<string[]>([])
  const [currentMonth, setCurrentMonth] = useState<string>('')
  const [receipts, setReceipts] = useState<HistoryReceipt[]>([])
  const [csvData, setCsvData] = useState<HistoryCsvTransaction[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const getHeadersForEffect = useEffectEvent(getHeaders)

  // 取得できなかったときは「データがない」と区別して、再試行を出す
  const [hasError, setHasError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    const initLoad = async () => {
      setIsLoading(true)
      setHasError(false)
      try {
        const headers = await getHeadersForEffect()
        if (!headers) throw new Error('認証情報を取得できませんでした')
        const monthsData = await fetchAvailableMonths(headers)
        if (!active) return
        const mergedMonths = Array.from(new Set([...monthsData.receipts, ...monthsData.csv]))
          .sort()
          .reverse()
        setAllMonths(mergedMonths)
        // 再試行では選んでいた月のまま読み直す
        setCurrentMonth((month) => month || (mergedMonths[0] ?? ''))
        if (mergedMonths.length === 0) setIsLoading(false)
      } catch (error) {
        if (!active) return
        console.error('月の取得に失敗しました', error)
        setHasError(true)
        setIsLoading(false)
      }
    }
    void initLoad()
    return () => {
      active = false
    }
  }, [attempt])

  useEffect(() => {
    if (!currentMonth) return
    let active = true
    const loadTransactions = async () => {
      setIsLoading(true)
      setHasError(false)
      try {
        const headers = await getHeadersForEffect()
        if (!headers) throw new Error('認証情報を取得できませんでした')
        const data = await fetchTransactions(currentMonth, headers)
        if (!active) return
        setReceipts(data.receipts || [])
        setCsvData(data.csv_transactions || [])
      } catch (error) {
        if (!active) return
        console.error('データの取得に失敗しました', error)
        setHasError(true)
      }
      setIsLoading(false)
    }
    void loadTransactions()
    return () => {
      active = false
    }
  }, [currentMonth, attempt])

  const chartData = useMemo(() => {
    const categoryMap: Record<string, number> = {}

    receipts.forEach((receipt) => {
      let itemsSum = 0
      receipt.receipt_items.forEach((item) => {
        const cat = item.main_category || 'その他'
        categoryMap[cat] = (categoryMap[cat] || 0) + item.price
        itemsSum += item.price
      })

      const adjustment = receipt.total_amount - itemsSum
      if (adjustment !== 0) {
        categoryMap['消費税・調整額'] =
          (categoryMap['消費税・調整額'] || 0) + adjustment
      }
    })

    csvData.forEach((csv) => {
      categoryMap['カード明細（未分類）'] =
        (categoryMap['カード明細（未分類）'] || 0) + csv.price
    })

    return Object.entries(categoryMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
  }, [receipts, csvData])

  // 店ごとの合計。レシートは店名、カード明細は支払い先でまとめる
  const storeData = useMemo(() => {
    const storeMap = new Map<string, { value: number; count: number }>()
    const add = (name: string, value: number) => {
      const current = storeMap.get(name) ?? { value: 0, count: 0 }
      storeMap.set(name, { value: current.value + value, count: current.count + 1 })
    }
    receipts.forEach((receipt) => add(receipt.store_name || '店名なし', receipt.total_amount))
    csvData.forEach((csv) => add(csv.store || '支払い先なし', csv.price))
    return [...storeMap.entries()]
      .map(([name, { value, count }]) => ({ name, value, count }))
      .sort((a, b) => b.value - a.value)
  }, [receipts, csvData])
  const [showAllStores, setShowAllStores] = useState(false)
  const topStores = showAllStores ? storeData : storeData.slice(0, STORE_LIMIT)
  const otherStores = storeData.slice(STORE_LIMIT)

  const totalAmount = chartData.reduce((sum, item) => sum + item.value, 0)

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
            onChange={setCurrentMonth}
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
        <LoadError onRetry={() => setAttempt((value) => value + 1)} />
      ) : chartData.length === 0 ? (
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
              ¥{totalAmount.toLocaleString()}
            </p>
          </div>

          <div className="grid gap-2 lg:grid-cols-2 lg:gap-10">
          <section>
          <h3 className="mt-6 mb-1 text-sm font-semibold text-[var(--rm-text-secondary)]">
            カテゴリ別内訳（金額の多い順）
          </h3>
          {/* One hue, largest first: parts are compared on a shared baseline. */}
          <ul className="divide-y divide-[var(--rm-border-subtle)]">
            {chartData.map((item) => {
              const share = totalAmount > 0 ? item.value / totalAmount : 0
              return (
                <li key={item.name} className="py-3">
                  <div className="flex min-w-0 items-baseline justify-between gap-3">
                    <span className="min-w-0 break-words font-semibold text-[var(--rm-text-primary)]">
                      {item.name}
                    </span>
                    <span className="flex shrink-0 items-baseline gap-3">
                      <span className="rm-amount w-14 text-right text-sm text-[var(--rm-text-muted)]">
                        {(share * 100).toFixed(1)}%
                      </span>
                      <span className="rm-amount min-w-24 text-right font-bold text-[var(--rm-text-primary)]">
                        ¥{item.value.toLocaleString()}
                      </span>
                    </span>
                  </div>
                  <ShareBar share={share} />
                </li>
              )
            })}
          </ul>
          </section>

          <section>
            <h3 className="mt-6 mb-1 text-sm font-semibold text-[var(--rm-text-secondary)]">
              店・支払い先別（金額の多い順）
            </h3>
            <ul className="divide-y divide-[var(--rm-border-subtle)]">
              {topStores.map((store) => {
                const share = totalAmount > 0 ? store.value / totalAmount : 0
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
                    <ShareBar share={share} />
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
