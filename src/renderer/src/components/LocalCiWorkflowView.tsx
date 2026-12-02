import { useMemo } from 'react'
import { Copy, FileCode2, Loader2, TerminalSquare } from 'lucide-react'
import { getActArgs } from '../../../shared/localCi'
import { useUIStore } from '../stores/ui'
import { useT } from '../i18n'

/** A value for a POSIX shell, quoted only when it needs to be. */
function quoteForShell(arg: string): string {
  return /^[\w@%+=:,./-]+$/.test(arg) ? arg : `'${arg.replace(/'/g, `'\\''`)}'`
}

/**
 * The selected workflow file, read-only with line numbers, and the act
 * command line GitHuttBr runs for it — both copyable, for a terminal run with
 * flags of one's own.
 */
export function LocalCiWorkflowView({
  workflow,
  yaml
}: {
  workflow: string
  /** null while the file is read, or when it could not be. */
  yaml: { text: string; truncated: boolean } | null
}): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const command = useMemo(() => ['act', ...getActArgs(workflow)].map(quoteForShell).join(' '), [workflow])
  const lines = useMemo(() => (yaml ? yaml.text.replace(/\n$/, '').split(/\r?\n/) : []), [yaml])

  const copy = (text: string): void => {
    void navigator.clipboard.writeText(text).then(() => toast('success', t('localCi.copied')))
  }

  return (
    <div className="cij lci-yaml">
      <div className="cij-toolbar">
        <span className="cij-title">
          <TerminalSquare size={14} className="cij-term" aria-hidden="true" />
          <b>{t('localCi.command')}</b>
        </span>
        <code className="lci-command" title={t('localCi.commandHint')}>
          {command}
        </code>
        <button
          className="cil-icon-btn"
          title={t('localCi.copyCommand')}
          aria-label={t('localCi.copyCommand')}
          onClick={() => copy(command)}
        >
          <Copy size={13} />
        </button>
      </div>
      <div className="cij-toolbar">
        <span className="cij-title">
          <FileCode2 size={14} className="cij-term" aria-hidden="true" />
          <b className="mono">{`.github/workflows/${workflow}`}</b>
        </span>
        <span className="ci-runs-spacer" />
        <button className="cis-btn" disabled={!yaml} onClick={() => yaml && copy(yaml.text)}>
          <Copy size={12} /> {t('localCi.copyYaml')}
        </button>
      </div>
      {yaml?.truncated && <p className="cij-note">{t('localCi.yamlTruncated')}</p>}
      <div className="lci-log lci-yaml-body">
        {!yaml ? (
          <p className="cil-empty">
            <Loader2 size={14} className="spin" /> {t('common.loading')}
          </p>
        ) : (
          lines.map((line, i) => (
            <div key={i} className="lci-line">
              <span className="lci-line-num">{i + 1}</span>
              <span className="lci-line-text">{line}</span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
