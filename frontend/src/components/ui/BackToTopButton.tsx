import { ArrowUp } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

const SHOW_AFTER_PX = 400

/**
 * 画面を下へ送ったときだけ右下に出る、一番上に戻るボタン。
 * スクロールする main の中で、縦に長い内容の最後に置く（sticky なので下部タブバーの上に出る）。
 */
export const BackToTopButton: React.FC = () => {
  const anchorRef = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const scroller = anchorRef.current?.closest('main')
    if (!scroller) return
    const update = () => setIsVisible(scroller.scrollTop > SHOW_AFTER_PX)
    update()
    scroller.addEventListener('scroll', update, { passive: true })
    return () => scroller.removeEventListener('scroll', update)
  }, [])

  const scrollToTop = () => {
    const reducesMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    anchorRef.current?.closest('main')?.scrollTo({ top: 0, behavior: reducesMotion ? 'auto' : 'smooth' })
  }

  return (
    // 出ている間は高さを持たせ、一番下まで送ったときに最後の行と重ならないようにする
    <div ref={anchorRef} className={`pointer-events-none sticky bottom-1 z-20 ${isVisible ? 'h-14' : 'h-0'}`}>
      {isVisible && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="一番上に戻る"
          className="rm-pop pointer-events-auto absolute bottom-0 right-1 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--rm-border)] bg-[var(--rm-surface)] text-[var(--rm-primary)] shadow-[var(--rm-shadow-popover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
        >
          <ArrowUp aria-hidden="true" className="h-5 w-5" />
        </button>
      )}
    </div>
  )
}
