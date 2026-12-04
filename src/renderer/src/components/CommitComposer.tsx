import { useEffect, useMemo, useRef, useState } from 'react'
import { assignToChangelist, filterByChangelist, pruneChangelists, type Changelist } from '../lib/changelists'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, Loader2, Trash2, AlignLeft, FolderTree, GitMerge, ChevronDown, CheckCheck, Plus, Minus, Archive, Layers } from 'lucide-react'
import type { CodeSearchHit, FileEntry } from '../../../shared/types'
import { coAuthorTrailer } from '../lib/aiBehaviour'
import { gitApi, aiApi, shellApi, diffToolApi } from '../infrastructure/api'
import { repoActions, useRepoStore, type RepoData } from '../stores/repo'
import { useUIStore, type MenuItem } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import { FileListView } from './FileListView'
import { MatchSummary, matchesByFile } from './SearchMatches'
import { parseTicketPrefix, ticketFromBranch } from '../lib/commitLint'
import { CommitMessageEditor } from './CommitMessageEditor'
import { appendTrailers, configTrailers } from '../lib/repoConfig'
import { isSecretFile } from '../lib/secrets'
import { isBuildNoise, ignoreLineFor } from '../lib/buildNoise'
import {
  FileSearchBar,
  EMPTY_FILTER,
  isFilterActive,
  matchesGlobList,
  buildQueryRegExp,
  type FileFilter
} from './FileSearchBar'
import { useT, interp } from '../i18n'
import { openWithMenuItems } from '../lib/openWith'
import { menuActionIcon } from '../lib/menuActionIcons'
import { editorMenuItems } from '../lib/editorOpen'
import { buildFilePathClipboardPayload } from '../lib/filePathClipboard'
import { stepRange, claimRangeKeys, ownsRangeKeys, rangeKeysBlocked, domOrder } from '../lib/rangeSelect'
import { ChangeSummary } from './ChangeSummary'
import { CommitAIGenerate } from './CommitAIGenerate'
import { useCommitGeneration } from './useCommitGeneration'

type ListName = 'staged' | 'unstaged'

