import { useId, useMemo } from 'react'
import { layoutGraph } from '../graph/layout'
import { colorForPalette, edgePath, spurPath } from '../graph/style'
import { focusedHashes, type FocusInput } from '../lib/graphFocus'
import type { GraphCommit, GraphEdgeStyle, GraphFocus, GraphNodeStyle, GraphTopology } from '../../../shared/types'
import { Avatar } from './Avatar'

// A realistic little repo used to preview the graph style: a trunk with a
// merge that brings a feature branch back in, plus three stashes saved at
// different points. Rows increase downward (newest first); every edge runs
// child → parent. Running it through the real `layoutGraph` means the preview
// mirrors the actual renderer — including how each topology lays out stashes.
const mk = (hash: string, parents: string[], subject: string, refs: string[] = []): GraphCommit => ({
  hash,
  parents,
  author: '',
  email: '',
  date: 0,
  refs,
  subject
})
const PREVIEW_COMMITS: GraphCommit[] = [
  mk('a', ['b'], 'Polish release notes', ['HEAD -> main']),
  mk('s1', ['e'], 'WIP: experiment'),
  mk('s2', ['f1'], 'On feature: tweaks'),
  mk('b', ['c', 'f2'], "Merge branch 'feature'"),
  mk('w1', ['c'], 'Try another approach', ['wip']),
  mk('c', ['d'], 'Wire up settings'),
  mk('f2', ['f1'], 'Feature polish', ['feature']),
  mk('p1', ['d'], 'Spike: new layout', ['spike']),
  mk('f1', ['d'], 'Start feature'),
  mk('s3', ['d'], 'On master: quick save'),
  mk('d', ['e'], 'Add graph module'),
  mk('e', [], 'Initial commit')
]
const PREVIEW_SPURS = new Set(['s1', 's2', 's3'])
// What the preview pretends the repository looks like, so the focus modes have
// something to bite on: `feature` is merged, `wip` is starred and unmerged,
// `spike` is unmerged and unstarred — enough to tell all four modes apart.
const PREVIEW_FOCUS_INPUT: FocusInput = {
  locals: [
    { name: 'main', isCurrent: true, mergedIntoCurrent: true },
    { name: 'feature', isCurrent: false, mergedIntoCurrent: true },
    { name: 'wip', isCurrent: false, mergedIntoCurrent: false },
    { name: 'spike', isCurrent: false, mergedIntoCurrent: false }
  ],
  remotes: [],
  pinned: ['wip'],
  remoteNames: new Set<string>()
}

/**
 * The sample commits a focus mode leaves, newest first. Stashes ride along like
 * in the real graph — kept regardless of the focus, but only while the commit
 * they were saved on is still drawn. A stash whose parent the focus dropped
 * would have nothing to hang its edge from.
 */
export function getPreviewCommits(focus: GraphFocus): GraphCommit[] {
  const keep = focusedHashes(PREVIEW_COMMITS, focus, PREVIEW_FOCUS_INPUT)
  if (!keep) return PREVIEW_COMMITS
  return PREVIEW_COMMITS.filter((c) => (PREVIEW_SPURS.has(c.hash) ? keep.has(c.parents[0]) : keep.has(c.hash)))
}

// Sample identities for the live preview's avatar nodes, so it mirrors the
// real graph (Gravatar when available, generated avatar otherwise).
const PREVIEW_EMAILS = ['team@example.com', 'alex@example.com', 'sam@example.com', 'jordan@example.com']

/** Dashed, diagonally-hatched box used for stash nodes in compact mode. */
function StashHatchBox({ cx, cy, color, idSuffix }: { cx: number; cy: number; color: string; idSuffix: string }): React.JSX.Element {
  const size = 13
  const bx = cx - size / 2
  const by = cy - size / 2
  const clipId = `stash-hatch-${idSuffix}`
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <rect x={bx} y={by} width={size} height={size} rx={2.5} />
        </clipPath>
      </defs>
      <rect x={bx} y={by} width={size} height={size} rx={2.5} fill="var(--bg-2)" />
      <g clipPath={`url(#${clipId})`}>
        {[-size, -size / 2, 0, size / 2, size].map((off, k) => (
          <line
            key={k}
            x1={bx + off}
            y1={by + size}
            x2={bx + off + size}
            y2={by}
            stroke={color}
            strokeWidth={1.5}
            opacity={0.7}
          />
        ))}
      </g>
      <rect x={bx} y={by} width={size} height={size} rx={2.5} fill="none" stroke={color} strokeWidth={1.5} strokeDasharray="2.5 2" />
    </g>
  )
}

/** Stands for a photo looked up online: the sample addresses belong to nobody, so none would ever be found. */
function SamplePicture({ size, tint }: { size: number; tint: string }): React.JSX.Element {
  return (
    <svg viewBox="0 0 20 20" style={{ flex: 'none', width: size, height: size, borderRadius: '50%', background: tint }}>
      <circle cx="10" cy="8" r="3.6" fill="#f3d3b8" />
      <path d="M2.5 20a7.5 7.5 0 0 1 15 0Z" fill="#26364d" />
    </svg>
  )
}

