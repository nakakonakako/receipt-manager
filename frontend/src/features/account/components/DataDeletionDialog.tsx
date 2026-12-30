import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { supabase } from '@/lib/supabase'

type Target = 'data' | 'account'

interface TargetDefinition {
  rpc: string
  title: string
  description: string
  button: string
  confirmTitle: string
  confirmMessage: string
  done: string
}

const TARGETS: Record<Target, TargetDefinition> = {
  data: {
    rpc: 'delete_my_receipt_data',
    title: 'AI家計簿のデータ',
    description:
      'レシート、カード明細、保存した明細の形式、AIチャットの履歴を削除します。アカウントは残り、そのまま使えます。',
    button: 'データを削除する',
    confirmTitle: 'データをすべて削除しますか？',
    confirmMessage: 'AI家計簿に記録したデータがすべて消えます。元に戻せません。',
    done: 'データを削除しました',
  },
  account: {
    rpc: 'delete_my_account',
    title: 'アカウント',
    description:
      'アカウントと、記録したデータをすべて削除します。',
    button: 'アカウントを削除する',
    confirmTitle: 'アカウントを削除しますか？',
    confirmMessage: 'アカウントと、記録したデータがすべて消えます。元に戻せません。',
    done: 'アカウントを削除しました',
  },
}

interface DataDeletionDialogProps {
  onClose: () => void
  /** データの削除後。画面に残った古いデータを読み直す */
  onDataDeleted: () => void
  /** アカウントの削除後。この端末のログイン情報を消す */
  onAccountDeleted: () => void
}

export const DataDeletionDialog: React.FC<DataDeletionDialogProps> = ({
  onClose,
  onDataDeleted,
  onAccountDeleted,
}) => {
  const [target, setTarget] = useState<Target | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
  }, [])

  useEffect(() => {
    // 確認ダイアログを開いている間の Esc は、確認ダイアログだけを閉じる
    if (target) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [target, onClose])

  const deleteTarget = async () => {
    if (!target || isDeleting) return
    setIsDeleting(true)
    setHasFailed(false)
    const { error } = await supabase.rpc(TARGETS[target].rpc)
    setIsDeleting(false)
    if (error) {
      setHasFailed(true)
      return
    }
    toast.success(TARGETS[target].done)
    if (target === 'account') onAccountDeleted()
    else onDataDeleted()
  }

  return (
    <>
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--rm-scrim)] p-4"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="data-deletion-title"
          className="rm-pop max-h-full w-full max-w-md overflow-y-auto rounded-[var(--rm-radius-panel)] border border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] shadow-[var(--rm-shadow-popover)]"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center justify-between py-2 pl-6 pr-2">
            <h2 id="data-deletion-title" className="text-lg font-bold text-[var(--rm-text-primary)]">
              データの削除
            </h2>
            <button
              ref={closeRef}
              type="button"
              aria-label="閉じる"
              onClick={onClose}
              className="flex h-11 w-11 items-center justify-center rounded-md text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)]"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
          {(['data', 'account'] as const).map((key) => (
            <section key={key} className="border-t border-[var(--rm-border-subtle)] px-6 py-5">
              <h3 className="font-bold text-[var(--rm-text-primary)]">{TARGETS[key].title}</h3>
              <p className="mt-1 text-sm leading-6 text-[var(--rm-text-secondary)]">{TARGETS[key].description}</p>
              <Button
                variant="danger"
                className="mt-3 border border-[var(--rm-danger-border)]"
                onClick={() => {
                  setHasFailed(false)
                  setTarget(key)
                }}
              >
                {TARGETS[key].button}
              </Button>
            </section>
          ))}
        </div>
      </div>
      {target && (
        <ConfirmDialog
          isOpen
          title={TARGETS[target].confirmTitle}
          message={
            <>
              <p>{TARGETS[target].confirmMessage}</p>
              {target === 'account' && (
                <p className="mt-3">
                  別のアプリ「
                  <a
                    href="https://memo.avantgardechan.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-sm text-[var(--rm-primary)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
                  >
                    単価メモ
                  </a>
                  」（商品の単価を記録するアプリ）も使っている場合は、そちらのデータも消えます。
                </p>
              )}
              {hasFailed && (
                <p role="alert" className="mt-3 text-[var(--rm-danger)]">
                  削除できませんでした。時間をおいて、もう一度お試しください。
                </p>
              )}
            </>
          }
          confirmLabel={isDeleting ? '削除中...' : '削除する'}
          tone="danger"
          isBusy={isDeleting}
          onConfirm={() => void deleteTarget()}
          onCancel={() => setTarget(null)}
        />
      )}
    </>
  )
}
