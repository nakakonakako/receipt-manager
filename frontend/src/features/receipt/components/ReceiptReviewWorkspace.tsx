import { Check, Image, Pencil, X } from 'lucide-react'
import React, { useState } from 'react'
import { type Receipt, type ReceiptReviewWorkspaceProps } from '../types'
import { ReceiptEditor } from './ReceiptEditor'
import { ReceiptViewer } from './ReceiptViewer'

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
      {notice?.tone === 'success' && (
        <div
          key={notice.id}
          role="status"
          onAnimationEnd={onNoticeDone}
          className="rm-review-done pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6"
        >
          <div className="flex max-w-xs flex-col items-center gap-2 rounded-2xl bg-[var(--rm-surface)] px-8 py-6 text-center shadow-[var(--rm-shadow-popover)]">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--rm-success)] text-white">
              <Check aria-hidden="true" className="h-8 w-8" strokeWidth={2.5} />
            </span>
            <span className="text-base font-bold text-[var(--rm-text-primary)]">
              {notice.title}
            </span>
            {notice.detail && (
              <span className="line-clamp-2 break-all text-sm text-[var(--rm-text-muted)]">
                {notice.detail}
              </span>
            )}
          </div>
        </div>
      )}
      <div
        className={
          isInline
            ? 'flex h-full w-full flex-col overflow-hidden bg-[var(--rm-surface)]'
            : 'flex h-full w-full flex-col overflow-hidden bg-[var(--rm-surface-subtle)] shadow-2xl sm:h-[95vh] sm:max-w-[1400px] sm:rounded-xl'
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
          <div className="flex shrink-0 items-center gap-4 sm:gap-6">
            {/* 1枚の画像に複数のレシートが写っていたときだけ、何件目かを出す */}
            {totalInTask > 1 && (
              <span className="whitespace-nowrap text-sm text-[var(--rm-text-secondary)]">
                <span className="rm-amount font-bold text-[var(--rm-primary)]">{resultIndex + 1}件目</span>
                {' / '}全{totalInTask}件
              </span>
            )}
            <button
              onClick={handleCancel}
              aria-label="このレシートを登録しない"
              title="登録しない"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--rm-surface-muted)] text-[var(--rm-text-secondary)] transition-colors hover:bg-[var(--rm-danger-subtle)] hover:text-[var(--rm-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
            >
              <X aria-hidden="true" className="h-6 w-6" />
            </button>
          </div>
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
            <ReceiptViewer urls={task.previewUrls} />
          </div>

          <div
            className={`${activeTab === 'edit' ? 'flex' : 'hidden'} ${isInline ? '' : 'lg:flex lg:w-1/2 lg:p-0'} w-full h-full flex-col overflow-y-auto custom-scrollbar px-4 pt-4 sm:px-6 sm:pt-6`}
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
      </div>
    </div>
  )
}
