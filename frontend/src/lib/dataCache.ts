/** キャッシュの1項目。`T` は中身の型で、`id` が同じなら同じ項目を指す */
export interface CacheKey<T> {
  id: string
  /** 型だけに使う（値は入れない） */
  __data?: T
}

export interface CacheEntry<T> {
  data: T
  /** このアプリで変更したので、読み直すまで正しくない */
  isStale: boolean
}

type Listener = () => void
type Snapshot = ReadonlyMap<string, CacheEntry<unknown>>

/** 別の端末での変更を確かめる間隔。前の確認からこの時間がたつまでは通信しない */
export const RECHECK_INTERVAL_MS = 30_000

/**
 * DBから読んだ内容を、画面を切り替えても残しておく場所。
 * - 変更（`invalidate`）したものだけを読み直し、変更がなければ手元の内容をそのまま使う
 * - 別の端末での変更は、画面を開いたときの `load` が裏で確かめ、違いがあったときだけ中身を差し替える
 */
export const createDataCache = (now: () => number = Date.now) => {
  let snapshot: Snapshot = new Map()
  let ownerUserId: string | null = null
  const checkedAt = new Map<string, number>()
  const pending = new Map<string, Promise<void>>()
  // 項目が変わるたびに増やし、変わる前に始まった読み込みの結果を捨てる
  const versions = new Map<string, number>()
  const listeners = new Set<Listener>()

  const publish = (next: Snapshot) => {
    snapshot = next
    listeners.forEach((listener) => listener())
  }
  const versionOf = (id: string) => versions.get(id) ?? 0
  const markChanged = (id: string) => {
    versions.set(id, versionOf(id) + 1)
    checkedAt.delete(id)
    pending.delete(id)
  }
  const get = <T>(key: CacheKey<T>) => snapshot.get(key.id) as CacheEntry<T> | undefined

  /** 読み込む。`onlyIfMissing` では、手元に正しい内容があれば確かめ直さない */
  const load = <T>(key: CacheKey<T>, fetchData: () => Promise<T>, { onlyIfMissing = false } = {}): Promise<void> => {
    const { id } = key
    const entry = snapshot.get(id)
    const isRecent = now() - (checkedAt.get(id) ?? -Infinity) < RECHECK_INTERVAL_MS
    if (entry && !entry.isStale && (onlyIfMissing || isRecent)) return Promise.resolve()
    const running = pending.get(id)
    if (running) return running

    const version = versionOf(id)
    const owner = ownerUserId
    const request: Promise<void> = fetchData()
      .then((data) => {
        if (ownerUserId !== owner) return undefined
        if (versionOf(id) !== version) return load(key, fetchData, { onlyIfMissing })
        checkedAt.set(id, now())
        const current = snapshot.get(id)
        if (current && !current.isStale && JSON.stringify(current.data) === JSON.stringify(data)) return undefined
        publish(new Map(snapshot).set(id, { data, isStale: false }))
        return undefined
      })
      .finally(() => {
        if (pending.get(id) === request) pending.delete(id)
      })
    pending.set(id, request)
    return request
  }

  /** 保存できた変更を手元の内容にも入れる。次に開いたときにDBと違いがないか確かめる */
  const update = <T>(key: CacheKey<T>, updater: (data: T) => T, initial?: T) => {
    const entry = get(key)
    const data = entry ? entry.data : initial
    markChanged(key.id)
    if (data === undefined) return
    publish(new Map(snapshot).set(key.id, { data: updater(data), isStale: entry?.isStale ?? false }))
  }

  /** DBの内容を変えたとき。次に必要になったときに読み直す */
  const invalidate = (matches: (id: string) => boolean) => {
    const ids = [...new Set([...snapshot.keys(), ...pending.keys()])].filter(matches)
    ids.forEach(markChanged)
    publish(new Map([...snapshot].map(([id, entry]) => [id, matches(id) ? { ...entry, isStale: true } : entry])))
  }

  const clear = () => {
    ;[...snapshot.keys(), ...pending.keys()].forEach(markChanged)
    publish(new Map())
  }

  return {
    get,
    getSnapshot: () => snapshot,
    subscribe: (listener: Listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    load,
    update,
    invalidate,
    clear,
    /** 利用者が変わったら、前の利用者の内容を残さない */
    setOwner: (userId: string | null) => {
      if (ownerUserId === userId) return
      ownerUserId = userId
      clear()
    },
  }
}

export const dataCache = createDataCache()
