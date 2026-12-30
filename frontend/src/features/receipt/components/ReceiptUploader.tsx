import { Camera, Check, ChevronRight, CircleAlert, FolderOpen, LoaderCircle, X } from 'lucide-react'
import React, { useEffect, useEffectEvent, useImperativeHandle, useState } from 'react'
import { toast } from 'sonner'
import { InPageCamera } from './InPageCamera'
import { ReceiptViewer } from './ReceiptViewer'
import { ReceiptReviewWorkspace } from './ReceiptReviewWorkspace'
import { useReceiptUploader } from '../hooks/useReceiptUploader'
import { DropOverlay } from '@/components/DropOverlay'
import { useAuth } from '@/contexts/AuthContext'
import { SampleButton } from '@/demo/SampleButton'
import { createSampleReceiptFile } from '@/demo/sampleFiles'
import { useFileDrop } from '@/hooks/useFileDrop'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { isImageFile } from '@/lib/droppedFiles'

export interface ReceiptUploaderHandle {
  /** ドロップされた画像を、画像を選んだときと同じ流れで読み取る */
  dropFiles: (files: File[]) => void
}

interface ReceiptUploaderProps {
  ref?: React.Ref<ReceiptUploaderHandle>
  /** レシートの件数が変わったとき（登録画面のタブの件数と、カードの幅に使う） */
  onStatusChange?: (status: { pending: number; total: number }) => void
  onSaved?: () => void
}

