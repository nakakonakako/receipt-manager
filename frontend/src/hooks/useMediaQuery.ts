import { useSyncExternalStore } from 'react'

/** CSSのメディアクエリに一致しているかを返し、画面幅が変わると再描画する */
export const useMediaQuery = (query: string): boolean =>
  useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false
  )
