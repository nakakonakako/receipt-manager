export interface CsvMapping {
  has_header: boolean
  date_col_index: number
  store_col_index: number
  price_col_index: number
}

export interface LegacyCsvMapping {
  date_col_idx: number
  item_col_idx: number
  store_col_idx: number
  price_col_idx: number
  confidence: number
}

export interface ParsedTransaction {
  date: string
  store: string
  price: number
}

export type EditingTransaction = Omit<ParsedTransaction, 'price'> & {
  price: number | ''
}

export interface CsvPreset {
  id?: string
  user_id?: string
  name: string
  /** source_header: このルールで読み込んだCSVの見出し行。同じ見出しのCSVでこのルールを自動で選ぶ */
  mapping: (CsvMapping & { source_header?: string }) | LegacyCsvMapping
  icon?: string
  last_used_at?: string | null
  created_at?: string
}

export interface CsvAnalysisFormProps {
  csvText: string
  presets: CsvPreset[]
  selectedPresetId: string
  /** 見出し行が一致して自動で選んだ明細の形式 */
  matchedPresetId: string
  onSelectPreset: (id: string) => void
  isAnalyzing: boolean
  onAnalyze: () => void
  onReset: () => void
}

export interface CsvEditorTableProps {
  csvText: string
  parsedData: EditingTransaction[]
  /** すでに登録されていて、保存から外した明細 */
  registeredRows: EditingTransaction[]
  onIncludeRegistered: (index: number) => void
  onDataChange: (
    index: number,
    field: keyof ParsedTransaction,
    value: string | number
  ) => void
  onDeleteRow: (index: number) => void
  isSaving: boolean
  isWaiting: boolean
  waitTime: number
  progress: { current: number; total: number }
  onReset: () => void
  onSaveClick: () => void
}
