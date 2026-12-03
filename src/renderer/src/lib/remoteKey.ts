function decodeSegment(seg: string): string {
  try {
    return decodeURIComponent(seg)
  } catch {
    return seg
  }
}

/**
 * One spelling for every URL git accepts for the same repository, so two can
 * be compared: `host/path`, lower-case, without credentials, port, scheme or
 * `.git`, path segments decoded. Azure DevOps has three spellings of one
 * repository — `https://[user@]dev.azure.com/<org>/<project>/_git/<repo>`,
 * `https://<org>.visualstudio.com/[DefaultCollection/]<project>/_git/<repo>`
 * and ssh's `ssh.dev.azure.com:v3/<org>/<project>/<repo>` — all keyed as the
 * first. Null for something that is not a remote URL.
 */
export function getRemoteKey(raw: string | null | undefined): string | null {
  const s = (raw ?? '').trim()
  if (!s) return null
  let host: string
  let path: string
  const scp = /^(?:[^@/\s]+@)?([^:/\s]+):(?!\/\/)(.+)$/.exec(s)
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s) && scp) {
    host = scp[1]
    path = scp[2]
  } else {
    try {
      const u = new URL(s)
      host = u.hostname
      path = u.pathname
    } catch {
      return null
    }
  }
  host = host.toLowerCase()
  let segs = path.split('/').filter(Boolean).map(decodeSegment)
  if (segs.length === 0 || !host) return null
  segs[segs.length - 1] = segs[segs.length - 1].replace(/\.git$/i, '')

  if ((host === 'ssh.dev.azure.com' || host === 'vs-ssh.visualstudio.com') && segs[0]?.toLowerCase() === 'v3') {
    // v3/<org>/<project>/<repo>
    const [, org, project, ...repo] = segs
    host = 'dev.azure.com'
    segs = [org, project, '_git', ...repo]
  } else if (host.endsWith('.visualstudio.com')) {
    const org = host.slice(0, -'.visualstudio.com'.length)
    if (segs[0]?.toLowerCase() === 'defaultcollection') segs = segs.slice(1)
    host = 'dev.azure.com'
    segs = [org, ...segs]
  }
  return `${host}/${segs.join('/')}`.toLowerCase()
}
