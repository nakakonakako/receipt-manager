import { Check, ChevronLeft, Image, Pencil } from 'lucide-react'
import React, { useState } from 'react'
import { type Receipt, type ReceiptReviewWorkspaceProps } from '../types'
import { ReceiptEditor } from './ReceiptEditor'
import { ReceiptViewer } from './ReceiptViewer'
import { Button } from '@/components/ui/Button'

// 戻るボタンを続けて2回押しても、同じ位置の「保存する」まで押さないようにする時間
const RETURN_GUARD_MS = 400

export const ReceiptReviewWorkspace: React.FC<ReceiptReviewWorkspaceProps> = ({
  task,
  resultIndex,
  notice = null,
  onSave,
  onCancel,
  variant = 'modal',
  initialTab = 'edit',
  onNoticeDone,
}) => {
  const isInline = variant === 'inline'
  const [activeTab, setActiveTab] = useState<'edit' | 'image'>(initialTab)
  const [isJustReturned, setIsJustReturned] = useState(false)
  const returnToEdit = () => {
    setActiveTab('edit')
    setIsJustReturned(true)
    window.setTimeout(() => setIsJustReturned(false), RETURN_GUARD_MS)
  }

  const currentReceipt = task.results[resultIndex]
  const totalInTask = task.results.length

  if (!currentReceipt) return null

  const handleSave = async (data: Receipt) => {
    await onSave(data)
  }

  const handleCancel = () => {
    onCancel()
  }

  return (
    <div
      className={
        isInline
          ? 'relative flex h-full min-h-0 flex-col'
          : 'fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-center items-center p-0 sm:p-6'
      }
    >
      <div
        className={
          isInline
            ? 'relative flex h-full w-full flex-col overflow-hidden bg-[var(--rm-surface)]'
            : 'relative flex h-full w-full flex-col overflow-hidden bg-[var(--rm-surface-subtle)] shadow-2xl sm:h-[95vh] sm:max-w-[1400px] sm:rounded-xl'
        }
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 flex-1 flex-col pr-3">
            <span className="text-base font-bold text-[var(--rm-text-primary)] sm:text-lg">
              レシート確認・修正
            </span>
            {notice?.tone === 'error' ? (
              <span
                key={notice.id}
                role="alert"
                className="mt-0.5 line-clamp-2 text-xs font-semibold text-[var(--rm-danger)] sm:text-sm"
              >
                {notice.title}
              </span>
            ) : (
              <span className="mt-0.5 truncate text-xs text-[var(--rm-text-muted)] sm:text-sm">
                ファイル:{' '}
                {task.files.length > 1
                  ? `${task.files[0].name} ほか ${task.files.length - 1}件`
                  : task.files[0].name}
              </span>
            )}
          </div>
          {/* 1枚の画像に複数のレシートが写っていたときだけ、何件目かを出す。
              破棄は下の「登録しない」だけにする（×は画像を閉じるボタンと間違えて押しやすい） */}
          {totalInTask > 1 && (
            <span className="shrink-0 whitespace-nowrap text-sm text-[var(--rm-text-secondary)]">
              <span className="rm-amount font-bold text-[var(--rm-primary)]">{resultIndex + 1}件目</span>
              {' / '}全{totalInTask}件
            </span>
          )}
        </div>

        <div
          className={`flex shrink-0 border-b border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] ${isInline ? '' : 'lg:hidden'}`}
        >
          <button
            onClick={() => setActiveTab('edit')}
            aria-pressed={activeTab === 'edit'}
            className={`min-h-11 flex-1 border-b-2 py-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--rm-focus)] ${activeTab === 'edit' ? 'border-[var(--rm-primary)] bg-[var(--rm-primary-subtle)] text-[var(--rm-primary)]' : 'border-transparent text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-subtle)]'}`}
          >
            <span className="inline-flex items-center justify-center gap-1.5">
              <Pencil aria-hidden="true" className="h-4 w-4" />
              内容の確認・修正
            </span>
          </button>
          <button
            onClick={() => setActiveTab('image')}
            aria-pressed={activeTab === 'image'}
            className={`min-h-11 flex-1 border-b-2 py-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--rm-focus)] ${activeTab === 'image' ? 'border-[var(--rm-primary)] bg-[var(--rm-primary-subtle)] text-[var(--rm-primary)]' : 'border-transparent text-[var(--rm-text-secondary)] hover:bg-[var(--rm-surface-subtle)]'}`}
          >
            <span className="inline-flex items-center justify-center gap-1.5">
              <Image aria-hidden="true" className="h-4 w-4" />
              レシート画像
            </span>
          </button>
        </div>

        <div
          className={
            isInline
              ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
              : 'flex flex-col lg:flex-row flex-1 overflow-hidden p-0 sm:p-4 lg:p-6 gap-0 lg:gap-6'
          }
        >
          <div
            className={`${activeTab === 'image' ? 'flex' : 'hidden'} ${isInline ? 'p-4' : 'lg:flex lg:w-1/2'} w-full h-full flex-col`}
          >
            <div className="min-h-0 flex-1">
              <ReceiptViewer urls={task.previewUrls} />
            </div>
            {!isInline && (
              <div className="flex shrink-0 justify-end border-t border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] px-4 py-3 sm:px-6 lg:hidden">
                <Button variant="secondary" onClick={returnToEdit}>
                  <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                  内容の確認に戻る
                </Button>
              </div>
            )}
          </div>

          <div
            className={`${activeTab === 'edit' ? 'flex' : 'hidden'} ${isJustReturned ? 'pointer-events-none select-none' : ''} ${isInline ? '' : 'lg:flex lg:w-1/2 lg:p-0'} w-full h-full flex-col overflow-y-auto custom-scrollbar px-4 pt-4 sm:px-6 sm:pt-6`}
          >
            <ReceiptEditor
              key={`${task.id}-${resultIndex}`}
              initialData={currentReceipt}
              embedded
              onSave={handleSave}
              onCancel={handleCancel}
              cancelLabel="登録しない"
            />
          </div>
        </div>

        {/* 押したばかりの「保存する」のすぐ上に出す。次のレシートの操作は妨げない */}
        {notice && notice.tone !== 'error' && (
          <div
            key={notice.id}
            role="status"
            onAnimationEnd={onNoticeDone}
            className={`rm-review-done pointer-events-none absolute bottom-[4.75rem] right-4 z-10 flex items-center gap-2 rounded-lg px-4 py-2.5 text-base font-bold text-white shadow-[var(--rm-shadow-popover)] sm:right-6 ${
              notice.tone === 'success' ? 'bg-[var(--rm-success)]' : 'bg-[var(--rm-text-secondary)]'
            }`}
          >
            {notice.tone === 'success' && <Check aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={3} />}
            {notice.title}
          </div>
        )}
      </div>
    </div>
  )
}
