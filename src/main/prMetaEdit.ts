import { labelColor, uniqueById } from '../shared/prMeta'
import type { PrMetaChange, PrMetaPicks, PrPickerLabel, PrPickerPerson } from '../shared/types'
import { ghLogin, type Json } from './prMeta'

/**
 * Reviewers, assignees and labels of a pull request that is already open — who
 * and what is on it now, and adding or taking off some of them, per host.
 *
 * A change is what to add and what to remove, never the list wanted at the end:
 * hosts that only take a whole list (GitLab, Bitbucket, Forgejo's assignees) are
 * read again right before the write, so a reviewer someone else added while the
 * editor was open stays.
 *
 * Every caller passes a plain `Json`: a refused edit (a missing scope, a role
 * too low) must never evict the git credential the user's pushes rely on.
 */
export interface PrMetaApi {
  getPicks: () => Promise<PrMetaPicks>
  /** Applies the change. Resolves to the ids asked for that the host silently left out. */
  applyChange: (change: PrMetaChange) => Promise<string[]>
}

const sameId = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()
const hasId = (list: string[], id: string): boolean => list.some((x) => sameId(x, id))

/** The ids a list ends up with: those it has now, less the removed, plus the added. */
export function mergeIds(current: string[], change: Pick<PrMetaChange, 'add' | 'remove'>): string[] {
  const kept = current.filter((id) => !hasId(change.remove, id))
  return [...kept, ...change.add.filter((id) => !hasId(kept, id))]
}

/** The added ids absent from what the host answered; an answer without the list is not read as a refusal. */
function missingFrom(add: string[], got: string[] | null): string[] {
  return got ? add.filter((id) => !hasId(got, id)) : []
}

/** A removal of something already gone is done, not failed. */
const ignoreGone = (err: unknown): void => {
  if ((err as { status?: unknown } | null)?.status !== 404) throw err
}

const put = (body: unknown): RequestInit => ({ method: 'PUT', body: JSON.stringify(body) })
const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })
const del = (body?: unknown): RequestInit => ({ method: 'DELETE', ...(body ? { body: JSON.stringify(body) } : {}) })
const withColor = (color: unknown): { color?: string } => {
  const c = labelColor(color)
  return c ? { color: c } : {}
}

// ─── GitHub ────────────────────────────────────────────────────────────────

interface GhUser {
  login: string
  avatar_url?: string
}
interface GhPull {
  user?: GhUser | null
  requested_reviewers?: GhUser[]
  requested_teams?: Array<{ slug: string }>
  assignees?: GhUser[]
  labels?: Array<{ name: string; color?: string }>
}

const loginPerson = (u: { login: string; avatar_url?: string }): PrPickerPerson => ({
  id: u.login,
  login: u.login,
  ...(u.avatar_url ? { avatarUrl: u.avatar_url } : {})
})

/** A team's id is `owner/slug`: no login has a slash, so the two never mix. */
const isTeamId = (id: string): boolean => id.includes('/')
const githubReviewers = (owner: string, pr: GhPull): PrPickerPerson[] => [
  ...(pr.requested_reviewers ?? []).map(loginPerson),
  ...(pr.requested_teams ?? []).map((t) => ({ id: `${owner}/${t.slug}`, login: `${owner}/${t.slug}` }))
]

/**
 * `repoApi` is `…/repos/{owner}/{repo}`. The reviewers are the people still
 * asked: one who answered is out of GitHub's list, and adding them asks again.
 */
export function githubPrMeta(repoApi: string, owner: string, number: number, json: Json): PrMetaApi {
  const issue = `${repoApi}/issues/${number}`
  const reviewerBody = (ids: string[]): Record<string, string[]> => {
    const teams = ids.filter(isTeamId).map((id) => id.slice(id.indexOf('/') + 1))
    return { reviewers: ids.filter((id) => !isTeamId(id)).map(ghLogin), ...(teams.length ? { team_reviewers: teams } : {}) }
  }
  return {
    getPicks: async () => {
      const pr = await json<GhPull>(`${repoApi}/pulls/${number}`)
      return {
        reviewers: githubReviewers(owner, pr),
        assignees: (pr.assignees ?? []).map(loginPerson),
        labels: (pr.labels ?? []).map((l) => ({ id: l.name, name: l.name, ...withColor(l.color) })),
        ...(pr.user?.login ? { authorId: pr.user.login } : {})
      }
    },
    // Added first, so a refusal leaves who was there before in place.
    applyChange: async ({ field, add, remove }) => {
      if (field === 'labels') {
        if (add.length) await json(`${issue}/labels`, post({ labels: add }))
        for (const name of remove) await json(`${issue}/labels/${encodeURIComponent(name)}`, del()).catch(ignoreGone)
        return []
      }
      let missing: string[] = []
      if (field === 'assignees') {
        if (add.length) {
          const d = await json<GhPull | null>(`${issue}/assignees`, post({ assignees: add.map(ghLogin) }))
          missing = missingFrom(add.map(ghLogin), d?.assignees?.map((u) => u.login) ?? null)
        }
        if (remove.length) await json(`${issue}/assignees`, del({ assignees: remove }))
        return missing
      }
      const url = `${repoApi}/pulls/${number}/requested_reviewers`
      if (add.length) {
        const d = await json<GhPull | null>(url, post(reviewerBody(add)))
        const wanted = add.map((id) => (isTeamId(id) ? id : ghLogin(id)))
        missing = missingFrom(wanted, d?.requested_reviewers ? githubReviewers(owner, d).map((p) => p.id) : null)
      }
      if (remove.length) await json(url, del(reviewerBody(remove)))
      return missing
    }
  }
}

