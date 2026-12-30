import { useSyncExternalStore } from 'react'
import { storeSorter } from './storeCategoryApi'

export const useStoreSorter = () => useSyncExternalStore(storeSorter.subscribe, storeSorter.getStatus)
