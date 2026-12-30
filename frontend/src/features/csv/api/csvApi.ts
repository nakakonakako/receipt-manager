import { invalidateTransactions } from '@/features/history/api/transactionCache'
import { apiClient } from '@/lib/apiClient'
import {
  type CsvMapping,
  type LegacyCsvMapping,
  type ParsedTransaction,
} from '../types'

interface CsvParseResponse {
  transactions: ParsedTransaction[]
  mapping: CsvMapping
}

export const analyzeCsv = async (
  csvText: string,
  mapping: CsvMapping | LegacyCsvMapping | undefined,
  headers: Record<string, string>
): Promise<CsvParseResponse> => {
  const response = await apiClient.post<CsvParseResponse>(
    '/analyze_csv',
    {
      csv_text: csvText,
      mapping,
    },
    { headers }
  )

  return response.data
}

export const saveCsv = async (
  transactions: ParsedTransaction[],
  headers: Record<string, string>
) => {
  try {
    const response = await apiClient.post('/save_csv', { transactions }, { headers })
    return response.data
  } finally {
    // 応答が届かなくても、保存は済んでいることがある
    invalidateTransactions()
  }
}
