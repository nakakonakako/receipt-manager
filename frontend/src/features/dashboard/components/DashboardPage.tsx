import React, { useState, useEffect, useEffectEvent, useMemo } from 'react'
import { useApiConfig } from '@/hooks/useApiConfig'
import {
  fetchAvailableMonths,
  fetchTransactions,
} from '@/features/history/api/historyApi'
import type {
  HistoryReceipt,
  HistoryCsvTransaction,
} from '@/features/history/types'

export const DashboardPage: React.FC = () => {
  const { getHeaders } = useApiConfig()
  const [allMonths, setAllMonths] = useState<string[]>([])
  const [currentMonth, setCurrentMonth] = useState<string>('')
  const [receipts, setReceipts] = useState<HistoryReceipt[]>([])
  const [csvData, setCsvData] = useState<HistoryCsvTransaction[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const getHeadersForEffect = useEffectEvent(getHeaders)

  useEffect(() => {
    const initLoad = async () => {
      setIsLoading(true)
      const headers = await getHeadersForEffect()
      if (headers) {
        try {
          const monthsData = await fetchAvailableMonths(headers)
          const mergedMonths = Array.from(
            new Set([...monthsData.receipts, ...monthsData.csv])
          )
            .sort()
            .reverse()

          setAllMonths(mergedMonths)

          if (mergedMonths.length > 0) {
            setCurrentMonth(mergedMonths[0])
          }
        } catch (error) {
          console.error('月の取得に失敗しました', error)
        }
      }
      setIsLoading(false)
    }
    initLoad()
  }, [])

  useEffect(() => {
    const loadTransactions = async () => {
      if (!currentMonth) return
      setIsLoading(true)
      const headers = await getHeadersForEffect()
      if (headers) {
        try {
          const data = await fetchTransactions(currentMonth, headers)
          setReceipts(data.receipts || [])
          setCsvData(data.csv_transactions || [])
        } catch (error) {
          console.error('データの取得に失敗しました', error)
        }
      }
      setIsLoading(false)
    }
    loadTransactions()
  }, [currentMonth])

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
      categoryMap['キャッシュレス（未分類）'] =
        (categoryMap['キャッシュレス（未分類）'] || 0) + csv.price
    })

    return Object.entries(categoryMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
  }, [receipts, csvData])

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
    <div className="rm-card p-4 sm:p-5 min-h-[600px] flex flex-col max-w-4xl mx-auto">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-[var(--rm-border-subtle)] pb-3 mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-[var(--rm-text-primary)]">
          統計ダッシュボード
        </h2>

        {allMonths.length > 0 && (
          <select
            value={currentMonth}
            onChange={(e) => setCurrentMonth(e.target.value)}
            aria-label="対象月"
            className="rm-field max-w-full px-3 py-2 text-sm sm:text-base font-medium hover:border-[var(--rm-text-muted)]"
          >
            {allMonths.map((m) => {
              const [y, mo] = m.split('-')
              return (
                <option key={m} value={m}>
                  {`${y}年 ${parseInt(mo)}月`}
                </option>
              )
            })}
          </select>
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
      ) : chartData.length === 0 ? (
        <div className="text-center py-20 px-4 text-[var(--rm-text-secondary)] font-semibold border border-dashed rounded-[var(--rm-radius-panel)] border-[var(--rm-border)] bg-[var(--rm-surface-subtle)]">
          この月のデータはありません。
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
                      <span className="rm-amount text-right font-bold text-[var(--rm-text-primary)]">
                        ¥{item.value.toLocaleString()}
                      </span>
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-2 h-2 w-full rounded-full bg-[var(--rm-surface-muted)]"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--rm-primary)]"
                      style={{ width: `${Math.max(share * 100, 0.5)}%` }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
