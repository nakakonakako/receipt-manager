import { AxiosError, type AxiosAdapter, type AxiosResponse } from 'axios'
import type { CsvMapping, CsvPreset, ParsedTransaction } from '../features/csv/types/index.ts'
import type { HistoryCsvTransaction, HistoryReceipt, HistoryReceiptItem } from '../features/history/types/index.ts'
import { getMonthlyStats } from '../features/dashboard/utils/monthlyStats.ts'
import type { Receipt } from '../features/receipt/types/index.ts'
import { EXAMPLE_QUESTIONS } from '../features/search/constants/exampleQuestions.ts'
import type { DemoBackend } from './demoMode.ts'
import {
  SAMPLE_CSV_MAPPING,
  SAMPLE_STORE_CATEGORIES,
  createSamplePresets,
  createSampleReading,
  createSampleReceipts,
  createSampleStatements,
  toIsoDate,
} from './sampleData.ts'

interface ChatRow {
  role: string
  content: string
}

interface DemoStore {
  receipts: HistoryReceipt[]
  statements: HistoryCsvTransaction[]
  presets: CsvPreset[]
  /** 支払い先のカテゴリ。null は未分類のままにするもの */
  storeCategories: Map<string, string | null>
  /** 古い順 */
  chat: ChatRow[]
}

interface SearchRequest {
  query: string
  data_type: string
  period: string
}

const NO_DATA_ANSWER = '合致するレシートデータが存在しません。'

const newId = () => `demo-${crypto.randomUUID()}`

const newestFirst = <T extends { date: string }>(rows: T[]): T[] =>
  [...rows].sort((a, b) => b.date.localeCompare(a.date))

const yen = (amount: number) => `¥${amount.toLocaleString('ja-JP')}`

const monthOf = (today: Date, monthsAgo: number) =>
  toIsoDate(new Date(today.getFullYear(), today.getMonth() - monthsAgo, 1)).slice(0, 7)

/** 用意した3つの質問に、今の記録から答える。それ以外は答えられる質問を案内する */
const answerQuestion = (store: DemoStore, { query, data_type, period }: SearchRequest, today: Date): string => {
  const [foodQuestion, storeQuestion, goodsQuestion] = EXAMPLE_QUESTIONS
  const question = query.trim()
  if (!EXAMPLE_QUESTIONS.some((example) => example === question)) {
    return ['デモでは、次の質問にだけ答えます。', '', ...EXAMPLE_QUESTIONS.map((example) => `- ${example}`)].join('\n')
  }

  const from = period === 'all' ? '' : monthOf(today, period === '1month' ? 0 : 2)
  const inPeriod = <T extends { date: string }>(rows: T[]) => newestFirst(rows.filter((row) => row.date >= from))
  const receipts = data_type === 'log' ? [] : inPeriod(store.receipts)
  const statements = data_type === 'receipt' ? [] : inPeriod(store.statements)

  if (question === foodQuestion) {
    const items = receipts
      .filter((receipt) => receipt.date.startsWith(monthOf(today, 0)))
      .flatMap((receipt) => receipt.receipt_items)
      .filter((item) => item.main_category === '食費')
    if (items.length === 0) return NO_DATA_ANSWER
    return `今月の食費は **${yen(items.reduce((sum, item) => sum + item.price, 0))}** です（${items.length}品）。`
  }

  if (question === storeQuestion) {
    const lastMonth = monthOf(today, 1)
    const inLastMonth = (row: { date: string }) => row.date.startsWith(lastMonth)
    const [top] = getMonthlyStats(receipts.filter(inLastMonth), statements.filter(inLastMonth)).stores
    return top ? `先月いちばん使った店は **${top.name}** で、合計 **${yen(top.value)}** です。` : NO_DATA_ANSWER
  }

  if (question === goodsQuestion) {
    const goods = receipts.flatMap((receipt) =>
      receipt.receipt_items
        .filter((item) => item.main_category === '日用品')
        .map((item) => `- ${receipt.date.slice(5).replace('-', '/')} ${item.item_name} ${yen(item.price)}（${receipt.store_name}）`)
    )
    if (goods.length > 0) return ['最近買った日用品です。', '', ...goods.slice(0, 5)].join('\n')
  }
  return NO_DATA_ANSWER
}

