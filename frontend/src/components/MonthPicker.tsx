import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import React, { useEffect, useState } from 'react'

interface MonthPickerProps {
  /** 'YYYY-MM' の一覧。新しい月が先頭 */
  months: string[]
  value: string
  onChange: (month: string) => void
  /** 渡すと真ん中に表示し、年・月はカレンダーのボタンから選ぶ（履歴） */
  summary?: React.ReactNode
}

const formatMonth = (month: string) =>
  month ? `${month.slice(0, 4)}年 ${parseInt(month.slice(5), 10)}月` : ''

const stepButtonClass =
  'inline-flex shrink-0 items-center justify-center min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 rounded-md border border-[var(--rm-border)] bg-[var(--rm-surface)] text-[var(--rm-text-secondary)] shadow-sm transition-colors hover:bg-[var(--rm-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]'

const iconButtonClass =
  'inline-flex h-11 min-w-9 shrink-0 items-center justify-center rounded-md text-[var(--rm-text-secondary)] transition-colors hover:bg-[var(--rm-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rm-focus)]'

/** 前後の月への移動と、年・月を選ぶポップオーバー。履歴と統計で共通に使う */
export const MonthPicker: React.FC<MonthPickerProps> = ({ months, value, onChange, summary }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedYear, setSelectedYear] = useState('')
  const index = months.indexOf(value)

  useEffect(() => {
    if (!isOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [isOpen])
  const years = [...new Set(months.map((month) => month.slice(0, 4)))]
  const displayedYear = years.includes(selectedYear) ? selectedYear : value.slice(0, 4) || years[0] || ''

  const toggleOpen = () => {
    setSelectedYear(value.slice(0, 4))
    setIsOpen(!isOpen)
  }
  const monthPanel = (
    <div className="rm-pop absolute left-1/2 top-full z-40 mt-2 w-64 -translate-x-1/2 rounded-[var(--rm-radius-panel)] border border-[var(--rm-border)] bg-[var(--rm-surface)] p-3 shadow-[var(--rm-shadow-popover)]">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setSelectedYear(years[years.indexOf(displayedYear) + 1])}
          disabled={years.indexOf(displayedYear) >= years.length - 1}
          aria-label="前の年"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-subtle)] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)]"
        >
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
        </button>
        <span className="rm-amount text-sm font-bold text-[var(--rm-text-primary)]">{displayedYear}年</span>
        <button
          type="button"
          onClick={() => setSelectedYear(years[years.indexOf(displayedYear) - 1])}
          disabled={years.indexOf(displayedYear) <= 0}
          aria-label="次の年"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-subtle)] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)]"
        >
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {Array.from({ length: 12 }, (_, i) => {
          const month = `${displayedYear}-${String(i + 1).padStart(2, '0')}`
          const hasData = months.includes(month)
          return (
            <button
              key={month}
              type="button"
              disabled={!hasData}
              onClick={() => {
                onChange(month)
                setIsOpen(false)
              }}
              className={`min-h-10 rounded-md text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)] disabled:cursor-default disabled:text-[var(--rm-border)] ${
                month === value
                  ? 'bg-[var(--rm-primary)] text-white'
                  : 'text-[var(--rm-text-secondary)] hover:bg-[var(--rm-primary-subtle)] hover:text-[var(--rm-primary)]'
              }`}
            >
              {i + 1}月
            </button>
          )
        })}
      </div>
    </div>
  )

  if (summary) {
    return (
      // 矢印は枠の両端に寄せる
      <div className="relative z-20 -mx-2 flex items-center">
        <button
          type="button"
          onClick={() => onChange(months[index + 1])}
          disabled={index < 0 || index >= months.length - 1}
          aria-label="前の月"
          className={`${iconButtonClass} w-10`}
        >
          <ChevronLeft aria-hidden="true" className="h-6 w-6" />
        </button>
        <div className="flex min-w-0 flex-1 justify-center">
          {/* 合計を中央に保つため、カレンダーは幅に数えず右に付け、下の行の金額と高さをそろえる */}
          <div className="relative">
            {summary}
            <button
              type="button"
              onClick={toggleOpen}
              aria-expanded={isOpen}
              aria-label={`表示する月を選択（${formatMonth(value)}）`}
              className={`${iconButtonClass} absolute -bottom-1.5 left-full ${isOpen ? 'bg-[var(--rm-primary-subtle)] text-[var(--rm-primary)]' : ''}`}
            >
              <CalendarDays aria-hidden="true" className="h-6 w-6" />
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChange(months[index - 1])}
          disabled={index <= 0}
          aria-label="次の月"
          className={`${iconButtonClass} w-10`}
        >
          <ChevronRight aria-hidden="true" className="h-6 w-6" />
        </button>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />
            {monthPanel}
          </>
        )}
      </div>
    )
  }

  return (
    <div className="relative z-20 flex items-center justify-center gap-2">
      <button
        type="button"
        onClick={() => onChange(months[index + 1])}
        disabled={index < 0 || index >= months.length - 1}
        aria-label="前の月"
        className={stepButtonClass}
      >
        <ChevronLeft aria-hidden="true" className="h-5 w-5" />
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={toggleOpen}
          aria-expanded={isOpen}
          aria-label={`表示する月を選択（${formatMonth(value)}）`}
          className={`flex min-h-11 w-[9.5rem] items-center justify-center gap-1.5 rounded-md border bg-[var(--rm-surface)] px-3 text-sm font-bold text-[var(--rm-text-primary)] shadow-sm transition-colors sm:min-h-9 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
            isOpen ? 'border-[var(--rm-focus)]' : 'border-[var(--rm-border)] hover:border-[var(--rm-focus)]'
          }`}
        >
          <span className="rm-amount">{formatMonth(value)}</span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 text-[var(--rm-text-muted)] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {isOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />
            {monthPanel}
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => onChange(months[index - 1])}
        disabled={index <= 0}
        aria-label="次の月"
        className={stepButtonClass}
      >
        <ChevronRight aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  )
}
