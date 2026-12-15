import { useEffect, useRef, useState } from 'react'
import { FileDiff, GitMerge, Loader2, TriangleAlert } from 'lucide-react'
import type { PrConflictBlock, PrConflictFile, PrConflictReport } from '../../../shared/types'
import { hostingApi } from '../infrastructure/api'
import { useT, interp, type TranslationKey } from '../i18n'
import { getConflictReason } from '../lib/prConflicts'
import { isSecretFile, maskSecretLine } from '../lib/secrets'
import { useSettingsStore } from '../stores/settings'

type Tokens = Parameters<typeof hostingApi.getPrConflicts>[2]

/**
 * The conflicts of a pull request its host says cannot merge (`enabled`). Asked
 * each time the first load or a Refresh has read the files (`fileFetches`, 0
 * until then), and once more when the Files tab shows a newer head than the
 * report's.
 */
export function usePrConflicts(
  pr: { repoPath: string; remoteUrl: string; tokens: Tokens; number: number; target: string },
  enabled: boolean,
  fileFetches: number,
  filesHead: string | null
): { report: PrConflictReport | null; loading: boolean } {
  const { repoPath, remoteUrl, tokens, number, target } = pr
  const key = JSON.stringify([repoPath, remoteUrl, number, target])
  const [found, setFound] = useState<{ key: string; report: PrConflictReport } | null>(null)
  const [loading, setLoading] = useState(false)
  const [rereads, setRereads] = useState(0)
  useEffect(() => {
    if (!enabled) {
      setFound(null)
      setLoading(false)
      return
    }
    if (fileFetches === 0) return
    let live = true
    setLoading(true)
    hostingApi
      .getPrConflicts(repoPath, remoteUrl, tokens, number, target, fileFetches > 1 ? 'refresh' : 'once')
      .catch(
        (err: unknown): PrConflictReport => ({
          status: 'unavailable',
          reason: 'gitFailed',
          message: err instanceof Error ? err.message : String(err)
        })
      )
      .then((report) => {
        if (!live) return
        setFound({ key, report })
        setLoading(false)
      })
    return () => {
      live = false
    }
  }, [enabled, key, repoPath, remoteUrl, tokens, number, target, fileFetches, rereads])

  // Retargeted: the old answer is about another branch.
  const report = enabled && found?.key === key ? found.report : null
  const reportHead = report && report.status !== 'unavailable' ? report.headSha : null
  const rereadFor = useRef<string | null>(null)
  useEffect(() => {
    if (!filesHead || !reportHead || filesHead === reportHead || rereadFor.current === filesHead) return
    rereadFor.current = filesHead
    setRereads((n) => n + 1)
  }, [filesHead, reportHead])
  return { report, loading }
}

const UNAVAILABLE_KEY: Record<Extract<PrConflictReport, { status: 'unavailable' }>['reason'], TranslationKey> = {
  noRemote: 'prConflicts.noRemote',
  noHead: 'prConflicts.noHead',
  noTarget: 'prConflicts.noTarget',
  noCommits: 'prConflicts.noCommits',
  gitFailed: 'prConflicts.gitFailed'
}

/** Beside the page's "has conflicts" warning: how many files, the way to them and the way to
 *  resolve them. The list itself is the Files tab's — a hundred rows do not fit a sidebar. */
export function PrConflictSummary({
  report,
  loading,
  target,
  onOpenFiles,
  onResolve,
  resolveHint,
  busy
}: {
  report: PrConflictReport | null
  loading: boolean
  target: string
  onOpenFiles: () => void
  /** Absent when the source branch cannot be checked out from here (a fork). */
  onResolve?: () => void
  resolveHint: string
  busy: boolean
}): React.JSX.Element | null {
  const t = useT()
  if (!report) {
    return loading ? (
      <div className="prp-side-note prc-loading" role="status">
        <Loader2 size={12} className="spin" aria-hidden="true" /> {t('prConflicts.loading')}
      </div>
    ) : null
  }
  if (report.status === 'unavailable') {
    return (
      <div className="prp-side-note">
        {interp(t(UNAVAILABLE_KEY[report.reason]), {
          branch: target,
          message: report.reason === 'gitFailed' ? report.message : ''
        })}
      </div>
    )
  }
  if (report.status === 'clean') return <div className="prp-side-note">{interp(t('prConflicts.clean'), { branch: target })}</div>
  const count = report.files.length
  return (
    <div className="prc-summary">
      <button type="button" className="btn ghost small" onClick={onOpenFiles} title={t('prConflicts.openFilesTitle')}>
        <FileDiff size={13} /> {count === 1 ? t('prConflicts.openFilesOne') : interp(t('prConflicts.openFiles'), { n: count })}
      </button>
      {onResolve && (
        <button type="button" className="btn ghost small" onClick={onResolve} disabled={busy} title={resolveHint}>
          <GitMerge size={13} /> {t('prConflicts.resolve')}
        </button>
      )}
      {!onResolve && <div className="prp-side-note">{resolveHint}</div>}
    </div>
  )
}

