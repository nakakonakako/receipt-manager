import type { HistoryCsvTransaction, HistoryReceipt } from '../features/history/types/index.ts'
import type { Receipt } from '../features/receipt/types/index.ts'
import type { CsvPreset } from '../features/csv/types/index.ts'

type SampleItem = [name: string, price: number, mainCategory: string, subCategory: string]

interface SampleReceipt {
  day: number
  store: string
  items: SampleItem[]
  /** 何か月ごとに出すか（省略時は毎月） */
  every?: number
}

const SAMPLE_MONTHS = 6

const RECEIPTS: SampleReceipt[] = [
  {
    day: 1,
    store: 'さくらマート 駅前店',
    items: [
      ['牛乳 1L', 238, '食費', '乳製品'],
      ['食パン 6枚切', 168, '食費', 'パン'],
      ['鶏もも肉', 598, '食費', '肉'],
      ['キャベツ', 198, '食費', '野菜'],
    ],
  },
  {
    day: 4,
    store: 'みどり薬局',
    items: [
      ['トイレットペーパー 12ロール', 548, '日用品', '紙製品'],
      ['洗濯洗剤 詰め替え', 398, '日用品', '洗剤'],
      ['ばんそうこう', 328, '医療・健康', '衛生用品'],
    ],
  },
  {
    day: 7,
    store: 'ひだまりベーカリー',
    items: [
      ['クロワッサン', 220, '食費', 'パン'],
      ['カレーパン', 240, '食費', 'パン'],
      ['コーヒー', 300, '食費', '飲み物'],
    ],
  },
  {
    day: 10,
    store: 'さくらマート 駅前店',
    items: [
      ['米 5kg', 3480, '食費', '米'],
      ['たまご 10個', 268, '食費', '卵'],
      ['納豆 3パック', 118, '食費', '豆製品'],
      ['ラップ 30cm', 198, '日用品', '台所用品'],
    ],
  },
  {
    day: 14,
    store: '町の本屋',
    every: 2,
    items: [['文庫本', 880, '趣味・娯楽', '本']],
  },
  {
    day: 16,
    store: '食堂こもれび',
    items: [['日替わり定食', 950, '食費', '外食']],
  },
  {
    day: 19,
    store: 'さくらマート 駅前店',
    items: [
      ['豚こま切れ肉', 498, '食費', '肉'],
      ['玉ねぎ 3個', 178, '食費', '野菜'],
      ['にんじん', 158, '食費', '野菜'],
      ['じゃがいも', 248, '食費', '野菜'],
      ['カレールー', 228, '食費', '調味料'],
    ],
  },
  {
    day: 23,
    store: 'ヘアサロン ソラ',
    every: 2,
    items: [['カット', 4400, '衣服・美容', '美容院']],
  },
  {
    day: 26,
    store: 'みどり薬局',
    items: [
      ['シャンプー 詰め替え', 498, '日用品', '洗面用品'],
      ['歯ブラシ 2本', 298, '日用品', '洗面用品'],
    ],
  },
]

const STATEMENTS: { day: number; store: string; price: number; every?: number }[] = [
  { day: 1, store: 'みなとモバイル', price: 2980 },
  { day: 5, store: 'あおば電力', price: 6240 },
  { day: 12, store: 'つばめ鉄道', price: 3000 },
  { day: 18, store: 'まちのガス', price: 4180 },
  { day: 21, store: 'くらし雑貨ノート', price: 3960, every: 3 },
  { day: 25, store: 'シネマひかり', price: 2000, every: 2 },
]

/** 見本の支払い先の分類。ここにない店は、名前だけでは決められないものとして未分類にする */
export const SAMPLE_STORE_CATEGORIES = new Map([
  ['みなとモバイル', '交通・通信'],
  ['つばめ鉄道', '交通・通信'],
  ['あおば電力', '水道・光熱'],
  ['まちのガス', '水道・光熱'],
  ['シネマひかり', '趣味・娯楽'],
  ['オンライン書店しおり', '趣味・娯楽'],
  ['カフェ こかげ', '食費'],
  ['さくらマート 駅前店', '食費'],
])

