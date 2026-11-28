/**
 * Detects a newer deployment for a page that stays alive in memory (an iOS
 * home-screen app resumes the same page instead of reloading it).
 *
 * The build writes `/version.json` with the same id that is compiled into the
 * bundle. When they differ, the page is reloaded only when the user is coming
 * back to the app and nothing is in progress; otherwise an update prompt is
 * shown so unsaved work is never thrown away.
 */

export const VERSION_URL = '/version.json'
const RELOAD_MARKER_KEY = 'app-update:reloaded-for'

export type UpdateTrigger = 'resume' | 'interval'
export type UpdateAction = 'none' | 'reload' | 'prompt'

export type UpdateDecisionInput = {
  currentBuildId: string
  serverBuildId: string | null
  trigger: UpdateTrigger
  isBusy: boolean
  /** Server build id this tab already reloaded for, if any. */
  reloadedFor: string | null
}

export const decideUpdateAction = ({
  currentBuildId,
  serverBuildId,
  trigger,
  isBusy,
  reloadedFor,
}: UpdateDecisionInput): UpdateAction => {
  if (!serverBuildId || serverBuildId === currentBuildId) return 'none'
  // A second reload for the same version means a stale cache answered; ask
  // instead of looping.
  if (reloadedFor === serverBuildId) return 'prompt'
  if (trigger === 'resume' && !isBusy) return 'reload'
  return 'prompt'
}

export const parseBuildId = (body: unknown): string | null => {
  if (!body || typeof body !== 'object') return null
  const buildId = (body as { buildId?: unknown }).buildId
  return typeof buildId === 'string' && buildId.length > 0 ? buildId : null
}

export const fetchServerBuildId = async (
  fetcher: typeof fetch = fetch
): Promise<string | null> => {
  try {
    const response = await fetcher(VERSION_URL, { cache: 'no-store' })
    if (!response.ok) return null
    return parseBuildId(await response.json())
  } catch {
    return null
  }
}

export const readReloadMarker = (storage: Storage): string | null => {
  try {
    return storage.getItem(RELOAD_MARKER_KEY)
  } catch {
    return null
  }
}

export const writeReloadMarker = (storage: Storage, buildId: string) => {
  try {
    storage.setItem(RELOAD_MARKER_KEY, buildId)
  } catch {
    // Private mode may reject storage; the prompt still prevents loops.
  }
}

/** True while the user is typing or a dialog is open. */
export const isUserInteracting = (doc: Document): boolean => {
  const active = doc.activeElement
  if (
    active instanceof HTMLElement &&
    (active.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName))
  ) {
    return true
  }
  return doc.querySelector('[role="dialog"], [aria-modal="true"]') !== null
}
