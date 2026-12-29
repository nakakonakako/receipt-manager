import React, { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/Button'

interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  message: React.ReactNode
  confirmLabel: string
  tone?: 'primary' | 'danger'
  /** 実行中。ボタンを押せなくし、閉じないようにする */
  isBusy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** window.confirm の代わりに使う確認ダイアログ。Esc と背景のクリックでキャンセルする */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel,
  tone = 'primary',
  isBusy = false,
  onConfirm,
  onCancel,
}) => {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return
    cancelRef.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isBusy) onCancel()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [isOpen, isBusy, onCancel])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[var(--rm-scrim)] p-4"
      onClick={isBusy ? undefined : onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="rm-pop w-full max-w-sm rounded-[var(--rm-radius-panel)] border border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] p-6 shadow-[var(--rm-shadow-popover)]"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-dialog-title" className="text-lg font-bold text-[var(--rm-text-primary)]">
          {title}
        </h2>
        <div className="mt-2 text-sm text-[var(--rm-text-secondary)]">{message}</div>
        <div className="mt-6 flex justify-end gap-3">
          <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={isBusy}>
            キャンセル
          </Button>
          <Button
            onClick={onConfirm}
            disabled={isBusy}
            className={
              tone === 'danger'
                ? '!bg-[var(--rm-danger)] hover:!bg-[var(--rm-danger-hover)] focus-visible:outline-[var(--rm-danger)]'
                : ''
            }
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
