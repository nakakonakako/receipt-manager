type GetHeaders = () => Promise<Record<string, string> | null>

export interface StoreSorterStatus {
  isRunning: boolean
  /** まだ分類していない支払い先の数。1回目が終わるまでは分からない */
  remaining: number | null
}

interface StoreSorterDeps {
  /** 1回分を分類し、残りの数を返す */
  sortBatch: (headers: Record<string, string>) => Promise<number>
  /** 分類が増えたとき */
  onSorted: () => void
}

const IDLE: StoreSorterStatus = { isRunning: false, remaining: null }

/**
 * 新しい支払い先を、残りがなくなるまで裏で分類する。
 * 画面を切り替えても続くよう、コンポーネントの外で動かす。
 */
export const createStoreSorter = ({ sortBatch, onSorted }: StoreSorterDeps) => {
  let status = IDLE
  let running: Promise<void> | null = null
  const listeners = new Set<() => void>()
  const publish = (next: StoreSorterStatus) => {
    status = next
    listeners.forEach((listener) => listener())
  }

  const run = async (getHeaders: GetHeaders) => {
    publish({ isRunning: true, remaining: null })
    try {
      let previous = Infinity
      while (previous > 0) {
        const headers = await getHeaders()
        if (!headers) return
        const remaining = await sortBatch(headers)
        onSorted()
        // 減らないまま繰り返して、AIの利用回数を使い切らない
        if (remaining >= previous) return
        previous = remaining
        publish({ isRunning: true, remaining })
      }
    } finally {
      running = null
      publish(IDLE)
    }
  }

  return {
    getStatus: () => status,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    /** すでに動いていれば、その続きを待つ */
    start: (getHeaders: GetHeaders) => (running ??= run(getHeaders)),
  }
}
