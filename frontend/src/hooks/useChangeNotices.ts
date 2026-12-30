import { useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { subscribeToChanges } from '@/lib/changeNotice'
import { dataCache } from '@/lib/dataCache'
import { supabase } from '@/lib/supabase'

/** ログイン中は、別の端末での変更の知らせを受け取り、変わったデータだけを確かめ直す */
export const useChangeNotices = () => {
  const { session, isDemo } = useAuth()
  const userId = isDemo ? undefined : session?.user.id

  useEffect(() => {
    if (!userId) return
    let unsubscribe: (() => void) | undefined
    // 開発時にeffectが続けて2回動いても、同じチャンネルを二重に開かない
    const timer = setTimeout(() => {
      unsubscribe = subscribeToChanges(supabase, userId, {
        onLiveChange: dataCache.setLive,
        onTablesChange: (tables) => dataCache.requestCheck((table) => tables.has(table)),
      })
    }, 0)
    return () => {
      clearTimeout(timer)
      unsubscribe?.()
    }
  }, [userId])
}
