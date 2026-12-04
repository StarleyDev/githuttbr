/**
 * Insights' treemap: where change concentrates, as boxes. One level at a
 * time — the folders (and loose files) under `prefix`, each sized by how many
 * commits touched something inside it — laid out with the squarified
 * algorithm, so boxes stay close to square and their sizes comparable.
 */

export interface TreemapItem {
  /** The folder or file, relative to the repository root. */
  path: string
  /** Its last segment, what the box shows. */
  name: string
  isFolder: boolean
  /** Commits that touched it (a folder: the sum over its files). */
  value: number
  files: number
}

export interface TreemapBox extends TreemapItem {
  /** Position and size, in percent of the container. */
  x: number
  y: number
  w: number
  h: number
}

/** The direct children of `prefix` ('' for the root), busiest first. */
export function getTreemapLevel(files: { path: string; commits: number }[], prefix: string): TreemapItem[] {
  const base = prefix ? `${prefix.replace(/\/$/, '')}/` : ''
  const items = new Map<string, TreemapItem>()
  for (const f of files) {
    if (!f.path.startsWith(base) || f.commits <= 0) continue
    const rest = f.path.slice(base.length)
    const slash = rest.indexOf('/')
    const name = slash < 0 ? rest : rest.slice(0, slash)
    const isFolder = slash >= 0
    const key = `${isFolder ? 'd' : 'f'}:${name}`
    const item = items.get(key) ?? { path: base + name, name, isFolder, value: 0, files: 0 }
    item.value += f.commits
    item.files += 1
    items.set(key, item)
  }
  return [...items.values()].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
}

/**
 * Squarified treemap (Bruls, Huizing, van Wijk) over a 100×100 box: rows are
 * filled along the shorter side while adding an item does not make the
 * row's worst aspect ratio worse. Items must be sorted, largest first.
 */
export function layoutTreemap(items: TreemapItem[], max = 60): TreemapBox[] {
  const shown = items.slice(0, max).filter((i) => i.value > 0)
  const total = shown.reduce((n, i) => n + i.value, 0)
  if (!total) return []
  const area = 100 * 100
  const sized = shown.map((i) => ({ item: i, area: (i.value / total) * area }))
  const boxes: TreemapBox[] = []
  let x = 0
  let y = 0
  let w = 100
  let h = 100
  let row: typeof sized = []
  const worst = (r: typeof sized, side: number): number => {
    const sum = r.reduce((n, s) => n + s.area, 0)
    const max = Math.max(...r.map((s) => s.area))
    const min = Math.min(...r.map((s) => s.area))
    return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min))
  }
  const place = (r: typeof sized): void => {
    const sum = r.reduce((n, s) => n + s.area, 0)
    if (w >= h) {
      const colW = sum / h
      let cy = y
      for (const s of r) {
        const bh = s.area / colW
        boxes.push({ ...s.item, x, y: cy, w: colW, h: bh })
        cy += bh
      }
      x += colW
      w -= colW
    } else {
      const rowH = sum / w
      let cx = x
      for (const s of r) {
        const bw = s.area / rowH
        boxes.push({ ...s.item, x: cx, y, w: bw, h: rowH })
        cx += bw
      }
      y += rowH
      h -= rowH
    }
  }
  for (const s of sized) {
    const side = Math.min(w, h)
    if (!row.length || worst([...row, s], side) <= worst(row, side)) row.push(s)
    else {
      place(row)
      row = [s]
    }
  }
  if (row.length) place(row)
  return boxes
}