/** Over the Files tab: conflicting paths its list has no row for. Folded, as there can be many. */
export function PrConflictsOutside({ conflicts }: { conflicts: PrConflictFile[] }): React.JSX.Element | null {
  const t = useT()
  if (!conflicts.length) return null
  return (
    <details className="prc-outside">
      <summary>{interp(t('prConflicts.outside'), { n: conflicts.length })}</summary>
      <ul>
        {conflicts.map((c) => {
          const reason = getConflictReason(c)
          return (
            <li key={c.path}>
              <code>{c.path}</code> <span className="prp-side-note">{interp(t(reason.key), reason.vars)}</span>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

/** The mark on a file's row, or on a folded folder that holds conflicting files. */
export function PrConflictBadge({ count }: { count?: number }): React.JSX.Element {
  const t = useT()
  const label = count === undefined ? t('prConflicts.badgeTitle') : interp(t('prConflicts.folderTitle'), { n: count })
  return (
    <span className="prf-conflict" title={label} aria-label={label}>
      <TriangleAlert size={10} aria-hidden="true" />
      {count ?? t('prConflicts.badge')}
    </span>
  )
}

function ConflictSide({
  title,
  lines,
  more,
  mask,
  className
}: {
  title: string
  lines: string[]
  more: number
  mask: boolean
  className: string
}): React.JSX.Element {
  const t = useT()
  return (
    <div className={`prc-side ${className}`}>
      <div className="prc-side-title">{title}</div>
      {lines.length ? (
        <pre>{lines.map((l) => (mask ? maskSecretLine(l) : l)).join('\n')}</pre>
      ) : (
        <p className="prp-side-note">{t('prConflicts.sideEmpty')}</p>
      )}
      {more > 0 && <p className="prp-side-note">{interp(t('prConflicts.moreLines'), { n: more })}</p>}
    </div>
  )
}

function getBlockTitle(block: PrConflictBlock, at: number, total: number, t: (k: TranslationKey) => string): string {
  return block.sourceLine === null
    ? interp(t('prConflicts.block'), { n: at, total })
    : interp(t('prConflicts.blockAtLine'), { n: at, total, line: block.sourceLine })
}

/** Above a conflicting file's diff: why it conflicts, and both sides of each place. */
export function PrConflictDetail({
  conflict,
  source,
  target
}: {
  conflict: PrConflictFile
  source: string
  target: string
}): React.JSX.Element {
  const t = useT()
  const mask = useSettingsStore((s) => s.settings.maskSecrets) && isSecretFile(conflict.path)
  const reason = getConflictReason(conflict)
  const total = conflict.blockCount ?? 0
  return (
    <details className="prc-detail" open>
      <summary>
        <TriangleAlert size={13} aria-hidden="true" />
        <span>
          {interp(t('prConflicts.fileTitle'), { branch: target })} {interp(t(reason.key), reason.vars)}
        </span>
      </summary>
      {conflict.blocks.length > 0 && (
        <div className="prc-blocks">
          {conflict.blocks.map((b, i) => (
            <section key={i} className="prc-block">
              <div className="prp-side-note">{getBlockTitle(b, i + 1, total, t)}</div>
              <div className="prc-sides">
                <ConflictSide
                  title={interp(t('prConflicts.sideSource'), { branch: source })}
                  lines={b.source}
                  more={b.sourceMore}
                  mask={mask}
                  className="is-source"
                />
                <ConflictSide
                  title={interp(t('prConflicts.sideTarget'), { branch: target })}
                  lines={b.target}
                  more={b.targetMore}
                  mask={mask}
                  className="is-target"
                />
              </div>
            </section>
          ))}
          {total > conflict.blocks.length && (
            <p className="prp-side-note">{interp(t('prConflicts.moreBlocks'), { n: total - conflict.blocks.length })}</p>
          )}
        </div>
      )}
    </details>
  )
}