export function GraphMiniPreview({
  colors,
  edgeStyle,
  rowH,
  lineW,
  nodeStyle,
  topology,
  focus,
  pictures
}: {
  colors: string[]
  edgeStyle: GraphEdgeStyle
  rowH: number
  lineW: number
  nodeStyle: GraphNodeStyle
  topology: GraphTopology
  focus: GraphFocus
  /** Which lookups are on: one sample author has a Gravatar, another only a GitHub picture. */
  pictures?: { gravatar: boolean; github: boolean }
}): React.JSX.Element {
  const laneW = 22
  const leftPad = 16
  const compact = nodeStyle === 'compact'
  const uid = useId().replace(/:/g, '')
  const cf = colorForPalette(colors)
  const commits = useMemo(() => getPreviewCommits(focus), [focus])
  const layout = useMemo(() => layoutGraph(commits, PREVIEW_SPURS, topology), [commits, topology])
  const rowOf = useMemo(() => new Map(commits.map((c, i) => [c.hash, i])), [commits])
  const x = (lane: number): number => leftPad + lane * laneW
  const y = (row: number): number => row * rowH + rowH / 2
  const height = commits.length * rowH
  const width = leftPad + (layout.laneCount + 0.5) * laneW + 18
  const avaSize = 17
  // Deeper rails first so the trunk sits on top of the branches it spawns.
  const edges = [...layout.edges].sort(
    (a, b) => Math.max(b.fromLane, b.toLane) - Math.max(a.fromLane, a.toLane)
  )
  let avaIdx = 0
  return (
    <div className="graph-mini-wrap" style={{ position: 'relative', width, height }}>
      <svg className="graph-mini-svg" width={width} height={height}>
        {edges.map((e, i) => {
          const isSpur = e.kind === 'spur'
          const d = isSpur
            ? spurPath(x(e.fromLane), y(e.fromRow), x(e.toLane), y(e.toRow), edgeStyle)
            : edgePath(x(e.fromLane), y(e.fromRow), x(e.toLane), y(e.toRow), edgeStyle)
          return (
            <path
              key={i}
              d={d}
              stroke={cf(e.color)}
              strokeWidth={lineW}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={isSpur ? '5 3' : undefined}
              fill="none"
              opacity={isSpur ? 0.85 : 0.95}
            />
          )
        })}
        {commits.map((c, i) => {
          const n = layout.nodes.get(c.hash)
          if (!n) return null
          const cx = x(n.lane)
          const cy = y(n.row)
          const col = cf(n.color)
          if (PREVIEW_SPURS.has(c.hash)) {
            // Compact: a dashed, hatched box. Normal: a stacked-cards glyph.
            if (compact) return <StashHatchBox key={i} cx={cx} cy={cy} color={col} idSuffix={`${uid}-${i}`} />
            return (
              <g key={i}>
                <rect x={cx - 3.75} y={cy - 7.25} width={11} height={11} rx={3} fill="var(--bg-2)" stroke={col} strokeWidth={Math.max(1, lineW - 0.5)} opacity={0.55} />
                <rect x={cx - 7.25} y={cy - 3.75} width={11} height={11} rx={3} fill="var(--bg-2)" stroke={col} strokeWidth={lineW} />
                <circle cx={cx - 1.75} cy={cy + 1.75} r={1.4} fill={col} />
              </g>
            )
          }
          if (c.parents.length >= 2) {
            return <circle key={i} cx={cx} cy={cy} r={4} fill={col} stroke="var(--bg-2)" strokeWidth={1.5} />
          }
          // Compact commits are dots a touch larger than merge dots. Normal
          // commits are drawn as HTML avatar nodes overlaid below.
          if (compact) {
            return <circle key={i} cx={cx} cy={cy} r={5} fill={col} stroke="var(--bg-2)" strokeWidth={1.5} />
          }
          return null
        })}
      </svg>
      {!compact &&
        commits.filter((c) => !PREVIEW_SPURS.has(c.hash) && c.parents.length < 2).map((c, i) => {
          const n = layout.nodes.get(c.hash)
          if (!n) return null
          const cx = x(n.lane)
          const cy = y(n.row)
          const col = cf(n.color)
          const author = avaIdx++ % PREVIEW_EMAILS.length
          const hasPicture = (author === 0 && pictures?.gravatar) || (author === 1 && pictures?.github)
          return (
            <div
              key={i}
              className="node-ava"
              style={{ left: cx, top: cy, boxShadow: `0 0 0 2px ${col}` }}
            >
              {hasPicture ? (
                <SamplePicture size={avaSize} tint={author === 0 ? '#7fb2d9' : '#d9b27f'} />
              ) : (
                // The live preview redraws on every hover: by name, the avatar is drawn and nothing is looked up.
                <Avatar email={pictures ? '' : PREVIEW_EMAILS[author]} name={PREVIEW_EMAILS[author]} size={avaSize} />
              )}
            </div>
          )
        })}
    </div>
  )
}