export const ReceiptUploader: React.FC<ReceiptUploaderProps> = ({ ref, onStatusChange, onSaved }) => {
  const {
    tasks,
    editingState,
    reviewNotice,
    clearReviewNotice,
    isCombineMode,
    setIsCombineMode,
    cameraDraftTaskId,
    addSelectedFiles,
    handleFileChange,
    handleRetryPending,
    handleStartEdit,
    handleSaveCurrent,
    handleSkipCurrent,
    handleDeleteTask,
    clearJustRead,
    pendingCapturePreviewUrl,
    addCapturedFile,
    handleRetakeCamera,
    handleFinishCamera,
  } = useReceiptUploader(onSaved)
  const { isDemo } = useAuth()
  const dropFiles = (files: File[]) => {
    if (files.length > 0 && files.every(isImageFile)) void addSelectedFiles(files)
    else toast.error('レシートの画像だけをドロップしてください。')
  }
  useImperativeHandle(ref, () => ({ dropFiles }))
  // 作業中は、画像が並ぶ列に追加の画像をドロップできる（デモは見本だけなので受け付けない）
  const { dropState, dropHandlers } = useFileDrop(isDemo ? undefined : dropFiles)
  const dropOverlay = dropState && <DropOverlay state={dropState} label="ここに画像をドロップ" />

  // PCでは左に取り込み、右に確認画面を並べる。スマホは確認画面を全面に重ねる
  const isWide = useMediaQuery('(min-width: 1024px)')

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
    // スマホは一覧が隠れるので、戻ったときに「読み取りました」を出し直さない
    if (!isWide) clearJustRead(taskId)
    handleStartEdit(taskId)
  }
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

  // 撮影と画像選択の両方に効く。これから読み取る画像の扱いを決めるもので、設定の切り替えではないのでチェックボックスにする
  const combineOption = (
    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm text-[var(--rm-text-secondary)]">
      <input
        type="checkbox"
        className="h-[1.125rem] w-[1.125rem] shrink-0 cursor-pointer accent-[var(--rm-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
        checked={isCombineMode}
        onChange={() => setIsCombineMode(!isCombineMode)}
      />
      複数枚を1件にまとめる
    </label>
  )

  const imageInput = (
    <input type="file" multiple accept="image/*" onChange={handleFileChange} className="sr-only" />
  )

  const primaryButton =
    'flex items-center justify-center gap-2 rounded-md bg-[var(--rm-primary)] font-semibold text-white transition-colors hover:bg-[var(--rm-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)]'
  const secondaryButton =
    'flex cursor-pointer items-center justify-center gap-2 rounded-md border border-[var(--rm-border-field)] bg-[var(--rm-surface)] font-semibold text-[var(--rm-text-primary)] transition-colors hover:bg-[var(--rm-surface-subtle)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--rm-focus)]'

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

  // デモの読み取り結果はいつも同じなので、撮影や画像選択の代わりに見本を読み取る
  const sampleButton = (
    <SampleButton
      label="見本のレシートを読み取る"
      note="デモでは見本だけを読み取れます"
      createFile={createSampleReceiptFile}
      onFile={(file) => addSelectedFiles([file])}
    />
  )

  // まだレシートがないとき: 撮影と画像選択だけを並べる（登録画面の「レシート」の枠に入る）
  if (tasks.length === 0) {
    if (isDemo) return sampleButton
    return (
      <div className="space-y-2.5">
        <button type="button" onClick={() => setIsInPageCameraOpen(true)} className={`${primaryButton} min-h-14 w-full text-base`}>
          <Camera aria-hidden="true" className="h-5 w-5" />
          レシートを撮影
        </button>
        <label className={`${secondaryButton} min-h-12 w-full`}>
          <FolderOpen aria-hidden="true" className="h-5 w-5 text-[var(--rm-text-secondary)]" />
          画像を選ぶ
          {imageInput}
        </label>
        {combineOption}
        {shared}
      </div>
    )
  }

  const queue = (
    <div className="space-y-4">
      {isDemo ? (
        sampleButton
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setIsInPageCameraOpen(true)} className={`${primaryButton} min-h-11 text-sm`}>
              <Camera aria-hidden="true" className="h-4 w-4" />
              撮影
            </button>
            <label className={`${secondaryButton} min-h-11 text-sm`}>
              <FolderOpen aria-hidden="true" className="h-4 w-4 text-[var(--rm-text-secondary)]" />
              画像を選ぶ
              {imageInput}
            </label>
          </div>
          {combineOption}
        </>
      )}
      {(hasFailedTask || hasStrandedIdleTask) && (
        <div className="border-t border-[var(--rm-border-subtle)] pt-4">
          <button
            onClick={handleRetryPending}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[var(--rm-primary)] px-6 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[var(--rm-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {hasFailedTask ? '失敗した分を読み取り直す' : '読み取りを始める'}
          </button>
        </div>
      )}
      {/* 2列のタイル。タイルのどこを押しても、確認待ちなら確認画面、それ以外なら画像を開く */}
      <ul className="grid grid-cols-2 gap-2">
        {tasks.map((task) => {
          const isOpen = editingState?.taskId === task.id
          // 読み取りが済むまでは画像を薄くし、確認できるものだけをはっきり見せる
          const isWaiting = task.status === 'analyzing' || (task.status === 'idle' && task.id !== cameraDraftTaskId)
          const canDelete = task.status === 'idle' || task.status === 'error'
          const name =
            task.files.length > 1 ? `${task.files[0].name} ほか${task.files.length - 1}件` : task.files[0].name
          return (
            <li
              key={task.id}
              className={`group relative overflow-hidden rounded-lg border transition-colors ${
                isOpen
                  ? 'border-[var(--rm-primary)] bg-[var(--rm-primary-subtle)]'
                  : 'border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] hover:border-[var(--rm-primary-border)] hover:bg-[var(--rm-surface-subtle)]'
              }`}
            >
              <button
                type="button"
                onClick={() => (task.status === 'success' ? startReview(task.id) : openTaskImage(task.id, task.status))}
                aria-label={task.status === 'success' ? `${name}を確認する` : `${name}の画像を見る`}
                aria-current={isOpen ? 'true' : undefined}
                className="block w-full text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rm-focus)]"
              >
                <span
                  className={`relative block h-24 overflow-hidden ${
                    task.status === 'error' ? 'bg-[var(--rm-danger-subtle)]' : 'bg-[var(--rm-surface-muted)]'
                  }`}
                >
                  <img
                    src={task.previewUrls[0]}
                    alt=""
                    // 一覧の画像をつかんで落としても、同じ画像を読み取り直さないようにする
                    draggable={false}
                    className={`h-full w-full object-cover object-top transition-opacity ${isWaiting || task.status === 'error' ? 'opacity-30' : ''}`}
                  />
                  {task.status === 'analyzing' && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <LoaderCircle
                        aria-hidden="true"
                        className="h-8 w-8 animate-spin text-[var(--rm-primary)] motion-reduce:animate-none"
                      />
                    </span>
                  )}
                  {task.status === 'error' && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <CircleAlert aria-hidden="true" className="h-8 w-8 text-[var(--rm-danger)]" />
                    </span>
                  )}
                  {task.previewUrls.length > 1 && (
                    <span className="absolute bottom-1 left-1 rounded bg-[var(--rm-text-primary)]/80 px-1.5 text-xs leading-5 text-white rm-amount">
                      {task.previewUrls.length}枚
                    </span>
                  )}
                  {/* カメラを開いている間は見えないので、閉じてから出す */}
                  {task.isJustRead && !isInPageCameraOpen && (
                    <span
                      role="status"
                      onAnimationEnd={() => clearJustRead(task.id)}
                      className="rm-review-done absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-[var(--rm-success)]/90 text-sm font-bold text-white"
                    >
                      <Check aria-hidden="true" className="h-6 w-6" strokeWidth={3} />
                      {task.results.length > 1 ? `${task.results.length}件読み取りました` : '読み取りました'}
                    </span>
                  )}
                </span>
                <span className="block px-2 py-1.5">
                  <span className="block truncate text-xs font-semibold text-[var(--rm-text-primary)]">{name}</span>
                  <span className="mt-0.5 flex min-h-5 items-center gap-1 text-xs text-[var(--rm-text-muted)]">
                    {task.status === 'idle' && (task.id === cameraDraftTaskId ? '撮影中' : '読み取り待ち')}
                    {task.status === 'analyzing' && '読み取り中'}
                    {task.status === 'success' &&
                      (isOpen ? (
                        <span className="font-semibold leading-5 text-[var(--rm-primary)]">確認中</span>
                      ) : (
                        <span className="flex flex-1 items-center justify-between font-semibold leading-5 text-[var(--rm-text-primary)]">
                          {task.results.length > 1 ? `確認待ち・${task.results.length}件` : '確認待ち'}
                          <ChevronRight aria-hidden="true" className="h-4 w-4 text-[var(--rm-text-muted)]" />
                        </span>
                      ))}
                    {task.status === 'error' && (
                      <span className="font-semibold text-[var(--rm-danger)]">読み取れませんでした</span>
                    )}
                  </span>
                </span>
              </button>
              {canDelete && (
                <button
                  type="button"
                  onClick={() => handleDeleteTask(task.id)}
                  aria-label={`${name}を削除`}
                  className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-md bg-[var(--rm-surface)]/90 text-[var(--rm-text-secondary)] shadow-sm hover:text-[var(--rm-danger)] focus-visible:outline-2 focus-visible:outline-[var(--rm-focus)]"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )

  if (!isWide) {
    return (
      <>
        <div {...dropHandlers} className="relative flex-1 p-3 sm:p-5">
          {queue}
          {dropOverlay}
        </div>
        {shared}
      </>
    )
  }

  const isAnalyzing = tasks.some((t) => t.status === 'analyzing' || t.status === 'idle')
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      {/* 一覧を送っても案内が列全体に重なるよう、送る要素の外側で受け取る */}
      <div {...dropHandlers} className="relative flex min-h-0 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{queue}</div>
        {dropOverlay}
      </div>
      <div className="relative min-h-0 border-l border-[var(--rm-border-subtle)]">
        {review ?? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-[var(--rm-text-muted)]">
            {isAnalyzing ? (
              <>
                <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                読み取り中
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
