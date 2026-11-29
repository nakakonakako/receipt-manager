// サーバーの AI 利用制限の文言（backend/app/services/ai_quota_guard.py と同じ）
const KNOWN_LIMIT_DETAILS = new Set([
  '本日のAI利用回数の上限に達しました。明日再度お試しください。',
  'ほかのAI処理が実行中です。時間をおいて再度お試しください。',
])

export const CSV_MAPPING_REJECTED_MESSAGE =
  'CSVの内容または列マッピングを確認してください。20,000行以内のCSVを使用し、プリセットが合わない場合はAIで列を判定してください。'
export const CSV_AI_RATE_LIMIT_MESSAGE =
  'AIの利用が一時的に制限されています。時間をおいてもう一度お試しください。保存済みの抽出ルールを選ぶとAIを使わずに読み込めます。'
export const CSV_AI_UNAVAILABLE_MESSAGE =
  '現在AI機能を利用できません。時間をおいて再度お試しください。保存済みの抽出ルールを選ぶとAIを使わずに読み込めます。'
export const CSV_ANALYSIS_FAILED_MESSAGE =
  'CSVの解析に失敗しました。時間をおいて再度お試しください。'

/** CSV解析の失敗を、次に何をすればよいかが分かる文言にする（413 は呼び出し側で扱う） */
export const csvAnalysisErrorMessage = (
  status: number | undefined,
  detail: unknown
): string => {
  if (status === 422) return CSV_MAPPING_REJECTED_MESSAGE
  if (status === 429) {
    return typeof detail === 'string' && KNOWN_LIMIT_DETAILS.has(detail)
      ? detail
      : CSV_AI_RATE_LIMIT_MESSAGE
  }
  if (status === 503) return CSV_AI_UNAVAILABLE_MESSAGE
  return CSV_ANALYSIS_FAILED_MESSAGE
}
