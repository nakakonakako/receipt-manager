import { flushSync } from 'react-dom'

let latest: ViewTransition | null = null

/**
 * 画面の切り替えを、変わる前後の位置をつなぐ動きで見せる。動かす要素と動き方は index.css の
 * `html[data-motion='<name>']` で決める。対応していないブラウザと「動きを減らす」設定ではすぐに切り替える。
 * onUpdated は切り替えた直後（動き出す前）に呼ぶ。切り替え後の位置を測って動きに渡すときに使う。
 */
export const runViewTransition = (name: string, update: () => void, onUpdated?: () => void) => {
  if (
    typeof document.startViewTransition !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    update()
    return
  }
  const root = document.documentElement
  root.dataset.motion = name
  const transition = document.startViewTransition(() => {
    flushSync(update)
    onUpdated?.()
  })
  latest = transition
  const clear = () => {
    // 続けて押されたときは、あとの動きが終わるまで残す
    if (latest === transition) delete root.dataset.motion
  }
  // 続けて押されると前の動きは打ち切られ、ready が失敗する。切り替え自体は済んでいるので無視する
  transition.ready.catch(() => {})
  transition.finished.then(clear, clear)
}
