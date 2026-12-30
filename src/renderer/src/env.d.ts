/// <reference types="vite/client" />

interface TermApi {
  create(cwd: string, cols: number, rows: number, shell?: string, poshTheme?: string): Promise<number>
  input(id: number, data: string): void
  resize(id: number, cols: number, rows: number): void
  kill(id: number): void
  procName(id: number): Promise<string>
  completions(id: number, kind: string): Promise<unknown>
  poshThemes(): Promise<{ dir: string | null; exe: string | null; themes: string[] }>
  poshPreview(theme: string): Promise<string | null>
  /** macOS/Linux: the detected login shell and the usable /etc/shells entries. */
  shells(): Promise<{ system: string; shells: string[] }>
  /** The custom shell a new terminal could not start, once, or null. */
  shellNotice(id: number): Promise<{ missing: string; used: string } | null>
  onData(id: number, cb: (data: string) => void): () => void
  onExit(id: number, cb: () => void): () => void
}

interface LaunchApi {
  resolveInputs(dir: string, inputs: import('../../shared/types').LaunchInput[]): Promise<import('../../shared/types').LaunchInputResolution>
  discover(repoPath: string): Promise<import('../../shared/types').LaunchGroup[]>
  run(payload: {
    dir: string
    config: import('../../shared/types').LaunchConfig
    configs?: import('../../shared/types').LaunchConfig[]
    tasks: import('../../shared/types').LaunchTask[]
    inputValues?: Record<string, string>
    skipTasks?: string[]
    cols: number
    rows: number
  }): Promise<{ id: number } | { error: string }>
  runTasks(payload: {
    dir: string
    tasks: import('../../shared/types').LaunchTask[]
    labels: string[]
    inputValues?: Record<string, string>
    cols: number
    rows: number
  }): Promise<{ id: number } | { error: string }>
  attach(id: number): void
  input(id: number, data: string): void
  resize(id: number, cols: number, rows: number): void
  signal(id: number, action: 'pause' | 'resume'): void
  stop(id: number): void
  onData(id: number, cb: (data: string) => void): () => void
  onDevTools(id: number, cb: (found: { url: string; name: string }) => void): () => void
  onExit(id: number, cb: (code: number) => void): () => void
}

