import { useState } from 'react'
import { Loader2, Plus, X } from 'lucide-react'
import { readableError } from '../lib/gitErrorHint'
import { interp, useT } from '../i18n'

/**
 * Things a pull request links, by number — Azure Boards work items, issues.
 * Each number typed is looked up on the host before it becomes a chip, so a
 * typo never reaches the host as a link to nothing. The hosts hold thousands
 * of these, so the number (or the item's page, pasted) is the way in rather
 * than a list.
 */
export function LinkedItemPicker<T extends { id: number; title: string }>({
  label,
  placeholder,
  invalid,
  prefix,
  value,
  onChange,
  parse,
  lookUp,
  icon,
  detail,
  disabled = false,
  text,
  onTextChange
}: {
  label: string
  placeholder: string
  /** Shown for text that names no number. */
  invalid: string
  /** How a reference is written on this host: `AB#`, `#`. */
  prefix: string
  value: T[]
  onChange: (next: T[]) => void
  parse: (text: string) => number | null
  /** Reads the item from the host; throws when it cannot be read or is not one of these. */
  lookUp: (id: number) => Promise<T>
  icon: (item: T) => React.ReactNode
  /** A chip's tooltip: type, state. */
  detail?: (item: T) => string
  disabled?: boolean
  /** What the field holds, lifted so a caller can tell an unfinished entry from an empty one. */
  text: string
  onTextChange: (text: string) => void
}): React.JSX.Element {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const addTypedItem = async (): Promise<void> => {
    const id = parse(text)
    if (id === null) {
      setError(invalid)
      return
    }
    if (value.some((w) => w.id === id)) {
      onTextChange('')
      setError(null)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const item = await lookUp(id)
      onChange([...value, item])
      onTextChange('')
    } catch (err) {
      const reason = readableError(err instanceof Error ? err.message : String(err), t, interp)
      setError(interp(t('linkedItems.lookupFailed'), { ref: `${prefix}${id}`, error: reason }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="prmeta">
      <div className={`bms-control prmeta-control ${disabled ? 'disabled' : ''}`}>
        {value.map((w) => {
          const name = `${prefix}${w.id}`
          return (
            <span key={w.id} className="bms-chip prmeta-chip wip-chip" title={detail?.(w) || undefined}>
              {icon(w)}
              <span className="wip-id">{name}</span>
              <span className="wip-title">{w.title}</span>
              <button
                type="button"
                className="bms-chip-x"
                aria-label={interp(t('createPR.pickerRemove'), { name })}
                title={interp(t('createPR.pickerRemove'), { name })}
                disabled={disabled}
                onClick={() => onChange(value.filter((v) => v.id !== w.id))}
              >
                <X size={11} />
              </button>
            </span>
          )
        })}
        <input
          className="bms-input"
          aria-label={label}
          value={text}
          disabled={disabled || busy}
          spellCheck={false}
          placeholder={placeholder}
          onChange={(e) => {
            onTextChange(e.target.value)
            setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            // Enter adds the item; it must not also submit the dialog around it.
            e.preventDefault()
            e.stopPropagation()
            void addTypedItem()
          }}
        />
        <button
          type="button"
          className="icon-btn"
          title={label}
          aria-label={label}
          disabled={disabled || busy || !text.trim()}
          onClick={() => void addTypedItem()}
        >
          {busy ? <Loader2 size={12} className="spin" /> : <Plus size={12} />}
        </button>
      </div>
      {error && <p className="prmeta-hint prp-warn">{error}</p>}
    </div>
  )
}
