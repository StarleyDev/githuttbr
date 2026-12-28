import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, Copy, ExternalLink, Loader2, Minus, Plug, Plus, RefreshCw, Server, Terminal, Upload } from 'lucide-react'
import { gitApi, hostingApi, shellApi, sshApi } from '../infrastructure/api'
import { useSettingsStore } from '../stores/settings'
import { useRepoStore } from '../stores/repo'
import { useUIStore } from '../stores/ui'
import { SSH_HOSTS, getReposBySshHost, type SshHost } from '../lib/sshHosts'
import type { SshKey, SshStatus, SshTest, SshTestResult } from '../../../shared/sshKeys'
import { tabRepos, type RemoteInfo } from '../../../shared/types'
import { useT, interp, type TranslationKey } from '../i18n'
import { SettingsCard } from './SettingsCard'

const RESULT_KEYS: Record<SshTestResult, TranslationKey> = {
  ok: 'ssh.testOk',
  denied: 'ssh.testDenied',
  unreachable: 'ssh.testUnreachable',
  unknown: 'ssh.testUnknown'
}

const readableMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err))

/**
 * Access & security → SSH keys. SSH keys are machine state, not profile state —
 * a `git@` remote authenticates through the system ssh whichever profile is
 * active — so nothing here belongs to a profile, except whose GitHub an upload
 * goes to.
 */
