export interface ReceiptItem {
  item_name: string
  price: number
  main_category?: string
  sub_category?: string
  search_tags?: string[]
}

export interface Receipt {
  purchase_date: string
  store_name: string
  items: ReceiptItem[]
  total_amount: number
  payment_method: string
  /** 集計に数えるか。null は自動。登録済みのレシートを直すときだけ使う */
  include_in_totals?: boolean | null
  /** 品目の金額に上乗せされた消費税（外税）。読み取り直後だけあり、保存はしない */
  tax_amount?: number
}

// 編集用のアイテム型 価格は空文字も許容
export type EditingItem = Omit<ReceiptItem, 'price'> & {
  price: number | ''
}

export interface ReceiptEditorProps {
  initialData: Receipt
  mode?: 'manual' | 'ocr'
  /** 見出しのあるパネルに埋め込むとき true。枠と見出しを省き、保存ボタンを下に固定する */
  embedded?: boolean
  /** 保存しない側のボタンの文言 */
  cancelLabel?: string
  /** 登録済みのレシートを直すとき true。小分類と検索タグも直せて、品目がなくても保存できる */
  isSavedReceipt?: boolean
  onSave: (data: Receipt) => void | Promise<void>
  onCancel: () => void
}

export interface UploadTask {
  id: string
  files: File[]
  previewUrls: string[]
  status: 'idle' | 'analyzing' | 'success' | 'error'
  results: Receipt[]
  /** 読み取れた直後。画像の上に「読み取りました」を出し、消えたら外す */
  isJustRead?: boolean
  /** Time spent waiting for /analyze, recorded to compare capture flows. */
  analysisDurationMs?: number
}

/** Result of the previous save or skip, shown inside the review screen. */
export interface ReviewNotice {
  id: number
  /** skipped: 登録しなかったとき */
  tone: 'success' | 'skipped' | 'error'
  title: string
  detail?: string
}

export interface ReceiptReviewWorkspaceProps {
  task: UploadTask
  resultIndex: number
  notice?: ReviewNotice | null
  onSave: (data: Receipt) => void
  onCancel: () => void
  /** modal: 画面全体に重ねる（スマホ）。inline: 登録画面の右側に置く（PC） */
  variant?: 'modal' | 'inline'
  /** 開いたときに表示するタブ（スマホとPCの右側） */
  initialTab?: 'edit' | 'image'
  /** 保存・登録しなかった旨の表示が終わったとき。消さないと、タブを戻したときに表示がやり直される */
  onNoticeDone?: () => void
}

export interface ReceiptViewerProps {
  urls: string[]
}
