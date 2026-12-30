import { useSyncExternalStore } from 'react'
import { type CacheKey, dataCache } from '@/lib/dataCache'

/** キャッシュの1項目を読む。中身が変わったときだけ描き直す */
export const useCacheEntry = <T>(key: CacheKey<T>) =>
  useSyncExternalStore(dataCache.subscribe, () => dataCache.get(key))
