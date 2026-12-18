import { azureRepoApi, type Ado, type AzureRepo } from './azurePr'
import type { PrLinkChange } from '../shared/types'

/**
 * Linking Azure Boards work items to a pull request that is already open.
 *
 * The pull request side has no write for this: `pullRequests/{id}/workitems`
 * only lists. The link lives on the work item, as an `ArtifactLink` relation
 * whose url is the pull request's artifact id, written with a JSON Patch on
 * the work item (Work Items — Update, scope `vso.work_write`).
 */

const V = 'api-version=7.1'
const PATCH = { 'Content-Type': 'application/json-patch+json' }

interface AzRelation {
  rel?: string
  url?: string
}

const workItemApi = (org: string, id: number): string =>
  `https://dev.azure.com/${encodeURIComponent(org)}/_apis/wit/workitems/${id}`

/** Artifact ids compared as Azure writes them: `%2F` or `/`, any case. */
export function isSameArtifact(a: string, b: string): boolean {
  const norm = (s: string): string => {
    try {
      return decodeURIComponent(s).toLowerCase()
    } catch {
      return s.toLowerCase()
    }
  }
  return norm(a) === norm(b)
}

/** Where in a work item's relations the links to this pull request sit, last first (so removing keeps indexes valid). */
export function getPrLinkIndexes(relations: readonly AzRelation[] | undefined, artifactId: string): number[] {
  return (relations ?? [])
    .flatMap((r, i) => (r.rel === 'ArtifactLink' && r.url && isSameArtifact(r.url, artifactId) ? [i] : []))
    .reverse()
}

/** The JSON Patch that links a work item to the pull request. */
export function getLinkPatch(artifactId: string): unknown[] {
  return [
    {
      op: 'add',
      path: '/relations/-',
      value: { rel: 'ArtifactLink', url: artifactId, attributes: { name: 'Pull Request' } }
    }
  ]
}

/** The JSON Patch that drops those relations, guarded by the revision they were read at. */
export function getUnlinkPatch(rev: number, indexes: readonly number[]): unknown[] {
  return [{ op: 'test', path: '/rev', value: rev }, ...indexes.map((i) => ({ op: 'remove', path: `/relations/${i}` }))]
}

/**
 * The pull request's artifact id (`vstfs:///Git/PullRequestId/…`), as Azure
 * reports it on the pull request. Built from the project and repository ids
 * only when the answer leaves it out.
 */
export async function getAzurePrArtifactId(ado: Ado, r: AzureRepo, id: number): Promise<string> {
  const pr = await ado<{ artifactId?: string; repository?: { id?: string; project?: { id?: string } } }>(
    `${azureRepoApi(r)}/pullrequests/${id}?${V}`
  )
  if (pr.artifactId) return pr.artifactId
  const repoId = pr.repository?.id
  const projectId = pr.repository?.project?.id
  if (repoId && projectId) return `vstfs:///Git/PullRequestId/${projectId}%2F${repoId}%2F${id}`
  throw new Error('Azure DevOps did not say how to link this pull request.')
}

/**
 * Links and unlinks work items, one call each. Already linked (or already
 * gone) is no change. Returns the ids Azure refused; when every one of them
 * was refused, the first refusal is thrown instead, so its reason (a token
 * without Work Items write) reaches the user.
 */
export async function linkAzurePrWorkItems(
  ado: Ado,
  org: string,
  artifactId: string,
  change: PrLinkChange
): Promise<number[]> {
  const getWorkItemRelations = (id: number): Promise<{ rev: number; relations?: AzRelation[] }> =>
    ado(`${workItemApi(org, id)}?$expand=relations&${V}`)
  const patchWorkItem = (id: number, body: unknown[]): Promise<unknown> =>
    ado(`${workItemApi(org, id)}?${V}`, { method: 'PATCH', headers: PATCH, body: JSON.stringify(body) })

  const failed: number[] = []
  let firstError: unknown
  const tryWorkItemChange = async (id: number, run: () => Promise<unknown>): Promise<void> => {
    try {
      await run()
    } catch (err) {
      failed.push(id)
      firstError ??= err
    }
  }
  for (const id of change.add) {
    await tryWorkItemChange(id, async () => {
      const wi = await getWorkItemRelations(id)
      // Azure refuses a relation that already exists: linked is linked.
      if (getPrLinkIndexes(wi.relations, artifactId).length) return
      await patchWorkItem(id, getLinkPatch(artifactId))
    })
  }
  for (const id of change.remove) {
    await tryWorkItemChange(id, async () => {
      const wi = await getWorkItemRelations(id)
      const indexes = getPrLinkIndexes(wi.relations, artifactId)
      if (indexes.length) await patchWorkItem(id, getUnlinkPatch(wi.rev, indexes))
    })
  }
  if (failed.length && failed.length === change.add.length + change.remove.length) throw firstError
  return failed
}
