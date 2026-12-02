import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, GitBranch, Search, X } from 'lucide-react'
import { useT, interp } from '../i18n'
import { useUIStore } from '../stores/ui'
import type { TabStatus } from '../lib/tabClose'
import { filterGroupEntries, getHiddenStripItems } from '../lib/groupTabs'

/** A tab of the strip as the overflow list shows it: read from the strip's own DOM. */
export interface StripEntry {
  key: string
  tabId: string
  /** Set for a repository inside a group. */
  repoPath?: string
  label: string
  /** The full name, when the tab shows a shortened one. */
  name: string
  status: TabStatus
}

/** One repository in a group's picker. */
export interface GroupPickerEntry {
  path: string
  label: string
  name: string
  branch: string
  ahead: number
  behind: number
  status: TabStatus
}

function StatusDot({ status }: { status: TabStatus }): React.JSX.Element | null {
  return status ? <span className={`tab-status tab-status-${status}`} /> : null
}

/**
 * "+N" after the strip: the tabs scrolled out of sight, which the strip's
 * hidden scrollbar gives no sign of. Recounted whenever the strip scrolls,
 * resizes or its tabs change; picking one brings it into view.
 */
export function StripOverflowButton({
  stripRef,
  statusOf,
  onPick
}: {
  stripRef: React.RefObject<HTMLDivElement | null>
  statusOf: (repoPath: string | undefined, tabId: string) => TabStatus
  onPick: (entry: StripEntry) => void
}): React.JSX.Element | null {
  const t = useT()
  const [hidden, setHidden] = useState<StripEntry[]>([])
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const statusRef = useRef(statusOf)
  statusRef.current = statusOf

  useEffect(() => {
    const strip = stripRef.current
    if (!strip) return
    let frame = 0
    const recount = (): void => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const view = strip.getBoundingClientRect()
        const items = [...strip.querySelectorAll<HTMLElement>('[data-strip-tab]')].map((el) => {
          const box = el.getBoundingClientRect()
          const tabId = el.dataset.stripTab ?? ''
          const repoPath = el.dataset.stripRepo || undefined
          const label = el.dataset.stripLabel || el.textContent?.trim() || ''
          return {
            key: `${tabId}\n${repoPath ?? ''}`,
            tabId,
            repoPath,
            label,
            name: el.dataset.stripName || label,
            status: statusRef.current(repoPath, tabId),
            left: box.left,
            right: box.right
          }
        })
        const next = getHiddenStripItems(items, view.left, view.right).map(({ left: _l, right: _r, ...rest }) => rest)
        setHidden((prev) =>
          prev.length === next.length && prev.every((p, i) => p.key === next[i].key && p.status === next[i].status)
            ? prev
            : next
        )
      })
    }
    recount()
    strip.addEventListener('scroll', recount, { passive: true })
    const ro = new ResizeObserver(recount)
    ro.observe(strip)
    const mo = new MutationObserver(recount)
    mo.observe(strip, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-strip-label'] })
    return () => {
      cancelAnimationFrame(frame)
      strip.removeEventListener('scroll', recount)
      ro.disconnect()
      mo.disconnect()
    }
  }, [stripRef])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      const target = e.target as Node
      if (popRef.current?.contains(target) || buttonRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (hidden.length === 0) return null
  const rect = buttonRef.current?.getBoundingClientRect()
  const shown = filterGroupEntries(hidden, query)

  return (
    <>
      <button
        ref={buttonRef}
        className={`tab-overflow${open ? ' open' : ''}`}
        title={interp(t('titlebar.hiddenTabs'), { n: hidden.length })}
        aria-label={interp(t('titlebar.hiddenTabs'), { n: hidden.length })}
        aria-expanded={open}
        onClick={() => {
          setQuery('')
          setOpen((v) => !v)
        }}
      >
        +{hidden.length}
        <ChevronDown size={12} />
      </button>
      {open &&
        rect &&
        createPortal(
          <div
            ref={popRef}
            className="tab-pop"
            style={{ top: rect.bottom + 6, right: Math.max(8, window.innerWidth - rect.right) }}
            role="dialog"
            aria-label={interp(t('titlebar.hiddenTabs'), { n: hidden.length })}
          >
            <label className="tab-pop-search">
              <Search size={13} aria-hidden="true" />
              <input
                autoFocus
                value={query}
                placeholder={t('titlebar.findTab')}
                aria-label={t('titlebar.findTab')}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div className="tab-pop-head">
              <span>{t('titlebar.outOfSight')}</span>
              <span>{hidden.length}</span>
            </div>
            <div className="tab-pop-list">
              {shown.map((entry) => (
                <button
                  key={entry.key}
                  className="tab-pop-row"
                  title={entry.name}
                  onClick={() => {
                    setOpen(false)
                    onPick(entry)
                  }}
                >
                  <span className="tab-pop-name">
                    {entry.label}
                    {entry.name !== entry.label && <small>{entry.name}</small>}
                  </span>
                  <StatusDot status={entry.status} />
                </button>
              ))}
              {shown.length === 0 && <p className="tab-pop-empty">{t('titlebar.noTabMatch')}</p>}
            </div>
          </div>,
          document.body
        )}
    </>
  )
}

