import { Camera, CircleAlert, FolderOpen, LoaderCircle, ReceiptText, X } from 'lucide-react'
import React, { useEffect, useEffectEvent, useState } from 'react'
import { InPageCamera } from './InPageCamera'
import { ReceiptViewer } from './ReceiptViewer'
import { ReceiptReviewWorkspace } from './ReceiptReviewWorkspace'
import { useReceiptUploader } from '../hooks/useReceiptUploader'
import { useMediaQuery } from '@/hooks/useMediaQuery'

interface ReceiptUploaderProps {
  /** レシートの件数が変わったとき（登録画面のタブの件数と、カードの幅に使う） */
  onStatusChange?: (status: { pending: number; total: number }) => void
}

export const ReceiptUploader: React.FC<ReceiptUploaderProps> = ({ onStatusChange }) => {
  const {
    tasks,
    editingState,
    reviewNotice,
    clearReviewNotice,
    isCombineMode,
    setIsCombineMode,
    cameraDraftTaskId,
    handleFileChange,
    handleRetryPending,
    handleStartEdit,
    handleSaveCurrent,
    handleSkipCurrent,
    handleDeleteTask,
    pendingCapturePreviewUrl,
    addCapturedFile,
    handleRetakeCamera,
    handleFinishCamera,
  } = useReceiptUploader()

  const [isInPageCameraOpen, setIsInPageCameraOpen] = useState(false)
  const [reviewInitialTab, setReviewInitialTab] = useState<'edit' | 'image'>('edit')
  // 解析前・失敗したレシートの画像だけを見るとき
  const [imagePreviewTaskId, setImagePreviewTaskId] = useState<string | null>(null)
  const imagePreviewTask = tasks.find((t) => t.id === imagePreviewTaskId)
  const openTaskImage = (taskId: string, status: string) => {
    if (status === 'success') {
      setReviewInitialTab('image')
      handleStartEdit(taskId)
    } else {
      setImagePreviewTaskId(taskId)
    }
  }
  const startReview = (taskId: string) => {
    setReviewInitialTab('edit')
    handleStartEdit(taskId)
  }
  // PCでは左に取り込み、右に確認画面を並べる。スマホは確認画面を全面に重ねる
  const isWide = useMediaQuery('(min-width: 1024px)')
  const hasFailedTask = tasks.some((task) => task.status === 'error')
  const hasStrandedIdleTask =
    !tasks.some((task) => task.status === 'analyzing') &&
    tasks.some((task) => task.status === 'idle' && task.id !== cameraDraftTaskId)

  const editingTask = editingState
    ? tasks.find((t) => t.id === editingState.taskId)
    : undefined
  const review =
    editingState && editingTask ? (
      <ReceiptReviewWorkspace
        key={`${editingState.taskId}-${editingState.resultIndex}`}
        task={editingTask}
        resultIndex={editingState.resultIndex}
        notice={reviewNotice}
        onSave={handleSaveCurrent}
        onCancel={handleSkipCurrent}
        variant={isWide ? 'inline' : 'modal'}
        initialTab={reviewInitialTab}
        onNoticeDone={clearReviewNotice}
      />
    ) : null

  const pendingCount = tasks.filter((t) => t.status === 'success').length
  const reportStatus = useEffectEvent((pending: number, total: number) => onStatusChange?.({ pending, total }))
  useEffect(() => reportStatus(pendingCount, tasks.length), [pendingCount, tasks.length])

  // PCでは、確認待ちのレシートがあれば右側に自動で開く（スマホは全面表示なので開かない）
  const firstPendingId = tasks.find((t) => t.status === 'success' && t.results.length > 0)?.id
  const openFirstPending = useEffectEvent((taskId: string) => startReview(taskId))
  useEffect(() => {
    if (isWide && !editingState && firstPendingId) openFirstPending(firstPendingId)
  }, [isWide, editingState, firstPendingId])

  if (review && !isWide) return review

  const combineToggle = (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[var(--rm-text-secondary)]">
      <span className="relative">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={isCombineMode}
          onChange={() => setIsCombineMode(!isCombineMode)}
        />
        <span
          className={`block h-6 w-10 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--rm-focus)] ${isCombineMode ? 'bg-[var(--rm-primary)]' : 'bg-[var(--rm-border)]'}`}
        />
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${isCombineMode ? 'translate-x-4' : ''}`}
        />
      </span>
      複数の画像を1枚のレシートにまとめる
    </label>
  )

  const imageInput = (
    <input type="file" multiple accept="image/*" onChange={handleFileChange} className="sr-only" />
  )

  const primaryButton =
    'flex items-center justify-center gap-2 rounded-xl bg-[var(--rm-primary)] font-semibold text-white shadow-sm transition-colors hover:bg-[var(--rm-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]'
  const secondaryButton =
    'flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--rm-border)] bg-[var(--rm-surface)] font-semibold text-[var(--rm-text-primary)] transition-colors hover:bg-[var(--rm-surface-subtle)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--rm-focus)]'

  const shared = (
    <>
      {imagePreviewTask && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--rm-scrim)] p-4"
          onClick={() => setImagePreviewTaskId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="レシート画像"
            className="relative flex h-[85dvh] w-full max-w-2xl flex-col"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.key === 'Escape' && setImagePreviewTaskId(null)}
          >
            <button
              type="button"
              onClick={() => setImagePreviewTaskId(null)}
              aria-label="画像を閉じる"
              autoFocus
              className="absolute -top-2 right-0 z-30 flex h-11 w-11 -translate-y-full items-center justify-center rounded-full bg-[var(--rm-surface)] text-[var(--rm-text-secondary)] shadow-[var(--rm-shadow-popover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
            <ReceiptViewer urls={imagePreviewTask.previewUrls} />
          </div>
        </div>
      )}

      {isInPageCameraOpen && (
        <InPageCamera
          isCombineMode={isCombineMode}
          pendingPreviewUrl={pendingCapturePreviewUrl}
          onCapture={addCapturedFile}
          onRetake={handleRetakeCamera}
          onFinish={() => {
            handleFinishCamera()
            setIsInPageCameraOpen(false)
          }}
        />
      )}
    </>
  )

  // まだレシートがないとき: 撮影と画像選択だけを中央に置く
  if (tasks.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm space-y-3">
          <ReceiptText aria-hidden="true" className="mx-auto mb-4 h-10 w-10 text-[var(--rm-text-muted)]" strokeWidth={1.5} />
          <button type="button" onClick={() => setIsInPageCameraOpen(true)} className={`${primaryButton} min-h-14 w-full text-base`}>
            <Camera aria-hidden="true" className="h-5 w-5" />
            カメラで撮影
          </button>
          <label className={`${secondaryButton} min-h-12 w-full`}>
            <FolderOpen aria-hidden="true" className="h-5 w-5 text-[var(--rm-text-secondary)]" />
            画像を選択
            {imageInput}
          </label>
          <div className="flex justify-center pt-1">{combineToggle}</div>
        </div>
        {shared}
      </div>
    )
  }

  const queue = (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setIsInPageCameraOpen(true)} className={`${primaryButton} min-h-11 text-sm`}>
          <Camera aria-hidden="true" className="h-4 w-4" />
          撮影
        </button>
        <label className={`${secondaryButton} min-h-11 text-sm`}>
          <FolderOpen aria-hidden="true" className="h-4 w-4 text-[var(--rm-text-secondary)]" />
          画像を選択
          {imageInput}
        </label>
      </div>
      {combineToggle}
      {(hasFailedTask || hasStrandedIdleTask) && (
        <div className="flex justify-center border-t border-[var(--rm-border-subtle)] pt-4 sm:justify-end">
          <button
            onClick={handleRetryPending}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[var(--rm-primary)] px-6 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[var(--rm-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {hasFailedTask ? '失敗した分を再解析' : '解析を開始'}
          </button>
        </div>
      )}
      <div className="divide-y divide-[var(--rm-border-subtle)]">
        {tasks.map((task) => (
          <div
            key={task.id}
            className={`flex min-w-0 flex-col gap-3 py-3 sm:flex-row sm:items-center sm:gap-0 ${
              editingState?.taskId === task.id
                ? '-mx-2 bg-[var(--rm-primary-subtle)] px-2'
                : ''
            }`}
          >
            <div className="flex items-center flex-1 min-w-0">
              <button
                type="button"
                onClick={() => openTaskImage(task.id, task.status)}
                aria-label="レシート画像を見る"
                className="relative mr-3 sm:mr-4 shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
              >
                <img
                  src={task.previewUrls[0]}
                  alt=""
                  className="h-14 w-14 rounded-lg border border-[var(--rm-border-subtle)] object-cover transition-opacity hover:opacity-80 sm:h-16 sm:w-16"
                />
                {task.previewUrls.length > 1 && (
                  <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--rm-surface)] bg-[var(--rm-primary)] text-xs font-semibold text-white shadow-sm">
                    {task.previewUrls.length}
                  </span>
                )}
              </button>

              <div className="flex-1 min-w-0 pr-2">
                <div className="truncate text-sm font-semibold text-[var(--rm-text-primary)]">
                  {task.files.length > 1
                    ? `${task.files[0].name} ほか ${task.files.length - 1}件`
                    : task.files[0].name}
                </div>

                <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--rm-text-muted)]">
                  {task.status === 'idle' && (task.id === cameraDraftTaskId ? '撮影中' : '解析待ち')}
                  {task.status === 'analyzing' && (
                    <>
                      <LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                      解析中
                    </>
                  )}
                  {task.status === 'success' &&
                    (task.results.length > 1 ? `確認待ち・${task.results.length}件` : '確認待ち')}
                  {task.status === 'error' && (
                    <span className="flex items-center gap-1 text-[var(--rm-danger)]">
                      <CircleAlert aria-hidden="true" className="h-3.5 w-3.5" />
                      読み取れませんでした
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 justify-end sm:ml-3">
              {(task.status === 'idle' || task.status === 'error') && (
                <button
                  onClick={() => handleDeleteTask(task.id)}
                  className="min-h-11 w-full rounded-md bg-[var(--rm-surface-muted)] px-4 py-2 text-center text-sm font-semibold text-[var(--rm-text-secondary)] transition-colors hover:bg-[var(--rm-danger-subtle)] hover:text-[var(--rm-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:w-auto"
                >
                  削除
                </button>
              )}

              {task.status === 'success' && !(isWide && editingState?.taskId === task.id) && (
                <button
                  onClick={() => startReview(task.id)}
                  className="flex min-h-11 w-full items-center justify-center gap-1 rounded-md bg-[var(--rm-primary)] px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--rm-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:w-auto"
                >
                  確認・登録
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  if (!isWide) {
    return (
      <div className="p-3 sm:p-5">
        {queue}
        {shared}
      </div>
    )
  }

  const isAnalyzing = tasks.some((t) => t.status === 'analyzing' || t.status === 'idle')
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div className="min-h-0 overflow-y-auto p-5">{queue}</div>
      <div className="relative min-h-0 border-l border-[var(--rm-border-subtle)]">
        {review ?? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-[var(--rm-text-muted)]">
            {isAnalyzing ? (
              <>
                <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                解析中
              </>
            ) : (
              '確認するレシートはありません'
            )}
          </div>
        )}
      </div>
      {shared}
    </div>
  )
}