const pad = (value: number) => String(value).padStart(2, '0')

export const toIsoDate = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** 今日までの数か月分の見本。未来の日付は作らない */
const eachMonth = <T extends { day: number; every?: number }>(
  today: Date,
  samples: T[],
  add: (sample: T, date: string, monthsAgo: number) => void
) => {
  for (let monthsAgo = 0; monthsAgo < SAMPLE_MONTHS; monthsAgo += 1) {
    for (const sample of samples) {
      if (monthsAgo % (sample.every ?? 1) !== 0) continue
      const date = new Date(today.getFullYear(), today.getMonth() - monthsAgo, sample.day)
      if (date <= today) add(sample, toIsoDate(date), monthsAgo)
    }
  }
}

export const createSampleReceipts = (today: Date): HistoryReceipt[] => {
  const receipts: HistoryReceipt[] = []
  eachMonth(today, RECEIPTS, (sample, date, monthsAgo) => {
    const id = `demo-receipt-${receipts.length + 1}`
    const items = sample.items.map(([item_name, price, main_category, sub_category], index) => ({
      id: `${id}-${index + 1}`,
      item_name,
      // 毎月同じ金額にならないよう、少しだけ変える
      price: price + ((monthsAgo * 3 + index) % 4) * 10,
      main_category,
      sub_category,
      search_tags: [],
    }))
    receipts.push({
      id,
      date,
      store_name: sample.store,
      total_amount: items.reduce((sum, item) => sum + item.price, 0),
      payment_method: 'cash',
      receipt_items: items,
    })
  })
  return receipts
}

export const createSampleStatements = (today: Date): HistoryCsvTransaction[] => {
  const statements: HistoryCsvTransaction[] = []
  eachMonth(today, STATEMENTS, ({ store, price }, date, monthsAgo) => {
    statements.push({
      id: `demo-statement-${statements.length + 1}`,
      date,
      store,
      price: price + (monthsAgo % 3) * 120,
    })
  })
  return statements
}

/** 見本の画像（sample-receipt.webp）と同じ内容 */
export const createSampleReading = (today: Date): Receipt => ({
  purchase_date: toIsoDate(today),
  store_name: 'さくらマート 駅前店',
  payment_method: 'cash',
  total_amount: 1050,
  items: [
    { item_name: '牛乳 1L', price: 238, main_category: '食費', sub_category: '乳製品', search_tags: [] },
    { item_name: '食パン 6枚切', price: 168, main_category: '食費', sub_category: 'パン', search_tags: [] },
    { item_name: 'たまご 10個', price: 268, main_category: '食費', sub_category: '卵', search_tags: [] },
    { item_name: 'バナナ', price: 198, main_category: '食費', sub_category: '果物', search_tags: [] },
    { item_name: '食器用洗剤', price: 178, main_category: '日用品', sub_category: '洗剤', search_tags: [] },
  ],
})

const SAMPLE_CSV_HEADER = '利用日,利用店名,利用金額'

export const SAMPLE_CSV_MAPPING = {
  has_header: true,
  date_col_index: 0,
  store_col_index: 1,
  price_col_index: 2,
}

/** 直近2週間のカード明細の見本 */
export const createSampleCsv = (today: Date): string => {
  const rows: [daysAgo: number, store: string, price: number][] = [
    [13, 'つばめ鉄道', 1480],
    [9, 'オンライン書店しおり', 1650],
    [6, 'さくらマート 駅前店', 2874],
    [3, '家電のミナミ', 5980],
    [1, 'カフェ こかげ', 720],
  ]
  return [
    SAMPLE_CSV_HEADER,
    ...rows.map(([daysAgo, store, price]) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo)
      return `${toIsoDate(date).replaceAll('-', '/')},${store},${price}`
    }),
  ].join('\n')
}

export const createSamplePresets = (): CsvPreset[] => [
  {
    id: 'demo-preset-1',
    name: '見本カード',
    icon: '💳',
    mapping: { ...SAMPLE_CSV_MAPPING, source_header: SAMPLE_CSV_HEADER },
    last_used_at: null,
    created_at: '',
  },
]
