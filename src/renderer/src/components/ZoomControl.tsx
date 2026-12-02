import { useEffect } from 'react'
import { Minus, Plus } from 'lucide-react'
import { useT } from '../i18n'
import { useUIStore } from '../stores/ui'
import { ZOOM_MAX, ZOOM_MIN, getNextZoom } from '../lib/zoom'
import { zoomApi } from '../infrastructure/api'

/**
 * Applies the zoom in the UI store to the window and binds Cmd/Ctrl +/-/0.
 * Called once, from the app root: the status bar is not always on screen
 * (Mission Control, the welcome page), and the level must still apply there.
 */
export function useZoomBinding(): void {
  const zoom = useUIStore((s) => s.zoom)
  useEffect(() => zoomApi.set(zoom), [zoom])
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey)) return
      const { zoom: current, setZoom } = useUIStore.getState()
      if (e.key === '=' || e.key === '+') {
        e.preventDefault()
        setZoom(getNextZoom(current, 1))
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault()
        setZoom(getNextZoom(current, -1))
      } else if (e.key === '0') {
        e.preventDefault()
        setZoom(1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

/** − 100% +, for the status bar and Settings → Themes; both move together
 *  through the UI store. When `compact` is set it renders inline without the
 *  floating panel chrome. */
export function ZoomControl({ raised = false, compact = false }: { raised?: boolean; compact?: boolean }): React.JSX.Element {
  const t = useT()
  const factor = useUIStore((s) => s.zoom)
  const setZoom = useUIStore((s) => s.setZoom)
  return (
    <div className={`zoom-control${compact ? ' compact' : ''}${raised ? ' raised' : ''}`}>
      <button
        className="zoom-btn"
        title={t('zoom.out')}
        onClick={() => setZoom(getNextZoom(factor, -1))}
        disabled={factor <= ZOOM_MIN + 0.001}
      >
        <Minus size={13} />
      </button>
      <button className="zoom-level" title={t('zoom.reset')} onClick={() => setZoom(1)}>
        {Math.round(factor * 100)}%
      </button>
      <button
        className="zoom-btn"
        title={t('zoom.in')}
        onClick={() => setZoom(getNextZoom(factor, 1))}
        disabled={factor >= ZOOM_MAX - 0.001}
      >
        <Plus size={13} />
      </button>
    </div>
  )
}
