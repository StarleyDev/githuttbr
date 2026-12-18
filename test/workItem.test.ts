import { describe, it, expect } from 'vitest'
import { azureOrgOf, slugify, workItemBranchName, workItemUrl } from '../src/renderer/src/lib/workItem'
import { remoteWebUrl } from '../src/renderer/src/lib/autolink'

describe('work item branch names', () => {
  it('slugifies titles, accents and symbols included', () => {
    expect(slugify('Corrigir validação do CPF (urgente!)')).toBe('corrigir-validacao-do-cpf-urgente')
    expect(slugify('  ---  ')).toBe('')
  })

  it('cuts a long title at a word boundary', () => {
    const s = slugify('a very long work item title that goes on and on well past the limit of fifty characters')
    expect(s.length).toBeLessThanOrEqual(50)
    expect(s.endsWith('-')).toBe(false)
  })

  it('prefixes bugs as bugfix and everything else as feature', () => {
    expect(workItemBranchName({ id: 123, title: 'Login fails on Safari', type: 'Bug' })).toBe('bugfix/123-login-fails-on-safari')
    expect(workItemBranchName({ id: 7, title: 'Add export', type: 'User Story' })).toBe('feature/7-add-export')
    expect(workItemBranchName({ id: 9, title: '!!!', type: 'Task' })).toBe('feature/9')
  })
})

describe('work item links', () => {
  it('reads the organization from Azure web URLs, current and legacy', () => {
    expect(azureOrgOf(remoteWebUrl('https://dev.azure.com/example-org/My%20Proj/_git/app'))).toBe('example-org')
    expect(azureOrgOf('https://example-org.visualstudio.com/proj/_git/app')).toBe('example-org')
    expect(azureOrgOf('https://github.com/o/r')).toBeNull()
  })

  it('builds the org-level work item URL', () => {
    expect(workItemUrl('example-org', 123)).toBe('https://dev.azure.com/example-org/_workitems/edit/123')
  })
})

describe('work item numbers for a pull request', () => {
  it('reads a number, #, AB# and the item page', async () => {
    const { parseWorkItemId } = await import('../src/renderer/src/lib/workItem')
    expect(parseWorkItemId('123')).toBe(123)
    expect(parseWorkItemId(' #123 ')).toBe(123)
    expect(parseWorkItemId('ab#123')).toBe(123)
    expect(parseWorkItemId('https://dev.azure.com/acme/proj/_workitems/edit/987/')).toBe(987)
    expect(parseWorkItemId('https://dev.azure.com/acme/proj/_workitems/edit/987?x=1')).toBe(987)
    expect(parseWorkItemId('0')).toBeNull()
    expect(parseWorkItemId('12a')).toBeNull()
    expect(parseWorkItemId('')).toBeNull()
  })

  it('finds the work item a branch is named after, never a version', async () => {
    const { getWorkItemIdOfBranch, workItemBranchName } = await import('../src/renderer/src/lib/workItem')
    expect(getWorkItemIdOfBranch(workItemBranchName({ id: 42, title: 'Fix login', type: 'Bug' }))).toBe(42)
    expect(getWorkItemIdOfBranch('feature/42')).toBe(42)
    expect(getWorkItemIdOfBranch('42-fix-login')).toBe(42)
    expect(getWorkItemIdOfBranch('release/2026')).toBeNull()
    expect(getWorkItemIdOfBranch('release/2026-01')).toBeNull()
    expect(getWorkItemIdOfBranch('main')).toBeNull()
  })

  it('diffs an edit and builds its undo without what Azure refused', async () => {
    const { getLinkChange, getLinkUndo } = await import('../src/renderer/src/lib/linkChange')
    const { getWorkItemNames } = await import('../src/renderer/src/lib/workItem')
    expect(getLinkChange([1, 2], [2, 3])).toEqual({ add: [3], remove: [1] })
    expect(getLinkChange([1], [1])).toBeNull()
    expect(getLinkUndo({ add: [3, 4], remove: [1] }, [4])).toEqual({ add: [1], remove: [3] })
    expect(getLinkUndo({ add: [3], remove: [] }, [3])).toBeNull()
    expect(getWorkItemNames([{ id: 3, title: 'Login', type: 'Bug' }], [3, 9])).toBe('AB#3 Login, AB#9')
  })
})