/**
 * The repositories of one group, opened by resting the pointer on its chip:
 * each with its branch, how far it is ahead or behind, and whether it has
 * changes. Closes when the pointer leaves it, on Escape or on a click outside.
 */
export function GroupRepoPicker({
  anchor,
  groupName,
  summary,
  entries,
  activePath,
  onPick,
  onRemove,
  onClose,
  onPointerEnter,
  onPointerLeave
}: {
  anchor: DOMRect
  groupName: string
  /** The group's sync state in words — what the chip's tooltip says when there is no picker. */
  summary: string
  entries: GroupPickerEntry[]
  activePath: string | null
  onPick: (path: string) => void
  /** Takes a repository out of the group without opening it first. */
  onRemove: (path: string) => void
  onClose: () => void
  onPointerEnter: () => void
  onPointerLeave: () => void
}): React.JSX.Element {
  const t = useT()
  const [query, setQuery] = useState('')
  const popRef = useRef<HTMLDivElement>(null)
  const [left, setLeft] = useState(anchor.left)
  // The X asks before removing: while that dialog is up the picker stays, under its dimmed
  // backdrop, so a Cancel lands back on the picker instead of on a closed chip.
  const held = useUIStore((s) => s.modal !== null)

  // Kept inside the window: a group at the right end opens leftwards.
  useLayoutEffect(() => {
    const w = popRef.current?.offsetWidth ?? 0
    setLeft(Math.max(8, Math.min(anchor.left, window.innerWidth - w - 8)))
  }, [anchor.left])

  useEffect(() => {
    const onDown = (e: MouseEvent): void => {
      if (useUIStore.getState().modal) return
      const target = e.target as Element
      // The chip toggles the picker itself: closing here first would let its click reopen it.
      if (popRef.current?.contains(target) || target.closest?.('.tab-group-chip')) return
      onClose()
    }
    const onKey = (e: KeyboardEvent): void => {
      // Escape answers the dialog first; only the next one closes the picker.
      if (e.key === 'Escape' && !useUIStore.getState().modal) onClose()
    }
    // Capture, so these run before the dialog's own Escape and backdrop handlers: those close
    // it first, and a bubbling listener would then find no dialog and close the picker too.
    window.addEventListener('mousedown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('mousedown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [onClose])

  const shown = filterGroupEntries(entries, query)

  return createPortal(
    <div
      ref={popRef}
      className={`tab-pop group-picker${held ? ' held' : ''}`}
      style={{ top: anchor.bottom + 6, left }}
      role="dialog"
      aria-label={interp(t('titlebar.groupPicker'), { group: groupName })}
      onMouseEnter={onPointerEnter}
      onMouseLeave={onPointerLeave}
    >
      <label className="tab-pop-search">
        <Search size={13} aria-hidden="true" />
        <input
          value={query}
          placeholder={interp(t('titlebar.findInGroup'), { group: groupName })}
          aria-label={interp(t('titlebar.findInGroup'), { group: groupName })}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {summary && <p className="group-picker-summary">{summary}</p>}
      <div className="group-picker-grid">
        {shown.map((e) => (
          // The X sits beside the card, not in it: a button cannot hold another button.
          <div key={e.path} className="group-picker-cell">
            <button
              className={`group-picker-card${e.path === activePath ? ' current' : ''}`}
              title={e.name}
              onClick={() => onPick(e.path)}
            >
              <span className="group-picker-name">
                {e.label}
                <StatusDot status={e.status} />
              </span>
              {e.name !== e.label && <span className="group-picker-full">{e.name}</span>}
              <span className="group-picker-sub">
                {e.branch && (
                  <>
                    <GitBranch size={11} aria-hidden="true" />
                    <span className="group-picker-branch">{e.branch}</span>
                  </>
                )}
                {e.ahead > 0 && <span>↑{e.ahead}</span>}
                {e.behind > 0 && <span>↓{e.behind}</span>}
              </span>
            </button>
            <button
              className="group-picker-remove"
              title={interp(t('titlebar.removeNamedFromGroup'), { name: e.name })}
              aria-label={interp(t('titlebar.removeNamedFromGroup'), { name: e.name })}
              onClick={() => onRemove(e.path)}
            >
              <X size={12} />
            </button>
          </div>
        ))}
        {shown.length === 0 && <p className="tab-pop-empty">{t('titlebar.noTabMatch')}</p>}
      </div>
    </div>,
    document.body
  )
}
