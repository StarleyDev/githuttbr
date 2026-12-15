/** Coming back to the window re-reads the inbox at most this often: alt-tabbing is not a reason to ask again. */
export const INBOX_RETURN_GAP_MS = 30_000

/**
 * Wraps `run` so calls closer than `gapMs` to the last one that ran are dropped.
 * Coming back to a window fires both `focus` and `visibilitychange`.
 */
export function createGapGuard(run: () => void, gapMs: number, now: () => number = Date.now): () => void {
  let ranAt: number | null = null
  return () => {
    const at = now()
    if (ranAt !== null && at - ranAt < gapMs) return
    ranAt = at
    run()
  }
}

/** Calls `onReturn` when the window is focused or shown again. Returns the unsubscribe. */
export function subscribeWindowReturn(onReturn: () => void): () => void {
  const onVisible = (): void => {
    if (document.visibilityState === 'visible') onReturn()
  }
  window.addEventListener('focus', onReturn)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    window.removeEventListener('focus', onReturn)
    document.removeEventListener('visibilitychange', onVisible)
  }
}
