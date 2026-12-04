import { describe, it, expect } from 'vitest'
import { fetchNumberedPages } from '../src/main/hosting'

describe('repository list pagination', () => {
  it('keeps reading full pages and stops at the first short one', async () => {
    const asked: number[] = []
    const all = await fetchNumberedPages(async (page) => {
      asked.push(page)
      return Array.from({ length: page < 3 ? 100 : 40 }, (_, i) => `${page}-${i}`)
    })
    expect(asked).toEqual([1, 2, 3])
    expect(all).toHaveLength(240)
  })

  it('stops at ten pages however big the account is', async () => {
    const all = await fetchNumberedPages(async () => Array.from({ length: 100 }, (_, i) => i))
    expect(all).toHaveLength(1000)
  })

  it('asks once when the first page is short', async () => {
    let calls = 0
    await fetchNumberedPages(async () => {
      calls++
      return []
    })
    expect(calls).toBe(1)
  })
})
