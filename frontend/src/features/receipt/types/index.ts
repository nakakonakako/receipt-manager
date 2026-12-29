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
  onSave: (data: Receipt) => void
  onCancel: () => void
}

export interface UploadTask {
  id: string
  files: File[]
  previewUrls: string[]
  status: 'idle' | 'analyzing' | 'success' | 'error'
  results: Receipt[]
  /** Time spent waiting for /analyze, recorded to compare capture flows. */
  analysisDurationMs?: number
}

/** Result of the previous save or skip, shown inside the review screen. */
export interface ReviewNotice {
  id: number
  tone: 'success' | 'error'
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
}

export interface ReceiptViewerProps {
  urls: string[]
}
