import type { CsvMapping, CsvPreset, LegacyCsvMapping } from '../types/index.ts'

/** 抽出ルールに保存する、CSVの見出し行の形（BOM・前後の空白・引用符を除いて列をつなぐ） */
export function csvHeaderSignature(csvText: string): string {
  const firstLine = csvText.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] ?? ''
  return firstLine
    .split(',')
    .map((cell) => cell.trim().replace(/^"(.*)"$/, '$1').trim())
    .join(',')
}

const sourceHeaderOf = (mapping: CsvPreset['mapping']): string | undefined =>
  'source_header' in mapping && typeof mapping.source_header === 'string' ? mapping.source_header : undefined

/**
 * 見出し行がまったく同じ抽出ルールを返す（最近使ったものを優先）。
 * 見出しのないCSVや、見出しを覚えていないルールは推測で選ばない。
 */
export function findMatchingPreset(presets: CsvPreset[], csvText: string): CsvPreset | undefined {
  const signature = csvHeaderSignature(csvText)
  if (!signature.replace(/,/g, '')) return undefined
  return presets.find((preset) => {
    const header = sourceHeaderOf(preset.mapping)
    return header !== undefined && header === signature
  })
}

/** サーバーに送るときは、列の位置だけを渡す（見出しの記録は端末側の判定にだけ使う） */
export function toRequestMapping(
  mapping: CsvPreset['mapping'] | undefined
): CsvMapping | LegacyCsvMapping | undefined {
  if (!mapping) return undefined
  if ('date_col_index' in mapping) {
    return {
      has_header: mapping.has_header,
      date_col_index: mapping.date_col_index,
      store_col_index: mapping.store_col_index,
      price_col_index: mapping.price_col_index,
    }
  }
  return mapping
}

/** 見出しのある新しい形式のルールに、見出し行を覚えさせた mapping を返す（不要なら undefined） */
export function withSourceHeader(
  mapping: CsvPreset['mapping'],
  csvText: string
): CsvPreset['mapping'] | undefined {
  if (!('date_col_index' in mapping) || !mapping.has_header) return undefined
  const signature = csvHeaderSignature(csvText)
  if (!signature.replace(/,/g, '') || sourceHeaderOf(mapping) === signature) return undefined
  return { ...mapping, source_header: signature }
}
