import type { HistoryCsvTransaction, HistoryReceipt } from '../../history/types/index.ts'

/** 利用日がレシートの日付とずれていても、同じ買い物とみなす日数 */
const MAX_DAYS_APART = 3

const dayOf = (date: string) => Date.parse(date.slice(0, 10)) / 86_400_000

/**
 * 金額が同じで日付が近いカードのレシートと明細を同じ買い物とみなし、組にできなかったものだけを返す。
 * 店名は、明細とレシートで書き方が違うことが多いので使わない。
 */
export const withoutMatched = (receipts: HistoryReceipt[], statements: HistoryCsvTransaction[]) => {
  const byPrice = new Map<number, HistoryCsvTransaction[]>()
  statements.forEach((row) => {
    const rows = byPrice.get(row.price)
    if (rows) rows.push(row)
    else byPrice.set(row.price, [row])
  })

  const matched = new Set<HistoryCsvTransaction>()
  let rest = receipts
  // 日付の近い組から決める。1件の明細は1枚のレシートにだけ使う
  for (let daysApart = 0; daysApart <= MAX_DAYS_APART; daysApart += 1) {
    rest = rest.filter((receipt) => {
      const day = dayOf(receipt.date)
      const found = byPrice
        .get(receipt.total_amount)
        ?.find((row) => !matched.has(row) && Math.abs(dayOf(row.date) - day) === daysApart)
      if (found) matched.add(found)
      return !found
    })
  }
  return { receipts: rest, statements: statements.filter((row) => !matched.has(row)) }
}
