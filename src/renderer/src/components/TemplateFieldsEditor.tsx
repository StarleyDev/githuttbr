import { useId, useRef, useState } from 'react'
import { AlertTriangle, Check, RotateCcw } from 'lucide-react'

/** A `{field}` offered as a button: its name between the braces, and what the app puts there. */
export interface TemplateField {
  name: string
  hint: string
  /** The text has it already. */
  isUsed?: boolean
}

/**
 * A text with `{fields}` the app fills in, each one a button that writes it at
 * the cursor. Shared by the linked items' comment and the AI review formats.
 */
export function TemplateFieldsEditor({
  label,
  hint,
  value,
  rows = 8,
  getFields,
  getWarning,
  resetLabel,
  onChange,
  onReset
}: {
  label: string
  hint: string
  /** What is saved, or what stands in for it. */
  value: string
  rows?: number
  getFields: (text: string) => readonly TemplateField[]
  /** What is wrong with the text, shown under it. */
  getWarning?: (text: string) => string | null
  resetLabel: string
  onChange: (text: string) => void
  /** Absent when there is nothing to go back from. */
  onReset?: () => void
}): React.JSX.Element {
  const id = useId()
  const ref = useRef<HTMLTextAreaElement>(null)
  // An untouched box reports its cursor at the start: a field picked then goes to the end.
  const wasFocused = useRef(false)
  // Kept while typing: an emptied box stays empty to write in, and shows the fallback once left.
  const [typed, setTyped] = useState<string | null>(null)
  const text = typed ?? value
  const warning = getWarning?.(text)

  const saveText = (next: string): void => {
    setTyped(next)
    onChange(next)
  }
  const addField = (name: string): void => {
    const el = ref.current
    const [start, end] = el && wasFocused.current ? [el.selectionStart, el.selectionEnd] : [text.length, text.length]
    const token = `{${name}}`
    saveText(text.slice(0, start) + token + text.slice(end))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  return (
    <div className="item-comment-template">
      <label className="settings-field-label" htmlFor={id}>
        {label}
      </label>
      <span className="settings-hint">{hint}</span>
      <div className="item-comment-fields">
        {getFields(text).map((f) => (
          <button
            key={f.name}
            type="button"
            className={`btn ghost tiny ${f.isUsed ? 'is-used' : ''}`}
            title={f.hint}
            // Keeps the cursor where it is: leaving the box would drop an emptied text.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => addField(f.name)}
          >
            {f.isUsed && <Check size={11} aria-hidden="true" />}
            <code>{`{${f.name}}`}</code>
          </button>
        ))}
      </div>
      <textarea
        id={id}
        ref={ref}
        rows={rows}
        value={text}
        aria-describedby={warning ? `${id}-warning` : undefined}
        onChange={(e) => saveText(e.target.value)}
        onFocus={() => (wasFocused.current = true)}
        onBlur={() => setTyped(null)}
      />
      {warning && (
        <p id={`${id}-warning`} className="template-warning" role="status">
          <AlertTriangle size={13} aria-hidden="true" /> {warning}
        </p>
      )}
      {onReset && (
        <button
          type="button"
          className="btn-text"
          onClick={() => {
            setTyped(null)
            onReset()
          }}
        >
          <RotateCcw size={12} aria-hidden="true" /> {resetLabel}
        </button>
      )}
    </div>
  )
}
