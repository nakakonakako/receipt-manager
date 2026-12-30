import React from 'react'
import { Toaster } from 'sonner'
import { useMediaQuery } from '@/hooks/useMediaQuery'

/**
 * 操作の結果を知らせる通知。どの画面でも右下の同じ高さに出す。
 * 下端の保存ボタンの帯や更新のお知らせ、スマホではタブバーにも重ならない分だけ上げる。
 */
export const AppToaster: React.FC = () => {
  const hasTabBar = !useMediaQuery('(min-width: 1024px)')
  const bottom = hasTabBar ? 'calc(8.5rem + env(safe-area-inset-bottom))' : '5.5rem'
  return <Toaster position="bottom-right" offset={{ bottom, right: 24 }} mobileOffset={{ bottom }} richColors />
}
