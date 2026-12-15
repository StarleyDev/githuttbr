/**
 * How many times something was marked as read. Focusing the window by clicking
 * a row starts a read and marks the row at once: the read's answer may predate
 * the mark and would bring the row back as unread, so its reader drops it.
 */
let marks = 0

/** Runs a mark-as-read call. Counted on both sides: a read started while it runs is suspect too. */
export async function trackInboxMark(mark: () => Promise<unknown>): Promise<void> {
  marks++
  try {
    await mark()
  } finally {
    marks++
  }
}

/** Call when a read starts; the returned check says whether its answer still holds. */
export function startInboxRead(): () => boolean {
  const startedAt = marks
  return () => marks === startedAt
}
