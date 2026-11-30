import { describe, expect, it } from 'vitest'
import type { CiRun, CiRunJob } from '../src/shared/types'
import {
  NO_FILTERS,
  filterRuns,
  getDurationPhrase,
  getEventKind,
  getInitials,
  getRunFilterOptions,
  getWorkflowKey,
  hasRunFilters,
  pickJob,
  runMatchesStatus
} from '../src/renderer/src/lib/ciRunsOverview'
import { runMatches } from '../src/renderer/src/lib/ciRuns'
import { pullRequestFromRef } from '../src/main/ciRuns'
import { githubRun } from '../src/main/ciRunsGithub'
import { gitlabRun } from '../src/main/ciRunsGitlab'

const NOW = 10_000_000
const min = 60_000

let seq = 0
const run = (over: Partial<CiRun> = {}): CiRun => ({
  id: String(++seq),
  name: 'CI',
  title: 'Add login form',
  branch: 'main',
  sha: 'abcdef1234567',
  event: 'push',
  actor: 'sam',
  phase: 'completed',
  outcome: 'success',
  createdAt: NOW - 10 * min,
  startedAt: NOW - 10 * min,
  finishedAt: NOW - 6 * min,
  url: 'https://example.com/run',
  workflowId: '7',
  ...over
})

const job = (over: Partial<CiRunJob> = {}): CiRunJob => ({
  id: String(++seq),
  name: 'lint',
  phase: 'completed',
  outcome: 'success',
  startedAt: NOW - 5 * min,
  finishedAt: NOW - 4 * min,
  url: '',
  steps: [],
  hasLog: true,
  ...over
})

describe('CI runs list — status, filters and options', () => {
  const running = run({ phase: 'running', outcome: null })
  const failed = run({ outcome: 'failure', branch: 'feature/x', event: 'pull_request', number: 147 })
  const cancelled = run({ outcome: 'cancelled', name: 'Nightly', workflowId: '11', event: 'schedule' })
  const passed = run({ number: 12 })
  const all = [running, failed, cancelled, passed]

  it('sorts runs into the status pills', () => {
    expect(all.filter((r) => runMatchesStatus(r, 'running'))).toEqual([running])
    expect(all.filter((r) => runMatchesStatus(r, 'failed'))).toEqual([failed])
    expect(all.filter((r) => runMatchesStatus(r, 'cancelled'))).toEqual([cancelled])
    expect(all.filter((r) => runMatchesStatus(r, 'success'))).toEqual([passed])
    expect(all.filter((r) => runMatchesStatus(r, 'all'))).toEqual(all)
  })

  it('combines every filter, and says when one is on', () => {
    expect(filterRuns(all, NO_FILTERS)).toEqual(all)
    expect(hasRunFilters(NO_FILTERS)).toBe(false)
    expect(filterRuns(all, { ...NO_FILTERS, branch: 'feature/x' })).toEqual([failed])
    expect(filterRuns(all, { ...NO_FILTERS, workflow: '11' })).toEqual([cancelled])
    expect(filterRuns(all, { ...NO_FILTERS, event: 'pull_request', status: 'failed' })).toEqual([failed])
    expect(filterRuns(all, { ...NO_FILTERS, event: 'pull_request', status: 'success' })).toEqual([])
    expect(hasRunFilters({ ...NO_FILTERS, query: '  ' })).toBe(false)
    expect(hasRunFilters({ ...NO_FILTERS, event: 'push' })).toBe(true)
  })

  it('finds a run by its number written #147, and only by its number', () => {
    expect(runMatches(failed, '#147')).toBe(true)
    expect(runMatches(failed, '#14')).toBe(true)
    expect(runMatches(passed, '#147')).toBe(false)
    expect(runMatches(failed, 'abcdef1')).toBe(true)
  })

  it('offers each branch, workflow and event once', () => {
    const o = getRunFilterOptions(all, ['develop'])
    expect(o.branches).toEqual(['develop', 'feature/x', 'main'])
    expect(o.workflows).toEqual([
      { key: '7', name: 'CI' },
      { key: '11', name: 'Nightly' }
    ])
    expect(o.events[0]).toBe('push')
    expect(new Set(o.events)).toEqual(new Set(['push', 'pull_request', 'schedule']))
    expect(getWorkflowKey(run({ workflowId: undefined, name: 'Build' }))).toBe('Build')
  })
})

describe('CI runs list — the job a run opens on, and the card', () => {
  it('opens a run on its failed job, else the running one, else the last', () => {
    const lint = job({ name: 'lint' })
    const test = job({ name: 'test', outcome: 'failure' })
    const e2e = job({ name: 'e2e', phase: 'running', outcome: null })
    const build = job({ name: 'build' })
    expect(pickJob([lint, e2e, test])?.name).toBe('test')
    expect(pickJob([lint, e2e, build])?.name).toBe('e2e')
    expect(pickJob([lint, build])?.name).toBe('build')
    expect(pickJob([])).toBeNull()
  })

  it('draws an author without a picture as initials', () => {
    expect(getInitials('sam')).toBe('S')
    expect(getInitials('Ana Lima')).toBe('AL')
    expect(getInitials('dev-bot')).toBe('DB')
    expect(getInitials('  ')).toBe('?')
  })

  it('reads the event every host names its own way', () => {
    expect(getEventKind('push')).toBe('push')
    expect(getEventKind('pull_request')).toBe('pull-request')
    expect(getEventKind('merge_request_event')).toBe('pull-request')
    expect(getEventKind('workflow_dispatch')).toBe('manual')
    expect(getEventKind('schedule')).toBe('schedule')
    expect(getEventKind(null)).toBe('other')
  })

  it('says a whole minute without its seconds', () => {
    expect(getDurationPhrase(8 * min)).toEqual({ key: 'ciRuns.durationMinutesOnly', vars: { m: '8' } })
    expect(getDurationPhrase(4 * min + 24_000)).toEqual({ key: 'prChecks.durationMinutes', vars: { m: '4', s: '24' } })
    expect(getDurationPhrase(58_000)).toEqual({ key: 'prChecks.durationSeconds', vars: { s: '58' } })
  })
})

describe('CI runs — the pull request a run belongs to', () => {
  it('reads GitLab merge request and Azure PR refs', () => {
    expect(pullRequestFromRef('refs/merge-requests/52/head')).toBe(52)
    expect(pullRequestFromRef('refs/merge-requests/7/train')).toBe(7)
    expect(pullRequestFromRef('refs/pull/31/merge')).toBe(31)
    expect(pullRequestFromRef('main')).toBeUndefined()
    expect(pullRequestFromRef('refs/heads/feature/x')).toBeUndefined()
    expect(pullRequestFromRef(null)).toBeUndefined()
  })

  it('carries the number through the GitHub and GitLab mappings', () => {
    const gh = githubRun({
      id: 1,
      head_sha: 'abc',
      created_at: '2026-01-01T00:00:00Z',
      html_url: 'https://example.com/run/1',
      pull_requests: [{ number: 52 }]
    })
    expect(gh.pullRequest).toBe(52)
    expect(githubRun({ id: 2, head_sha: 'abc', created_at: '2026-01-01T00:00:00Z', html_url: '', pull_requests: [] }).pullRequest).toBeUndefined()
    const gl = gitlabRun({
      id: 3,
      ref: 'refs/merge-requests/12/head',
      sha: 'abc',
      status: 'success',
      created_at: '2026-01-01T00:00:00Z',
      web_url: ''
    })
    expect(gl.pullRequest).toBe(12)
  })
})
