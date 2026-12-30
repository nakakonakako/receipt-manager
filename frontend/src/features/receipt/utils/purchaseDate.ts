// 年を1つ以上読み違えると、ほぼ必ずこれより前か、今日より先になる
const OLD_DATE_DAYS = 300

const toIsoDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** 読み取った購入日が、年の読み違いを疑うほど離れているときの知らせ。問題なければ null */
export function getPurchaseDateNotice(purchaseDate: string, today: Date): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) return null
  if (purchaseDate > toIsoDate(today)) return '今日より先の日付です。年と日付を確認してください'
  const oldest = new Date(today.getFullYear(), today.getMonth(), today.getDate() - OLD_DATE_DAYS)
  return purchaseDate < toIsoDate(oldest) ? 'かなり前の日付です。年を確認してください' : null
}
