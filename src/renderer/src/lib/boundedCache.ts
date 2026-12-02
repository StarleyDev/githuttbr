/**
 * A Map that keeps only its most recent entries — for the session caches of
 * pages that scan (the radars): coming back shows the last answer at once,
 * without every pair or file ever opened staying in memory until the app quits.
 * Reading or writing an entry makes it the most recent.
 */
export class BoundedCache<K, V> {
  private readonly map = new Map<K, V>()

  constructor(private readonly max: number) {}

  get(key: K): V | undefined {
    const value = this.map.get(key)
    if (value === undefined) return undefined
    this.map.delete(key)
    this.map.set(key, value)
    return value
  }

  set(key: K, value: V): void {
    this.map.delete(key)
    this.map.set(key, value)
    while (this.map.size > this.max) {
      const oldest = this.map.keys().next().value as K
      this.map.delete(oldest)
    }
  }

  get size(): number {
    return this.map.size
  }
}
