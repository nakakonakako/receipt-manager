import type { SupabaseClient } from '@supabase/supabase-js'

/** 1回の保存で続けて届く知らせ（レシート・品目など）をまとめる時間 */
export const NOTICE_SETTLE_MS = 500

interface Handlers {
  /** 知らせを受け取れるようになった・受け取れなくなったとき */
  onLiveChange: (isLive: boolean) => void
  /** 自分のデータが入った表が変わったとき（中身は届かない） */
  onTablesChange: (tables: ReadonlySet<string>) => void
}

const readTable = (payload: unknown) => {
  if (typeof payload !== 'object' || payload === null) return null
  const table: unknown = Reflect.get(payload, 'table')
  return typeof table === 'string' ? table : null
}

/**
 * DBのトリガーが送る「どの表が変わったか」の知らせを受け取る（本人宛ての非公開チャンネル）。
 * 切れたときのつなぎ直しと認証の更新は supabase-js が行う。
 */
export const subscribeToChanges = (
  client: Pick<SupabaseClient, 'channel' | 'removeChannel'>,
  userId: string,
  { onLiveChange, onTablesChange }: Handlers
): (() => void) => {
  let isActive = true
  let isLive = false
  let tables = new Set<string>()
  let timer: ReturnType<typeof setTimeout> | undefined

  const channel = client
    .channel(`receipt-manager:user:${userId.toLowerCase()}`, { config: { private: true } })
    .on('broadcast', { event: 'receipt-manager-change' }, ({ payload }: { payload?: unknown }) => {
      const table = readTable(payload)
      if (!isActive || !table) return
      tables.add(table)
      clearTimeout(timer)
      timer = setTimeout(() => {
        const changed = tables
        tables = new Set()
        onTablesChange(changed)
      }, NOTICE_SETTLE_MS)
    })
    .subscribe((status) => {
      if (!isActive) return
      const next = status === 'SUBSCRIBED'
      // つながり直したときは、切れたことに気づいていなくても確かめ直す
      if (!next && !isLive) return
      isLive = next
      onLiveChange(next)
    })

  return () => {
    isActive = false
    clearTimeout(timer)
    if (isLive) onLiveChange(false)
    void client.removeChannel(channel)
  }
}
