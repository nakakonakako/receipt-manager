import React from 'react'
import { Toaster } from 'sonner'
import { useMediaQuery } from '@/hooks/useMediaQuery'

/**
 * 操作の結果を知らせる通知。
 * PCは画面の右上に月の選択などがあるので下の中央に出し、下端の保存ボタンの帯と更新のお知らせも避ける。
 * スマホは下に主な操作とタブバーがあるので、上のヘッダーに重ねる。
 */
export const AppToaster: React.FC = () => {
  const isWide = useMediaQuery('(min-width: 1024px)')
  return <Toaster position={isWide ? 'bottom-center' : 'top-center'} offset={isWide ? { bottom: 88 } : undefined} richColors />
}
