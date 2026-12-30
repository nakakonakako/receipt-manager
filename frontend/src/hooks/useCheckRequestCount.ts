import { useSyncExternalStore } from 'react'
import { dataCache } from '@/lib/dataCache'

/** 別の端末での変更が知らされるたびに変わる値。開いたまま確かめ直す画面で、読み込みのきっかけに使う */
export const useCheckRequestCount = () => useSyncExternalStore(dataCache.subscribe, dataCache.getCheckRequestCount)
