import axios from 'axios'
import { Pencil } from 'lucide-react'
import React, { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { MAIN_CATEGORIES } from '@/features/receipt/constants/categories'
import { updateStoreCategory } from '@/features/storeCategories/storeCategoryApi'
import { useApiConfig } from '@/hooks/useApiConfig'
import type { StoreRow } from '../utils/monthlyStats'

const CHOICES: { value: string | null; label: string }[] = [
  ...MAIN_CATEGORIES.map((name) => ({ value: name, label: name })),
  { value: null, label: '未分類' },
]

// パネルの高さと、スマホの下のタブバーを合わせた長さ
const PANEL_SPACE = 330

/** カテゴリを選ぶパネル。見た目は月の選択（MonthPicker）にそろえる */
const CategoryPanel: React.FC<{
  store: string
  value: string | null
  opensUp: boolean
  onSelect: (value: string | null) => void
  onClose: () => void
}> = ({ store, value, opensUp, onSelect, onClose }) => {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} />
      <div
        role="group"
        aria-label={`${store}のカテゴリ`}
        className={`rm-pop absolute left-0 z-40 grid w-64 grid-cols-2 gap-1 rounded-[var(--rm-radius-panel)] border border-[var(--rm-border)] bg-[var(--rm-surface)] p-2 shadow-[var(--rm-shadow-popover)] ${
          opensUp ? 'bottom-full mb-1' : 'top-full mt-1'
        }`}
      >
        {CHOICES.map((choice) => (
          <button
            key={choice.label}
            type="button"
            aria-pressed={choice.value === value}
            onClick={() => (choice.value === value ? onClose() : onSelect(choice.value))}
            className={`min-h-11 rounded-md px-3 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)] sm:min-h-10 ${
              choice.value === value
                ? 'bg-[var(--rm-primary)] text-white'
                : 'text-[var(--rm-text-secondary)] hover:bg-[var(--rm-primary-subtle)] hover:text-[var(--rm-primary)]'
            }`}
          >
            {choice.label}
          </button>
        ))}
      </div>
    </>
  )
}

/** カード明細の支払い先。行を押すとカテゴリを選び直せる */
export const PayeeList: React.FC<{ payees: StoreRow[]; category: string | null }> = ({ payees, category }) => {
  const { getHeaders } = useApiConfig()
  const [savingStore, setSavingStore] = useState<string | null>(null)
  const [openStore, setOpenStore] = useState<string | null>(null)
  const [opensUp, setOpensUp] = useState(false)
  const closePanel = useCallback(() => setOpenStore(null), [])

  const save = async (store: string, value: string | null) => {
    setOpenStore(null)
    const headers = await getHeaders()
    if (!headers) return
    setSavingStore(store)
    try {
      await updateStoreCategory(store, value, headers)
      toast.success(`${store}を「${value ?? '未分類'}」に変更しました`)
    } catch (error) {
      console.error('支払い先の分類を保存できませんでした:', axios.isAxiosError(error) ? error.message : error)
      toast.error('保存できませんでした。時間をおいてもう一度お試しください。')
    } finally {
      setSavingStore(null)
    }
  }

  return (
    <ul>
      {payees.map((payee) => {
        const amount = <span className="rm-amount ml-auto shrink-0 pl-2">¥{payee.value.toLocaleString()}</span>
        const rowClass =
          'flex min-h-11 w-full items-center gap-x-2 pl-3 text-left text-sm text-[var(--rm-text-secondary)] sm:min-h-9'
        return (
          <li key={payee.name} className="relative">
            {payee.canCategorize ? (
              <button
                type="button"
                aria-label={`${payee.name}のカテゴリを変更`}
                aria-expanded={openStore === payee.name}
                disabled={savingStore !== null}
                onClick={(e) => {
                  const { top, bottom } = e.currentTarget.getBoundingClientRect()
                  const below = window.innerHeight - bottom
                  setOpensUp(below < PANEL_SPACE && top > below)
                  setOpenStore(payee.name)
                }}
                className={`${rowClass} rounded-md transition-colors hover:bg-[var(--rm-surface-subtle)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${
                  openStore === payee.name ? 'bg-[var(--rm-surface-subtle)]' : ''
                } ${savingStore === payee.name ? 'opacity-50' : ''}`}
              >
                <span className="min-w-0 break-words">{payee.name}</span>
                <Pencil aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--rm-text-muted)]" />
                {amount}
              </button>
            ) : (
              <div className={rowClass}>
                <span className="min-w-0 break-words">{payee.name}</span>
                {amount}
              </div>
            )}
            {openStore === payee.name && (
              <CategoryPanel
                store={payee.name}
                value={category}
                opensUp={opensUp}
                onSelect={(value) => void save(payee.name, value)}
                onClose={closePanel}
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}
