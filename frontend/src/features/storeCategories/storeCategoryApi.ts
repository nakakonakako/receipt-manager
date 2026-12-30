import { applyStoreCategory } from '@/features/history/api/transactionCache'
import { apiClient } from '@/lib/apiClient'
import { dataCache } from '@/lib/dataCache'
import { createStoreSorter } from './storeSorter'

export const storeSorter = createStoreSorter({
  sortBatch: async (headers) =>
    (await apiClient.post<{ remaining: number }>('/sort_stores', undefined, { headers })).data.remaining,
  onSorted: () => dataCache.requestCheck((table) => table === 'receipt_store_categories'),
})

export const updateStoreCategory = async (
  store: string,
  mainCategory: string | null,
  headers: Record<string, string>
) => {
  await apiClient.put('/store_categories', { store, main_category: mainCategory }, { headers })
  applyStoreCategory(store, mainCategory)
}