/** Human-readable byte size, e.g. 7.3 MB. */
function fmtBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`
  if (n >= 1024) return `${Math.round(n / 1024)} KB`
  return `${n} B`
}

export function ViewToggle(): React.JSX.Element {
  const t = useT()
  const fileListView = useSettingsStore((s) => s.settings.fileListView ?? 'path')
  const update = useSettingsStore((s) => s.update)
  const setFileListView = (v: 'path' | 'tree'): void => update((s) => ({ ...s, fileListView: v }))
  return (
    <div className="view-toggle">
      <button
        className={fileListView === 'path' ? 'active' : ''}
        onClick={() => setFileListView('path')}
        title={t('composer.pathViewTitle')}
      >
        <AlignLeft size={12} /> {t('composer.pathView')}
      </button>
      <button
        className={fileListView === 'tree' ? 'active' : ''}
        onClick={() => setFileListView('tree')}
        title={t('composer.treeViewTitle')}
      >
        <FolderTree size={12} /> {t('composer.treeView')}
      </button>
    </div>
  )
}

const NO_CHANGELISTS: Changelist[] = []

export function CommitComposer({ repo }: { repo: RepoData }): React.JSX.Element {
  const t = useT()
  const summary = useRepoStore((s) => s.drafts[repo.path] ?? '')
  const setSummary = useRepoStore((s) => s.setDraft).bind(null, repo.path)
  const description = useRepoStore((s) => s.descriptionDrafts[repo.path] ?? '')
  // Takes a value or an updater, like the useState setter it replaced.
  const setDescription = (next: string | ((current: string) => string)): void => {
    const store = useRepoStore.getState()
    const value = typeof next === 'function' ? next(store.descriptionDrafts[repo.path] ?? '') : next
    store.setDescriptionDraft(repo.path, value)
  }
  // Commit message recall: ↑/↓ in the summary cycles recent commit subjects.
  const histIdx = useRef(-1)
  const histSaved = useRef('')
  const recentMessages = useMemo(() => {
    const seen = new Set<string>()
    const out: string[] = []
    for (const c of repo.commits) {
      const s = c.subject.trim()
      if (s && !seen.has(s)) {
        seen.add(s)
        out.push(s)
        if (out.length >= 25) break
      }
    }
    return out
  }, [repo.commits])
  // Every edit the message tools make cancels history navigation, as typing does.
  const setSummaryFromEditor = (next: string): void => {
    histIdx.current = -1
    setSummary(next)
  }
  // Scopes the repository itself declares in `.githuttbr.json`, and whether it
  // wants the ticket key taken from the branch name.
  const repoConfig = repo.config?.config ?? null
  const declaredScopes = repoConfig?.commit?.scopes ?? []
  const wantsBranchTicket = repoConfig?.commit?.ticketFromBranch === true
  const branchTicket = ticketFromBranch(repo.branches.current)

  const [amend, setAmend] = useState(false)
  const summaryRef = useRef<HTMLInputElement>(null)
  const [aiStageBusy, setAiStageBusy] = useState(false)
  const [selection, setSelection] = useState<{ list: ListName; paths: Set<string> }>({
    list: 'unstaged',
    paths: new Set()
  })
  const lastClicked = useRef<string | null>(null)
  const toast = useUIStore((s) => s.toast)
  // A mutating git op is queued/running — gate commit/discard so a second
  // action can't be fired before the first settles.
  const inflight = useUIStore((s) => s.inflight > 0)
  const fileView = useUIStore((s) => s.fileView)
  const setFileView = useUIStore((s) => s.setFileView)
  const aiFor = useSettingsStore((s) => s.aiFor)
  const largeFileKb = useSettingsStore((s) => s.settings.largeFileKb)
  const defaultOpenApp = useSettingsStore((s) => s.settings.defaultOpenApp)
  const editor = useSettingsStore((s) => s.settings.editor)
  const aiEnabled = useSettingsStore((s) => s.activeAI().enabled !== false)

  const layout = useUIStore((s) => s.layout)
  const setLayout = useUIStore((s) => s.setLayout)
  const unstagedRef = useRef<HTMLDivElement>(null)
  const stagedRef = useRef<HTMLDivElement>(null)
  const [splitDragging, setSplitDragging] = useState(false)

  const status = repo.status
  const staged = status?.staged ?? []
  const unstaged = status?.unstaged ?? []
  const conflicted = status?.conflicted ?? []
  const path = repo.path
  const composerIntent = useUIStore((s) => s.composerIntent)
  useEffect(() => {
    if (!composerIntent || composerIntent.path !== path) return
    setSummary(composerIntent.summary)
    setDescription(composerIntent.description)
    setAmend(composerIntent.amend)
    useUIStore.getState().consumeComposerIntent()
    requestAnimationFrame(() => summaryRef.current?.focus())
  }, [composerIntent, path, setSummary])
  // git's configured diff tool, for the per-file "Diff in <tool>" entry. Read
  // once per repo: a context menu is built synchronously on click.
  const [diffTool, setDiffTool] = useState('')
  useEffect(() => {
    void diffToolApi
      .config(path)
      .then((cfg) => setDiffTool(cfg.diffTool))
      .catch(() => setDiffTool(''))
  }, [path])


  // ─── File search / filter (path globs + content search) ───────────────────
  const [filter, setFilter] = useState<FileFilter>(EMPTY_FILTER)
  // Line-level content-search hits; null = no active content query (so the
  // content dimension is ignored by the filter).
  const [contentHits, setContentHits] = useState<CodeSearchHit[] | null>(null)
  const query = filter.query.trim()
  const setFileSearch = useUIStore((s) => s.setFileSearch)

  // Content search: ask the backend which changed files contain the query.
  useEffect(() => {
    if (!query || filter.mode !== 'content') {
      setContentHits(null)
      return
    }
    const allPaths = [...new Set([...unstaged, ...staged, ...conflicted].map((f) => f.path))]
    let cancelled = false
    const t = setTimeout(() => {
      void gitApi
        .searchFileMatches(path, allPaths, query, {
          caseSensitive: filter.caseSensitive,
          wholeWord: filter.wholeWord,
          regex: filter.regex,
          searchId: 'commit'
        })
        .then((hits) => {
          if (!cancelled) setContentHits(hits)
        })
        .catch(() => {
          if (!cancelled) setContentHits([])
        })
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [query, filter.mode, filter.caseSensitive, filter.wholeWord, filter.regex, path, unstaged, staged, conflicted])

  // Mirror the active content query into the UI store so the center file/diff
  // view highlights the same matches.
  useEffect(() => {
    if (query && filter.mode === 'content') {
      setFileSearch({
        query,
        caseSensitive: filter.caseSensitive,
        wholeWord: filter.wholeWord,
        regex: filter.regex
      })
    } else {
      setFileSearch(null)
    }
  }, [query, filter.mode, filter.caseSensitive, filter.wholeWord, filter.regex, setFileSearch])
  useEffect(() => () => useUIStore.getState().setFileSearch(null), [])

  // Hits grouped per file for the expandable match rows, plus the flat set of
  // matching paths the filter below works with.
  const hitsByFile = useMemo(() => (contentHits ? matchesByFile(contentHits) : null), [contentHits])
  const contentMatches = useMemo(() => (hitsByFile ? new Set(hitsByFile.keys()) : null), [hitsByFile])
  const contentRe = useMemo(
    () => (filter.mode === 'content' && query ? buildQueryRegExp(filter, true) : null),
    [filter.mode, filter.query, filter.caseSensitive, filter.wholeWord, filter.regex, query]
  )

  // For file-name search, match the path with the same query/toggles.
  const nameRe = useMemo(
    () => (filter.mode === 'name' ? buildQueryRegExp(filter) : null),
    [filter.mode, filter.query, filter.caseSensitive, filter.wholeWord, filter.regex]
  )

  const matchesFilter = (f: FileEntry): boolean => {
    if (filter.include.trim() && !matchesGlobList(f.path, filter.include)) return false
    if (filter.exclude.trim() && matchesGlobList(f.path, filter.exclude)) return false
    if (query) {
      if (filter.mode === 'name') {
        if (nameRe && !nameRe.test(f.path)) return false
      } else if (contentMatches && !contentMatches.has(f.path)) return false
    }
    return true
  }
  const active = isFilterActive(filter)
  // Changelists: named groups of these files (lib/changelists.ts). A chip
  // narrows both lists to one group, so committing a group is staging it.
  const changelists = useSettingsStore((s) => s.settings.repoChangelists?.[path]) ?? NO_CHANGELISTS
  const [pickedList, setPickedList] = useState<string | null>(null)
  const saveChangelists = (next: Changelist[]): void =>
    useSettingsStore.getState().update((st) => ({ ...st, repoChangelists: { ...st.repoChangelists, [path]: next } }))
  // A list never names a file that is no longer changed (committed or reverted).
  useEffect(() => {
    if (!changelists.length || !status) return
    const changed = new Set([...staged, ...unstaged].map((f) => f.path))
    if (changelists.every((l) => l.files.every((f) => changed.has(f)))) return
    saveChangelists(pruneChangelists(changelists, changed))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])
  const fUnstaged = useMemo(
    () => filterByChangelist(active ? unstaged.filter(matchesFilter) : unstaged, changelists, pickedList),
    [unstaged, filter, contentMatches, active, changelists, pickedList]
  )
  const fStaged = useMemo(
    () => filterByChangelist(active ? staged.filter(matchesFilter) : staged, changelists, pickedList),
    [staged, filter, contentMatches, active, changelists, pickedList]
  )
  const newChangelist = (paths: string[]): void =>
    useUIStore.getState().openModal({
      kind: 'input',
      title: t('changelist.newTitle'),
      label: t('changelist.nameLabel'),
      initial: '',
      submitLabel: t('changelist.create'),
      onSubmit: (name) => {
        const clean = name.trim()
        if (!clean) return
        const id = `cl-${Date.now().toString(36)}`
        saveChangelists(assignToChangelist([...changelists, { id, name: clean, files: [] }], paths, id))
        setPickedList(id)
      }
    })
  const changelistMenu = (paths: string[]): MenuItem => ({
    ...menuActionIcon('changelist'),
    label: t('changelist.menu'),
    submenu: [
      ...changelists.map((l) => ({
        label: l.name,
        checked: paths.every((p) => l.files.includes(p)),
        onClick: () => saveChangelists(assignToChangelist(changelists, paths, l.id))
      })),
      { label: t('changelist.none'), onClick: () => saveChangelists(assignToChangelist(changelists, paths, null)) },
      { separator: true },
      { label: t('changelist.newEllipsis'), onClick: () => newChangelist(paths) }
    ]
  })
  const fConflicted = useMemo(() => (active ? conflicted.filter(matchesFilter) : conflicted), [conflicted, filter, contentMatches, active])

  // ─── Shift+↑/↓ extends the file selection while this panel owns the keys ───
  // Row order comes from the DOM, not the data array: in tree view the visual
  // order groups by folder, and ranges must follow what the user sees.
  const keyToken = useRef(Symbol('wip-files')).current
  const selectionRef = useRef(selection)
  selectionRef.current = selection
  const rangeEnd = useRef<string | null>(null)
  const visibleOrder = (list: ListName): string[] =>
    domOrder((list === 'staged' ? stagedRef : unstagedRef).current, '[data-file-path]', 'data-file-path')
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!e.shiftKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
      if (!ownsRangeKeys(keyToken) || rangeKeysBlocked(e.target)) return
      const anchor = lastClicked.current
      if (!anchor) return
      const list = selectionRef.current.list
      const live = rangeEnd.current !== null && selectionRef.current.paths.has(rangeEnd.current)
      const step = stepRange(visibleOrder(list), anchor, live ? rangeEnd.current : null, e.key === 'ArrowDown' ? 1 : -1)
      if (!step) return
      e.preventDefault()
      rangeEnd.current = step.end
      setSelection({ list, paths: new Set(step.ids) })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyToken])

  // When a merge/cherry-pick/revert is in progress, prefill the composer with the
  // message git already prepared (e.g. "Merge branch 'main' into feat/ui") — so
  // resolving conflicts doesn't leave the commit message blank.
  // Prefill once per merge: the guard resets when the merge state clears.
  const prefilledFor = useRef<string | null>(null)
  useEffect(() => {
    if (!repo.mergeState) {
      prefilledFor.current = null
      return
    }
    if (prefilledFor.current === path || summary.trim() || description.trim()) return
    prefilledFor.current = path
    void gitApi.mergeMessage(path).then((msg) => {
      const text = msg.trim()
      if (!text) return
      const [first, ...rest] = text.split('\n')
      setSummary(first)
      setDescription(rest.join('\n').trim())
    })
  }, [repo.mergeState, path, summary, description])

  // Prefill from the repo's commit.template (.gitmessage) when the composer is
  // empty and no merge is in progress. Comment lines (leading '#') are dropped
  // to match git's default template cleanup, so they never end up committed.
  const templatePrefilledFor = useRef<string | null>(null)
  useEffect(() => {
    if (repo.mergeState) return // merge prefill takes priority
    if (templatePrefilledFor.current === path || summary.trim() || description.trim()) return
    templatePrefilledFor.current = path
    void gitApi.commitTemplate(path).then((tpl) => {
      const text = tpl
        .split('\n')
        .filter((l) => !l.startsWith('#'))
        .join('\n')
        .trim()
      if (!text) return
      // Bail if the user started typing while the template was loading.
      if (useRepoStore.getState().drafts[path]?.trim() || description.trim()) return
      const [first, ...rest] = text.split('\n')
      setSummary(first)
      setDescription(rest.join('\n').trim())
    })
  }, [repo.mergeState, path, summary, description])

  // Drag the divider between the Unstaged and Staged lists to repartition space.
  const startSplitDrag = (e: React.PointerEvent<HTMLDivElement>): void => {
    e.preventDefault()
    const u = unstagedRef.current
    const s = stagedRef.current
    if (!u || !s) return
    const startY = e.clientY
    const total = u.offsetHeight + s.offsetHeight
    const startU = u.offsetHeight
    const min = 56
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'row-resize'
    setSplitDragging(true)
    const move = (ev: PointerEvent): void => {
      const next = Math.min(total - min, Math.max(min, startU + (ev.clientY - startY)))
      setLayout({ composerUnstagedRatio: next / total })
    }
    const up = (): void => {
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      setSplitDragging(false)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  // A partly staged file sits in both lists; only the list whose diff is open lights up.
  const currentFor = (list: ListName): string | null =>
    fileView && fileView.repoPath === path && fileView.source.type === 'wip' &&
    fileView.source.staged === (list === 'staged')
      ? fileView.file
      : null
  const currentUnstaged = currentFor('unstaged')
  const currentStaged = currentFor('staged')

  const handleClick = (list: ListName) => (file: FileEntry, e: React.MouseEvent) => {
    claimRangeKeys(keyToken)
    let paths: Set<string>
    if (e.shiftKey && selection.list === list && lastClicked.current) {
      const order = visibleOrder(list)
      const a = order.indexOf(lastClicked.current)
      const b = order.indexOf(file.path)
      if (a !== -1 && b !== -1) {
        const range = order.slice(Math.min(a, b), Math.max(a, b) + 1)
        paths = new Set([...selection.paths, ...range])
      } else {
        paths = new Set([file.path])
      }
    } else if ((e.metaKey || e.ctrlKey) && selection.list === list) {
      paths = new Set(selection.paths)
      if (paths.has(file.path)) paths.delete(file.path)
      else paths.add(file.path)
      lastClicked.current = file.path
    } else {
      paths = new Set([file.path])
      lastClicked.current = file.path
    }
    setSelection({ list, paths })
    // Open in the center panel (keep the right panel as-is). During a content
    // search, open the full File view — the diff only shows changed lines, so a
    // match elsewhere in the file would otherwise be invisible.
    const contentSearch = filter.mode === 'content' && !!query
    setFileView({
      repoPath: path,
      file: file.path,
      source: { type: 'wip', staged: list === 'staged', untracked: !!file.untracked },
      mode: contentSearch || useUIStore.getState().fileView?.mode === 'file' ? 'file' : 'diff'
    })
  }

  // Clicking a search match opens the working-tree File view at that line — the
  // diff would hide matches that sit outside the changed hunks.
  const openMatch =
    (list: ListName, files: FileEntry[]) =>
    (filePath: string, line: number): void => {
      const entry = files.find((f) => f.path === filePath)
      setFileView({
        repoPath: path,
        file: filePath,
        source: { type: 'wip', staged: list === 'staged', untracked: !!entry?.untracked },
        mode: 'file',
        line
      })
    }

  const pathsFor = (list: ListName, file: FileEntry): string[] =>
    selection.list === list && selection.paths.has(file.path) && selection.paths.size > 1
      ? [...selection.paths]
      : [file.path]

  const copyPathItems = (relPaths: string[]): MenuItem[] => {
    const payload = buildFilePathClipboardPayload(path, relPaths, window.api.platform)
    return [
      { ...menuActionIcon('copy'), label: t('fileMenu.copyFilePath'), onClick: () => void navigator.clipboard.writeText(payload.absolute) },
      { ...menuActionIcon('copy'), label: t('fileMenu.copyRelativeFilePath'), onClick: () => void navigator.clipboard.writeText(payload.relative) },
      { separator: true }
    ]
  }

  // Builds the ".gitignore / stop tracking" menu items shared by the file and
  // folder context menus. For folders, pass `folderPath` so a single anchored
  // `folder/` pattern is written and `git rm -r` untracks the whole subtree.
  const buildIgnoreMenu = (entries: FileEntry[], displayLabel: string, folderPath?: string): MenuItem[] => {
    const isFolder = folderPath !== undefined
    const patterns = isFolder ? [`/${folderPath}/`] : entries.map((f) => `/${f.path}`)
    const hasTracked = entries.some((f) => !f.untracked)
    const trackTargets = isFolder ? [folderPath] : entries.filter((f) => !f.untracked).map((f) => f.path)
    const ignoreTarget = isFolder ? folderPath! : entries[0].path
    const items: MenuItem[] = [
      { separator: true },
      { ...menuActionIcon('ignoreFile'), label: t('composer.addToGitignore'), onClick: () => void repoActions.addToGitignore(path, patterns, displayLabel) },
      {
        ...menuActionIcon('ignoreChoose'),
        label: t('composer.ignoreChoose'),
        onClick: () =>
          useUIStore.getState().openModal({ kind: 'ignore', repoPath: path, targetPath: ignoreTarget, isFolder })
      }
    ]
    if (hasTracked) {
      items.push({
        ...menuActionIcon('untrackFile'),
        label: t('composer.ignoreAndUntrackTitle'),
        onClick: () =>
          useUIStore.getState().openModal({
            kind: 'confirm',
            title: t('composer.ignoreAndUntrackTitle'),
            message: interp(t('composer.ignoreAndUntrackMsg'), { what: displayLabel }),
            confirmLabel: t('composer.ignoreAndUntrackConfirm'),
            onConfirm: () => void repoActions.ignoreAndUntrack(path, trackTargets, patterns, displayLabel)
          })
      })
      items.push({ separator: true })
      items.push({
        ...menuActionIcon('untrackFile'),
        label: t('composer.stopTrackingLabel'),
        onClick: () =>
          useUIStore.getState().openModal({
            kind: 'confirm',
            title: t('composer.stopTrackingTitle'),
            message: interp(t('composer.stopTrackingMsg'), { what: displayLabel }),
            confirmLabel: t('composer.stopTrackingConfirm'),
            onConfirm: () => void repoActions.untrack(path, trackTargets, false, displayLabel)
          })
      })
      items.push({
        ...menuActionIcon('delete'),
        label: t('composer.deleteFromDiskTitle'),
        danger: true,
        onClick: () =>
          useUIStore.getState().openModal({
            kind: 'confirm',
            title: t('composer.deleteFromDiskTitle'),
            message: interp(t('composer.deleteFromDiskMsg'), { what: displayLabel }),
            danger: true,
            confirmLabel: t('composer.deleteFromDiskConfirm'),
            onConfirm: () => void repoActions.untrack(path, trackTargets, true, displayLabel)
          })
      })
    }
    return items
  }

  const handleContext = (list: ListName, files: FileEntry[]) => (file: FileEntry, e: React.MouseEvent) => {
    e.preventDefault()
    const targets = pathsFor(list, file)
    const targetFiles = files.filter((f) => targets.includes(f.path))
    const label = targets.length > 1 ? `${targets.length} files` : `"${file.path}"`
    useUIStore.getState().openContextMenu(e.clientX, e.clientY, [
      list === 'staged'
        ? { ...menuActionIcon('unstageFile'), label: targets.length > 1 ? interp(t('composer.unstageFiles'), { n: targets.length }) : t('composer.unstageFile'), onClick: () => void repoActions.unstage(path, targets) }
        : { ...menuActionIcon('stageFile'), label: targets.length > 1 ? interp(t('composer.stageFiles'), { n: targets.length }) : t('composer.stageFile'), onClick: () => void repoActions.stage(path, targets) },
      {
        ...menuActionIcon('stashFile'),
        label: targets.length > 1 ? interp(t('composer.stashFiles'), { n: targets.length }) : t('composer.stashFile'),
        onClick: () => void repoActions.stashPush(path, undefined, targets, false)
      },
      changelistMenu(targets),
      { separator: true },
      ...copyPathItems(targetFiles.map((f) => f.path)),
      { ...menuActionIcon('reveal'), label: t(shellApi.revealLabelKey), onClick: () => void shellApi.revealInFolder(`${path}/${file.path}`) },
      { ...menuActionIcon('openWith'), label: t('composer.openDefaultApp'), onClick: () => void shellApi.openPath(`${path}/${file.path}`) },
      // The editor rows come first, then the apps, as in the folder menus.
      ...openWithMenuItems(
        `${path}/${file.path}`,
        defaultOpenApp,
        {
          openWithDefault: (name) => interp(t('fileTree.openWithApp'), { name }),
          openWith: t('fileTree.openWith')
        },
        editor
      ).map((item, i): MenuItem => ({
        ...menuActionIcon(i < editorMenuItems(editor, { path: `${path}/${file.path}` }).length ? 'openEditor' : 'openWith'),
        ...item
      })),
      ...(diffTool
        ? [
            {
              ...menuActionIcon('compare'),
              label: interp(t('difftool.openDiff'), { tool: diffTool }),
              onClick: () =>
                void diffToolApi.diff(path, file.path).then((err) => {
                  if (err) useUIStore.getState().toast('error', err)
                })
            }
          ]
        : []),
      {
        ...menuActionIcon('purgeFromHistory'),
        label: t('cmd.historyPurge'),
        danger: true,
        onClick: () =>
          useUIStore.getState().openModal({ kind: 'history-purge', repoPath: path, initialPath: file.path })
      },
      { separator: true },
      {
        ...menuActionIcon('discardChanges'),
        label: t('composer.discardChanges'),
        danger: true,
        onClick: () => void repoActions.discardChanges(path, targetFiles, { label })
      },
      ...buildIgnoreMenu(targetFiles, label)
    ])
  }

  const handleFolderContext = (list: ListName, files: FileEntry[]) => (folderPath: string, e: React.MouseEvent) => {
    e.preventDefault()
    const inFolder = files.filter((f) => f.path === folderPath || f.path.startsWith(`${folderPath}/`))
    const targets = inFolder.map((f) => f.path)
    if (targets.length === 0) return
    const label = `"${folderPath}/" (${targets.length} file${targets.length === 1 ? '' : 's'})`
    useUIStore.getState().openContextMenu(e.clientX, e.clientY, [
      list === 'staged'
        ? { ...menuActionIcon('unstageFile'), label: interp(t('composer.unstageFolderN'), { n: targets.length }), onClick: () => void repoActions.unstage(path, targets) }
        : { ...menuActionIcon('stageFile'), label: interp(t('composer.stageFolderN'), { n: targets.length }), onClick: () => void repoActions.stage(path, targets) },
      { separator: true },
      { ...menuActionIcon('reveal'), label: t(shellApi.revealLabelKey), onClick: () => void shellApi.revealInFolder(`${path}/${folderPath}`) },
      { ...menuActionIcon('copy'), label: t('common.copyFolderPath'), onClick: () => void navigator.clipboard.writeText(`${path}/${folderPath}`) },
      { separator: true },
      {
        ...menuActionIcon('discardChanges'),
        label: t('composer.discardFolder'),
        danger: true,
        onClick: () => void repoActions.discardChanges(path, inFolder, { label })
      },
      ...buildIgnoreMenu(inFolder, `"${folderPath}/"`, folderPath)
    ])
  }

  // The row action is an icon, not a label: a per-file "Stage file" button
  // repeated down a tree crowds out the filenames it belongs to. The wording
  // survives as the tooltip and the accessible name.
  const stageAction = (list: ListName) => (file: FileEntry) => {
    const label = list === 'staged' ? t('composer.unstageFile') : t('composer.stageFile')
    return (
      <button
        className={`btn ghost tiny file-stage-btn icon-only ${list === 'staged' ? 'act-unstage' : 'act-stage'}`}
        title={label}
        aria-label={label}
        onClick={(e) => {
          e.stopPropagation()
          const targets = pathsFor(list, file)
          if (list === 'staged') void repoActions.unstage(path, targets)
          else void repoActions.stage(path, targets)
          setSelection({ list, paths: new Set() })
        }}
      >
        {list === 'staged' ? <Minus size={12} /> : <Plus size={12} />}
      </button>
    )
  }

  const folderStageAction = (list: ListName, files: FileEntry[]) => (folderPath: string) => {
    const targets = files
      .filter((f) => f.path === folderPath || f.path.startsWith(`${folderPath}/`))
      .map((f) => f.path)
    if (targets.length === 0) return null
    const label = list === 'staged' ? t('composer.unstageFolder') : t('composer.stageFolder')
    return (
      <button
        className={`btn ghost tiny file-stage-btn icon-only ${list === 'staged' ? 'act-unstage' : 'act-stage'}`}
        title={label}
        aria-label={label}
        onClick={(e) => {
          e.stopPropagation()
          if (list === 'staged') void repoActions.unstage(path, targets)
          else void repoActions.stage(path, targets)
          setSelection({ list, paths: new Set() })
        }}
      >
        {list === 'staged' ? <Minus size={12} /> : <Plus size={12} />}
      </button>
    )
  }

  const selectedCount = (list: ListName): number => (selection.list === list ? selection.paths.size : 0)

  // Replaces the summary and description; the banner it leaves offers Undo.
  const generation = useCommitGeneration({
    repoPath: path,
    keepKey: `composer:${path}`,
    branch: repo.branches.current,
    diff: async () => {
      if (staged.length === 0) {
        toast('info', t('composer.stageFirst'))
        return ''
      }
      return gitApi.stagedDiff(path)
    },
    current: { summary, description },
    apply: (draft) => {
      histIdx.current = -1
      setSummary(draft.summary)
      setDescription(draft.description)
    }
  })

  const autoStageWithAI = async (): Promise<void> => {
    if (unstaged.length === 0) return
    setAiStageBusy(true)
    try {
      const files = unstaged.map((f) => ({ path: f.path, status: f.status }))
      const result = await aiApi.smartStage(files, { ...aiFor('commit'), cliCwd: repo.path })
      if (result.toStage.length === 0) {
        toast('info', t('composer.smartStageNothing'))
        return
      }
      await repoActions.stage(path, result.toStage)
      const skipped = files.length - result.toStage.length
      const msg = skipped > 0
        ? interp(t('composer.smartStageFound'), { n: result.toStage.length, skipped, reason: result.reason })
        : interp(t('composer.smartStageFoundSimple'), { n: result.toStage.length, reason: result.reason })
      toast('success', msg)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setAiStageBusy(false)
    }
  }

  const runCommit = async (message: string): Promise<void> => {
    const clear = (): void => {
      generation.dismissGenerationBanner()
      setSummary('')
      setDescription('')
      setAmend(false)
      setFileView(null)
    }
    // A hook that stops the commit leads to "Commit without hooks": landing
    // that way clears the composer just as a plain commit does.
    const ok = await repoActions.commit(path, message, amend, false, clear)
    if (ok) clear()
  }

  const doCommit = async (): Promise<void> => {
    let message = description.trim() ? `${summary.trim()}\n\n${description.trim()}` : summary.trim()
    if (!message) return
    const trailer = coAuthorTrailer(useSettingsStore.getState().activeAI())
    if (trailer && !message.includes(trailer)) {
      message = `${message}\n\n${trailer}`
    }
    // Trailers the repository asks every commit to carry (`Refs: {ticket}`…).
    // Dropped rather than half-written when their placeholder has nothing to
    // fill it — see configTrailers.
    message = appendTrailers(
      message,
      configTrailers(repoConfig, { ticket: parseTicketPrefix(summary).ticket || branchTicket, branch: repo.branches.current })
    )
    // Pre-commit guard: flag credential-looking files, oversized blobs and build
    // noise before they enter history. The first two are hard to fully erase
    // later; the third is merely certain to conflict forever.
    const flagged: { path: string; reason: string }[] = []
    for (const f of staged) {
      if (isSecretFile(f.path)) flagged.push({ path: f.path, reason: t('composer.reasonSecret') })
      // Build and editor droppings: not dangerous, just worthless to everyone
      // but the person who generated them, and a conflict on every merge.
      else if (isBuildNoise(f.path)) flagged.push({ path: f.path, reason: t('composer.reasonBuildNoise') })
    }
    if (largeFileKb > 0) {
      const sizes = await gitApi
        .fileSizes(path, staged.map((f) => f.path))
        .catch(() => ({}) as Record<string, { size: number; binary: boolean }>)
      for (const f of staged) {
        const info = sizes[f.path]
        if (info && info.size > largeFileKb * 1024 && !flagged.some((x) => x.path === f.path)) {
          flagged.push({ path: f.path, reason: `${fmtBytes(info.size)}${info.binary ? ', binary' : ''}` })
        }
      }
    }
    // Protected-branch warning (committing straight to main/master/…).
    const protectedList = await gitApi.protectedBranches(path).catch(() => [] as string[])
    const onProtected = !amend && protectedList.includes(repo.branches.current)

    if (flagged.length > 0 || onProtected) {
      const all = flagged.map((f) => f.path)
      const parts: string[] = []
      if (onProtected) parts.push(`• ${interp(t('composer.protectedWarning'), { branch: repo.branches.current })}`)
      for (const f of flagged) parts.push(`• ${f.path} (${f.reason})`)
      useUIStore.getState().openModal({
        kind: 'confirm',
        danger: true,
        title: onProtected && flagged.length === 0 ? t('composer.commitProtectedTitle') : t('composer.commitAnywayTitle'),
        message: `${interp(t('composer.commitProtectedMsg'), { warnings: `${parts.join('\n')}\n\n${t('composer.guardConsequences')}` })}${
          onProtected ? `\n\n${t('confirm.protectedHint')}` : ''
        }`,
        confirmLabel: t('composer.commitAnywayConfirm'),
        onConfirm: () => void runCommit(message),
        // Untrack when files were flagged; otherwise point at the list that
        // caused this warning, since it is editable.
        secondaryLabel: all.length > 0 ? t('composer.ignoreUntrackSecondary') : onProtected ? t('confirm.protectedManage') : undefined,
        onSecondary:
          all.length > 0
            ? () => void repoActions.ignoreAndUntrack(
                path,
                all,
                [...new Set(all.map((p) => (isBuildNoise(p) ? ignoreLineFor(p) : p)))]
              )
            : onProtected
              ? () => useUIStore.getState().openModal({ kind: 'repo-settings', repoPath: path, tab: 'general' })
              : undefined
      })
      return
    }
    await runCommit(message)
  }

  // Partition the remaining space between the Unstaged and Staged lists.
  const ratio = Math.min(0.88, Math.max(0.12, layout.composerUnstagedRatio ?? 0.5))
  const bothExpanded = !layout.composerUnstagedCollapsed && !layout.composerStagedCollapsed
  const showSplitHandle = bothExpanded
  const unstagedStyle: React.CSSProperties = layout.composerUnstagedCollapsed
    ? { flex: '0 0 auto' }
    : { flex: bothExpanded ? `${ratio} 1 0` : '1 1 0' }
  const stagedStyle: React.CSSProperties = layout.composerStagedCollapsed
    ? { flex: '0 0 auto' }
    : { flex: bothExpanded ? `${1 - ratio} 1 0` : '1 1 0' }

  return (
    <div className="composer">
      <div className="panel-toolbar">
        <span className="panel-title">
          <ChangeSummary
            files={[...conflicted, ...staged, ...unstaged]}
            title={interp(
              conflicted.length + staged.length + unstaged.length === 1
                ? t('commitPanel.changedFile')
                : t('commitPanel.changedFiles'),
              { n: conflicted.length + staged.length + unstaged.length }
            )}
          />
          <em>{repo.branches.current}</em>
        </span>
        <ViewToggle />
      </div>

      <FileSearchBar value={filter} onChange={setFilter} />
      {contentHits && (
        <MatchSummary hits={contentHits} label={(n, files) => interp(t('search.summary'), { n, files })} />
      )}

      <div className={`composer-lists${splitDragging ? ' dragging' : ''}`}>
        {conflicted.length > 0 && (
          <div className={`stage-section conflict-section${layout.composerConflictedCollapsed ? ' collapsed' : ''}`}>
            <div
              className="stage-header conflict-header"
              onClick={() => setLayout({ composerConflictedCollapsed: !layout.composerConflictedCollapsed })}
            >
              <button
                className="stage-collapse"
                title={layout.composerConflictedCollapsed ? t('composer.expand') : t('composer.collapse')}
              >
                <ChevronDown size={13} className={`chevron${layout.composerConflictedCollapsed ? ' collapsed' : ''}`} />
              </button>
              <GitMerge size={13} />
              <span>{t('composer.conflictedFiles')}</span>
              <span className="sb-count">{active ? `${fConflicted.length}/${conflicted.length}` : conflicted.length}</span>
              <button
                className="btn ghost tiny conflict-mark-all"
                title={t('composer.markAllResolvedHint')}
                disabled={fConflicted.length === 0}
                onClick={(e) => {
                  e.stopPropagation()
                  // Staging a conflicted file is exactly git's "mark resolved".
                  void repoActions.stage(path, fConflicted.map((f) => f.path))
                }}
              >
                <CheckCheck size={12} /> {t('composer.markAllResolved')}
              </button>
            </div>
            <AnimatePresence initial={false}>
              {!layout.composerConflictedCollapsed && (
                <motion.div
                  className="stage-list"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                >
              <FileListView
                files={fConflicted}
                current={null}
                onFileClick={(f) => useUIStore.getState().setConflictView({ repoPath: path, file: f.path })}
                onFileContext={(f, e) => {
                  e.preventDefault()
                  useUIStore.getState().openContextMenu(e.clientX, e.clientY, [
                    {
                      label: t('composer.resolveConflicts'),
                      onClick: () => useUIStore.getState().setConflictView({ repoPath: path, file: f.path })
                    },
                    { label: t('composer.keepOurs'), onClick: () => void repoActions.conflictTakeSide(path, f.path, 'ours') },
                    { label: t('composer.keepTheirs'), onClick: () => void repoActions.conflictTakeSide(path, f.path, 'theirs') },
                    { label: t('composer.deleteFile'), danger: true, onClick: () => void repoActions.conflictTakeSide(path, f.path, 'delete') },
                    {
                      label: t('composer.markResolved'),
                      onClick: () => void repoActions.stage(path, [f.path])
                    },
                    { separator: true },
                    ...copyPathItems([f.path]),
                    { label: t(shellApi.revealLabelKey), onClick: () => void shellApi.revealInFolder(`${path}/${f.path}`) },
                    { label: t('composer.openDefaultApp'), onClick: () => void shellApi.openPath(`${path}/${f.path}`) },
                    ...openWithMenuItems(
                      `${path}/${f.path}`,
                      defaultOpenApp,
                      {
                        openWithDefault: (name) => interp(t('fileTree.openWithApp'), { name }),
                        openWith: t('fileTree.openWith')
                      },
                      editor
                    )
                  ])
                }}
                action={(f) => (
                  <button
                    className="btn ghost tiny file-stage-btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      useUIStore.getState().setConflictView({ repoPath: path, file: f.path })
                    }}
                  >
                    {t('composer.resolve')}
                  </button>
                )}
              />
              {active && fConflicted.length === 0 && <div className="sb-empty">{t('composer.noConflictsMatch')}</div>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <div
          ref={unstagedRef}
          className={`stage-section${layout.composerUnstagedCollapsed ? ' collapsed' : ''}`}
          style={unstagedStyle}
        >
          <div
            className="stage-header"
            onClick={() => setLayout({ composerUnstagedCollapsed: !layout.composerUnstagedCollapsed })}
          >
            <button
              className="stage-collapse"
              title={layout.composerUnstagedCollapsed ? t('composer.expand') : t('composer.collapse')}
            >
              <ChevronDown size={13} className={`chevron${layout.composerUnstagedCollapsed ? ' collapsed' : ''}`} />
            </button>
            <span>{t('composer.unstagedFiles')}</span>
            <span className="sb-count">{active ? `${fUnstaged.length}/${unstaged.length}` : unstaged.length}</span>
            <div className="stage-header-actions" onClick={(e) => e.stopPropagation()}>
              {aiEnabled && (
                <motion.button
                  className="btn ai-stage-btn"
                  title={t('composer.aiStageTitle')}
                  disabled={aiStageBusy || unstaged.length === 0}
                  onClick={() => void autoStageWithAI()}
                  whileTap={{ scale: 0.92 }}
                >
                  {aiStageBusy ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
                </motion.button>
              )}
              {aiEnabled && (
                // Not "what to stage" but "how to cut all of it into commits".
                <button
                  className="btn ai-stage-btn"
                  title={t('compose.open')}
                  aria-label={t('compose.open')}
                  disabled={unstaged.length + staged.length === 0}
                  onClick={() => useUIStore.getState().openModal({ kind: 'compose-commits', repoPath: path })}
                >
                  <Layers size={14} />
                </button>
              )}
              <button
                className="btn ghost tiny"
                disabled={unstaged.length === 0}
                onClick={() => {
                  if (selectedCount('unstaged') > 1) {
                    void repoActions.stage(path, [...selection.paths])
                    setSelection({ list: 'unstaged', paths: new Set() })
                  } else void repoActions.stageAll(path)
                }}
              >
                {selectedCount('unstaged') > 1 ? interp(t('composer.stageSelected'), { n: selectedCount('unstaged') }) : t('composer.stageAll')}
              </button>
              {/* Stash beside Stage all: the selected files when several are picked, as
                  Stage does; otherwise every change, through the same prompt as the toolbar. */}
              <button
                className="btn ghost tiny composer-stash-btn"
                disabled={unstaged.length === 0 && staged.length === 0}
                title={
                  selectedCount('unstaged') > 1
                    ? interp(t('composer.stashSelectedTitle'), { n: selectedCount('unstaged') })
                    : t('composer.stashAllTitle')
                }
                onClick={() => {
                  if (selectedCount('unstaged') > 1) {
                    void repoActions.stashPush(path, undefined, [...selection.paths], false)
                    setSelection({ list: 'unstaged', paths: new Set() })
                    return
                  }
                  useUIStore.getState().openModal({
                    kind: 'input',
                    title: t('stash.title'),
                    label: t('stash.msgLabel'),
                    placeholder: t('stash.msgPlaceholder'),
                    allowEmpty: true,
                    submitLabel: t('stash.submit'),
                    onSubmit: (msg) => void repoActions.stash(path, msg.trim() || undefined)
                  })
                }}
              >
                <Archive size={12} />
                {selectedCount('unstaged') > 1 ? interp(t('composer.stashSelected'), { n: selectedCount('unstaged') }) : t('composer.stashAll')}
              </button>
            </div>
          </div>
          {(changelists.length > 0 || pickedList !== null) && (
            <div className="changelist-bar" role="group" aria-label={t('changelist.bar')}>
              <button
                type="button"
                className={`crp-pill ${pickedList === null ? 'active' : ''}`}
                aria-pressed={pickedList === null}
                onClick={() => setPickedList(null)}
              >
                {t('changelist.all')}
              </button>
              <button
                type="button"
                className={`crp-pill ${pickedList === '' ? 'active' : ''}`}
                aria-pressed={pickedList === ''}
                onClick={() => setPickedList('')}
              >
                {t('changelist.default')}
              </button>
              {changelists.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className={`crp-pill ${pickedList === l.id ? 'active' : ''}`}
                  aria-pressed={pickedList === l.id}
                  title={t('changelist.chipTitle')}
                  onClick={() => setPickedList(l.id)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    useUIStore.getState().openContextMenu(e.clientX, e.clientY, [
                      {
                        label: t('changelist.stageOnly'),
                        // Committing a list: its files staged, everything else not.
                        onClick: () => {
                          const others = staged.map((f) => f.path).filter((p) => !l.files.includes(p))
                          void (others.length ? repoActions.unstage(path, others) : Promise.resolve(true)).then(() =>
                            l.files.length ? repoActions.stage(path, l.files) : true
                          )
                          setPickedList(l.id)
                        }
                      },
                      {
                        label: t('changelist.rename'),
                        onClick: () =>
                          useUIStore.getState().openModal({
                            kind: 'input',
                            title: t('changelist.rename'),
                            label: t('changelist.nameLabel'),
                            initial: l.name,
                            submitLabel: t('changelist.renameOk'),
                            onSubmit: (name) =>
                              name.trim() && saveChangelists(changelists.map((x) => (x.id === l.id ? { ...x, name: name.trim() } : x)))
                          })
                      },
                      {
                        label: t('changelist.delete'),
                        danger: true,
                        // Only the grouping goes; the changes stay in the working tree.
                        onClick: () => {
                          saveChangelists(changelists.filter((x) => x.id !== l.id))
                          if (pickedList === l.id) setPickedList(null)
                        }
                      }
                    ])
                  }}
                >
                  {l.name}
                  <span className="crp-pill-count">{l.files.length}</span>
                </button>
              ))}
              <button type="button" className="link-btn" onClick={() => newChangelist([])}>
                {t('changelist.newEllipsis')}
              </button>
            </div>
          )}
          <AnimatePresence initial={false}>
            {!layout.composerUnstagedCollapsed && (
              <motion.div
                className="stage-list"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <FileListView
                  files={fUnstaged}
                  current={currentUnstaged}
                  selected={selection.list === 'unstaged' ? selection.paths : undefined}
                  onFileClick={handleClick('unstaged')}
                  onFileContext={handleContext('unstaged', fUnstaged)}
                  onFolderContext={handleFolderContext('unstaged', fUnstaged)}
                  action={stageAction('unstaged')}
                  folderAction={folderStageAction('unstaged', fUnstaged)}
                  matches={hitsByFile ?? undefined}
                  matchRe={contentRe}
                  activeLine={fileView?.line ?? null}
                  onMatchClick={openMatch('unstaged', fUnstaged)}
                />
                {unstaged.length === 0 && <div className="sb-empty">{t('composer.workingTreeClean')}</div>}
                {unstaged.length > 0 && fUnstaged.length === 0 && (
                  <div className="sb-empty">{t('composer.noFilesMatch')}</div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {showSplitHandle && (
          <div
            className="resize-handle rh-y composer-split-rh"
            onPointerDown={startSplitDrag}
            role="separator"
            aria-orientation="horizontal"
          />
        )}

        <div
          ref={stagedRef}
          className={`stage-section${layout.composerStagedCollapsed ? ' collapsed' : ''}`}
          style={stagedStyle}
        >
          <div
            className="stage-header"
            onClick={() => setLayout({ composerStagedCollapsed: !layout.composerStagedCollapsed })}
          >
            <button
              className="stage-collapse"
              title={layout.composerStagedCollapsed ? t('composer.expand') : t('composer.collapse')}
            >
              <ChevronDown size={13} className={`chevron${layout.composerStagedCollapsed ? ' collapsed' : ''}`} />
            </button>
            <span>{t('composer.stagedFiles')}</span>
            <span className="sb-count">{active ? `${fStaged.length}/${staged.length}` : staged.length}</span>
            <button
              className="btn ghost tiny"
              disabled={staged.length === 0}
              onClick={(e) => {
                e.stopPropagation()
                if (selectedCount('staged') > 1) {
                  void repoActions.unstage(path, [...selection.paths])
                  setSelection({ list: 'staged', paths: new Set() })
                } else void repoActions.unstageAll(path)
              }}
            >
              {selectedCount('staged') > 1 ? interp(t('composer.unstageSelected'), { n: selectedCount('staged') }) : t('composer.unstageAll')}
            </button>
          </div>
          <AnimatePresence initial={false}>
            {!layout.composerStagedCollapsed && (
              <motion.div
                className="stage-list"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <FileListView
                  files={fStaged}
                  current={currentStaged}
                  selected={selection.list === 'staged' ? selection.paths : undefined}
                  onFileClick={handleClick('staged')}
                  onFileContext={handleContext('staged', fStaged)}
                  onFolderContext={handleFolderContext('staged', fStaged)}
                  action={stageAction('staged')}
                  folderAction={folderStageAction('staged', fStaged)}
                  matches={hitsByFile ?? undefined}
                  matchRe={contentRe}
                  activeLine={fileView?.line ?? null}
                  onMatchClick={openMatch('staged', fStaged)}
                />
                {staged.length === 0 && <div className="sb-empty">{t('composer.nothingStaged')}</div>}
                {staged.length > 0 && fStaged.length === 0 && (
                  <div className="sb-empty">{t('composer.noFilesMatch')}</div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="commit-box">
        <CommitMessageEditor
          repoPath={path}
          branch={repo.branches.current}
          scopes={declaredScopes}
          summary={summary}
          description={description}
          setSummary={setSummaryFromEditor}
          setDescription={setDescription}
          fillTicketFromBranch={wantsBranchTicket}
          readOnly={generation.state.phase === 'generating'}
          summaryRef={summaryRef}
          onSummaryKeyDown={(e) => {
            const recents = recentMessages
            if (e.key === 'ArrowUp' && recents.length) {
              e.preventDefault()
              if (histIdx.current === -1) histSaved.current = summary
              histIdx.current = Math.min(histIdx.current + 1, recents.length - 1)
              setSummary(recents[histIdx.current])
            } else if (e.key === 'ArrowDown' && histIdx.current >= 0) {
              e.preventDefault()
              histIdx.current -= 1
              setSummary(histIdx.current === -1 ? histSaved.current : recents[histIdx.current])
            }
          }}
          afterDescription={aiEnabled && <CommitAIGenerate gen={generation} disabled={staged.length === 0} />}
        />
        <div className="commit-actions">
          <label className="amend-check">
            <input
              type="checkbox"
              checked={amend}
              onChange={(e) => {
                const on = e.target.checked
                setAmend(on)
                // Prefill the composer with HEAD's message so amend doesn't start blank.
                if (on && !summary.trim() && !description.trim()) {
                  void gitApi.getCommitMessage(path, 'HEAD').then((msg) => {
                    const text = msg.trim()
                    if (!text) return
                    const [first, ...rest] = text.split('\n')
                    setSummary(first)
                    setDescription(rest.join('\n').trim())
                  })
                }
              }}
            />
            {t('commit.amendToggle')}
          </label>
          <motion.button
            className="btn primary commit-btn"
            disabled={inflight || (!summary.trim() && !amend) || (staged.length === 0 && !amend)}
            onClick={() => void doCommit()}
            whileTap={{ scale: 0.97 }}
          >
            {amend
              ? t('composer.amendLast')
              : interp(t('composer.commitN'), {
                  files: staged.length
                    ? interp(t('composer.nFiles'), { n: staged.length })
                    : ''
                }).trim()}
          </motion.button>
          <button
            className="btn ghost small discard-btn"
            title={t('composer.discardEverything')}
            disabled={staged.length + unstaged.length === 0}
            onClick={() => void repoActions.discardChanges(path, [...staged, ...unstaged], { all: true })}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}
