import { describe, it, expect } from 'vitest'
import {
  countUnappliedChanges,
  describeUnappliedChanges,
  filterEditableFiles,
  firstConflictFile
} from '../src/renderer/src/lib/commitEditPanel'
import type { CommitEditPreview } from '../src/shared/types'

describe('commit editor panel logic', () => {
  it('counts the message once and every edited file', () => {
    expect(countUnappliedChanges(false, 0)).toBe(0)
    expect(countUnappliedChanges(true, 0)).toBe(1)
    expect(countUnappliedChanges(true, 2)).toBe(3)
    expect(describeUnappliedChanges(1).key).toBe('commitEdit.unappliedOne')
    expect(describeUnappliedChanges(3)).toEqual({ key: 'commitEdit.unapplied', vars: { n: 3 } })
  })

  it('names the first file a preview conflicts on', () => {
    const preview: CommitEditPreview = {
      newTip: null,
      steps: [
        { sha: 'c1', subject: 'one', status: 'clean', files: [] },
        { sha: 'c2', subject: 'two', status: 'conflict', files: ['README.md', 'a.txt'], merge: true },
        { sha: 'c3', subject: 'three', status: 'blocked', files: [] }
      ]
    }
    expect(firstConflictFile(preview)).toBe('README.md')
    expect(firstConflictFile(null)).toBeNull()
  })

  it('searches the snapshot for a file to add, name matches first', () => {
    const all = ['README.md', 'src/readme/index.js', 'docs/guide.md', 'src/app.js']
    const listed = new Set(['README.md'])
    expect(filterEditableFiles(all, '', listed)).toEqual(['src/readme/index.js', 'docs/guide.md', 'src/app.js'])
    expect(filterEditableFiles(all, 'readme', listed)).toEqual(['src/readme/index.js'])
    expect(filterEditableFiles(all, 'md', new Set())).toEqual(['README.md', 'docs/guide.md'])
    expect(filterEditableFiles(all, 'src', new Set(), 1)).toEqual(['src/readme/index.js'])
  })
})
