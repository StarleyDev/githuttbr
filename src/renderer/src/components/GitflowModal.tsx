import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  GitBranch,
  GitMerge,
  GitPullRequest,
  Loader2,
  Play,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { gitApi, hostingApi } from "../infrastructure/api";
import { useUIStore } from "../stores/ui";
import { useRepoStore, repoActions } from "../stores/repo";
import { useSettingsStore } from "../stores/settings";
import type {
  GitflowConfig,
  GitflowKind,
  GitflowOverview,
  GitflowStatus,
} from "../../../shared/types";
import { useT, interp, type TranslationKey } from "../i18n";
import { timeAgo } from "../lib/timeAgo";
import {
  GITFLOW_RISK,
  getFlowLanes,
  getGitflowBase,
  getGitflowPrefix,
  getGitflowPreview,
  getGitflowTargets,
} from "../lib/gitflowView";

const KIND_LABEL: Record<GitflowKind, TranslationKey> = {
  feature: "gitflow.kindFeature",
  release: "gitflow.kindRelease",
  hotfix: "gitflow.kindHotfix",
};
const KINDS: GitflowKind[] = ["feature", "release", "hotfix"];

/**
 * Git flow: the map of what is open (main, hotfixes, releases, develop,
 * features), starting a branch with what it costs, the branches in progress,
 * and finishing the checked-out one — merged here in four visible steps, or
 * sent to the host as two pull requests when main and develop are protected.
 * The first visit shows the setup instead, with a preview of the names.
 */
