import { Camera, FolderOpen } from 'lucide-react'
import React, { useState } from 'react'
import { InPageCamera } from './InPageCamera'
import { ManualRegister } from './ManualRegister'
import { ReceiptReviewWorkspace } from './ReceiptReviewWorkspace'
import { useReceiptUploader } from '../hooks/useReceiptUploader'
import { useMediaQuery } from '@/hooks/useMediaQuery'

export const ReceiptUploader: React.FC = () => {
  const {
    tasks,
    editingState,
    reviewNotice,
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
      />
    ) : null

  if (review && !isWide) return review

  return (
    <div
      className={
        isWide
          ? 'grid h-[calc(100dvh-10.5rem)] min-h-[560px] grid-cols-[minmax(0,24rem)_minmax(0,1fr)] gap-6'
          : ''
      }
    >
    <div
      className={
        isWide
          ? '-mx-1.5 min-h-0 space-y-6 overflow-y-auto px-1.5 py-1.5 -my-1.5'
          : 'mx-auto max-w-2xl space-y-6 p-1 sm:p-2'
      }
    >
      <h2 className="text-center lg:text-left text-xl font-bold tracking-tight text-[var(--rm-text-primary)] sm:text-2xl">
        レシート一括登録
      </h2>

      <div className="flex items-center gap-3 rounded-lg border border-[var(--rm-border-subtle)] bg-[var(--rm-surface-subtle)] p-3">
        <label className="flex min-h-11 cursor-pointer items-center">
          <div className="relative">
            <input
              type="checkbox"
              className="peer sr-only"
              checked={isCombineMode}
              onChange={() => setIsCombineMode(!isCombineMode)}
            />
            <div
              className={`block h-7 w-12 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--rm-focus)] ${isCombineMode ? 'bg-[var(--rm-primary)]' : 'bg-[var(--rm-border)]'}`}
            ></div>
            <div
              className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${isCombineMode ? 'translate-x-5' : ''}`}
            ></div>
          </div>
          <div className="ml-3 text-sm font-semibold text-[var(--rm-text-secondary)]">
            複数画像を1枚のレシートとして結合する
          </div>
        </label>
      </div>

      <div className="flex flex-col sm:flex-row lg:flex-col gap-4">
        <button
          onClick={() => setIsInPageCameraOpen(true)}
          className={`flex min-h-36 lg:min-h-28 flex-1 flex-col items-center justify-center gap-2 rounded-xl border p-5 text-center text-[var(--rm-primary)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] ${isCombineMode ? 'border-[var(--rm-primary)] bg-[var(--rm-primary-subtle)] hover:bg-[var(--rm-primary-subtle)]' : 'border-[var(--rm-border)] bg-[var(--rm-surface)] hover:bg-[var(--rm-surface-subtle)]'}`}
        >
          <Camera aria-hidden="true" className="h-9 w-9" strokeWidth={1.75} />
          <span className="font-semibold text-[var(--rm-text-primary)]">カメラで撮影</span>
          <span className="text-xs text-[var(--rm-text-muted)]">
            {isCombineMode ? '撮影を終えたら1件として解析' : '撮るたびに解析'}
          </span>
        </button>

        <label
          className={`flex min-h-36 lg:min-h-28 flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-5 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--rm-focus)] ${isCombineMode ? 'border-[var(--rm-primary)] bg-[var(--rm-primary-subtle)] hover:bg-[var(--rm-primary-subtle)]' : 'border-[var(--rm-border)] bg-[var(--rm-surface)] hover:bg-[var(--rm-surface-subtle)]'}`}
        >
          <FolderOpen aria-hidden="true" className="h-9 w-9 text-[var(--rm-text-secondary)]" strokeWidth={1.75} />
          <span className="font-semibold text-[var(--rm-text-primary)]">ファイルを選択</span>
          <span className="text-xs text-[var(--rm-text-muted)] text-center px-2">
            JPEG / PNG / WebP・10枚まで・合計12MiB
          </span>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      </div>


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
              <div className="relative mr-3 sm:mr-4 shrink-0">
                <img
                  src={task.previewUrls[0]}
                  alt="preview"
                  className="h-14 w-14 rounded-lg border border-[var(--rm-border-subtle)] object-cover sm:h-16 sm:w-16"
                />
                {task.previewUrls.length > 1 && (
                  <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--rm-surface)] bg-[var(--rm-primary)] text-xs font-semibold text-white shadow-sm">
                    {task.previewUrls.length}
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0 pr-2">
                <div className="truncate text-sm font-semibold text-[var(--rm-text-primary)]">
                  {task.files.length > 1
                    ? `${task.files[0].name} ほか ${task.files.length - 1}件`
                    : task.files[0].name}
                </div>

                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {task.status === 'idle' && (
                    <span className="inline-block whitespace-nowrap rounded-md bg-[var(--rm-surface-muted)] px-2 py-0.5 text-xs font-semibold text-[var(--rm-text-secondary)]">
                      {task.id === cameraDraftTaskId ? '撮影中' : '解析待ち'}
                    </span>
                  )}
                  {task.status === 'analyzing' && (
                    <span className="inline-block whitespace-nowrap rounded-md bg-[var(--rm-primary-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--rm-primary)]">
                      解析中...
                    </span>
                  )}
                  {task.status === 'success' && (
                    <span className="inline-block whitespace-nowrap rounded-md bg-[var(--rm-success-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--rm-success)]">
                      解析完了 ({task.results.length}枚検出)
                    </span>
                  )}
                  {task.status === 'error' && (
                    <span className="inline-block whitespace-nowrap rounded-md bg-[var(--rm-danger-subtle)] px-2 py-0.5 text-xs font-semibold text-[var(--rm-danger)]">
                      失敗
                    </span>
                  )}
                  {import.meta.env.DEV &&
                    task.analysisDurationMs !== undefined && (
                      <span className="inline-block whitespace-nowrap rounded-md bg-[var(--rm-surface-muted)] px-2 py-0.5 text-xs text-[var(--rm-text-muted)]">
                        {(task.analysisDurationMs / 1000).toFixed(1)}秒
                      </span>
                    )}
                </div>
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

              {task.status === 'success' && (
                <button
                  onClick={() => handleStartEdit(task.id)}
                  className="flex min-h-11 w-full items-center justify-center gap-1 rounded-md bg-[var(--rm-primary)] px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--rm-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rm-focus)] sm:w-auto"
                >
                  確認・登録
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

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
    </div>

      {isWide && (
        <div className="relative min-h-0">
          {/* 確認するレシートがないときは、右側で手動入力できるようにする */}
          {review ?? (
            <div className="flex h-full flex-col overflow-hidden rounded-[var(--rm-radius-panel)] border border-[var(--rm-border-subtle)] bg-[var(--rm-surface-subtle)]">
              <div className="shrink-0 border-b border-[var(--rm-border-subtle)] bg-[var(--rm-surface)] px-6 py-4">
                <h3 className="text-lg font-bold text-[var(--rm-text-primary)]">手動で入力</h3>
                <p className="mt-0.5 text-sm text-[var(--rm-text-muted)]">
                  撮影しないレシートは、ここで内容を入力して保存できます。撮影したレシートの「確認・登録」を押すと、ここに確認画面を表示します。
                </p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <ManualRegister showIntro={false} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