// ─── GitLab ────────────────────────────────────────────────────────────────

interface GlUser {
  id: number
  username: string
  name?: string
  avatar_url?: string | null
}
interface GlMr {
  author?: GlUser | null
  reviewers?: GlUser[]
  assignees?: GlUser[]
  labels?: Array<{ name: string; color?: string } | string>
}

const glPerson = (u: GlUser): PrPickerPerson => ({
  id: String(u.id),
  login: u.username,
  ...(u.name ? { name: u.name } : {}),
  ...(u.avatar_url ? { avatarUrl: u.avatar_url } : {})
})

/**
 * `projectApi` is `…/projects/{id}`. People go as the whole list of ids; labels
 * as the ones to add and remove. GitLab Free keeps a single reviewer and a
 * single assignee and says nothing, so the answer is read for who it left out —
 * of the whole list, since the one it drops may be someone who was there.
 */
export function gitlabPrMeta(projectApi: string, number: number, json: Json): PrMetaApi {
  const url = `${projectApi}/merge_requests/${number}`
  return {
    getPicks: async () => {
      const mr = await json<GlMr>(`${url}?with_labels_details=true`)
      return {
        reviewers: (mr.reviewers ?? []).map(glPerson),
        assignees: (mr.assignees ?? []).map(glPerson),
        labels: (mr.labels ?? []).map((l) =>
          typeof l === 'string' ? { id: l, name: l } : { id: l.name, name: l.name, ...withColor(l.color) }
        )
      }
    },
    applyChange: async ({ field, add, remove }) => {
      if (field === 'labels') {
        await json(url, put({
          ...(add.length ? { add_labels: add.join(',') } : {}),
          ...(remove.length ? { remove_labels: remove.join(',') } : {})
        }))
        return []
      }
      const now = await json<GlMr>(url)
      const wanted = mergeIds((now[field] ?? []).map((u) => String(u.id)), { add, remove })
      const ids = wanted.map(Number)
      if (ids.some((n) => !Number.isInteger(n) || n <= 0)) throw new Error('GitLab people are named by numeric id.')
      const d = await json<GlMr | null>(url, put(field === 'reviewers' ? { reviewer_ids: ids } : { assignee_ids: ids }))
      return missingFrom(wanted, d?.[field]?.map((u) => String(u.id)) ?? null)
    }
  }
}

// ─── Azure DevOps ──────────────────────────────────────────────────────────

interface AzReviewer {
  id: string
  displayName?: string
  uniqueName?: string
  isContainer?: boolean
  vote?: number
}

/**
 * `repoApi` is `…/_apis/git/repositories/{repo}`. A reviewer who is already on
 * the PR is never sent again: the write carries a vote, and would reset theirs.
 * Taking one off takes their vote along, hence `answered`.
 */
export function azurePrMeta(repoApi: string, number: number, ado: Json): PrMetaApi {
  const url = `${repoApi}/pullRequests/${number}`
  const readReviewers = async (): Promise<AzReviewer[]> =>
    (await ado<{ value?: AzReviewer[] }>(`${url}/reviewers?api-version=7.1`))?.value ?? []
  return {
    getPicks: async () => {
      const [pr, reviewers, labels] = await Promise.all([
        ado<{ createdBy?: { id?: string } }>(`${url}?api-version=7.1`),
        readReviewers(),
        ado<{ value?: Array<{ name: string; active?: boolean }> }>(`${url}/labels?api-version=7.1-preview.1`)
      ])
      const answered = reviewers.filter((r) => r.vote).map((r) => r.id)
      return {
        reviewers: reviewers.map((r) => ({
          id: r.id,
          login: (r.isContainer ? r.displayName : r.uniqueName || r.displayName) || r.id,
          ...(r.displayName ? { name: r.displayName } : {})
        })),
        assignees: [],
        labels: (labels?.value ?? []).filter((l) => l.active !== false).map((l) => ({ id: l.name, name: l.name })),
        ...(answered.length ? { answered } : {}),
        ...(pr.createdBy?.id ? { authorId: pr.createdBy.id } : {})
      }
    },
    applyChange: async ({ field, add, remove }) => {
      if (field === 'labels') {
        for (const name of add) await ado(`${url}/labels?api-version=7.1-preview.1`, post({ name }))
        for (const name of remove)
          await ado(`${url}/labels/${encodeURIComponent(name)}?api-version=7.1-preview.1`, del()).catch(ignoreGone)
        return []
      }
      const there = (await readReviewers()).map((r) => r.id)
      for (const id of add.filter((a) => !hasId(there, a)))
        await ado(`${url}/reviewers/${encodeURIComponent(id)}?api-version=7.1`, put({ id, vote: 0 }))
      for (const id of remove.filter((r) => hasId(there, r)))
        await ado(`${url}/reviewers/${encodeURIComponent(id)}?api-version=7.1`, del())
      return []
    }
  }
}