export function GitflowModal({
  repoPath,
}: {
  repoPath: string;
}): React.JSX.Element {
  const t = useT();
  const openModal = useUIStore((s) => s.openModal);
  const closeModal = useUIStore((s) => s.closeModal);
  const toast = useUIStore((s) => s.toast);
  const repo = useRepoStore((s) => s.repos[repoPath]);
  const [status, setStatus] = useState<GitflowStatus | null>(null);
  const [overview, setOverview] = useState<GitflowOverview | null>(null);
  const [draft, setDraft] = useState<GitflowConfig | null>(null);
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<GitflowKind>("feature");
  const [name, setName] = useState("");
  const [tagIt, setTagIt] = useState(true);
  const [tagMessage, setTagMessage] = useState("");
  const [deleteRemote, setDeleteRemote] = useState(true);
  const [finishMode, setFinishMode] = useState<"merge" | "pr">("merge");
  const [busy, setBusy] = useState(false);
  const [openedPrs, setOpenedPrs] = useState<
    { target: string; url: string; number: number }[]
  >([]);

  const reload = useCallback(async (): Promise<void> => {
    const next = await gitApi.gitflowStatus(repoPath);
    setStatus(next);
    setDraft(next.config);
    setEditing(!next.initialized);
    if (next.initialized)
      setOverview(await gitApi.gitflowOverview(repoPath).catch(() => null));
  }, [repoPath]);

  // The current branch drives half of this dialog, so re-read when it moves.
  useEffect(() => {
    void reload();
  }, [reload, repo?.branches.current]);

  const lanes = useMemo(
    () =>
      status && overview
        ? getFlowLanes(status.config, overview, status.current)
        : [],
    [status, overview],
  );

  if (!status || !draft) return <div className="gitflow-modal" />;
  const { config, currentFlow } = status;
  const now = Date.now();
  const current = overview?.branches.find((b) => b.name === status.current);
  const origin =
    repo?.remotes.find((r) => r.name === "origin") ?? repo?.remotes[0];
  const upstream =
    repo?.branches.locals.find((b) => b.name === status.current)?.upstream ??
    null;

  const save = async (): Promise<void> => {
    await repoActions.gitflowInit(repoPath, draft);
    await reload();
  };

  const start = async (): Promise<void> => {
    if (!name.trim()) return;
    await repoActions.gitflowStart(repoPath, kind, name.trim());
    setName("");
    await reload();
  };

  const finishHere = (): void => {
    if (!currentFlow) return;
    const targets = getGitflowTargets(config, currentFlow.kind);
    const remoteToo = deleteRemote && !!upstream;
    openModal({
      kind: "confirm",
      danger: true,
      title: interp(t("confirm.gitflowFinish.title"), {
        branch: status.current,
      }),
      message:
        interp(t("confirm.gitflowFinish.message"), {
          branch: status.current,
          targets: targets.join(" + "),
        }) +
        (remoteToo
          ? ` ${interp(t("gitflow.finishRemoteToo"), { remote: upstream ?? "" })}`
          : ""),
      confirmLabel: t("confirm.gitflowFinish.ok"),
      onConfirm: () => {
        const branch = status.current;
        void repoActions
          .gitflowFinish(repoPath, currentFlow.kind, currentFlow.name, {
            tag: currentFlow.kind === "feature" ? false : tagIt,
            message: tagMessage.trim() || undefined,
          })
          .then(async (ok) => {
            // The remote copy goes after the local finish worked — and it is the
            // one part the finish's undo cannot bring back, as the confirm said.
            if (ok && remoteToo && upstream) {
              const remote = upstream.split("/")[0];
              await repoActions.deleteRemoteBranch(repoPath, remote, branch);
            }
            await reload();
          });
      },
    });
  };

  const finishByPullRequests = async (): Promise<void> => {
    if (!currentFlow || !origin) return;
    setBusy(true);
    try {
      const branch = status.current;
      if (!(await repoActions.push(repoPath, false, false, branch))) return;
      const profile = useSettingsStore.getState().activeProfile();
      const tokens = {
        github: profile.githubToken || undefined,
        azure: profile.azureToken || undefined,
        gitlab: profile.gitlabToken || undefined,
        bitbucket: profile.bitbucketToken || undefined,
        forgejo: profile.forgejoToken || undefined,
      };
      const title = interp(
        t(
          currentFlow.kind === "release"
            ? "gitflow.prTitleRelease"
            : currentFlow.kind === "hotfix"
              ? "gitflow.prTitleHotfix"
              : "gitflow.prTitleFeature",
        ),
        {
          name: currentFlow.name,
        },
      );
      const opened: { target: string; url: string; number: number }[] = [];
      for (const target of getGitflowTargets(config, currentFlow.kind)) {
        const res = await hostingApi.createPR(repoPath, origin.url, tokens, {
          title,
          body: interp(t("gitflow.prBody"), { branch, target }),
          source: branch,
          target,
          draft: false,
        });
        opened.push({ target, url: res.url, number: res.number });
      }
      setOpenedPrs(opened);
      toast("success", interp(t("gitflow.prsOpened"), { n: opened.length }));
    } catch (err) {
      toast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const header = (
    <header className="gf-head">
      <GitMerge size={17} className="gf-head-icon" />
      <h3>{t("gitflow.title")}</h3>
      {!editing && status.initialized && (
        <>
          <span className="gf-gap" />
          <span className="gf-layout">
            <code className="gf-main">{config.main}</code>
            <code className="gf-develop">{config.develop}</code>
            <code className="gf-layout-prefixes">
              {`${config.featurePrefix} · ${config.releasePrefix} · ${config.hotfixPrefix} · ${t("gitflow.tagShort")} ${config.versionTagPrefix}`}
            </code>
            <button
              type="button"
              className="btn ghost tiny"
              onClick={() => setEditing(true)}
            >
              <Settings2 size={12} /> {t("gitflow.editLayout")}
            </button>
          </span>
        </>
      )}
      {editing && !status.initialized && (
        <span className="gf-first">{t("gitflow.firstTime")}</span>
      )}
    </header>
  );

  if (editing) {
    const preview = getGitflowPreview(draft);
    const field = (
      label: string,
      key: keyof GitflowConfig,
      tone: string,
      hint?: React.ReactNode,
    ): React.JSX.Element => (
      <label className="gf-field">
        <span>{label}</span>
        <input
          className={`modal-input mono gf-tone-${tone}`}
          value={draft[key]}
          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
        />
        {hint}
      </label>
    );
    const flowBranches = (repo?.branches.locals ?? [])
      .map((b) => b.name)
      .filter((n) =>
        [draft.featurePrefix, draft.releasePrefix, draft.hotfixPrefix].some(
          (p) => p && n.startsWith(p),
        ),
      );
    return (
      <div className="gitflow-modal gf">
        {header}
        <p className="settings-hint">{t("gitflow.setupIntro")}</p>
        <div className="gf-setup">
          <div className="gf-setup-fields">
            <section className="gf-card">
              <h4>{t("gitflow.permanent")}</h4>
              <div className="gf-grid two">
                {field(
                  t("gitflow.mainBranch"),
                  "main",
                  "main",
                  <span className={`gf-note ${status.hasMain ? "" : "warn"}`}>
                    {t(
                      status.hasMain ? "gitflow.exists" : "gitflow.missingMain",
                    )}
                  </span>,
                )}
                {field(
                  t("gitflow.developBranch"),
                  "develop",
                  "develop",
                  <span
                    className={`gf-note ${status.hasDevelop ? "" : "warn"}`}
                  >
                    {status.hasDevelop
                      ? t("gitflow.exists")
                      : interp(t("gitflow.willCreate"), { main: draft.main })}
                  </span>,
                )}
              </div>
            </section>
            <section className="gf-card">
              <h4>{t("gitflow.prefixes")}</h4>
              <div className="gf-grid four">
                {field(t("gitflow.kindFeature"), "featurePrefix", "feature")}
                {field(t("gitflow.kindRelease"), "releasePrefix", "release")}
                {field(t("gitflow.kindHotfix"), "hotfixPrefix", "hotfix")}
                {field(t("gitflow.tagPrefix"), "versionTagPrefix", "main")}
              </div>
            </section>
          </div>
          <aside
            className="gf-card gf-preview"
            aria-label={t("gitflow.preview")}
          >
            <span className="gf-overline">{t("gitflow.preview")}</span>
            <span className="gf-preview-row">
              <span>{t("gitflow.previewFeature")}</span>
              <code className="gf-tone-feature">{preview.feature}</code>
            </span>
            <span className="gf-preview-row">
              <span>{t("gitflow.previewRelease")}</span>
              <code className="gf-tone-release">{preview.release}</code>
            </span>
            <span className="gf-preview-row">
              <span>{t("gitflow.previewHotfix")}</span>
              <code className="gf-tone-hotfix">{preview.hotfix}</code>
            </span>
            <span className="gf-preview-row">
              <span>{t("gitflow.previewTag")}</span>
              <code className="gf-tone-main">{preview.tag}</code>
            </span>
            {flowBranches.length > 0 && (
              <p className="settings-hint">
                {interp(t("gitflow.previewExisting"), {
                  branches: flowBranches.slice(0, 3).join(", "),
                })}
              </p>
            )}
          </aside>
        </div>
        <div className="modal-actions">
          <span className="gf-foot-note">
            {!status.hasDevelop &&
              interp(t("gitflow.createsDevelop"), {
                branch: draft.develop,
                main: draft.main,
              })}
          </span>
          <button
            className="btn ghost"
            type="button"
            onClick={() =>
              status.initialized ? setEditing(false) : closeModal()
            }
          >
            {t("common.cancel")}
          </button>
          <button
            className="btn primary"
            type="button"
            onClick={() => void save()}
          >
            <Check size={13} /> {t("gitflow.setUp")}
          </button>
        </div>
      </div>
    );
  }

  const startBranch = getGitflowPrefix(config, kind) + name.trim();
  const inProgress = overview?.branches ?? [];

  return (
    <div className="gitflow-modal gf">
      {header}
      <p className="settings-hint">
        {interp(t("gitflow.introMap"), {
          develop: config.develop,
          main: config.main,
        })}
      </p>
      <div className="gf-top">
        <section className="gf-card gf-map" aria-label={t("gitflow.map")}>
          <span className="gf-overline">{t("gitflow.map")}</span>
          <div className="gf-map-lanes">
            {lanes.map((l) => (
              <div
                key={l.id}
                className={`gf-lane gf-lane-${l.kind}${l.current ? " current" : ""}`}
              >
                <code className={`gf-tone-${l.kind}`}>{l.label}</code>
                <span className="gf-lane-track" aria-hidden="true" />
                <span className="gf-lane-note">
                  {l.kind === "main"
                    ? overview?.tags.length
                      ? overview.tags.join(" · ")
                      : t("gitflow.mapPublished")
                    : l.kind === "develop"
                      ? interp(t("gitflow.mapDevelop"), {
                          n: overview?.developAhead ?? 0,
                          main: config.main,
                        })
                      : l.ahead === null
                        ? interp(t("gitflow.mapNone"), {
                            kind: t(KIND_LABEL[l.kind]).toLowerCase(),
                          })
                        : `${l.current ? `${t("gitflow.youAreHere")} · ` : ""}${interp(t("gitflow.aheadBehind"), { ahead: l.ahead, behind: l.behind ?? 0 })}`}
                </span>
              </div>
            ))}
          </div>
        </section>

        <div className="gf-side">
          <section className="gf-card">
            <h4>
              <Play size={12} /> {t("gitflow.startTitle")}
            </h4>
            <div
              className="gf-kinds"
              role="radiogroup"
              aria-label={t("gitflow.kind")}
            >
              {KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  className={`gf-kind${kind === k ? " active" : ""}`}
                  onClick={() => setKind(k)}
                >
                  <span className="gf-kind-top">
                    <b className={`gf-tone-${k}`}>{t(KIND_LABEL[k])}</b>
                    <span className={`gf-risk ${GITFLOW_RISK[k].level}`}>
                      {t(GITFLOW_RISK[k].key)}
                    </span>
                  </span>
                  <span className="gf-kind-route">
                    {interp(
                      t(
                        k === "feature"
                          ? "gitflow.routeFeature"
                          : k === "release"
                            ? "gitflow.routeRelease"
                            : "gitflow.routeHotfix",
                      ),
                      {
                        develop: config.develop,
                        main: config.main,
                      },
                    )}
                  </span>
                </button>
              ))}
            </div>
            <label className="gf-field">
              <span>{t("gitflow.name")}</span>
              <span className="gf-name">
                <code className={`gf-tone-${kind}`}>
                  {getGitflowPrefix(config, kind)}
                </code>
                <input
                  className="modal-input"
                  value={name}
                  placeholder={t("gitflow.namePlaceholder")}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void start();
                  }}
                />
              </span>
            </label>
            <p className="settings-hint">
              {name.trim()
                ? interp(t("gitflow.startsFrom"), {
                    branch: startBranch,
                    base: getGitflowBase(config, kind),
                  })
                : interp(t("gitflow.startsFromEmpty"), {
                    base: getGitflowBase(config, kind),
                  })}
            </p>
            <div className="gf-actions">
              <button
                className="btn primary"
                type="button"
                disabled={!name.trim()}
                onClick={() => void start()}
              >
                <Play size={13} /> {t("gitflow.start")}
              </button>
            </div>
          </section>

          <section className="gf-card">
            <h4>
              <GitBranch size={12} /> {t("gitflow.inProgress")}{" "}
              <span className="crp-pill-count">{inProgress.length}</span>
            </h4>
            {inProgress.length === 0 ? (
              <p className="settings-hint">{t("gitflow.nothingOpen")}</p>
            ) : (
              <div className="gf-open-list">
                {inProgress.map((b) => {
                  const ago = b.lastCommitAt
                    ? timeAgo(b.lastCommitAt * 1000, now)
                    : null;
                  const here = b.name === status.current;
                  return (
                    <div
                      key={b.name}
                      className={`gf-open${here ? " current" : ""}`}
                    >
                      <span className={`gf-open-kind gf-tone-${b.kind}`}>
                        {t(KIND_LABEL[b.kind])}
                      </span>
                      <span className="gf-open-info">
                        <code>{b.name}</code>
                        <span className="settings-hint">
                          {here ? `${t("gitflow.youAreHere")} · ` : ""}
                          {interp(t("gitflow.aheadBehindOf"), {
                            ahead: b.ahead,
                            behind: b.behind,
                            base: b.base,
                          })}
                          {ago ? ` · ${interp(t(ago.key), { n: ago.n })}` : ""}
                        </span>
                      </span>
                      {here ? (
                        <span className="settings-hint">
                          {t("gitflow.finishBelow")}
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn ghost tiny"
                          onClick={() =>
                            void repoActions.checkout(repoPath, b.name)
                          }
                        >
                          {t("gitflow.switchTo")}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <p className="settings-hint">{t("gitflow.onlyCurrent")}</p>
          </section>
        </div>
      </div>

      {currentFlow && (
        <section className={`gf-card gf-finish gf-finish-${currentFlow.kind}`}>
          <h4>
            <Check size={12} /> {t("gitflow.finishWord")}{" "}
            <code className={`gf-tone-${currentFlow.kind}`}>
              {status.current}
            </code>
            <span className="gf-gap" />
            <span
              className="cis-seg"
              role="radiogroup"
              aria-label={t("gitflow.finishHow")}
            >
              <button
                type="button"
                role="radio"
                aria-checked={finishMode === "merge"}
                className={`cis-seg-btn${finishMode === "merge" ? " active" : ""}`}
                onClick={() => setFinishMode("merge")}
              >
                {t("gitflow.mergeHere")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={finishMode === "pr"}
                className={`cis-seg-btn${finishMode === "pr" ? " active" : ""}`}
                onClick={() => setFinishMode("pr")}
              >
                {t("gitflow.openPrs")}
              </button>
            </span>
          </h4>

          {finishMode === "merge" ? (
            <>
              <ol className="gf-steps">
                {(() => {
                  const [first, back] = getGitflowTargets(
                    config,
                    currentFlow.kind,
                  );
                  const tagStep = currentFlow.kind !== "feature" && (
                    <li key="tag">
                      <span className="gf-step-title">
                        <span className="gf-step-n">2</span>
                        {t("gitflow.stepTag")}{" "}
                        <code className="gf-tone-main">
                          {config.versionTagPrefix + currentFlow.name}
                        </code>
                      </span>
                      <label className="gf-check">
                        <input
                          type="checkbox"
                          checked={tagIt}
                          onChange={(e) => setTagIt(e.target.checked)}
                        />
                        {t("gitflow.tagIt")}
                      </label>
                      {tagIt && (
                        <input
                          className="modal-input"
                          value={tagMessage}
                          placeholder={t("gitflow.tagMessage")}
                          aria-label={t("gitflow.tagMessage")}
                          onChange={(e) => setTagMessage(e.target.value)}
                        />
                      )}
                    </li>
                  );
                  const steps: React.ReactNode[] = [
                    <li key="merge">
                      <span className="gf-step-title">
                        <span className="gf-step-n">1</span>
                        {interp(t("gitflow.stepMerge"), { target: first })}
                      </span>
                      <span className="settings-hint">
                        {interp(t("gitflow.stepMergeHint"), {
                          n: current?.ahead ?? 0,
                          target: first,
                        })}
                      </span>
                    </li>,
                    tagStep,
                    back && (
                      <li key="back">
                        <span className="gf-step-title">
                          <span className="gf-step-n">3</span>
                          {interp(t("gitflow.stepBack"), { target: back })}
                        </span>
                        <span className="settings-hint">
                          {interp(t("gitflow.stepBackHint"), { target: back })}
                        </span>
                      </li>
                    ),
                    <li key="delete">
                      <span className="gf-step-title">
                        <span className="gf-step-n">{back ? 4 : 2}</span>
                        {t("gitflow.stepDelete")}
                      </span>
                      <span className="settings-hint">
                        {interp(t("gitflow.stepDeleteHint"), {
                          branch: status.current,
                        })}
                      </span>
                      {upstream && (
                        <label className="gf-check">
                          <input
                            type="checkbox"
                            checked={deleteRemote}
                            onChange={(e) => setDeleteRemote(e.target.checked)}
                          />
                          {t("gitflow.deleteRemoteToo")}
                        </label>
                      )}
                    </li>,
                  ];
                  return steps;
                })()}
              </ol>
              <div className="gf-actions">
                <span className="settings-hint gf-grow">
                  {t(
                    deleteRemote && upstream
                      ? "gitflow.undoableLocal"
                      : "gitflow.undoable",
                  )}
                </span>
                <button
                  className="btn danger"
                  type="button"
                  onClick={finishHere}
                >
                  <Check size={13} />{" "}
                  {interp(t("gitflow.finishBranch"), {
                    branch: status.current,
                  })}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="gf-protected">
                <ShieldCheck size={15} />
                <span>
                  {interp(t("gitflow.prIntro"), {
                    main: config.main,
                    develop: config.develop,
                  })}
                </span>
              </div>
              <ol className="gf-steps">
                <li>
                  <span className="gf-step-title">
                    <span className="gf-step-n">1</span>
                    {t("gitflow.prStepPush")}
                  </span>
                  <span className="settings-hint">
                    {interp(t("gitflow.prStepPushHint"), {
                      branch: status.current,
                      n: current?.ahead ?? 0,
                    })}
                  </span>
                </li>
                {getGitflowTargets(config, currentFlow.kind).map(
                  (target, i) => (
                    <li key={target}>
                      <span className="gf-step-title">
                        <span className="gf-step-n">{i + 2}</span>
                        {interp(t("gitflow.prStepPr"), { target })}
                      </span>
                      <span className="settings-hint">
                        {t(
                          i === 0
                            ? "gitflow.prStepPrHint"
                            : "gitflow.prStepBackHint",
                        )}
                      </span>
                    </li>
                  ),
                )}
              </ol>
              {openedPrs.length > 0 && (
                <div className="gf-opened">
                  <span className="gf-overline">{t("gitflow.prsAfter")}</span>
                  {openedPrs.map((p) => (
                    <span key={p.target} className="gf-opened-row">
                      <GitPullRequest size={12} />
                      <code>{`${status.current} → ${p.target}`}</code>
                      <span className="gf-grow" />
                      <a
                        href={p.url}
                        onClick={(e) => {
                          e.preventDefault();
                          void window.api.openExternal(p.url);
                        }}
                      >
                        {interp(t("gitflow.openPr"), { n: p.number })}
                      </a>
                    </span>
                  ))}
                </div>
              )}
              <div className="gf-actions">
                <span className="settings-hint gf-grow">
                  {t("gitflow.prNothingLocal")}
                </span>
                <button
                  className="btn primary"
                  type="button"
                  disabled={busy || !origin || openedPrs.length > 0}
                  onClick={() => void finishByPullRequests()}
                >
                  {busy ? (
                    <Loader2 size={13} className="spin" />
                  ) : (
                    <GitPullRequest size={13} />
                  )}{" "}
                  {interp(t("gitflow.sendAndOpen"), {
                    n: getGitflowTargets(config, currentFlow.kind).length,
                  })}
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
