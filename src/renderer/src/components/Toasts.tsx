import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertCircle, Info, X, Copy, Check, Bug, Sparkles } from 'lucide-react'
import { useUIStore, type Toast } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import { repoChatAvailable } from '../lib/repoChatUI'
import { reportIssueUrl } from '../lib/issueReport'
import { explainGitError, readableError, withoutIpcPrefix } from '../lib/gitErrorHint'
import { useT, interp } from '../i18n'
import { useErrorHistoryStore } from '../stores/errorHistory'
import { useProblemsStore } from '../stores/problems'

const icons = {
  success: <CheckCircle2 size={16} />,
  error: <AlertCircle size={16} />,
  info: <Info size={16} />
}

/** The repository an error belongs to: the one it names, else the one on screen. */
function errorRepoPath(toast: Toast): string | undefined {
  return toast.repoPath ?? useSettingsStore.getState().activeRepo()?.path
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }): React.JSX.Element {
  const t = useT()
  const holdToast = useUIStore((s) => s.holdToast)
  const releaseToast = useUIStore((s) => s.releaseToast)
  const [expanded, setExpanded] = useState(false)
  const [overflowing, setOverflowing] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showDetail, setShowDetail] = useState(false)
  const msgRef = useRef<HTMLSpanElement>(null)
  const aiChat = useSettingsStore((state) => repoChatAvailable(state.activeAI()))
  const openChatPanelWith = useUIStore((state) => state.openChatPanelWith)

  // Measured while clamped (base CSS limits to 3 lines), so a taller scrollHeight
  // means the text is longer than the clamp and worth a "show more" toggle.
  useLayoutEffect(() => {
    const el = msgRef.current
    if (el) setOverflowing(el.scrollHeight - el.clientHeight > 1)
  }, [toast.message])

  const copy = (e: React.MouseEvent): void => {
    e.stopPropagation()
    void navigator.clipboard?.writeText(toast.message).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  // A recognised git/host error reads as what it means and what to do; git's own
  // text moves to the details. Copy, report and "fix with AI" keep using the raw
  // message — it is what names the failing call.
  const hint = toast.kind === 'error' ? (toast.explanation ?? explainGitError(toast.message)) : null
  const text = toast.explanation ?? readableError(toast.message, t, interp)
  // Opened to read: it stays until closed, or until the pointer leaves it shut.
  const reading = expanded || showDetail
  useEffect(() => {
    if (reading) holdToast(toast.id)
  }, [reading, holdToast, toast.id])
  const historyRepo = toast.kind === 'error' ? errorRepoPath(toast) : undefined
  const showHistory = (): void => {
    if (!historyRepo) return
    // The dock lives on the repository view: a page on screen steps aside for it.
    const st = useSettingsStore.getState()
    const tab = st.settings.tabs.find((x) => x.id === st.settings.activeTabId)
    if (tab && (tab.kind === 'repo' || tab.kind === 'group') && tab.activePage != null && st.activeRepo()?.path === historyRepo) {
      st.setRepoPage(tab.id, null)
    }
    useProblemsStore.getState().setMode('errors')
    useUIStore.getState().setProblemsOpen(historyRepo, true)
    onDismiss()
  }

  return (
    <motion.div
      className={`toast toast-${toast.kind}`}
      // Errors interrupt (assertive), everything else waits its turn.
      role={toast.kind === 'error' ? 'alert' : 'status'}
      initial={{ opacity: 0, y: -20, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
      layout
      // The countdown stops under the pointer: a long error has to stay while it is read or copied.
      onMouseEnter={() => holdToast(toast.id)}
      onMouseLeave={() => !reading && releaseToast(toast.id)}
      onFocus={() => holdToast(toast.id)}
      onBlur={(e) => !reading && !e.currentTarget.contains(e.relatedTarget as Node | null) && releaseToast(toast.id)}
    >
      {icons[toast.kind]}
      <div className="toast-body">
        <span
          ref={msgRef}
          className={`toast-msg ${expanded ? 'expanded' : ''} ${overflowing ? 'clickable' : ''}`}
          onClick={() => overflowing && setExpanded((v) => !v)}
          // The keyboard path to expanding is the "show more" button below.
        >
          {text}
        </span>
        {overflowing && (
          <button className="toast-more" onClick={() => setExpanded((v) => !v)}>
            {expanded ? t('toast.showLess') : t('toast.showMore')}
          </button>
        )}
        {toast.action && (
          <button
            className="toast-more toast-primary"
            onClick={(e) => {
              e.stopPropagation()
              toast.action?.run()
              onDismiss()
            }}
          >
            {toast.action.label}
          </button>
        )}
        {hint && (
          <>
            <button className="toast-more" onClick={() => setShowDetail((v) => !v)}>
              {showDetail ? t('toast.hideDetails') : t('toast.details')}
            </button>
            {showDetail && <pre className="toast-detail">{withoutIpcPrefix(toast.message)}</pre>}
          </>
        )}
        {historyRepo && (
          <button className="toast-more" onClick={showHistory}>
            {t('toast.errorHistory')}
          </button>
        )}
      </div>
      <div className="toast-actions">
        {toast.kind === 'error' && toast.repoPath && aiChat && (
          <button
            title={t('toast.fixWithAI')}
            onClick={(e) => {
              e.stopPropagation()
              openChatPanelWith(
                toast.repoPath as string,
                interp(t('chat.fixPromptDraft'), { message: toast.message })
              )
              onDismiss()
            }}
          >
            <Sparkles size={13} />
          </button>
        )}
        {toast.kind === 'error' && (
          <button
            title={t('toast.reportIssue')}
            onClick={(e) => {
              e.stopPropagation()
              void window.api.openExternal(reportIssueUrl(toast.message))
            }}
          >
            <Bug size={13} />
          </button>
        )}
        <button title={t('toast.copyMessage')} onClick={copy}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </button>
        <button title={t('toast.dismiss')} onClick={onDismiss}>
          <X size={13} />
        </button>
      </div>
    </motion.div>
  )
}

// Errors already written to the history, so a re-render does not add one twice.
const recorded = new Set<number>()

export function Toasts(): React.JSX.Element {
  const { toasts, dismissToast } = useUIStore()
  // Every error toast is kept, per repository, after it is gone (stores/errorHistory.ts).
  useEffect(() => {
    for (const toast of toasts) {
      if (toast.kind !== 'error' || recorded.has(toast.id)) continue
      recorded.add(toast.id)
      const repoPath = errorRepoPath(toast)
      if (repoPath) useErrorHistoryStore.getState().addError(repoPath, withoutIpcPrefix(toast.message))
    }
    // A toast that left never comes back: its id is not needed any more.
    for (const id of recorded) if (!toasts.some((x) => x.id === id)) recorded.delete(id)
  }, [toasts])
  // In screenshot mode, hide transient toasts so README shots never capture a
  // stray "error invoking…" popup from background hosting/git calls.
  const visible = window.api?.shotMode ? [] : toasts
  return (
    <div className="toasts" aria-live="polite">
      <AnimatePresence>
        {visible.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={() => dismissToast(t.id)} />
        ))}
      </AnimatePresence>
    </div>
  )
}
