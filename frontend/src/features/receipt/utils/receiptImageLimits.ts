const MEBIBYTE = 1024 * 1024

export const MAX_RECEIPT_IMAGES_PER_REQUEST = 10
export const MAX_RECEIPT_IMAGE_BYTES = 10 * MEBIBYTE
export const MAX_RECEIPT_IMAGES_TOTAL_BYTES = 12 * MEBIBYTE

export const RECEIPT_IMAGE_COUNT_LIMIT_MESSAGE = '1回に送れる画像は10枚までです。'
export const RECEIPT_IMAGE_FILE_SIZE_LIMIT_MESSAGE = '画像が大きすぎます。'
export const RECEIPT_IMAGE_TOTAL_SIZE_LIMIT_MESSAGE = '画像の合計サイズが大きすぎます。'
export const RECEIPT_IMAGE_EMPTY_MESSAGE = '空の画像ファイルは選べません。'
export const RECEIPT_IMAGE_HEIF_MESSAGE = 'HEICの画像は使えません。'
export const RECEIPT_IMAGE_UNSUPPORTED_MESSAGE = 'この形式の画像は使えません。'

const HEIF_REMEDY = 'JPEGかPNGに変換してください。'
const SUPPORTED_FORMAT_REMEDY = 'JPEG・PNG・WebPの画像を選んでください。'

/** message で何が起きたか、remedy で次に何をするかを伝える（つなげて表示する） */
export type ReceiptImagePreflightFailure = {
  ok: false
  message: string
  remedy: string
}

export type ReceiptImagePreflightSuccess = { ok: true }

export type ReceiptImagePreflightResult =
  | ReceiptImagePreflightSuccess
  | ReceiptImagePreflightFailure

export type ReceiptImageSelectionOptions = {
  /** When true, enforce count and aggregate limits for one combined /analyze request. */
  combineMode?: boolean
}

const HEIF_BRANDS = new Set([
  'heic',
  'heix',
  'heim',
  'heis',
  'hevc',
  'hevx',
  'mif1',
  'msf1',
  'avis',
  'ncdi',
])

export type ReceiptImageSignature =
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'gif'
  | 'unknown'

export function classifyReceiptImageSignatureFromBytes(
  head: Uint8Array
): ReceiptImageSignature {
  if (
    head.length >= 3 &&
    head[0] === 0xff &&
    head[1] === 0xd8 &&
    head[2] === 0xff
  ) {
    return 'jpeg'
  }
  if (
    head.length >= 8 &&
    head[0] === 0x89 &&
    head[1] === 0x50 &&
    head[2] === 0x4e &&
    head[3] === 0x47 &&
    head[4] === 0x0d &&
    head[5] === 0x0a &&
    head[6] === 0x1a &&
    head[7] === 0x0a
  ) {
    return 'png'
  }
  if (
    head.length >= 12 &&
    head[0] === 0x52 &&
    head[1] === 0x49 &&
    head[2] === 0x46 &&
    head[3] === 0x46 &&
    head[8] === 0x57 &&
    head[9] === 0x45 &&
    head[10] === 0x42 &&
    head[11] === 0x50
  ) {
    return 'webp'
  }
  if (
    head.length >= 6 &&
    head[0] === 0x47 &&
    head[1] === 0x49 &&
    head[2] === 0x46 &&
    head[3] === 0x38 &&
    (head[4] === 0x37 || head[4] === 0x39) &&
    head[5] === 0x61
  ) {
    return 'gif'
  }
  return 'unknown'
}

export function isHeifContainerFromBytes(head: Uint8Array): boolean {
  if (head.length < 12) return false
  if (head[4] !== 0x66 || head[5] !== 0x74 || head[6] !== 0x79 || head[7] !== 0x70) {
    return false
  }
  const limit = Math.min(head.length, 64)
  for (let offset = 8; offset + 4 <= limit; offset += 4) {
    const brand = String.fromCharCode(
      head[offset],
      head[offset + 1],
      head[offset + 2],
      head[offset + 3]
    )
    if (HEIF_BRANDS.has(brand)) return true
  }
  return false
}

export async function readFileHead(file: File, length = 64): Promise<Uint8Array> {
  const slice = file.slice(0, length)
  return new Uint8Array(await slice.arrayBuffer())
}

function validateSingleReceiptFile(file: File): ReceiptImagePreflightResult {
  if (file.size === 0) {
    return {
      ok: false,
      message: RECEIPT_IMAGE_EMPTY_MESSAGE,
      remedy: '別の画像を選んでください。',
    }
  }
  if (file.size > MAX_RECEIPT_IMAGE_BYTES) {
    return {
      ok: false,
      message: RECEIPT_IMAGE_FILE_SIZE_LIMIT_MESSAGE,
      remedy: '1枚10MiB以下の画像を選んでください。',
    }
  }
  const claimedType = file.type.toLowerCase()
  if (claimedType === 'image/heic' || claimedType === 'image/heif') {
    return {
      ok: false,
      message: RECEIPT_IMAGE_HEIF_MESSAGE,
      remedy: HEIF_REMEDY,
    }
  }
  return { ok: true }
}

export function validateReceiptImageSelectionSync(
  files: File[],
  options: ReceiptImageSelectionOptions = {}
): ReceiptImagePreflightResult {
  const combineMode = options.combineMode ?? false

  if (files.length === 0) {
    return {
      ok: false,
      message: RECEIPT_IMAGE_EMPTY_MESSAGE,
      remedy: SUPPORTED_FORMAT_REMEDY,
    }
  }

  if (combineMode) {
    if (files.length > MAX_RECEIPT_IMAGES_PER_REQUEST) {
      return {
        ok: false,
        message: RECEIPT_IMAGE_COUNT_LIMIT_MESSAGE,
        remedy: '枚数を減らしてください。',
      }
    }

    let totalBytes = 0
    for (const file of files) {
      const perFile = validateSingleReceiptFile(file)
      if (!perFile.ok) return perFile
      totalBytes += file.size
      if (totalBytes > MAX_RECEIPT_IMAGES_TOTAL_BYTES) {
        return {
          ok: false,
          message: RECEIPT_IMAGE_TOTAL_SIZE_LIMIT_MESSAGE,
          remedy: '枚数を減らすか、合計12MiB以下にしてください。',
        }
      }
    }
    return { ok: true }
  }

  for (const file of files) {
    const perFile = validateSingleReceiptFile(file)
    if (!perFile.ok) return perFile
  }
  return { ok: true }
}

export async function validateReceiptImageSelection(
  files: File[],
  options: ReceiptImageSelectionOptions = {}
): Promise<ReceiptImagePreflightResult> {
  const syncResult = validateReceiptImageSelectionSync(files, options)
  if (!syncResult.ok) return syncResult

  for (const file of files) {
    const head = await readFileHead(file)
    if (isHeifContainerFromBytes(head)) {
      return {
        ok: false,
        message: RECEIPT_IMAGE_HEIF_MESSAGE,
        remedy: HEIF_REMEDY,
      }
    }
    const signature = classifyReceiptImageSignatureFromBytes(head)
    if (signature === 'gif' || signature === 'unknown') {
      return {
        ok: false,
        message: RECEIPT_IMAGE_UNSUPPORTED_MESSAGE,
        remedy: SUPPORTED_FORMAT_REMEDY,
      }
    }
  }

  return { ok: true }
}

export function formatReceiptImagePreflightToast(
  failure: ReceiptImagePreflightFailure
): string {
  return `${failure.message}${failure.remedy}`
}
