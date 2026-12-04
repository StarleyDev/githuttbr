import { describe, it, expect } from 'vitest'
import { readMergeOptions } from '../src/shared/prMergeOptions'

describe('merge options across IPC', () => {
  it('bypasses only on an explicit true', () => {
    expect(readMergeOptions(undefined)).toEqual({})
    expect(readMergeOptions(null)).toEqual({})
    expect(readMergeOptions('bypass')).toEqual({})
    expect(readMergeOptions({ bypassRules: 'true' })).toEqual({})
    expect(readMergeOptions({ bypassRules: 1 })).toEqual({})
    expect(readMergeOptions({ bypassRules: false, bypassReason: 'x' })).toEqual({})
    expect(readMergeOptions({ bypassRules: true })).toEqual({ bypassRules: true })
  })

  it('keeps a trimmed, bounded reason and drops anything that is not text', () => {
    expect(readMergeOptions({ bypassRules: true, bypassReason: '  hotfix  ' })).toEqual({
      bypassRules: true,
      bypassReason: 'hotfix'
    })
    expect(readMergeOptions({ bypassRules: true, bypassReason: 42 })).toEqual({ bypassRules: true })
    expect(readMergeOptions({ bypassRules: true, bypassReason: '   ' })).toEqual({ bypassRules: true })
    expect(readMergeOptions({ bypassRules: true, bypassReason: 'x'.repeat(900) }).bypassReason).toHaveLength(500)
  })
})