interface PreloadApi {
  platform: string
  shotMode: boolean
  scrollDebug: { enabled: boolean; push(line: string): void }
  git(method: string, ...args: unknown[]): Promise<unknown>
  onCloneProgress(cb: (p: import('../../shared/types').CloneProgress) => void): () => void
  /** Live stdout/stderr of a running `git bisect run`. */
  onBisectOutput(cb: (chunk: string) => void): () => void
  localci: {
    status(): Promise<unknown>
    workflows(repoPath: string): Promise<unknown>
    workflowText(repoPath: string, workflowFile: string): Promise<unknown>
    run(repoPath: string, workflowFile: string): Promise<unknown>
    cancel(repoPath: string): Promise<unknown>
    record(repoPath: string, workflowFile: string, ok: boolean): Promise<unknown>
    verdicts(repoPath: string): Promise<unknown>
    runAt(repoPath: string, workflowFile: string, sha: string): Promise<unknown>
    resolveRange(repoPath: string, spec: string, limit: number): Promise<unknown>
    sweep(repoPath: string, workflowFile: string, shas: string[]): Promise<unknown>
    onData(cb: (p: { repoPath: string; chunk: string }) => void): () => void
    onSweepProgress(cb: (p: unknown) => void): () => void
  }
  getPathForFile(file: File): string
  keychain: {
    onAsk(cb: (payload: { reason: string; adopted: boolean }) => void): () => void
    answer(granted: boolean): Promise<void>
    status(): Promise<{
      consent: import('../../shared/types').KeychainConsent
      explained: boolean
      available: boolean | null
    }>
    set(granted: boolean): Promise<boolean>
    onUnlocked(cb: () => void): () => void
  }
  selectDirectory(title?: string): Promise<string | null>
  selectDirectories(title?: string): Promise<string[]>
  savePatch(defaultName: string, content: string): Promise<string | null>
  openPatch(): Promise<{ path: string; content: string } | null>
  saveBinary(
    defaultName: string,
    data: Uint8Array,
    filters?: { name: string; extensions: string[] }[]
  ): Promise<string | null>
  /** Pick a destination path; writes nothing (git produces the file). */
  choosePath(
    title: string,
    defaultName: string,
    filters?: { name: string; extensions: string[] }[]
  ): Promise<string | null>
  /** Pick an existing file, by path only. */
  openFilePath(title: string, filters?: { name: string; extensions: string[] }[]): Promise<string | null>
  openExternal(url: string): Promise<void>
  appVersion(): Promise<string>
  appReleases(): Promise<import('../../shared/types').AppRelease[]>
  /** True once, on the first start after settings were copied from a pre-4.39 install. */
  shell: {
    showItemInFolder(fullPath: string): Promise<void>
    openPath(fullPath: string): Promise<string>
    openWithPicker(fullPath: string): Promise<string>
    pickApplication(): Promise<{ name: string; path: string } | null>
    openWithApp(targetPath: string, appPath: string): Promise<string>
    writeFiles(repoPath: string, files: unknown[]): Promise<void>
  }
  difftool: {
    config(repoPath: string): Promise<import('../../shared/diffTools').DiffToolConfig>
    set(
      repoPath: string,
      values: { diffTool?: string; mergeTool?: string; keepBackup?: boolean },
      scope: 'global' | 'repo'
    ): Promise<void>
    diff(repoPath: string, file: string, rev?: string, tool?: string): Promise<string>
    merge(repoPath: string, file: string, tool?: string): Promise<string>
    range(repoPath: string, from: string, to: string, file?: string, tool?: string): Promise<string>
  }
  ssh: {
    status(): Promise<import('../../shared/sshKeys').SshStatus>
    generate(name: string, comment: string, passphrase: string): Promise<string>
    addToAgent(publicKeyPath: string, passphrase: string): Promise<string>
    removeFromAgent(publicKeyPath: string): Promise<string>
    test(host: string): Promise<import('../../shared/sshKeys').SshTest>
  }
  editor: {
    detect(): Promise<import('../../shared/editors').DetectedEditor[]>
    open(
      setting: import('../../shared/editors').EditorSetting,
      target: { path: string; line?: number; col?: number; isDir?: boolean; repo?: string }
    ): Promise<string>
  }
  settings: {
    get(): Promise<unknown>
    unlock(): Promise<unknown>
    set(settings: unknown, generation?: number, options?: unknown): Promise<unknown>
    moveAside(): Promise<unknown>
    secretsState(): Promise<unknown>
    replaceUnreadableStore(): Promise<boolean>
    importFile(): Promise<unknown>
    /** With a non-empty password the file is written encrypted. */
    exportFile(settings: unknown, password?: string): Promise<boolean>
    decryptImport(raw: unknown, password: string): Promise<unknown>
  }
  ai: {
    commitMessage(diff: string, cfg: unknown, ctx: unknown): Promise<unknown>
    listModels(cfg: unknown, force?: boolean): Promise<unknown>
    signInSubscription(binary: string, path: string, requestId: string): Promise<unknown>
    cancelSubscriptionSignIn(requestId: string): Promise<void>
    readPlanLimits(binary: string, path: string): Promise<unknown>
    testSubscription(binary: string, path: string): Promise<unknown>
    detectCli(opts?: { versions?: boolean }): Promise<unknown>
    explainCode(code: string, lang: string, cfg: unknown): Promise<unknown>
    explainChange(req: unknown, cfg: unknown): Promise<unknown>
    composeCommits(units: unknown, style: string, cfg: unknown): Promise<unknown>
    editSelection(req: unknown, cfg: unknown): Promise<unknown>
    hoverExplain(req: unknown, cfg: unknown): Promise<unknown>
    resolveConflict(file: string, content: string, cfg: unknown): Promise<unknown>
    generateConfig(repoName: string, artifacts: unknown[], context: string, cfg: unknown): Promise<unknown>
    suggestArtifacts(repoName: string, selectedTools: string[], context: string, alreadySelected: unknown[], cfg: unknown): Promise<unknown>
    smartStage(files: unknown[], cfg: unknown): Promise<unknown>
    generateAppTheme(prompt: string, cfg: unknown): Promise<unknown>
    generateCodeTheme(prompt: string, cfg: unknown): Promise<unknown>
    generateGraphPalette(prompt: string, cfg: unknown): Promise<unknown>
    generateIconPalette(prompt: string, cfg: unknown): Promise<unknown>
    generateBranchName(description: string, cfg: unknown, ctx: unknown): Promise<unknown>
    prDescription(commits: string, diff: string, cfg: unknown): Promise<unknown>
    planActions(prompt: string, status: unknown, cfg: unknown): Promise<unknown>
    repoChat(repoPath: string, messages: unknown, cfg: unknown, attachments: unknown): Promise<unknown>
    repoChatFinalize(repoPath: string, messages: unknown, result: unknown, cfg: unknown): Promise<unknown>
    onRepoChatProgress(cb: (p: import('../../shared/types').RepoChatProgress) => void): () => void
    onRequestEvent(cb: (event: import('../../shared/types').AIRequestEvent) => void): () => void
    answerSlow(id: number, choice: import('../../shared/types').AISlowChoice): Promise<unknown>
    cancelRequest(tag: string): Promise<unknown>
  }
  aiReviews: {
    list(): Promise<unknown>
    start(request: unknown, cfg: unknown): Promise<unknown>
    continue(id: string, cfg: unknown, accountLabel: string, labels: unknown, ownRules: string): Promise<unknown>
    cancel(id: string): Promise<unknown>
    delete(id: string): Promise<unknown>
    mark(id: string, patch: unknown): Promise<unknown>
    language(repoPath: string): Promise<unknown>
    onEvent(cb: (event: import('../../shared/aiReview').ReviewEvent) => void): () => void
  }
  wiki: {
    facts(repoPath: string): Promise<unknown>
    imports(repoPath: string, depth: number): Promise<unknown>
    get(repoPath: string, model: string): Promise<unknown>
    generate(repoPath: string, cfg: unknown): Promise<unknown>
    status(repoPath: string): Promise<unknown>
    cancel(repoPath: string): Promise<unknown>
    export(repoPath: string): Promise<unknown>
    clear(repoPath: string): Promise<unknown>
    savePage(repoPath: string, slug: string, markdown: string): Promise<unknown>
    chooseDir(repoPath: string): Promise<unknown>
    removeExport(repoPath: string): Promise<unknown>
    onProgress(cb: (payload: unknown) => void): () => void
  }
  analytics: {
    get(): Promise<unknown>
    clear(): Promise<unknown>
    setRetention(days: number): Promise<unknown>
  }
  profileAvatar: {
    get(id: string): Promise<unknown>
    pick(id: string, title: string, filterName: string): Promise<unknown>
    setData(id: string, dataUrl: string): Promise<unknown>
    remove(id: string): Promise<unknown>
    exportAll(ids: string[]): Promise<unknown>
    importAll(data: unknown): Promise<unknown>
  }
  avatars: {
    github(remoteUrl: string, repoPath: string, items: unknown, size: number): Promise<unknown>
    profileGithub(profileId: string, size: number): Promise<unknown>
  }
  vault: {
    list(repoPath: string): Promise<unknown>
    upsert(scope: string, repoPath: string, entry: unknown): Promise<unknown>
    remove(scope: string, repoPath: string, id: string): Promise<unknown>
    exportAll(): Promise<unknown>
    importAll(data: unknown): Promise<unknown>
    replaceUnreadable(): Promise<unknown>
  }
  repos: {
    list(): Promise<unknown>
    remember(repoPath: string): Promise<unknown>
    forget(repoPath: string): Promise<unknown>
    scan(rootList: unknown): Promise<unknown>
    locate(oldPath: string, newPath: string): Promise<unknown>
    refresh(paths: string[]): Promise<unknown>
    originUrls(): Promise<{ path: string; url: string }[]>
  }
  secureShare: {
    candidates(repoPath: string): Promise<unknown>
    export(repoPath: string, project: string, paths: string[], password: string): Promise<unknown>
    pick(): Promise<unknown>
    preview(bundlePath: string, password: string, repoPath: string): Promise<unknown>
    apply(bundlePath: string, password: string, repoPath: string, selected: string[]): Promise<unknown>
    exportV2(specs: unknown, project: string, password: string): Promise<unknown>
    openV2(bundlePath: string, password: string): Promise<unknown>
    previewRepoV2(
      bundlePath: string,
      password: string,
      sectionIndex: number,
      repoPath: string
    ): Promise<unknown>
    applyV2(bundlePath: string, password: string, plan: unknown): Promise<unknown>
    previewNotesV2(
      bundlePath: string,
      password: string,
      sectionIndex: number,
      repoPath: string
    ): Promise<unknown>
  }
  info: {
    list(repoPath: string): Promise<unknown>
    upsert(repoPath: string, entry: unknown): Promise<unknown>
    remove(repoPath: string, id: string): Promise<unknown>
    reorder(repoPath: string, ids: string[]): Promise<unknown>
    exportAll(): Promise<unknown>
    importAll(data: unknown): Promise<unknown>
  }
  fs: {
    pathsExist(paths: string[]): Promise<unknown>
    homeDir(): Promise<unknown>
  }
  env: {
    check(): Promise<unknown>
    checkNetwork(): Promise<unknown>
    checkGit(): Promise<unknown>
  }
  log: {
    get(): Promise<unknown>
    clear(): Promise<unknown>
  }
  hosting: {
    listRepos(provider: string, token: string, org?: string, profileId?: string): Promise<unknown>
    listAzureOrgs(token: string, profileId?: string): Promise<string[]>
    uploadSshKey(token: string, title: string, publicKey: string): Promise<unknown>
    listOwners(provider: string, token: string, org?: string, profileId?: string): Promise<unknown>
    accountOwner(provider: string, login: string, found: unknown, exceptProfileId: string): Promise<unknown>
    whoAmI(provider: string, token: string, org?: string, interactive?: boolean, link?: unknown, issuer?: string): Promise<unknown>
    createRepo(provider: string, token: string, opts: unknown, org?: string, profileId?: string): Promise<unknown>
    listPRs(repoPath: string, remoteUrl: string, tokens: unknown): Promise<unknown>
    listFinishedPRs(repoPath: string, remoteUrl: string, tokens: unknown): Promise<unknown>
    listReleases(repoPath: string, remoteUrl: string, tokens: unknown): Promise<unknown>
    ciStatuses(repoPath: string, remoteUrl: string, shas: string[], token: string): Promise<unknown>
    canAct(repoPath: string, remoteUrl: string): Promise<unknown>
    openCreatePR(remoteUrl: string, source: string, target: string): Promise<boolean>
    createPR(repoPath: string, remoteUrl: string, tokens: unknown, opts: unknown): Promise<unknown>
    prPickerOptions(repoPath: string, remoteUrl: string, tokens: unknown): Promise<unknown>
    prDetail(repoPath: string, remoteUrl: string, tokens: unknown, number: number): Promise<unknown>
    workItem(repoPath: string, remoteUrl: string, tokens: unknown, id: number): Promise<unknown>
    editPrWorkItems(repoPath: string, remoteUrl: string, tokens: unknown, number: number, change: unknown): Promise<unknown>
    commentOnLinkedItems(repoPath: string, remoteUrl: string, tokens: unknown, ids: unknown, body: unknown): Promise<unknown>
    editPrIssueLinks(repoPath: string, remoteUrl: string, tokens: unknown, number: number, change: unknown, keyword: unknown): Promise<unknown>
    getReferenceSummaries(repoPath: string, remoteUrl: string, tokens: unknown, queries: unknown): Promise<unknown>
    prComment(repoPath: string, remoteUrl: string, tokens: unknown, number: number, body: string): Promise<unknown>
    prUploadAttachment(
      repoPath: string,
      remoteUrl: string,
      tokens: unknown,
      number: number,
      name: string,
      bytes: Uint8Array
    ): Promise<unknown>
    prReplyReviewComment(
      repoPath: string,
      remoteUrl: string,
      tokens: unknown,
      number: number,
      inReplyTo: number | string,
      body: string
    ): Promise<unknown>
    prReplyReviewThread(
      repoPath: string,
      remoteUrl: string,
      tokens: unknown,
      number: number,
      commentId: number,
      body: string
    ): Promise<unknown>
    prCommentOnLine(
      repoPath: string,
      remoteUrl: string,
      tokens: unknown,
      number: number,
      anchor: unknown,
      body: string,
      revision: unknown
    ): Promise<unknown>
    prEditComment(repoPath: string, remoteUrl: string, tokens: unknown, number: number, handle: unknown, body: string): Promise<unknown>
    prDeleteComment(repoPath: string, remoteUrl: string, tokens: unknown, number: number, handle: unknown): Promise<unknown>
    ciRuns(repoPath: string, remoteUrl: string, tokens: unknown, branch?: string): Promise<unknown>
    ciRunJobs(repoPath: string, remoteUrl: string, tokens: unknown, runId: string): Promise<unknown>
    ciJobLog(repoPath: string, remoteUrl: string, tokens: unknown, runId: string, jobId: string): Promise<unknown>
    ciJobLogFull(repoPath: string, remoteUrl: string, tokens: unknown, runId: string, jobId: string, startLine?: number): Promise<unknown>
    ciRunAction(repoPath: string, remoteUrl: string, tokens: unknown, runId: string, action: string): Promise<unknown>
    ciWorkflows(repoPath: string, remoteUrl: string, tokens: unknown): Promise<unknown>
    ciDispatch(repoPath: string, remoteUrl: string, tokens: unknown, workflowId: string, ref: string, inputs?: unknown): Promise<unknown>
    getPrConflicts(repoPath: string, remoteUrl: string, tokens: unknown, number: number, target: string, fetchMode?: unknown): Promise<unknown>
    prDiffCommits(repoPath: string, remoteUrl: string, tokens: unknown, number: number): Promise<unknown>
    prFileContent(repoPath: string, remoteUrl: string, tokens: unknown, sha: string, path: string): Promise<unknown>
    prCheckLog(repoPath: string, remoteUrl: string, tokens: unknown, url: string): Promise<unknown>
    prChecks(repoPath: string, remoteUrl: string, tokens: unknown, number: number): Promise<unknown>
    prFiles(repoPath: string, remoteUrl: string, tokens: unknown, number: number, fetchMode?: unknown): Promise<unknown>
    onPrFilesFetching(cb: (p: unknown) => void): () => void
    prFileDiff(repoPath: string, remoteUrl: string, tokens: unknown, request: unknown): Promise<unknown>
    getPrFileCounts(repoPath: string, remoteUrl: string, tokens: unknown, requests: unknown): Promise<unknown>
    prListCommits(repoPath: string, remoteUrl: string, tokens: unknown, number: number): Promise<unknown>
    prListUpdates(repoPath: string, remoteUrl: string, tokens: unknown, number: number): Promise<unknown>
    prUpdateFiles(repoPath: string, remoteUrl: string, tokens: unknown, number: number, from: unknown, to: unknown): Promise<unknown>
    prReview(repoPath: string, remoteUrl: string, tokens: unknown, number: number, event: string, body: string): Promise<unknown>
    prSubmitReview(
      repoPath: string,
      remoteUrl: string,
      tokens: unknown,
      number: number,
      event: string,
      body: string,
      comments: unknown,
      revision: unknown
    ): Promise<unknown>
    prMerge(repoPath: string, remoteUrl: string, tokens: unknown, number: number, method: string, options?: unknown): Promise<unknown>
    prSetState(repoPath: string, remoteUrl: string, tokens: unknown, number: number, state: string): Promise<unknown>
    prSetDraft(repoPath: string, remoteUrl: string, tokens: unknown, number: number, draft: boolean): Promise<unknown>
    getPrMeta(repoPath: string, remoteUrl: string, tokens: unknown, number: number): Promise<unknown>
    editPrMeta(repoPath: string, remoteUrl: string, tokens: unknown, number: number, change: unknown): Promise<unknown>
    prSetTarget(repoPath: string, remoteUrl: string, tokens: unknown, number: number, target: string): Promise<unknown>
    listNotifications(token: string, all?: boolean): Promise<unknown>
    markNotificationRead(token: string, id: string): Promise<unknown>
    markAllNotificationsRead(token: string): Promise<unknown>
    listIssues(repoPath: string, remoteUrl: string, tokens: unknown): Promise<unknown>
    issueDetail(repoPath: string, remoteUrl: string, tokens: unknown, number: number): Promise<unknown>
    setIssueState(repoPath: string, remoteUrl: string, tokens: unknown, number: number, state: string): Promise<unknown>
    createIssue(repoPath: string, remoteUrl: string, tokens: unknown, opts: unknown): Promise<unknown>
    updatePR(repoPath: string, remoteUrl: string, tokens: unknown, number: number, patch: unknown): Promise<unknown>
    mergedPrHeads(repoPath: string, remoteUrl: string, tokens: unknown, branches: string[]): Promise<unknown>
    ensureStack(repoPath: string, remoteUrl: string, tokens: unknown, numbers: number[]): Promise<unknown>
    listMilestones(repoPath: string, remoteUrl: string, tokens: unknown): Promise<unknown>
    milestoneIssues(repoPath: string, remoteUrl: string, tokens: unknown, number: number): Promise<unknown>
  }
  term: TermApi
  launch: LaunchApi
  analyze: {
    run(repoPath: string): Promise<import('../../shared/types').AnalyzeResult>
    detect(repoPath: string): Promise<string[]>
    cancel(repoPath: string): void
  }
  tests: {
    run(repoPath: string): Promise<import('../../shared/types').TestRunResult>
    detect(repoPath: string): Promise<{ runner: import('../../shared/types').TestRunner | null; installed: boolean }>
    cancel(repoPath: string): void
  }
  todoScan: {
    run(repoPath: string): Promise<import('../../shared/types').TodoScanResult>
    cancel(repoPath: string): void
  }
  devices: {
    list(repoPath: string): Promise<import('../../shared/types').RunDeviceSnapshot>
    boot(
      device: import('../../shared/types').RunDevice
    ): Promise<{ ok: true } | { error: string }>
  }
  menu: {
    set(spec: unknown): Promise<void>
    onCommand(cb: (id: string) => void): () => void
  }
  editMenu: {
    setLabels(labels: unknown): Promise<void>
  }
  window: {
    /** Tells the main process the whole UI threw, so it can log and reload. */
    reportUiCrash(message: string): void
    minimize(): void
    maximize(): void
    close(): void
  }
  zoom: {
    get(): number
    set(factor: number): void
  }
  watch: {
    repo(path: string | null): Promise<void>
    onChange(cb: (payload: { path: string; light: boolean; muted?: import('../../shared/types').MutedChanges }) => void): () => void
  }
  updates: {
    getState(): Promise<import('../../shared/types').UpdateState>
    check(silent?: boolean): Promise<void>
    download(): Promise<void>
    install(): void
    onEvent(cb: (state: import('../../shared/types').UpdateState) => void): () => void
  }
  rollback: {
    releases(): Promise<import('../../shared/types').RollbackReleasesReply>
    support(): Promise<import('../../shared/types').RollbackSupport>
    getState(): Promise<import('../../shared/types').RollbackState>
    start(version: string): Promise<void>
    install(): void
    cancel(): Promise<void>
    onEvent(cb: (state: import('../../shared/types').RollbackState) => void): () => void
  }
  settingsBackups: {
    list(): Promise<import('../../shared/types').SettingsBackup[]>
    restore(name: string): Promise<'ok' | 'missing' | 'not-loaded' | 'backup-failed'>
    changedSince(name: string): Promise<string[] | null>
    reveal(name?: string): Promise<void>
  }
  cli: {
    isInstalled(): Promise<boolean>
    install(): Promise<import('../../shared/cli').CliInstallResult>
    uninstall(): Promise<import('../../shared/cli').CliInstallResult>
    status(): Promise<import('../../shared/cli').CliStatus>
    removeStale(): Promise<import('../../shared/cli').CliInstallResult>
    onOpenPath(cb: (payload: import('../../shared/cli').CliOpenPayload) => void): () => void
    onEdit(cb: (req: { file: string; sentinel: string; content: string }) => void): () => void
    finishEdit(sentinel: string, content: string | null): Promise<{ ok: boolean; error?: string }>
  }
}

declare global {
  interface Window {
    api: PreloadApi
  }
}

export {}
