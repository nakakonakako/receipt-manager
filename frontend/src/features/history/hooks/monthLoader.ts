/** 月を順に読み込む。途中で画面が変わったら、残りは読み込まない */
export async function loadMonths(
  months: string[],
  ensure: (month: string) => Promise<void>,
  isActive: () => boolean
) {
  for (const month of months) {
    if (!isActive()) return
    await ensure(month)
  }
}
