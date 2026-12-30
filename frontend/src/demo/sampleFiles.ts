import sampleReceiptUrl from './sample-receipt.webp'
import { createSampleCsv } from './sampleData'

export const createSampleReceiptFile = async (): Promise<File> => {
  const response = await fetch(sampleReceiptUrl)
  if (!response.ok) throw new Error('Failed to load the sample receipt')
  return new File([await response.blob()], '見本のレシート.webp', { type: 'image/webp' })
}

export const createSampleCsvFile = async (): Promise<File> =>
  new File([createSampleCsv(new Date())], '見本のカード明細.csv', { type: 'text/csv' })
