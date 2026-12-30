import type { AxiosAdapter } from 'axios'

/** デモ中に、サーバーとデータベースの代わりに応答するもの */
export interface DemoBackend {
  apiAdapter: AxiosAdapter
  supabaseFetch: typeof fetch
}

// 記録はこの中のメモリーにだけある。再読み込みすると消え、デモも終わる
let current: DemoBackend | null = null

export const getDemoBackend = (): DemoBackend | null => current

export const setDemoBackend = (backend: DemoBackend | null) => {
  current = backend
}
