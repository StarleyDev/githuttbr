import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Search,
  Loader2,
  FileText,
  GitCommit,
  CaseSensitive,
  WholeWord,
  Regex,
  ExternalLink,
  LocateFixed
} from 'lucide-react'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { useRepoStore } from '../stores/repo'
import { buildQueryRegExp, highlightHtml, type HighlightLayer } from './FileSearchBar'
import { guessLanguage, highlightLine } from '../lib/highlight'
import type { CodeSearchHit, HistorySearchHit, PageContent } from '../../../shared/types'
import { useT, interp } from '../i18n'
import { emojifyGitmoji } from '../../../shared/gitmoji'
import { getContextWindow } from '../lib/codeSearchPreview'
import { isSecretFile, maskSecretLine } from '../lib/secrets'
import { useSettingsStore } from '../stores/settings'
import { leaveToolPage, saveToolPage } from '../lib/toolPages'
import { ToolPageShell } from './ToolPageShell'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

type Tab = 'files' | 'history'

/**
 * Code search as a page of the repository (formerly the `code-search` dialog):
 * the results on the left and, for the one picked, the lines around it on the
 * right — looking at a hit no longer throws the search away. The query is kept
 * in the page, so leaving it and coming back finds the same results.
 */
export function CodeSearchPage({
  page
}: {
  page: Extract<PageContent, { type: 'code-search' }>
}): React.JSX.Element {
  const { repoPath, query: initial } = page
  const t = useT()
  const sideWidth = useSidePaneWidth('codeSearch')
  const setFileView = useUIStore((s) => s.setFileView)
  const setFileSearch = useUIStore((s) => s.setFileSearch)
  const requestScrollTo = useUIStore((s) => s.requestScrollTo)

  const [tab, setTab] = useState<Tab>('files')
  const [query, setQuery] = useState(initial ?? '')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [wholeWord, setWholeWord] = useState(false)
  const [regex, setRegex] = useState(false)
  const [loading, setLoading] = useState(false)
  const [fileHits, setFileHits] = useState<CodeSearchHit[]>([])
  const [histHits, setHistHits] = useState<HistorySearchHit[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const [picked, setPicked] = useState<CodeSearchHit | null>(null)
  const [pickedCommit, setPickedCommit] = useState<HistorySearchHit | null>(null)
  const [preview, setPreview] = useState<{
    start: number
    lines: string[]
  } | null>(null)
  // The query this page last saved: a different one arriving means an opener asked for it.
  const savedQuery = useRef(initial ?? '')

  useEffect(() => {
    if (initial && initial !== savedQuery.current) {
      savedQuery.current = initial
      setQuery(initial)
    }
  }, [initial])

  useEffect(() => {
    const id = requestAnimationFrame(() => inputRef.current?.focus())
    return () => cancelAnimationFrame(id)
  }, [])

  // Debounced search; re-runs on query / option / tab change.
  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setFileHits([])
      setHistHits([])
      setLoading(false)
      return
    }
    setLoading(true)
    const handle = setTimeout(async () => {
      savedQuery.current = q
      saveToolPage({ type: 'code-search', repoPath, query: q })
      try {
        if (tab === 'files') {
          setFileHits(
            await gitApi.grepWorkingTree(repoPath, q, {
              caseSensitive,
              wholeWord,
              regex
            })
          )
        } else {
          setHistHits(await gitApi.searchHistory(repoPath, q, { caseSensitive, regex }))
        }
      } catch {
        setFileHits([])
        setHistHits([])
      } finally {
        setLoading(false)
      }
    }, 220)
    return () => clearTimeout(handle)
  }, [query, caseSensitive, wholeWord, regex, tab, repoPath])

  // Opening steps back to the repository view, where the file or the commit is
  // shown; the page stays in the bar with the search as it was.
  const openFileHit = (hit: CodeSearchHit): void => {
    setFileSearch({ query: query.trim(), caseSensitive, wholeWord, regex })
    setFileView({
      repoPath,
      file: hit.file,
      source: { type: 'tree' },
      mode: 'file',
      line: hit.line
    })
    leaveToolPage('code-search', repoPath)
  }

  const openHistHit = (hit: HistorySearchHit): void => {
    setFileView(null)
    useRepoStore.getState().select(repoPath, { type: 'commit', hash: hit.hash })
    requestScrollTo(hit.hash, repoPath)
    leaveToolPage('code-search', repoPath)
  }

  // A picked hit previews the lines around it, read from the working tree.
  useEffect(() => {
    setPreview(null)
    if (!picked) return
    let live = true
    void gitApi
      .fileContent(repoPath, picked.file)
      .then((text) => live && setPreview(getContextWindow(text, picked.line)))
      .catch(() => live && setPreview(null))
    return () => {
      live = false
    }
  }, [repoPath, picked])

  // New results, new picks: the first hit is previewed straight away.
  useEffect(() => {
    setPicked(fileHits[0] ?? null)
  }, [fileHits])
  useEffect(() => {
    setPickedCommit(histHits[0] ?? null)
  }, [histHits])

  // Group file hits by file for a compact, readable result list.
  const grouped = useMemo(() => {
    const map = new Map<string, CodeSearchHit[]>()
    for (const h of fileHits) {
      const arr = map.get(h.file)
      if (arr) arr.push(h)
      else map.set(h.file, [h])
    }
    return Array.from(map.entries())
  }, [fileHits])

  const total = tab === 'files' ? fileHits.length : histHits.length

  // Overlay layer that marks the matched query on top of the syntax-highlighted
  // line. Built from the same options the search ran with.
  // Secret-looking files show KEY=•••• here as everywhere else, while the setting is on.
  const maskSecrets = useSettingsStore((s) => s.settings.maskSecrets)
  const shownLine = (path: string, line: string): string =>
    maskSecrets && isSecretFile(path) ? maskSecretLine(line) : line

  const layers = useMemo<HighlightLayer[]>(() => {
    const re = buildQueryRegExp({ query: query.trim(), caseSensitive, wholeWord, regex }, true)
    return re ? [{ re, className: 'search-hit' }] : []
  }, [query, caseSensitive, wholeWord, regex])

  const previewLang = guessLanguage(picked?.file ?? '')

  return (
    <ToolPageShell
      repoPath={repoPath}
      icon={<Search size={15} aria-hidden="true" />}
      title={t('search.title')}
      className="codesearch-page"
      actions={
        <span className="cis-seg" role="tablist" aria-label={t('search.title')}>
          <button
            role="tab"
            aria-selected={tab === 'files'}
            className={`cis-seg-btn${tab === 'files' ? ' active' : ''}`}
            onClick={() => setTab('files')}
          >
            <FileText size={12} aria-hidden="true" /> {t('search.workingTree')}
          </button>
          <button
            role="tab"
            aria-selected={tab === 'history'}
            className={`cis-seg-btn${tab === 'history' ? ' active' : ''}`}
            onClick={() => setTab('history')}
          >
            <GitCommit size={12} aria-hidden="true" /> {t('search.history')}
          </button>
        </span>
      }
    >
      <div className="tool-subbar codesearch-bar">
        <div className="codesearch-input-row">
          <Search size={15} className="codesearch-icon" />
          <input
            ref={inputRef}
            className="modal-input codesearch-input"
            placeholder={tab === 'files' ? t('search.filesPlaceholder') : t('search.historyPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="codesearch-opts">
            <button
              className={`codesearch-opt ${caseSensitive ? 'on' : ''}`}
              title={t('search.caseSensitive')}
              aria-pressed={caseSensitive}
              onClick={() => setCaseSensitive((v) => !v)}
            >
              <CaseSensitive size={15} />
            </button>
            {tab === 'files' && (
              <button
                className={`codesearch-opt ${wholeWord ? 'on' : ''}`}
                title={t('search.wholeWord')}
                aria-pressed={wholeWord}
                onClick={() => setWholeWord((v) => !v)}
              >
                <WholeWord size={15} />
              </button>
            )}
            <button
              className={`codesearch-opt ${regex ? 'on' : ''}`}
              title={t('search.regex')}
              aria-pressed={regex}
              onClick={() => setRegex((v) => !v)}
            >
              <Regex size={15} />
            </button>
          </div>
        </div>
        <div className="codesearch-meta">
          {loading ? (
            <span className="codesearch-loading">
              <Loader2 size={13} className="spin" /> {t('search.searching')}
            </span>
          ) : query.trim() ? (
            <span>
              {tab === 'files'
                ? grouped.length > 0
                  ? interp(t(total === 1 ? 'search.matchesInFilesOne' : 'search.matchesInFilesMany'), {
                      n: total,
                      files: interp(t(grouped.length === 1 ? 'search.filesOne' : 'search.filesMany'), {
                        n: grouped.length
                      })
                    })
                  : interp(t(total === 1 ? 'search.matchesOne' : 'search.matchesMany'), { n: total })
                : interp(t(total === 1 ? 'search.commitsOne' : 'search.commitsMany'), { n: total })}
            </span>
          ) : (
            <span className="codesearch-hint">
              {tab === 'files' ? t('search.filesHint') : t('search.historyHint')}
            </span>
          )}
        </div>
      </div>

      <div className="cis-split">
        <aside className="cis-list-pane" style={{ width: sideWidth }} aria-label={t('search.title')}>
          <div className="cis-list-scroll codesearch-results">
            {tab === 'files' &&
              grouped.map(([file, hits]) => {
                const lang = guessLanguage(file)
                return (
                  <div key={file} className="codesearch-filegroup">
                    <div className="codesearch-filename" title={file}>
                      {file}
                    </div>
                    {hits.map((h, i) => (
                      <button
                        key={`${file}:${h.line}:${i}`}
                        className={`codesearch-hit${picked === h ? ' active' : ''}`}
                        onClick={() => setPicked(h)}
                        onDoubleClick={() => openFileHit(h)}
                      >
                        <span className="codesearch-lineno">{h.line}</span>
                        <span
                          className="codesearch-text hljs"
                          dangerouslySetInnerHTML={{
                            __html: highlightHtml(highlightLine(shownLine(file, h.text), lang), layers) || '&nbsp;'
                          }}
                        />
                      </button>
                    ))}
                  </div>
                )
              })}

            {tab === 'history' &&
              histHits.map((h) => (
                <button
                  key={h.hash}
                  className={`codesearch-commit${pickedCommit === h ? ' active' : ''}`}
                  onClick={() => setPickedCommit(h)}
                  onDoubleClick={() => openHistHit(h)}
                >
                  <GitCommit size={14} className="codesearch-commit-icon" />
                  <span className="codesearch-commit-body">
                    <span className="codesearch-commit-subject">{emojifyGitmoji(h.subject)}</span>
                    <span className="codesearch-commit-meta">
                      {h.hash.slice(0, 7)} · {h.author}
                    </span>
                  </span>
                </button>
              ))}
          </div>
        </aside>
        <SidePaneHandle pane="codeSearch" />
        <main className="cis-detail">
          {tab === 'files' && picked ? (
            <>
              <div className="codesearch-preview-head">
                <FileText size={13} aria-hidden="true" />
                <code title={picked.file}>{picked.file}</code>
                <span className="codesearch-preview-line">
                  {interp(t('search.lineN'), { n: picked.line })}
                </span>
                <span className="ci-runs-spacer" />
                <button className="cis-btn" onClick={() => openFileHit(picked)}>
                  <ExternalLink size={13} aria-hidden="true" /> {t('search.openFile')}
                </button>
              </div>
              <div className="codesearch-preview hljs">
                {preview?.lines.map((line, i) => {
                  const n = preview.start + i
                  return (
                    <div key={n} className={`codesearch-preview-row${n === picked.line ? ' hit' : ''}`}>
                      <span className="codesearch-lineno">{n}</span>
                      <span
                        className="codesearch-text"
                        dangerouslySetInnerHTML={{
                          __html: highlightHtml(highlightLine(shownLine(picked.file, line), previewLang), layers) || '&nbsp;'
                        }}
                      />
                    </div>
                  )
                })}
              </div>
            </>
          ) : tab === 'history' && pickedCommit ? (
            <div className="tool-detail-scroll">
              <div className="codesearch-commit-detail">
                <GitCommit size={16} aria-hidden="true" />
                <div>
                  <h2>{emojifyGitmoji(pickedCommit.subject)}</h2>
                  <p>
                    <code>{pickedCommit.hash.slice(0, 10)}</code> · {pickedCommit.author}
                  </p>
                </div>
              </div>
              <p className="settings-hint">{t('search.historyPickHint')}</p>
              <button className="cis-btn primary" onClick={() => openHistHit(pickedCommit)}>
                <LocateFixed size={13} aria-hidden="true" /> {t('search.showCommit')}
              </button>
            </div>
          ) : (
            <div className="cis-empty">
              <p>
                {query.trim()
                  ? t('search.pickHint')
                  : tab === 'files'
                    ? t('search.filesHint')
                    : t('search.historyHint')}
              </p>
            </div>
          )}
        </main>
      </div>
    </ToolPageShell>
  )
}