/** デモで読み込むのは見本のCSVだけなので、引用符のある列は扱わない */
const parseSampleCsv = (csvText: string, mapping: CsvMapping): ParsedTransaction[] =>
  csvText
    .split('\n')
    .slice(mapping.has_header ? 1 : 0)
    .map((line) => line.split(','))
    .map((cells) => ({
      date: cells[mapping.date_col_index].replaceAll('/', '-'),
      store: cells[mapping.store_col_index],
      price: Number(cells[mapping.price_col_index]),
    }))

/** 日付・店名・金額が同じ明細を、登録済みの件数の分だけ true にする（バックエンドと同じ決まり） */
const findRegisteredRows = (statements: ParsedTransaction[], transactions: ParsedTransaction[]): boolean[] => {
  const keyOf = ({ date, store, price }: ParsedTransaction) => JSON.stringify([date, store, price])
  const counts = new Map<string, number>()
  statements.forEach((row) => counts.set(keyOf(row), (counts.get(keyOf(row)) ?? 0) + 1))
  return transactions.map((row) => {
    const left = counts.get(keyOf(row)) ?? 0
    counts.set(keyOf(row), left - 1)
    return left > 0
  })
}

const monthsWithData = (rows: { date: string }[], today: Date): string[] => {
  const months = new Set(rows.map((row) => row.date.slice(0, 7)))
  return months.size > 0 ? [...months].sort().reverse() : [monthOf(today, 0)]
}

const withIds = (items: Omit<HistoryReceiptItem, 'id'>[]): HistoryReceiptItem[] =>
  items.map((item) => ({ ...item, id: newId() }))

const sortStores = (store: DemoStore) =>
  store.statements
    .filter((row) => !store.storeCategories.has(row.store))
    .forEach((row) => store.storeCategories.set(row.store, SAMPLE_STORE_CATEGORIES.get(row.store) ?? null))

