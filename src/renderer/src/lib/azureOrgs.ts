/**
 * The organizations the clone dialog offers for an Azure DevOps account: the
 * one the profile was connected with first (it is known to work), then the
 * rest the host reported, once each, ignoring case as Azure does.
 */
export function getAzureOrgChoices(profileOrg: string | undefined, fromHost: readonly string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of [profileOrg ?? '', ...fromHost]) {
    const org = raw.trim()
    if (!org || seen.has(org.toLowerCase())) continue
    seen.add(org.toLowerCase())
    out.push(org)
  }
  return out
}