// ─── bitbucket.org ─────────────────────────────────────────────────────────

interface BbUser {
  uuid?: string
  display_name?: string
  nickname?: string
  links?: { avatar?: { href?: string } }
}
interface BbPull {
  title: string
  author?: BbUser | null
  reviewers?: BbUser[]
  participants?: Array<{ user?: BbUser | null; approved?: boolean; state?: string | null }>
}

/** `repoApi` is `…/2.0/repositories/{workspace}/{repo}`. Reviewers only, sent as the whole list. */
export function bitbucketPrMeta(repoApi: string, number: number, json: Json): PrMetaApi {
  const url = `${repoApi}/pullrequests/${number}`
  const uuids = (users: BbUser[] | undefined): string[] => (users ?? []).flatMap((u) => (u.uuid ? [u.uuid] : []))
  return {
    getPicks: async () => {
      const pr = await json<BbPull>(url)
      const verdicts = new Set((pr.participants ?? []).filter((p) => p.approved || p.state).map((p) => p.user?.uuid))
      const answered = uuids(pr.reviewers).filter((id) => verdicts.has(id))
      return {
        reviewers: (pr.reviewers ?? []).flatMap((u): PrPickerPerson[] =>
          u.uuid
            ? [
                {
                  id: u.uuid,
                  login: u.nickname || u.display_name || u.uuid,
                  ...(u.display_name ? { name: u.display_name } : {}),
                  ...(u.links?.avatar?.href ? { avatarUrl: u.links.avatar.href } : {})
                }
              ]
            : []
        ),
        assignees: [],
        labels: [],
        ...(answered.length ? { answered } : {}),
        ...(pr.author?.uuid ? { authorId: pr.author.uuid } : {})
      }
    },
    applyChange: async (change) => {
      const pr = await json<BbPull>(url)
      const wanted = mergeIds(uuids(pr.reviewers), change)
      const d = await json<BbPull | null>(url, put({ title: pr.title, reviewers: wanted.map((uuid) => ({ uuid })) }))
      return missingFrom(change.add, d?.reviewers ? uuids(d.reviewers) : null)
    }
  }
}

// ─── Forgejo / Gitea ───────────────────────────────────────────────────────

interface FjIssue {
  user?: GhUser | null
  assignees?: GhUser[] | null
  requested_reviewers?: GhUser[] | null
  labels?: Array<{ id: number; name: string; color?: string }> | null
}

export const forgejoLabel = (l: { id: number; name: string; color?: string }): PrPickerLabel => ({
  id: String(l.id),
  name: l.name,
  ...withColor(l.color)
})

/**
 * `repoApi` is `…/api/v1/repos/{owner}/{repo}`. Labels go by numeric id; the
 * assignees are a whole list, edited through the issue, whose empty list clears them.
 */
export function forgejoPrMeta(repoApi: string, number: number, json: Json): PrMetaApi {
  const issue = `${repoApi}/issues/${number}`
  return {
    getPicks: async () => {
      const pr = await json<FjIssue>(`${repoApi}/pulls/${number}`)
      return {
        reviewers: uniqueById((pr.requested_reviewers ?? []).map(loginPerson)),
        assignees: (pr.assignees ?? []).map(loginPerson),
        labels: (pr.labels ?? []).map(forgejoLabel),
        ...(pr.user?.login ? { authorId: pr.user.login } : {})
      }
    },
    applyChange: async ({ field, add, remove }) => {
      if (field === 'labels') {
        const ids = add.map(Number)
        if ([...ids, ...remove.map(Number)].some((n) => !Number.isInteger(n) || n <= 0)) throw new Error('Forgejo labels are named by numeric id.')
        if (ids.length) await json(`${issue}/labels`, post({ labels: ids }))
        for (const id of remove) await json(`${issue}/labels/${id}`, del()).catch(ignoreGone)
        return []
      }
      if (field === 'assignees') {
        const now = await json<FjIssue>(issue)
        const wanted = mergeIds((now.assignees ?? []).map((u) => u.login), { add, remove })
        const d = await json<FjIssue | null>(issue, { method: 'PATCH', body: JSON.stringify({ assignees: wanted }) })
        return missingFrom(add, d && 'assignees' in d ? (d.assignees ?? []).map((u) => u.login) : null)
      }
      const url = `${repoApi}/pulls/${number}/requested_reviewers`
      if (add.length) await json(url, post({ reviewers: add }))
      if (remove.length) await json(url, del({ reviewers: remove }))
      return []
    }
  }
}
