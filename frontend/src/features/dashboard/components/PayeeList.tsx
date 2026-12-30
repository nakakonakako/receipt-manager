import axios from 'axios'
import React, { useState } from 'react'
import { toast } from 'sonner'
import { MAIN_CATEGORIES } from '@/features/receipt/constants/categories'
import { updateStoreCategory } from '@/features/storeCategories/storeCategoryApi'
import { useApiConfig } from '@/hooks/useApiConfig'
import type { StoreRow } from '../utils/monthlyStats'

/** カード明細の支払い先と、そのカテゴリを選び直す欄 */
export const PayeeList: React.FC<{ payees: StoreRow[]; category: string | null }> = ({ payees, category }) => {
  const { getHeaders } = useApiConfig()
  const [savingStore, setSavingStore] = useState<string | null>(null)

  const save = async (store: string, value: string) => {
    const headers = await getHeaders()
    if (!headers) return
    setSavingStore(store)
    try {
      await updateStoreCategory(store, value || null, headers)
      toast.success('保存しました')
    } catch (error) {
      console.error('支払い先の分類を保存できませんでした:', axios.isAxiosError(error) ? error.message : error)
      toast.error('保存できませんでした。時間をおいてもう一度お試しください。')
    } finally {
      setSavingStore(null)
    }
  }

  return (
    <ul className="mt-3 divide-y divide-[var(--rm-border-subtle)] rounded-md bg-[var(--rm-surface-subtle)] px-3">
      {payees.map((payee) => (
        <li key={payee.name} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5">
          <span className="min-w-0 basis-full break-words text-sm sm:flex-1 sm:basis-0">{payee.name}</span>
          {payee.canCategorize && (
            <select
              aria-label={`${payee.name}のカテゴリ`}
              value={category ?? ''}
              disabled={savingStore !== null}
              onChange={(e) => void save(payee.name, e.target.value)}
              className="rm-field h-11 w-36 px-2 text-sm sm:h-9"
            >
              <option value="">未分類</option>
              {MAIN_CATEGORIES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          )}
          <span className="rm-amount ml-auto min-w-20 text-right text-sm font-semibold">
            ¥{payee.value.toLocaleString()}
          </span>
        </li>
      ))}
    </ul>
  )
}
