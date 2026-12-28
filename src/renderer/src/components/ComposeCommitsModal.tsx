import { useEffect, useMemo, useState } from 'react'
import { Layers, Loader2, Sparkles } from 'lucide-react'
import { aiApi, gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { useRepoStore, repoActions } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { useT, interp } from '../i18n'
import { buildPartialPatch, parsePatchFiles, type PatchFile } from '../lib/splitPatch'

interface Unit {
  id: string
  path: string
  /** Its name before a rename. */
  oldPath?: string
  /** The hunk header, or a note for a whole file. */
  label: string
  text: string
  /** Committed by `git add` (a new or binary file), not by a patch. */
  whole: boolean
}

/**
 * Turn a pile of uncommitted changes into a series of commits. The AI groups
 * the hunks (and new files) and writes a message for each group; every unit
 * can be moved to another commit and every message edited before anything is
 * committed. Then the commits are made in order, with an undo back to here.
 */
export function ComposeCommitsModal({ repoPath }: { repoPath: string }): React.JSX.Element {
  const t = useT()
  const closeModal = useUIStore((s) => s.closeModal)
  const status = useRepoStore((s) => s.repos[repoPath]?.status)
  const [files, setFiles] = useState<PatchFile[] | null>(null)
  const [plan, setPlan] = useState<{ message: string; units: string[] }[] | null>(null)
  const [thinking, setThinking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    gitApi
      .workingDiffVsHead(repoPath)
      .then((d) => live && setFiles(parsePatchFiles(d)))
      .catch((err) => live && setError(err instanceof Error ? err.message : String(err)))
    return () => {
      live = false
    }
  }, [repoPath])

  const units = useMemo<Unit[]>(() => {
    const out: Unit[] = []
    for (const f of files ?? []) {
      // A binary file has no hunk to cut: it travels whole.
      if (f.binary) out.push({ id: `file:${f.path}`, path: f.path, label: t('compose.wholeFile'), text: '(binary)', whole: true })
      else for (const h of f.hunks) out.push({ id: h.id, path: f.path, oldPath: f.oldPath, label: h.header, text: [h.header, ...h.lines].join('\n'), whole: false })
    }
    for (const u of status?.unstaged ?? []) {
      if (u.untracked) out.push({ id: `new:${u.path}`, path: u.path, label: t('compose.newFile'), text: '(new file)', whole: true })
    }
    return out
  }, [files, status, t])
  const byId = useMemo(() => new Map(units.map((u) => [u.id, u])), [units])

  const propose = async (): Promise<void> => {
    setThinking(true)
    setError(null)
    try {
      const cfg = { ...useSettingsStore.getState().aiFor('commit'), cliCwd: repoPath }
      const res = await aiApi.composeCommits(
        units.map((u) => ({ id: u.id, path: u.path, oldPath: u.oldPath, text: u.text })),
        '',
        cfg
      )
      setPlan(res.commits)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setThinking(false)
    }
  }

  const moveUnit = (id: string, to: number): void =>
    setPlan((prev) => {
      if (!prev) return prev
      const next = prev.map((c) => ({ ...c, units: c.units.filter((u) => u !== id) }))
      if (to >= next.length) next.push({ message: '', units: [id] })
      else next[to].units.push(id)
      return next.filter((c) => c.units.length > 0)
    })

  const ready = !!plan && plan.length > 0 && plan.every((c) => c.message.trim())
  const create = (): void => {
    if (!plan || !files || !ready) return
    const groups = plan.map((c) => {
      const hunks = new Set(c.units.filter((id) => !byId.get(id)?.whole))
      const whole = c.units.map((id) => byId.get(id)).filter((u): u is Unit => !!u && u.whole).map((u) => u.path)
      return { message: c.message.trim(), patch: buildPartialPatch(files, hunks), newFiles: whole }
    })
    setBusy(true)
    void repoActions
      .composeCommits(repoPath, groups)
      .then((ok) => {
        if (ok) closeModal()
      })
      .finally(() => setBusy(false))
  }

  return (
    <div className="compose-commits">
      <h3 className="modal-title-row">
        <Layers size={17} /> {t('compose.title')}
      </h3>
      <p className="modal-hint">{t('compose.intro')}</p>
      {error && <p className="line-history-empty line-history-error">{error}</p>}
      {!files ? (
        <div className="line-history-empty">
          <Loader2 size={18} className="spin" />
        </div>
      ) : units.length === 0 ? (
        <p className="settings-hint">{t('compose.nothing')}</p>
      ) : !plan ? (
        <div className="compose-start">
          <p className="settings-hint">{interp(t('compose.units'), { n: units.length })}</p>
          <button className="btn primary" disabled={thinking} onClick={() => void propose()}>
            {thinking ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />} {t('compose.propose')}
          </button>
        </div>
      ) : (
        <div className="compose-plan">
          {plan.map((c, i) => (
            <section key={i} className="compose-commit">
              <div className="compose-commit-head">
                <span className="compose-commit-n">{i + 1}</span>
                <input
                  className="modal-input"
                  value={c.message}
                  placeholder={t('compose.messagePlaceholder')}
                  onChange={(e) => setPlan((prev) => prev && prev.map((x, j) => (j === i ? { ...x, message: e.target.value } : x)))}
                />
              </div>
              {c.units.map((id) => {
                const u = byId.get(id)
                if (!u) return null
                return (
                  <div key={id} className="compose-unit">
                    <span className="mono compose-unit-path" title={u.path}>
                      {u.path}
                    </span>
                    <span className="mono compose-unit-label">{u.label}</span>
                    <select
                      className="compose-unit-move"
                      value={i}
                      aria-label={t('compose.moveTo')}
                      onChange={(e) => moveUnit(id, Number(e.target.value))}
                    >
                      {plan.map((_, j) => (
                        <option key={j} value={j}>
                          {interp(t('compose.commitN'), { n: j + 1 })}
                        </option>
                      ))}
                      <option value={plan.length}>{t('compose.newCommit')}</option>
                    </select>
                  </div>
                )
              })}
            </section>
          ))}
        </div>
      )}
      <div className="modal-actions">
        <button className="btn ghost" onClick={closeModal} disabled={busy}>
          {t('common.cancel')}
        </button>
        {plan && (
          <button className="btn ghost" disabled={thinking || busy} onClick={() => void propose()}>
            {thinking ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />} {t('compose.again')}
          </button>
        )}
        {plan && (
          <button className="btn primary" disabled={!ready || busy} onClick={create}>
            {busy ? <Loader2 size={13} className="spin" /> : <Layers size={13} />}{' '}
            {interp(t('compose.create'), { n: plan.length })}
          </button>
        )}
      </div>
    </div>
  )
}
