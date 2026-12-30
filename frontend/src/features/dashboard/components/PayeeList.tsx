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
    <ul className="pl-3">
      {payees.map((payee) => (
        <li key={payee.name} className="flex min-h-11 items-center gap-x-2 text-sm sm:min-h-9">
          <span className="min-w-0 break-words text-[var(--rm-text-secondary)]">{payee.name}</span>
          {payee.canCategorize && (
            // 行になじむよう見た目は文字だけにし、選択欄を透明にして重ねる
            <span className="relative shrink-0 rounded-md px-2 py-3 text-xs font-semibold text-[var(--rm-primary)] hover:bg-[var(--rm-surface-muted)] focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-[var(--rm-focus)] sm:py-1.5">
              変更
              <select
                aria-label={`${payee.name}のカテゴリ`}
                value={category ?? ''}
                disabled={savingStore !== null}
                onChange={(e) => void save(payee.name, e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0"
              >
                <option value="">未分類</option>
                {MAIN_CATEGORIES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </span>
          )}
          <span className="rm-amount ml-auto shrink-0 pl-2 text-right">¥{payee.value.toLocaleString()}</span>
        </li>
      ))}
    </ul>
  )
}
