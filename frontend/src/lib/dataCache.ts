/** キャッシュの1項目。`T` は中身の型で、`id` が同じなら同じ項目を指す */
export interface CacheKey<T> {
  id: string
  /** 中身のもとになるDBの表。どれかが変わったと知らされたら確かめ直す */
  tables: readonly string[]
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

/** 変更の知らせを受け取れない間だけ使う、別の端末での変更を確かめる間隔 */
export const RECHECK_INTERVAL_MS = 30_000

/**
 * DBから読んだ内容を、画面を切り替えても残しておく場所。
 * - 変更（`invalidate`）したものだけを読み直し、変更がなければ手元の内容をそのまま使う
 * - 別の端末での変更は、DBからの知らせ（`requestCheck`）を受けた `load` が裏で確かめ、違いがあったときだけ中身を差し替える
 * - 知らせを受け取れない間（`setLive(false)`）は、画面を開いたときに間隔をあけて確かめる
 */
export const createDataCache = (now: () => number = Date.now) => {
  let snapshot: Snapshot = new Map()
  let ownerUserId: string | null = null
  let isLive = false
  let checkRequestCount = 0
  const checkedAt = new Map<string, number>()
  // 変わったと知らされ、まだ確かめていない項目
  const needsCheck = new Set<string>()
  const tablesOf = new Map<string, readonly string[]>()
  const pending = new Map<string, Promise<void>>()
  // 項目が変わるたびに増やし、変わる前に始まった読み込みの結果を捨てる
  const versions = new Map<string, number>()
  const listeners = new Set<Listener>()

  const notify = () => listeners.forEach((listener) => listener())
  const publish = (next: Snapshot) => {
    snapshot = next
    notify()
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
    tablesOf.set(id, key.tables)
    const entry = snapshot.get(id)
    const lastCheck = checkedAt.get(id)
    // 知らせを受け取れている間は、一度確かめた内容は知らせが来るまで正しい
    const isCurrent = lastCheck !== undefined && (isLive || now() - lastCheck < RECHECK_INTERVAL_MS)
    if (entry && !entry.isStale && !needsCheck.has(id) && (onlyIfMissing || isCurrent)) return Promise.resolve()
    const running = pending.get(id)
    if (running) return running

    needsCheck.delete(id)
    const version = versionOf(id)
    const owner = ownerUserId
    const request: Promise<void> = fetchData()
      .then((data) => {
        if (ownerUserId !== owner) return undefined
        if (versionOf(id) !== version) return load(key, fetchData, { onlyIfMissing })
        checkedAt.set(id, now())
        const current = snapshot.get(id)
        if (!current || current.isStale || JSON.stringify(current.data) !== JSON.stringify(data)) {
          publish(new Map(snapshot).set(id, { data, isStale: false }))
        }
        // 読んでいる間に変わったと知らされたら、読めた分を見せてからもう一度確かめる
        if (!needsCheck.has(id)) return undefined
        pending.delete(id)
        return load(key, fetchData)
      })
      .catch((error: unknown) => {
        if (ownerUserId === owner) needsCheck.add(id)
        throw error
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
    tablesOf.set(key.id, key.tables)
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

  /** 別の端末で変わったかもしれないとき。手元の内容を出したまま、次の `load` で確かめる */
  const requestCheck = (isAffected: (table: string) => boolean) => {
    const ids = [...new Set([...snapshot.keys(), ...pending.keys()])].filter((id) => tablesOf.get(id)?.some(isAffected))
    if (ids.length === 0) return
    ids.forEach((id) => needsCheck.add(id))
    checkRequestCount += 1
    notify()
  }

  const clear = () => {
    ;[...snapshot.keys(), ...pending.keys()].forEach(markChanged)
    needsCheck.clear()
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
    requestCheck,
    /** `requestCheck` のたびに増える。開いている画面が確かめ直すきっかけに使う */
    getCheckRequestCount: () => checkRequestCount,
    /** 変更の知らせを受け取れるか。つながるまでの変更は届いていないので、つながったら一度確かめる */
    setLive: (live: boolean) => {
      isLive = live
      if (live) requestCheck(() => true)
    },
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
