export type ReceiptTotalMode = 'manual' | 'ocr'

export function getReceiptTotal(mode: ReceiptTotalMode, itemsSum: number, amount: number): number {
  return mode === 'manual' ? itemsSum + amount : amount
}

export function getReceiptAdjustment(mode: ReceiptTotalMode, itemsSum: number, amount: number): number {
  const total = getReceiptTotal(mode, itemsSum, amount)
  return mode === 'manual' ? amount : total > 0 ? total - itemsSum : 0
}

export function updateReceiptTotal(mode: ReceiptTotalMode, itemsSum: number, total: number): number {
  return mode === 'manual' ? total - itemsSum : total
}

// 複数の税率の端数で1〜2円ずれることがあるので、その分は知らせない
const ROUNDING_TOLERANCE = 2

/** 読み取った品目と外税を足した額が、合計とずれている金額。知らせるほどでなければ 0 */
export function getUnexplainedDifference(total: number, itemsSum: number, taxAmount: number | undefined): number {
  if (taxAmount === undefined) return 0
  const difference = Math.abs(total - itemsSum - taxAmount)
  return difference > ROUNDING_TOLERANCE ? difference : 0
}
