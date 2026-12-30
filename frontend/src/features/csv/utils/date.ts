const formatPresetLastUsedDate = (
  lastUsedAt?: string | null
): string | null => {
  if (!lastUsedAt) return null

  const date = new Date(lastUsedAt)
  if (Number.isNaN(date.getTime())) return null

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}/${month}/${day}`
}

/** 今年使ったものは月日だけにする */
export const formatPresetLastUsedLabel = (lastUsedAt?: string | null): string => {
  const date = formatPresetLastUsedDate(lastUsedAt)
  if (!date) return '未使用'
  const thisYear = `${new Date().getFullYear()}/`
  return `${date.startsWith(thisYear) ? date.slice(thisYear.length) : date}に使用`
}
