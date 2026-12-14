import { useCallback, useRef, useState } from 'react'

/**
 * Which of a component's background actions are still running, by key — so a
 * refresh button can spin while its request is out and ignore a second click.
 * A refresh that changes nothing on screen otherwise looks like it did nothing.
 */
export function usePendingKeys(): {
  isPending: (key: string) => boolean
  trackPending: (key: string, work: () => Promise<unknown>) => void
} {
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  // The truth for "already running": state updates are batched, a ref is not,
  // so a double click cannot start the request twice.
  const running = useRef(new Set<string>())

  const isPending = useCallback((key: string) => pending.has(key), [pending])

  const trackPending = useCallback((key: string, work: () => Promise<unknown>) => {
    if (running.current.has(key)) return
    running.current.add(key)
    setPending(new Set(running.current))
    void work()
      .catch(() => {})
      .finally(() => {
        running.current.delete(key)
        setPending(new Set(running.current))
      })
  }, [])

  return { isPending, trackPending }
}
