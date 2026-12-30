import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useApiConfig } from '@/hooks/useApiConfig'
import { useCacheEntry } from '@/hooks/useCacheEntry'
import {
  AVAILABLE_MONTHS,
  loadAvailableMonths,
  loadMonthTransactions,
  monthTransactions,
} from '../api/transactionCache'

/** 記録のある月。手元にあればすぐ返し、開いたときに裏で確かめる */
export const useAvailableMonths = () => {
  const { getHeaders } = useApiConfig()
  const entry = useCacheEntry(AVAILABLE_MONTHS)
  const months = entry && !entry.isStale ? entry.data : undefined
  const isReady = months !== undefined
  const [attempt, setAttempt] = useState(0)
  const [failedAttempt, setFailedAttempt] = useState<number | null>(null)
  const load = useEffectEvent(() => loadAvailableMonths(getHeaders))

  useEffect(() => {
    let active = true
    load()
      .then(() => {
        if (active) setFailedAttempt(null)
      })
      .catch((error: unknown) => {
        console.error('月の取得に失敗しました:', error)
        if (active) setFailedAttempt(attempt)
      })
    return () => {
      active = false
    }
  }, [isReady, attempt])

  return {
    months,
    // 裏での確認に失敗しても、手元の内容があればそのまま見せる
    hasError: !isReady && failedAttempt === attempt,
    retry: () => setAttempt((value) => value + 1),
  }
}

/** 1か月分の記録。`data` は読み直す前の内容も含み、正しいのは `isReady` のときだけ */
export const useMonthTransactions = (month: string, isEnabled = true) => {
  const { getHeaders } = useApiConfig()
  const entry = useCacheEntry(monthTransactions(month))
  const isReady = entry !== undefined && !entry.isStale
  const [attempt, setAttempt] = useState(0)
  const [failedKey, setFailedKey] = useState<string | null>(null)
  const loadKey = `${month}#${attempt}`
  // 別の端末での変更を確かめるのは、画面を開いたときと月を変えたときだけ
  const checkedMonth = useRef<string | null>(null)
  const load = useEffectEvent(() => {
    const onlyIfMissing = checkedMonth.current === month
    checkedMonth.current = month
    return loadMonthTransactions(month, getHeaders, { onlyIfMissing })
  })

  useEffect(() => {
    if (!isEnabled || !month) return
    let active = true
    load()
      .then(() => {
        if (active) setFailedKey(null)
      })
      .catch((error: unknown) => {
        console.error('データの取得に失敗しました:', error)
        if (active) setFailedKey(loadKey)
      })
    return () => {
      active = false
    }
  }, [month, loadKey, isEnabled, isReady])

  return {
    data: entry?.data,
    isReady,
    hasError: !isReady && failedKey === loadKey,
    retry: () => setAttempt((value) => value + 1),
  }
}
