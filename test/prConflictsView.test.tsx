import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PrConflictFile, PrConflictReport } from '../src/shared/types'

vi.mock('../src/renderer/src/infrastructure/api', () => ({ hostingApi: {}, gitApi: {} }))
vi.mock('../src/renderer/src/stores/settings', () => ({
  useSettingsStore: (pick: (s: unknown) => unknown) => pick({ settings: { maskSecrets: true } })
}))
vi.mock('../src/renderer/src/i18n', async () => {
  const { en } = await import('../src/renderer/src/i18n/en')
  const t = (k: keyof typeof en): string => en[k]
  return {
    t,
    useT: () => t,
    interp: (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k]))
  }
})

import { PrConflictDetail, PrConflictsOutside, PrConflictSummary } from '../src/renderer/src/components/PrConflicts'

const conflict = (path: string, source: string[], target: string[]): PrConflictFile => ({
  path, kinds: ['contents'], inSource: true, inTarget: true, blockCount: 1,
  blocks: [{ source, target, sourceMore: 0, targetMore: 3, sourceLine: 7 }]
})
const detail = (c: PrConflictFile): string => renderToStaticMarkup(createElement(PrConflictDetail, { conflict: c, source: 'feature', target: 'main' }))
const summary = (report: PrConflictReport | null, loading = false, onResolve?: () => void): string =>
  renderToStaticMarkup(
    createElement(PrConflictSummary, {
      report, loading, target: 'main', onOpenFiles: () => undefined, onResolve, resolveHint: 'the hint', busy: false
    })
  )

describe('a pull request’s conflicts on screen', () => {
  it('shows both sides of a place, and that one was cut', () => {
    const html = detail(conflict('src/a.ts', ['mine()'], []))
    expect(html).toContain('mine()')
    expect(html).toContain('line 7 in this pull request')
    expect(html).toContain('Nothing here')
    expect(html).toContain('Lines not shown: 3')
  })
  it('masks the values of a secret-looking file on both sides', () => {
    const html = detail(conflict('.env', ['API_KEY=pr-value'], ['API_KEY=main-value']))
    expect(html).toContain('API_KEY')
    expect(html).not.toMatch(/pr-value|main-value/)
  })
  it('counts the files, with Resolve only where the branch can be checked out', () => {
    const report: PrConflictReport = { status: 'conflicts', headSha: 'h', targetSha: 't', files: [conflict('src/a.ts', ['x'], ['y'])] }
    expect(summary(report, false, () => undefined)).toContain('Resolve here')
    const fork = summary(report)
    expect(fork).toContain('1 file in conflict')
    expect(fork).not.toContain('Resolve here')
    expect(fork).toContain('the hint')
  })
  it('stays one line however many files conflict', () => {
    const files = Array.from({ length: 100 }, (_, i) => conflict(`src/f${i}.ts`, ['x'], ['y']))
    const html = summary({ status: 'conflicts', headSha: 'h', targetSha: 't', files })
    expect(html).toContain('100 files in conflict')
    expect(html).not.toContain('src/f')
  })
  it('names the paths the file list has no row for, and nothing when there are none', () => {
    const render = (conflicts: PrConflictFile[]): string => renderToStaticMarkup(createElement(PrConflictsOutside, { conflicts }))
    expect(render([conflict('old/name.ts', ['x'], ['y'])])).toContain('old/name.ts')
    expect(render([])).toBe('')
  })
  it('says why there is no list', () => {
    expect(summary(null, true)).toContain('Looking for what conflicts')
    expect(summary({ status: 'clean', headSha: 'h', targetSha: 't' })).toContain('without conflicts')
    expect(summary({ status: 'unavailable', reason: 'noTarget' })).toContain('Could not read main')
    expect(summary({ status: 'unavailable', reason: 'gitFailed', message: 'bad object' })).toContain('bad object')
  })
})
