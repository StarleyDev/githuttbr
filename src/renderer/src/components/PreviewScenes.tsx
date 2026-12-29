import { Tag } from 'lucide-react'
import { interp, useT } from '../i18n'
import { getReleaseSamples } from '../lib/appearancePreview'
import { normalizeReleaseTiers, releaseNote, releaseTone } from '../lib/missionControl'
import { isCustomReleaseTone } from '../../../shared/types'

const RELEASE_REPOS = ['shop-api', 'shop-web', 'shop-docs', 'shop-admin']

/** Mission control in miniature: one repository in each of the release note's ranges. */
export function PreviewReleaseNotes({ tiers: raw }: { tiers: unknown }): React.JSX.Element {
  const t = useT()
  const tiers = normalizeReleaseTiers(raw)
  return (
    <div className="ap-scene">
      <strong>{t('mission.title')}</strong>
      {getReleaseSamples(tiers).map((since, i) => {
        const release = { tag: `v${i + 1}.0.0`, since }
        const tone = releaseTone(release, tiers)
        const note = releaseNote(release)
        return (
          <div key={RELEASE_REPOS[i]} className="ap-scene-row">
            <span>{RELEASE_REPOS[i]}</span>
            <div className="mc-release">
              <span className="mc-tag">
                <Tag size={10} /> <span>{release.tag}</span>
              </span>
              <span
                className="mc-release-note"
                data-tone={isCustomReleaseTone(tone) ? 'custom' : tone}
                style={isCustomReleaseTone(tone) ? { color: tone } : undefined}
              >
                {interp(t(note.key), { n: String(note.n ?? '') })}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** A commit being split: what the centre pane shows while the side panel may step aside. */
export function PreviewSplitCommit(): React.JSX.Element {
  const t = useT()
  return (
    <div className="ap-scene">
      <strong>{t('split.title')}</strong>
      {['src/cart.ts', 'src/price.ts', 'docs/cart.md'].map((file, i) => (
        <label key={file} className="ap-scene-row">
          <span>{file}</span>
          <input type="checkbox" checked={i < 2} readOnly tabIndex={-1} />
        </label>
      ))}
      <span className="ap-field">{t('split.messagePlaceholder')}</span>
    </div>
  )
}