export function SshKeysPage(): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  // Over Settings, not instead of it.
  const openDialog = useUIStore((s) => s.openDialog)
  const profile = useSettingsStore((s) => s.activeProfile())
  const [status, setStatus] = useState<SshStatus | null>(null)
  const [failed, setFailed] = useState(false)
  /** The key file or action at work; one at a time, since they all talk to one agent. */
  const [busy, setBusy] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const mounted = useRef(true)

  const reload = useCallback(async (): Promise<void> => {
    try {
      const next = await sshApi.status()
      if (!mounted.current) return
      setStatus(next)
      setFailed(false)
    } catch {
      if (mounted.current) setFailed(true)
    }
  }, [])
  useEffect(() => {
    mounted.current = true
    void reload()
    return () => {
      mounted.current = false
    }
  }, [reload])

  const runBusy = async (id: string, job: () => Promise<void>): Promise<void> => {
    setBusy(id)
    try {
      await job()
    } catch (err) {
      toast('error', readableMessage(err))
    } finally {
      if (mounted.current) setBusy('')
    }
  }

  const askNewKey = (): void =>
    openDialog({
      kind: 'input',
      title: t('ssh.generateTitle'),
      label: t('ssh.generateLabel'),
      placeholder: 'id_ed25519',
      initial: 'id_ed25519',
      submitLabel: t('ssh.generate'),
      onSubmit: (name) =>
        void runBusy('generate', async () => {
          // The comment is what identifies the key on the host's list later,
          // so it defaults to the profile's git identity.
          await sshApi.generate(name, profile.gitEmail || profile.gitName || 'githuttbr', '')
          toast('success', t('ssh.generated'))
          await reload()
        })
    })

  const addToAgent = (key: SshKey): void =>
    openDialog({
      kind: 'input',
      title: t('ssh.addToAgent'),
      label: t('ssh.passphraseLabel'),
      placeholder: t('ssh.passphrasePlaceholder'),
      allowEmpty: true,
      submitLabel: t('ssh.addToAgent'),
      onSubmit: (passphrase) =>
        void runBusy(key.file, async () => {
          const error = await sshApi.addToAgent(key.path, passphrase)
          toast(error ? 'error' : 'success', error || t('ssh.added'))
          await reload()
        })
    })

  // Asked first: until the key is added back, anything using it — in this app
  // or in a terminal — is refused, and adding it back may need its passphrase.
  const removeFromAgent = (key: SshKey): void =>
    openDialog({
      kind: 'confirm',
      title: t('ssh.removeFromAgent'),
      message: interp(t('ssh.removeFromAgentConfirm'), { file: key.file }),
      confirmLabel: t('ssh.removeFromAgent'),
      onConfirm: () =>
        void runBusy(key.file, async () => {
          const error = await sshApi.removeFromAgent(key.path)
          toast(error ? 'error' : 'success', error || t('ssh.removed'))
          await reload()
        })
    })

  const uploadToGithub = (key: SshKey): void => {
    const token = profile.githubToken?.trim()
    if (!token) return toast('error', t('ssh.needsGithubToken'))
    openDialog({
      kind: 'confirm',
      title: t('confirm.uploadSshKey.title'),
      message: interp(t('confirm.uploadSshKey.message'), { fingerprint: key.fingerprint }),
      confirmLabel: t('confirm.uploadSshKey.ok'),
      onConfirm: () =>
        void runBusy(key.file, async () => {
          await hostingApi.uploadSshKey(token, key.comment || key.file, key.publicKey)
          toast('success', t('ssh.uploaded'))
        })
    })
  }

  const copyPublicKey = (key: SshKey): void => {
    void navigator.clipboard
      .writeText(key.publicKey)
      .then(() => toast('success', t('ssh.copied')))
      .catch((err: unknown) => toast('error', readableMessage(err)))
  }

  const keys = status?.keys ?? []
  const inAgent = keys.filter((k) => k.inAgent).length

  return (
    <div className="settings-general">
      <SettingsCard icon={<Terminal size={14} />} title={t('ssh.title')} description={t('ssh.intro')}>
        <div className="ssh-toolbar">
          {status && (
            <span className={`ssh-agent ${status.agentRunning ? 'ok' : 'warn'}`} role="status">
              <span className={`kc-dot ${status.agentRunning ? 'granted' : 'declined'}`} />
              {status.agentRunning
                ? interp(t('ssh.agentRunning'), { n: inAgent, total: keys.length })
                : t('ssh.agentOff')}
            </span>
          )}
          <button className="btn ghost small" disabled={!!busy} onClick={() => void runBusy('reload', reload)}>
            {busy === 'reload' ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} {t('ssh.reload')}
          </button>
          <button className="btn ghost small" disabled={!!busy} onClick={askNewKey}>
            <Plus size={13} /> {t('ssh.generate')}
          </button>
        </div>

        {failed ? (
          <p className="settings-hint" role="alert">{t('ssh.readFailed')}</p>
        ) : !status ? (
          <p className="settings-hint">
            <Loader2 size={13} className="spin" /> {t('common.loading')}
          </p>
        ) : keys.length === 0 ? (
          <p className="settings-hint">{t('ssh.none')}</p>
        ) : (
          <div className="ssh-list">
            {keys.map((key) => {
              const expanded = open === key.file
              return (
                <div key={key.file} className="ssh-key">
                  <button
                    type="button"
                    className="ssh-key-head"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : key.file)}
                  >
                    <ChevronRight size={14} className={`ssh-key-chevron ${expanded ? 'open' : ''}`} />
                    <strong>{key.file}</strong>
                    <span className="ssh-key-meta">
                      {key.type} {key.bits}
                    </span>
                    <span className={`ssh-badge ${key.inAgent ? 'ok' : 'warn'}`}>
                      {key.inAgent ? t('ssh.inAgent') : t('ssh.notInAgent')}
                    </span>
                  </button>
                  {expanded && (
                    <div className="ssh-key-body">
                      <code className="ssh-key-fp">{key.fingerprint}</code>
                      {key.comment && <span className="settings-hint">{key.comment}</span>}
                      <code className="ssh-key-public">{key.publicKey}</code>
                      {!key.hasPrivate && <span className="settings-hint">{t('ssh.noPrivate')}</span>}
                      <div className="ssh-key-actions">
                        <button className="btn ghost small" onClick={() => copyPublicKey(key)}>
                          <Copy size={12} /> {t('ssh.copyPublic')}
                        </button>
                        {key.hasPrivate && !key.inAgent && (
                          <button className="btn ghost small" disabled={!!busy} onClick={() => addToAgent(key)}>
                            <Plus size={12} /> {t('ssh.addToAgent')}
                          </button>
                        )}
                        {key.inAgent && (
                          <button className="btn ghost small" disabled={!!busy} onClick={() => removeFromAgent(key)}>
                            <Minus size={12} /> {t('ssh.removeFromAgent')}
                          </button>
                        )}
                        <button className="btn ghost small" disabled={!!busy} onClick={() => uploadToGithub(key)}>
                          <Upload size={12} /> {t('ssh.uploadGithub')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        <p className="settings-hint">{t('ssh.privateNever')}</p>
      </SettingsCard>

      <SshHostsSection />
    </div>
  )
}

/** Whether this machine is let in, host by host, and which open repositories depend on it. */
function SshHostsSection(): React.JSX.Element {
  const t = useT()
  const tabs = useSettingsStore((s) => s.settings.tabs)
  const loaded = useRepoStore((s) => s.repos)
  const [results, setResults] = useState<Partial<Record<SshHost['id'], SshTest | 'testing'>>>({})

  // A repository is loaded only once it is shown, so the others are asked here.
  const [fetched, setFetched] = useState<Record<string, RemoteInfo[]>>({})
  const asked = useRef(new Set<string>())
  const repos = useMemo(
    () =>
      tabs.flatMap(tabRepos).map((r) => {
        const state = loaded[r.path]
        // An empty list says nothing until the repository has been read.
        const read = state && (state.remotes.length > 0 || state.notGit || (!state.missingFolder && !!state.lastRefreshAt))
        return { ...r, remotes: read ? state.remotes : fetched[r.path] }
      }),
    [tabs, loaded, fetched]
  )
  useEffect(() => {
    for (const { path, remotes } of repos) {
      if (remotes || asked.current.has(path)) continue
      asked.current.add(path)
      void gitApi
        .remotes(path)
        .then((found) => setFetched((f) => ({ ...f, [path]: found })))
        .catch(() => undefined)
    }
  }, [repos])
  const users = useMemo(() => getReposBySshHost(repos.map((r) => ({ name: r.name, remotes: r.remotes ?? [] }))), [repos])
  /** "No repository uses it" can only be said once every one has answered. */
  const allKnown = repos.every((r) => r.remotes)

  const testHost = async (id: SshHost['id']): Promise<void> => {
    setResults((r) => ({ ...r, [id]: 'testing' }))
    const result = await sshApi
      .test(id)
      .catch((err: unknown): SshTest => ({ result: 'unknown', output: readableMessage(err) }))
    setResults((r) => ({ ...r, [id]: result }))
  }
  const testing = Object.values(results).includes('testing')

  return (
    <>
      <SettingsCard
        icon={<Server size={14} />}
        title={t('ssh.hosts')}
        description={t('ssh.hostsHint')}
        aside={<button
          className="btn ghost small"
          disabled={testing}
          onClick={() => void Promise.all(SSH_HOSTS.map((h) => testHost(h.id)))}
        >
          {testing ? <Loader2 size={13} className="spin" /> : <Plug size={13} />} {t('ssh.testAll')}
        </button>}
      >
        <ul className="ssh-hosts">
          {SSH_HOSTS.map((host) => {
            const result = results[host.id]
            const names = users[host.id] ?? []
            return (
              <li key={host.id} className="ssh-host">
                <div className="ssh-host-row">
                  <strong>{host.label}</strong>
                  <span className="settings-hint">
                    {names.length > 0
                      ? interp(t('ssh.usedBy'), { repos: names.join(', ') })
                      : allKnown && t('ssh.usedByNone')}
                  </span>
                  <button
                    className="link-btn"
                    title={t('ssh.hostKeySettings')}
                    aria-label={`${host.label}: ${t('ssh.hostKeySettings')}`}
                    onClick={() => void shellApi.openExternal(host.url)}
                  >
                    <ExternalLink size={12} />
                  </button>
                  <button
                    className="btn ghost small"
                    disabled={result === 'testing'}
                    aria-label={`${host.label}: ${t('ssh.test')}`}
                    onClick={() => void testHost(host.id)}
                  >
                    {result === 'testing' ? <Loader2 size={13} className="spin" /> : <Plug size={13} />} {t('ssh.test')}
                  </button>
                </div>
                {result && result !== 'testing' && (
                  <div className={`ssh-test ${result.result}`} role="status">
                    <strong>{t(RESULT_KEYS[result.result])}</strong>
                    {result.output && <pre>{result.output}</pre>}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </SettingsCard>
    </>
  )
}
