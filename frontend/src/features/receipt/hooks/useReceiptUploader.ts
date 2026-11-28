import React, { useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { useApiConfig } from '@/hooks/useApiConfig'
import { useAuth } from '@/contexts/AuthContext'
import { type Receipt, type UploadTask } from '../types'
import { analyzeReceipt, saveTransaction } from '../api/receiptApi'
import {
  formatReceiptImagePreflightToast,
  validateReceiptImageSelection,
} from '../utils/receiptImageLimits'
import { classifyReceiptAnalysisError } from './receiptAnalysisError'
import { selectIdleTaskIds } from './receiptAnalysisQueue'
import {
  receiptUploaderStateCache,
  revokeReceiptUploaderPreviewUrls,
  type ReceiptUploaderEditingState,
  type ReceiptUploaderRequestContext,
  type ReceiptUploaderState,
} from './receiptUploaderStateCache'

export type ReviewNotice = {
  id: number
  tone: 'success' | 'error'
  text: string
}

const sameEditingState = (
  left: ReceiptUploaderEditingState,
  right: ReceiptUploaderEditingState
) => left?.taskId === right?.taskId && left?.resultIndex === right?.resultIndex

export const useReceiptUploader = () => {
  const { getHeaders } = useApiConfig()
  const { session } = useAuth()
  const ownerUserId = session?.user.id ?? null
  const snapshot = useSyncExternalStore(
    receiptUploaderStateCache.subscribe,
    receiptUploaderStateCache.getSnapshot,
    receiptUploaderStateCache.getSnapshot
  )
  const ownedSnapshot = snapshot.ownerUserId === ownerUserId ? snapshot : null
  const tasks = ownedSnapshot?.tasks ?? []
  const editingState = ownedSnapshot?.editingState ?? null
  const isCombineMode = ownedSnapshot?.isCombineMode ?? false
  const cameraFiles = ownedSnapshot?.cameraFiles ?? []
  const cameraDraftTaskId = ownedSnapshot?.cameraDraftTaskId ?? null
  const requestContext = ownerUserId
    ? receiptUploaderStateCache.getRequestContext(ownerUserId)
    : null

  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false)
  // Shown inside the review screen instead of a toast, which would cover its
  // header and tabs.
  const [reviewNotice, setReviewNotice] = useState<ReviewNotice | null>(null)

  const isReviewOpen = (context: ReceiptUploaderRequestContext | null) =>
    context !== null && getOwnedSnapshot(context)?.editingState != null

  /** Reports a review result where it will not cover the review screen. */
  const announceReviewResult = (
    tone: ReviewNotice['tone'],
    text: string,
    context: ReceiptUploaderRequestContext | null
  ) => {
    if (isReviewOpen(context)) {
      setReviewNotice((previous) => ({
        id: (previous?.id ?? 0) + 1,
        tone,
        text,
      }))
      return
    }
    setReviewNotice(null)
    if (tone === 'success') toast.success(text)
    else toast.error(text)
  }

  const updateCache = (
    context: ReceiptUploaderRequestContext | null,
    updater: (state: ReceiptUploaderState) => ReceiptUploaderState
  ) => (context ? receiptUploaderStateCache.update(context, updater) : false)

  const updateTasks = (
    updater: (previous: UploadTask[]) => UploadTask[],
    context = requestContext
  ) =>
    updateCache(context, (state) => ({
      ...state,
      tasks: updater(state.tasks),
    }))

  const setEditingStateWithCache = (
    next: ReceiptUploaderEditingState,
    context = requestContext
  ) => updateCache(context, (state) => ({ ...state, editingState: next }))


  const clearPendingCapture = (context = requestContext) =>
    updateCache(context, (state) => ({
      ...state,
      cameraFiles: [],
      cameraPreviewUrls: [],
    }))

  const setCameraDraftTaskIdWithCache = (
    next: string | null,
    context = requestContext
  ) => updateCache(context, (state) => ({ ...state, cameraDraftTaskId: next }))

  const getOwnedSnapshot = (context: ReceiptUploaderRequestContext) =>
    receiptUploaderStateCache.isCurrent(context)
      ? receiptUploaderStateCache.getSnapshot()
      : null

  const rejectInvalidReceiptFiles = async (
    files: File[],
    combineMode: boolean
  ): Promise<boolean> => {
    const result = await validateReceiptImageSelection(files, { combineMode })
    if (!result.ok) {
      toast.error(formatReceiptImagePreflightToast(result))
      return false
    }
    return true
  }

  const appendTasks = (newTasks: UploadTask[], context = requestContext) => {
    if (!updateTasks((previous) => [...previous, ...newTasks], context)) {
      revokeReceiptUploaderPreviewUrls(
        newTasks.flatMap((task) => task.previewUrls)
      )
    }
  }

  const processTask = async (
    taskId: string,
    context: ReceiptUploaderRequestContext | null = requestContext
  ) => {
    if (!context) return
    const startingState = getOwnedSnapshot(context)
    const startingTask = startingState?.tasks.find((task) => task.id === taskId)
    if (!startingTask || startingTask.status !== 'idle') return
    let analysisStartedAt: number | null = null
    const elapsed = () =>
      analysisStartedAt === null
        ? undefined
        : performance.now() - analysisStartedAt

    try {
      const headers = await getHeaders()
      if (!headers || !receiptUploaderStateCache.isCurrent(context)) return

      const currentTask = receiptUploaderStateCache
        .getSnapshot()
        .tasks.find((task) => task.id === taskId)
      if (
        !currentTask ||
        currentTask.status !== 'idle' ||
        currentTask.files !== startingTask.files
      ) {
        return
      }

      if (
        !updateTasks(
          (previous) =>
            previous.map((task) =>
              task.id === taskId ? { ...task, status: 'analyzing' } : task
            ),
          context
        )
      ) {
        return
      }

      const preflight = await validateReceiptImageSelection(
        startingTask.files,
        {
          combineMode: true,
        }
      )
      if (!preflight.ok) {
        toast.error(formatReceiptImagePreflightToast(preflight))
        updateTasks(
          (previous) =>
            previous.map((task) =>
              task.id === taskId
                ? { ...task, status: 'error', analysisDurationMs: elapsed() }
                : task
            ),
          context
        )
        return
      }

      analysisStartedAt = performance.now()
      const data = await analyzeReceipt(startingTask.files, headers)
      if (!receiptUploaderStateCache.isCurrent(context)) return
      const analysisDurationMs = performance.now() - analysisStartedAt

      if (!data || !data.receipts || data.receipts.length === 0) {
        alert(
          '画像からレシートを読み取れませんでした。別の画像でお試しください。'
        )
        updateTasks(
          (previous) =>
            previous.map((task) =>
              task.id === taskId
                ? { ...task, status: 'error', analysisDurationMs: elapsed() }
                : task
            ),
          context
        )
        return
      }

      const didUpdate = updateTasks(
        (previous) =>
          previous.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  status: 'success',
                  results: data.receipts,
                  analysisDurationMs,
                }
              : task
          ),
        context
      )
      if (didUpdate && !isReviewOpen(context)) {
        toast.success(`${data.receipts.length}枚のレシートを検出しました！`)
      }
    } catch (error) {
      if (!receiptUploaderStateCache.isCurrent(context)) return
      const failure = classifyReceiptAnalysisError(error)
      if (failure.kind === 'validation') {
        toast.error(failure.message)
        updateTasks(
          (previous) =>
            previous.map((task) =>
              task.id === taskId
                ? { ...task, status: 'error', analysisDurationMs: elapsed() }
                : task
            ),
          context
        )
        return
      }
      if (failure.kind === 'auth') {
        toast.error(
          '認証エラーが発生しました。ログイン状態を確認してください。'
        )
        window.location.reload()
        return
      }
      const didUpdate = updateTasks(
        (previous) =>
          previous.map((task) =>
            task.id === taskId
                ? { ...task, status: 'error', analysisDurationMs: elapsed() }
                : task
          ),
        context
      )
      if (didUpdate) {
        toast.error(
          failure.kind === 'rate_limit' || failure.kind === 'unavailable'
            ? failure.message
            : 'レシートの解析中にエラーが発生しました。もう一度お試しください。'
        )
      }
    }
  }

  const enqueueTasks = (
    taskIds: string[],
    context: ReceiptUploaderRequestContext | null = requestContext
  ) => {
    if (!context || taskIds.length === 0) return
    receiptUploaderStateCache.enqueueAnalysis(context, taskIds, (id, ctx) =>
      processTask(id, ctx)
    )
  }

  const createSingleFileTasks = (files: File[]): UploadTask[] =>
    files.map((file) => ({
      id: crypto.randomUUID(),
      files: [file],
      previewUrls: [URL.createObjectURL(file)],
      status: 'idle' as const,
      results: [],
    }))

  const combineCommittedCount =
    (cameraDraftTaskId
      ? tasks.find((task) => task.id === cameraDraftTaskId)?.files.length
      : 0) ?? 0
  const cameraCapturedCount = isCombineMode
    ? combineCommittedCount + cameraFiles.length
    : cameraFiles.length

  /**
   * Confirms the shot awaiting review. Outside combine mode the shot becomes
   * its own task and is queued for analysis at once; in combine mode it is
   * appended to the draft that is analysed when capturing finishes.
   */
  const commitPendingCapture = (context: ReceiptUploaderRequestContext) => {
    const current = getOwnedSnapshot(context)
    if (!current || current.cameraFiles.length === 0) return
    const files = current.cameraFiles
    // The preview shown while reviewing the shot moves into the task, in the
    // same update, so it is never revoked in between.
    const urls =
      current.cameraPreviewUrls.length === files.length
        ? current.cameraPreviewUrls
        : files.map((file) => URL.createObjectURL(file))
    let queuedTaskIds: string[] = []

    updateCache(context, (state) => {
      const cleared = { ...state, cameraFiles: [], cameraPreviewUrls: [] }
      if (state.isCombineMode) {
        const draftId = state.cameraDraftTaskId
        if (draftId && state.tasks.some((task) => task.id === draftId)) {
          return {
            ...cleared,
            tasks: state.tasks.map((task) =>
              task.id === draftId
                ? {
                    ...task,
                    files: [...task.files, ...files],
                    previewUrls: [...task.previewUrls, ...urls],
                  }
                : task
            ),
          }
        }
        const draftTask: UploadTask = {
          id: crypto.randomUUID(),
          files,
          previewUrls: urls,
          status: 'idle',
          results: [],
        }
        return {
          ...cleared,
          tasks: [...state.tasks, draftTask],
          cameraDraftTaskId: draftTask.id,
        }
      }

      const newTasks: UploadTask[] = files.map((file, index) => ({
        id: crypto.randomUUID(),
        files: [file],
        previewUrls: [urls[index]],
        status: 'idle',
        results: [],
      }))
      queuedTaskIds = newTasks.map((task) => task.id)
      return { ...cleared, tasks: [...state.tasks, ...newTasks] }
    })
    enqueueTasks(queuedTaskIds, context)
  }

  /** Sends the finished combine draft, if any, as one analysis task. */
  const finishCombineDraft = (context: ReceiptUploaderRequestContext) => {
    const current = getOwnedSnapshot(context)
    const draftTask = current?.cameraDraftTaskId
      ? current.tasks.find((task) => task.id === current.cameraDraftTaskId)
      : undefined
    setCameraDraftTaskIdWithCache(null, context)
    if (!draftTask) return
    enqueueTasks([draftTask.id], context)
    toast.success(
      `${draftTask.files.length}枚の画像を1件のレシートとして解析します`
    )
  }

  const setIsCombineMode = (next: boolean) => {
    if (!requestContext) return
    if (!next) {
      commitPendingCapture(requestContext)
      finishCombineDraft(requestContext)
    }
    updateCache(requestContext, (state) => ({ ...state, isCombineMode: next }))
  }

  /**
   * Validates a new shot and makes it the one awaiting review. A previous
   * unreviewed shot is confirmed first, which is how the in-page camera keeps
   * shooting without a dialog between shots.
   */
  const addCapturedFile = async (file: File): Promise<boolean> => {
    if (!requestContext) return false
    const context = requestContext
    const current = getOwnedSnapshot(context)
    if (!current) return false

    const draftFiles =
      current.isCombineMode && current.cameraDraftTaskId
        ? (current.tasks.find((task) => task.id === current.cameraDraftTaskId)
            ?.files ?? [])
        : []
    const filesToValidate = current.isCombineMode
      ? [...draftFiles, ...current.cameraFiles, file]
      : [file]
    if (
      !(await rejectInvalidReceiptFiles(filesToValidate, current.isCombineMode))
    ) {
      return false
    }
    if (!receiptUploaderStateCache.isCurrent(context)) return false

    commitPendingCapture(context)
    const previewUrl = URL.createObjectURL(file)
    const added = updateCache(context, (state) => ({
      ...state,
      cameraFiles: [file],
      cameraPreviewUrls: [previewUrl],
    }))
    if (!added) revokeReceiptUploaderPreviewUrls([previewUrl])
    return added
  }

  const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    void addCapturedFile(file).then((added) => {
      if (added) setIsCameraModalOpen(true)
    })
  }

  /** Throws away the shot awaiting review; nothing has been sent for it. */
  const handleRetakeCamera = () => {
    if (!requestContext) return
    clearPendingCapture(requestContext)
    setIsCameraModalOpen(false)
  }

  const handleContinueCamera = () => {
    if (!requestContext) return
    commitPendingCapture(requestContext)
    setIsCameraModalOpen(false)
  }

  const handleFinishCamera = () => {
    if (!requestContext) return
    commitPendingCapture(requestContext)
    if (getOwnedSnapshot(requestContext)?.isCombineMode) {
      finishCombineDraft(requestContext)
    }
    setIsCameraModalOpen(false)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (
      !requestContext ||
      !receiptUploaderStateCache.isCurrent(requestContext)
    ) {
      e.target.value = ''
      return
    }
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files)
      const current = getOwnedSnapshot(requestContext)
      if (!current) {
        e.target.value = ''
        return
      }

      void (async () => {
        if (
          !(await rejectInvalidReceiptFiles(newFiles, current.isCombineMode))
        ) {
          return
        }

        const newTasks = current.isCombineMode
          ? [
              {
                id: crypto.randomUUID(),
                files: newFiles,
                previewUrls: newFiles.map((file) => URL.createObjectURL(file)),
                status: 'idle' as const,
                results: [],
              },
            ]
          : createSingleFileTasks(newFiles)
        appendTasks(newTasks, requestContext)
        enqueueTasks(
          newTasks.map((task) => task.id),
          requestContext
        )
      })()

      e.target.value = ''
    }
  }

  /** Retries failed tasks and queues any idle task that is not a draft. */
  const handleRetryPending = () => {
    if (!requestContext) return
    const context = requestContext
    updateTasks(
      (previous) =>
        previous.map((task) =>
          task.status === 'error' ? { ...task, status: 'idle' } : task
        ),
      context
    )
    const current = getOwnedSnapshot(context)
    if (!current) return
    enqueueTasks(selectIdleTaskIds(current.tasks, current.cameraDraftTaskId), context)
  }

  const handleStartEdit = (taskId: string) => {
    setEditingStateWithCache({ taskId, resultIndex: 0 })
  }

  const getNextDetectedTask = (
    currentTaskId: string,
    context: ReceiptUploaderRequestContext
  ) => {
    const current = getOwnedSnapshot(context)
    const nextTask = current?.tasks.find(
      (task) =>
        task.id !== currentTaskId &&
        task.status === 'success' &&
        task.results.length > 0
    )

    if (!nextTask) return null
    return {
      taskId: nextTask.id,
      resultIndex: 0,
    }
  }

  const handleSaveCurrent = async (data: Receipt) => {
    if (!requestContext || !editingState) return
    const context = requestContext
    const startingEditingState = editingState
    const startingState = getOwnedSnapshot(context)
    const startingTask = startingState?.tasks.find(
      (task) => task.id === startingEditingState.taskId
    )
    if (!startingTask) return

    try {
      const headers = await getHeaders()
      if (!headers || !receiptUploaderStateCache.isCurrent(context)) return

      const currentBeforeSave = receiptUploaderStateCache.getSnapshot()
      const taskBeforeSave = currentBeforeSave.tasks.find(
        (task) => task.id === startingEditingState.taskId
      )
      if (
        !taskBeforeSave ||
        taskBeforeSave.files !== startingTask.files ||
        !sameEditingState(currentBeforeSave.editingState, startingEditingState)
      ) {
        return
      }

      await saveTransaction(data, headers)
      if (!receiptUploaderStateCache.isCurrent(context)) return

      const currentAfterSave = receiptUploaderStateCache.getSnapshot()
      const currentTask = currentAfterSave.tasks.find(
        (task) => task.id === startingEditingState.taskId
      )
      if (
        !currentTask ||
        !sameEditingState(currentAfterSave.editingState, startingEditingState)
      ) {
        return
      }

      const savedMessage = `${data.purchase_date} ${data.store_name} を保存しました`
      const { taskId, resultIndex } = startingEditingState
      if (resultIndex < currentTask.results.length - 1) {
        setEditingStateWithCache(
          { taskId, resultIndex: resultIndex + 1 },
          context
        )
      } else {
        const nextEditingState = getNextDetectedTask(taskId, context)
        updateTasks(
          (previous) => previous.filter((task) => task.id !== taskId),
          context
        )
        if (
          receiptUploaderStateCache.getSnapshot().cameraDraftTaskId === taskId
        ) {
          setCameraDraftTaskIdWithCache(null, context)
        }
        setEditingStateWithCache(nextEditingState, context)
      }
      announceReviewResult('success', savedMessage, context)
    } catch {
      if (
        !receiptUploaderStateCache.isCurrent(context) ||
        !sameEditingState(
          receiptUploaderStateCache.getSnapshot().editingState,
          startingEditingState
        )
      ) {
        return
      }
      announceReviewResult(
        'error',
        'レシートの保存中にエラーが発生しました。',
        context
      )
    }
  }

  const handleSkipCurrent = () => {
    if (!requestContext || !editingState) return
    const current = getOwnedSnapshot(requestContext)
    if (!current) return

    const { taskId, resultIndex } = editingState
    const currentTask = current.tasks.find((task) => task.id === taskId)
    if (!currentTask) return

    if (resultIndex < currentTask.results.length - 1) {
      setEditingStateWithCache({ taskId, resultIndex: resultIndex + 1 })
    } else {
      const nextEditingState = getNextDetectedTask(taskId, requestContext)
      updateTasks((previous) => previous.filter((task) => task.id !== taskId))
      if (
        receiptUploaderStateCache.getSnapshot().cameraDraftTaskId === taskId
      ) {
        setCameraDraftTaskIdWithCache(null)
      }
      setEditingStateWithCache(nextEditingState)
    }
    announceReviewResult(
      'success',
      'このレシートの登録をスキップしました',
      requestContext
    )
  }

  const handleDeleteTask = (taskId: string) => {
    if (!requestContext) return
    updateTasks((previous) => previous.filter((task) => task.id !== taskId))
    if (receiptUploaderStateCache.getSnapshot().cameraDraftTaskId === taskId) {
      setCameraDraftTaskIdWithCache(null)
    }
  }

  return {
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
    pendingCapturePreviewUrl: ownedSnapshot?.cameraPreviewUrls[0] ?? null,
    cameraCapturedCount,
    isCameraModalOpen,
    addCapturedFile,
    handleCameraCapture,
    handleRetakeCamera,
    handleContinueCamera,
    handleFinishCamera,
  }
}
