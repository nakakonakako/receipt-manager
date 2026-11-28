export type ReceiptAnalysisContext = {
  userId: string
  generation: number
}

export type ReceiptAnalysisRunTask = (
  taskId: string,
  context: ReceiptAnalysisContext
) => Promise<void>

export type ReceiptAnalysisQueue = {
  enqueue: (
    context: ReceiptAnalysisContext,
    taskIds: readonly string[],
    runTask: ReceiptAnalysisRunTask
  ) => void
  cancel: () => void
}

type ActiveRun = {
  context: ReceiptAnalysisContext
  token: symbol
  pending: string[]
  running: string | null
  runTask: ReceiptAnalysisRunTask
}

const sameContext = (
  left: ReceiptAnalysisContext,
  right: ReceiptAnalysisContext
) => left.userId === right.userId && left.generation === right.generation

export const selectIdleTaskIds = (
  tasks: readonly { id: string; status: string }[],
  excludedTaskId: string | null = null
): string[] =>
  tasks
    .filter((task) => task.status === 'idle' && task.id !== excludedTaskId)
    .map((task) => task.id)

/**
 * A single serial worker per owner. Tasks enqueued while it runs are appended
 * and analysed after the current one, so captures can keep arriving faster
 * than the analysis finishes without ever running two analyses at once.
 */
export const createReceiptAnalysisQueue = (
  isCurrent: (context: ReceiptAnalysisContext) => boolean
): ReceiptAnalysisQueue => {
  let activeRun: ActiveRun | null = null

  const drain = async (run: ActiveRun) => {
    try {
      while (activeRun?.token === run.token && isCurrent(run.context)) {
        const taskId = run.pending.shift()
        if (taskId === undefined) return
        run.running = taskId
        try {
          await run.runTask(taskId, run.context)
        } catch {
          // One task failure must not drop the remaining queue.
        } finally {
          run.running = null
        }
      }
    } finally {
      if (activeRun?.token === run.token) activeRun = null
    }
  }

  return {
    enqueue: (context, taskIds, runTask) => {
      if (taskIds.length === 0) return

      if (
        activeRun &&
        isCurrent(activeRun.context) &&
        sameContext(activeRun.context, context)
      ) {
        const run = activeRun
        for (const taskId of taskIds) {
          if (run.running !== taskId && !run.pending.includes(taskId)) {
            run.pending.push(taskId)
          }
        }
        return
      }

      const run: ActiveRun = {
        context,
        token: Symbol(),
        pending: [...new Set(taskIds)],
        running: null,
        runTask,
      }
      activeRun = run
      void drain(run)
    },
    cancel: () => {
      activeRun = null
    },
  }
}
