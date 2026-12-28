import type { ReactNode } from 'react'

/**
 * One section of a Settings page: a titled card with its options as rows. The
 * search looks for the title (an h4), so a result lands on the card's header.
 */
export function SettingsCard({
  icon,
  title,
  description,
  aside,
  setting,
  tone,
  className,
  children
}: {
  icon?: ReactNode
  title?: ReactNode
  description?: ReactNode
  /** What acts on the whole section, at the end of the title's row. */
  aside?: ReactNode
  /** The key the search finds this card by, when its title is not that key's text. */
  setting?: string
  /** `danger` marks what cannot be undone. */
  tone?: 'danger'
  className?: string
  children?: ReactNode
}): React.JSX.Element {
  const classes = ['settings-card', tone, className].filter(Boolean).join(' ')
  return (
    <section className={classes}>
      {title && (
        <header className="settings-card-head" data-setting={setting}>
          {icon && (
            <span className="settings-card-icon" aria-hidden="true">
              {icon}
            </span>
          )}
          <div className="settings-card-title">
            <h4>{title}</h4>
            {description && <p className="settings-hint">{description}</p>}
          </div>
          {aside && <div className="settings-card-aside">{aside}</div>}
        </header>
      )}
      {children && <div className="settings-card-body">{children}</div>}
    </section>
  )
}

/** One option of a card: what it is on the left, its control on the right. */
export function SettingsRow({
  label,
  hint,
  setting,
  wide = false,
  children
}: {
  label: ReactNode
  hint?: ReactNode
  setting?: string
  /** A control too wide for the right side goes under the text. */
  wide?: boolean
  children: ReactNode
}): React.JSX.Element {
  return (
    <div className={`settings-field${wide ? ' wide' : ''}`} data-setting={setting}>
      <span className="settings-field-label">{label}</span>
      {hint && <span className="settings-hint">{hint}</span>}
      <div className="settings-field-control">{children}</div>
    </div>
  )
}