/** バックエンドの各APIと同じ形で応答する。知らない宛先は undefined */
const respondToApi = (store: DemoStore, method: string, url: URL, body: unknown): unknown => {
  const today = new Date()
  const [, resource, id] = url.pathname.split('/')

  switch (`${method} ${resource}`) {
    case 'get available_months':
      return { receipts: monthsWithData(store.receipts, today), csv: monthsWithData(store.statements, today) }
    case 'get transactions': {
      const month = url.searchParams.get('month') ?? ''
      const inMonth = (row: { date: string }) => row.date.startsWith(month)
      return structuredClone({
        receipts: newestFirst(store.receipts.filter(inMonth)),
        csv_transactions: newestFirst(store.statements.filter(inMonth)).map((row) =>
          store.storeCategories.has(row.store) ? { ...row, store_category: store.storeCategories.get(row.store) } : row
        ),
      })
    }
    case 'post analyze':
      return { receipts: [createSampleReading(today)] }
    case 'post save': {
      const receipt = body as Receipt
      store.receipts.push({
        id: newId(),
        date: receipt.purchase_date,
        store_name: receipt.store_name,
        total_amount: receipt.total_amount,
        payment_method: receipt.payment_method,
        receipt_items: withIds(receipt.items),
      })
      return { message: 'saved' }
    }
    case 'put receipts': {
      const receipt = body as HistoryReceipt
      store.receipts = store.receipts.map((row) =>
        row.id === id ? { ...receipt, id, receipt_items: withIds(receipt.receipt_items) } : row
      )
      return { status: 'success' }
    }
    case 'delete receipts':
      store.receipts = store.receipts.filter((row) => row.id !== id)
      return { status: 'success' }
    case 'post analyze_csv': {
      const { csv_text } = body as { csv_text: string }
      return { transactions: parseSampleCsv(csv_text, SAMPLE_CSV_MAPPING), mapping: SAMPLE_CSV_MAPPING }
    }
    case 'post registered_csv_rows': {
      const { transactions } = body as { transactions: ParsedTransaction[] }
      return { registered: findRegisteredRows(store.statements, transactions) }
    }
    case 'post save_csv': {
      const { transactions } = body as { transactions: ParsedTransaction[] }
      store.statements.push(...transactions.map((row) => ({ ...row, id: newId() })))
      return { message: 'saved' }
    }
    case 'post sort_stores':
      sortStores(store)
      return { remaining: 0 }
    case 'put store_categories': {
      const { store: name, main_category } = body as { store: string; main_category: string | null }
      store.storeCategories.set(name, main_category)
      return { status: 'success' }
    }
    case 'put csv_transactions':
      store.statements = store.statements.map((row) =>
        row.id === id ? { ...(body as HistoryCsvTransaction), id } : row
      )
      return { status: 'success' }
    case 'delete csv_transactions':
      store.statements = store.statements.filter((row) => row.id !== id)
      return { status: 'success' }
    case 'post search':
      return { answer: answerQuestion(store, body as SearchRequest, today) }
    default:
      return undefined
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** 画面が使う範囲の Supabase（csv_presets、chat_messages、削除のRPC）に応答する */
const respondToSupabase = (store: DemoStore, method: string, url: URL, body: unknown): Response => {
  const id = url.searchParams.get('id')?.replace(/^eq\./, '')

  switch (`${method} ${url.pathname.replace('/rest/v1/', '')}`) {
    case 'GET chat_messages':
      return json([...store.chat].reverse().slice(0, Number(url.searchParams.get('limit') ?? 30)))
    case 'POST chat_messages':
      store.chat.push(body as ChatRow)
      return new Response(null, { status: 201 })
    case 'GET csv_presets':
      return json([...store.presets].sort((a, b) => (b.last_used_at ?? '').localeCompare(a.last_used_at ?? '')))
    case 'POST csv_presets': {
      const added = (body as CsvPreset[]).map((preset) => ({
        ...preset,
        id: newId(),
        created_at: new Date().toISOString(),
      }))
      store.presets.push(...added)
      return json(added, 201)
    }
    case 'PATCH csv_presets':
      store.presets = store.presets.map((preset) =>
        preset.id === id ? { ...preset, ...(body as Partial<CsvPreset>) } : preset
      )
      return new Response(null, { status: 204 })
    case 'DELETE csv_presets':
      store.presets = store.presets.filter((preset) => preset.id !== id)
      return new Response(null, { status: 204 })
    case 'POST rpc/delete_my_receipt_data':
    case 'POST rpc/delete_my_account':
      Object.assign(store, { receipts: [], statements: [], presets: [], storeCategories: new Map(), chat: [] } satisfies DemoStore)
      return new Response(null, { status: 204 })
    default:
      return json({ message: 'Not available in the demo' }, 404)
  }
}

const parseBody = (body: unknown): unknown => (typeof body === 'string' && body ? JSON.parse(body) : undefined)

/** AIの応答を待つ間の表示も見られるよう、AIを使うものだけ少し待たせる */
const AI_PATHS = ['/analyze', '/analyze_csv', '/search', '/sort_stores']

export const createDemoBackend = (aiDelayMs = 800): DemoBackend => {
  const today = new Date()
  const store: DemoStore = {
    receipts: createSampleReceipts(today),
    statements: createSampleStatements(today),
    presets: createSamplePresets(),
    storeCategories: new Map(),
    chat: [],
  }
  sortStores(store)

  const apiAdapter: AxiosAdapter = async (config) => {
    const url = new URL(config.url ?? '', 'http://demo.invalid')
    if (AI_PATHS.includes(url.pathname)) await new Promise((resolve) => setTimeout(resolve, aiDelayMs))
    const data = respondToApi(store, (config.method ?? 'get').toLowerCase(), url, parseBody(config.data))
    const response: AxiosResponse = { data, status: data === undefined ? 404 : 200, statusText: '', headers: {}, config }
    if (data === undefined) {
      throw new AxiosError('Not available in the demo', AxiosError.ERR_BAD_REQUEST, config, null, response)
    }
    return response
  }

  const supabaseFetch: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input)
    // 別のタブのログイン状態の更新はデモと関係がないので、そのまま通す
    if (url.pathname.startsWith('/auth/v1/')) return fetch(input, init)
    return respondToSupabase(store, init?.method ?? 'GET', url, parseBody(init?.body))
  }

  return { apiAdapter, supabaseFetch }
}
