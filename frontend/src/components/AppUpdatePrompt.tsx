import React, { useEffect, useRef, useState } from 'react'
import {
  decideUpdateAction,
  fetchServerBuildId,
  readReloadMarker,
  writeReloadMarker,
  type UpdateTrigger,
} from '@/lib/appUpdate'

const INTERVAL_MS = 15 * 60 * 1000

interface AppUpdatePromptProps {
  /** True while reloading would discard the user's in-progress work. */
  isBusy: () => boolean
}

export const AppUpdatePrompt: React.FC<AppUpdatePromptProps> = ({ isBusy }) => {
  const [isVisible, setIsVisible] = useState(false)
  const isBusyRef = useRef(isBusy)

  useEffect(() => {
    isBusyRef.current = isBusy
  }, [isBusy])

  useEffect(() => {
    if (import.meta.env.DEV) return
    let isChecking = false

    const check = async (trigger: UpdateTrigger) => {
      if (isChecking || document.visibilityState !== 'visible') return
      isChecking = true
      try {
        const serverBuildId = await fetchServerBuildId()
        const action = decideUpdateAction({
          currentBuildId: __APP_BUILD_ID__,
          serverBuildId,
          trigger,
          isBusy: isBusyRef.current(),
          reloadedFor: readReloadMarker(window.sessionStorage),
        })
        if (action === 'reload' && serverBuildId) {
          writeReloadMarker(window.sessionStorage, serverBuildId)
          window.location.reload()
        } else if (action === 'prompt') {
          setIsVisible(true)
        }
      } finally {
        isChecking = false
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void check('resume')
    }
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void check('resume')
    }

    void check('resume')
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('pageshow', handlePageShow)
    const timer = window.setInterval(() => void check('interval'), INTERVAL_MS)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('pageshow', handlePageShow)
      window.clearInterval(timer)
    }
  }, [])

  if (!isVisible) return null

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] lg:bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[60] mx-auto flex max-w-md items-center gap-3 rounded-xl bg-[var(--rm-text-primary)] px-4 py-3 text-sm text-white shadow-lg"
    >
      <span className="min-w-0 flex-1">新しいバージョンがあります</span>
      <button
        type="button"
        onClick={() => setIsVisible(false)}
        className="min-h-11 shrink-0 rounded-md px-3 font-semibold text-[var(--rm-text-muted)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        あとで
      </button>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="min-h-11 shrink-0 rounded-md bg-white px-4 font-semibold text-[var(--rm-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        更新
      </button>
    </div>
  )
}
