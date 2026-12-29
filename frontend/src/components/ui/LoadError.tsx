import { CircleAlert } from 'lucide-react'
import React from 'react'
import { Button } from './Button'

/** データを取得できなかったときの表示。「データがない」と見分けられるようにし、その場で再試行できるようにする */
export const LoadError: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
  <div
    role="alert"
    className="flex flex-col items-center gap-4 rounded-[var(--rm-radius-panel)] border border-dashed border-[var(--rm-border)] bg-[var(--rm-surface-subtle)] px-4 py-16 text-center"
  >
    <CircleAlert aria-hidden="true" className="h-8 w-8 text-[var(--rm-danger)]" />
    <p className="text-sm font-semibold text-[var(--rm-text-secondary)]">データを取得できませんでした</p>
    <Button variant="secondary" onClick={onRetry}>
      再試行
    </Button>
  </div>
)
