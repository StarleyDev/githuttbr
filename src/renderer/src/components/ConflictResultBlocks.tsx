import { Fragment, memo, useMemo } from 'react'
import { interp, useT } from '../i18n'
import { highlightCode } from '../lib/highlight'
import { CHUNK_LINES, getLinesHtml } from '../lib/lineChunks'
import { hunkChoice, lineKey, type Hunk, type LineKey, type ConflictLineSide as Side } from '../lib/conflict'

type Pick = 'ours' | 'theirs' | 'both'

/**
 * The result as it will be written, with every conflict shown as a card in
 * place: the lines it keeps so far, each tagged with the side it came from, and
 * the four answers right on the card. An unanswered card previews both sides,
 * so the decision can be made without looking up at the panes.
 */
export function ConflictResultBlocks({
  hunks,
  oursContent,
  selected,
  touched,
  activeHunk,
  lang,
  bodyRef,
  onBodyScroll,
  onPick,
  onEdit
}: {
  hunks: Hunk[]
  oursContent: string
  selected: Set<LineKey>
  touched: Set<number>
  activeHunk: number
  lang: string
  bodyRef: React.RefObject<HTMLDivElement | null>
  onBodyScroll: (el: HTMLElement) => void
  onPick: (hunk: Hunk, pick: Pick) => void
  onEdit: (hunk: Hunk) => void
}): React.JSX.Element {
  const t = useT()
  const ourLines = useMemo(() => oursContent.split('\n'), [oursContent])
  // The unchanged lines are most of a big file: coloured once, not per render.
  const ourHtml = useMemo(() => getLinesHtml(ourLines, lang), [ourLines, lang])
  let outNo = 0

  const line = (text: string, key: string, side?: Side, no?: number): React.JSX.Element => (
    <div key={key} className={`crb-line ${side ?? ''}`}>
      <span className="crb-no">{no ?? ''}</span>
      <span className="crb-text" dangerouslySetInnerHTML={{ __html: highlightCode(text, lang) || '&nbsp;' }} />
      {side && <span className="crb-tag">{side === 'ours' ? t('conflictWs.tagYours') : t('conflictWs.tagTheirs')}</span>}
    </div>
  )

  const parts: React.JSX.Element[] = []
  let cursor = 0
  // Unchanged lines go in memoized blocks: a pick re-renders the card it
  // touched, and the blocks after it only when their numbering shifts.
  const context = (until: number): void => {
    const end = Math.min(until, ourLines.length)
    while (cursor < end) {
      const stop = Math.min(end, cursor + CHUNK_LINES)
      parts.push(<ContextChunk key={`c${cursor}`} start={cursor} end={stop} firstNo={outNo + 1} html={ourHtml} />)
      outNo += stop - cursor
      cursor = stop
    }
  }

  for (const h of hunks) {
    context(h.oursStart)
    const isTouched = touched.has(h.index)
    const choice = hunkChoice(h, selected, isTouched)
    const body: React.JSX.Element[] = []
    for (const side of ['ours', 'theirs'] as const) {
      const arr = side === 'ours' ? h.ours : h.theirs
      let kept = outNo
      arr.forEach((text, i) => {
        // Answered: only what is kept, numbered as it lands. Open: both sides, each numbered with
        // the line it would land on if picked.
        if (isTouched && !selected.has(lineKey(h.index, side, i))) return
        body.push(line(text, `${side}${i}`, side, isTouched ? ++kept : outNo + 1 + i))
      })
      if (isTouched) outNo = kept
    }
    // Open: the lines after it count on as if your side were kept, the side the context comes from.
    if (!isTouched) outNo += h.ours.length
    const pressed = (p: Pick): boolean => choice === p
    parts.push(
      <div
        key={`h${h.index}`}
        data-hunk={h.index}
        className={`crb-card ${isTouched ? 'answered' : 'open'} ${h.index === activeHunk ? 'active' : ''}`}
      >
        <div className="crb-head">
          <b>{interp(t('conflictWs.blockTitle'), { n: h.index + 1 })}</b>
          <span className="cw-spacer" />
          <button className={`crb-act ours ${pressed('ours') ? 'on' : ''}`} aria-pressed={pressed('ours')} onClick={() => onPick(h, 'ours')}>
            {t('conflictWs.useYours')}
          </button>
          <button
            className={`crb-act theirs ${pressed('theirs') ? 'on' : ''}`}
            aria-pressed={pressed('theirs')}
            onClick={() => onPick(h, 'theirs')}
          >
            {t('conflictWs.useTheirs')}
          </button>
          <button className={`crb-act ${pressed('both') ? 'on' : ''}`} aria-pressed={pressed('both')} onClick={() => onPick(h, 'both')}>
            {t('conflictWs.useBoth')}
          </button>
          <button className="crb-act" onClick={() => onEdit(h)}>
            {t('conflictWs.edit')}
          </button>
        </div>
        <div className="crb-body">
          {body.length > 0 ? body : <div className="crb-empty">{t('conflictWs.blockEmpty')}</div>}
        </div>
      </div>
    )
    cursor += h.ours.length
  }
  context(ourLines.length)

  return (
    <div className="crb" ref={bodyRef} onScroll={(e) => onBodyScroll(e.currentTarget)}>
      <div className="crb-code hljs">
        <Fragment>{parts}</Fragment>
      </div>
    </div>
  )
}

const ContextChunk = memo(function ContextChunk({
  start,
  end,
  firstNo,
  html
}: {
  start: number
  end: number
  firstNo: number
  html: string[]
}): React.JSX.Element {
  const rows: React.JSX.Element[] = []
  for (let i = start; i < end; i++) {
    rows.push(
      <div key={i} className="crb-line">
        <span className="crb-no">{firstNo + i - start}</span>
        <span className="crb-text" dangerouslySetInnerHTML={{ __html: html[i] || '&nbsp;' }} />
      </div>
    )
  }
  return (
    <div
      className="code-chunk"
      style={{ containIntrinsicBlockSize: `auto calc(var(--code-font-size, 12px) * 1.75 * ${end - start})` }}
    >
      {rows}
    </div>
  )
})
