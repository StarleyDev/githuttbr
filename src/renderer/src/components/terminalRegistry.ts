// The xterm side of the terminal registry, loaded the first time a terminal
// mounts (see terminalState.ts, which owns the handle map and the prefs).
import { Terminal, type IMarker } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { useTermTitlesStore } from '../stores/termTitles'
import { useSettingsStore } from '../stores/settings'
import { createTermSuggest, type TermSuggest } from './termSuggest'
import { registry, terminalPrefs, type TermHandle } from './terminalState'
import { t, interp } from '../i18n'
import { altArrowSequence, claimKeyEvent } from '../lib/terminalShortcuts'
import { fitNeedsResync, planViewportResync } from '../lib/terminalScroll'

export function getOrCreateTerm(panelId: string, cwd: string, launchId?: number, shell?: string): TermHandle {
  const existing = registry.get(panelId)
  if (existing) return existing

  const prefs = terminalPrefs()
  const container = document.createElement('div')
  container.className = 'terminal-host-inner'
  // Paint the container with the terminal bg so xterm's row-rounding leftover
  // never shows the app background — stays correct if THEME changes.
  container.style.background = prefs.theme.background

  const term = new Terminal({
    fontFamily: prefs.fontFamily,
    fontSize: prefs.fontSize,
    cursorBlink: true,
    scrollback: 5000,
    theme: prefs.theme
  })
  const fit = new FitAddon()
  term.loadAddon(fit)
  // Make http(s) URLs in the output clickable — open in the default browser.
  term.loadAddon(
    new WebLinksAddon((event, uri) => {
      event.preventDefault()
      void window.api.openExternal(uri)
    })
  )
  term.open(container)

  // Clipboard. xterm copies and pastes through DOM 'copy'/'paste' events,
  // which on Windows/Linux nothing ever emits — the frameless window carries
  // no Edit menu for the OS to route them through. Drive the same handlers
  // from the keyboard and the mouse instead.
  const copySelectionToClipboard = (): boolean => {
    if (!term.hasSelection()) return false
    void navigator.clipboard.writeText(term.getSelection())
    return true
  }
  const pasteFromClipboard = (): void => {
    void navigator.clipboard.readText().then(
      (text) => {
        if (!text || !term.element) return
        const data = new DataTransfer()
        data.setData('text/plain', text)
        // Route through xterm's own paste listener so multi-line text gets the
        // same sanitising and bracketed-paste treatment as an OS-level paste.
        term.element.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
        )
      },
      () => undefined
    )
  }
  // The `npm run …` suggestion list — shell terminals only, set once the pty exists.
  let suggest: TermSuggest | null = null
  term.attachCustomKeyEventHandler((e) => {
    // An open suggestion list owns Tab, ↑, ↓ and Esc; everything else reaches the shell.
    if (suggest?.handleKey(e)) return false
    // Only the keys xterm itself scrolls the viewport with (Shift+PageUp/
    // PageDown) count as scroll intent. Marking on every keystroke — or on
    // selection keys — left the intent window open while the user typed, so
    // any coincidental trim/clamp event was recorded as a "user scroll" and
    // poisoned the anchor: the spontaneous auto-scrolls afterwards.
    if (e.type === 'keydown' && e.shiftKey && (e.code === 'PageUp' || e.code === 'PageDown')) {
      lastUserScrollAt = Date.now()
    }
    // Any key xterm will emit input for also triggers its scrollOnUserInput →
    // scrollToBottom, and this handler runs BEFORE that scroll. Timestamp the
    // intent so the scroll listener can tell a real "type → jump to bottom"
    // apart from a synthetic clamp. Modifier-only presses emit no input and
    // scroll nothing, so they stay unmarked.
    if (
      e.type === 'keydown' &&
      !['Shift', 'Control', 'Alt', 'Meta', 'OS', 'CapsLock', 'AltGraph', 'Dead', 'Process'].includes(e.key)
    ) {
      lastUserInputAt = Date.now()
    }
    if (e.type === 'keydown' && e.code.startsWith('Arrow')) {
      sdbg(
        `key ${e.code} ctrl=${e.ctrlKey} shift=${e.shiftKey} ` +
          `appCK=${term.modes.applicationCursorKeysMode}`
      )
    }
    // Alt+arrow word jumps: xterm 6 no longer rewrites them (see altArrowSequence).
    // term.input goes through onData, so the suggestion list and
    // scrollOnUserInput see it exactly like a typed key. Claimed, not just
    // prevented: the conflict resolver binds Alt+↑/↓ on window.
    const wordJump = e.type === 'keydown' ? altArrowSequence(e, window.api.platform === 'darwin') : null
    if (wordJump) {
      claimKeyEvent(e)
      term.input(wordJump)
      return false
    }
    if (e.type !== 'keydown' || e.metaKey || e.altKey) return true
    if (e.ctrlKey && e.code === 'KeyC') {
      // Ctrl+Shift+C always copies; a bare Ctrl+C only steals the key while a
      // selection exists, so it keeps meaning SIGINT otherwise.
      if (e.shiftKey) {
        copySelectionToClipboard()
        return false
      }
      return !copySelectionToClipboard()
    }
    if (e.ctrlKey && e.code === 'KeyV') {
      // Ctrl+V pastes like everywhere else in the app (and VS Code's
      // terminal); Ctrl+Shift+V does the same for terminal purists.
      e.preventDefault()
      pasteFromClipboard()
      return false
    }
    if (e.code === 'Insert') {
      if (e.shiftKey && !e.ctrlKey) {
        // Chromium already binds Shift+Insert to a native paste — without
        // preventDefault the synthetic paste below lands on top of it and
        // every paste arrives twice.
        e.preventDefault()
        pasteFromClipboard()
        return false
      }
      if (e.ctrlKey && !e.shiftKey) {
        e.preventDefault()
        copySelectionToClipboard()
        return false
      }
    }
    return true
  })
  container.addEventListener('contextmenu', (e) => {
    // Windows Terminal style: right-click copies the selection, or pastes
    // when there is none.
    e.preventDefault()
    if (!copySelectionToClipboard()) pasteFromClipboard()
  })

  const isLaunch = launchId != null
  const cleanups: (() => void)[] = []

  // The anchor is the ONLY source of truth for where the user is reading. It
  // moves on exactly two inputs: a scroll event with a real gesture behind it
  // (within the lastUserScrollAt window), or output-following (y reaches
  // baseY). Every other scroll event — writes landing on a freshly reflowed
  // buffer, scrollback trims, our own restores — carries no user intent and
  // must never touch it. buf.viewportY is explicitly NOT trusted: a resize
  // moves it without any event, and a refresh against a stale scrollable
  // element can pull it to whatever row the element still shows — precisely
  // when an anchor is needed.
  //
  // A parked line is tracked by an xterm Marker, not the raw index: markers
  // follow the content through reflow wraps and scrollback trims on their
  // own, so a long-running command cannot drift the anchor out from under
  // the reader.
  type ScrollAnchor = { kind: 'bottom' } | { kind: 'line'; y: number }
  let anchor: ScrollAnchor = { kind: 'bottom' }
  let anchorMarker: IMarker | null = null
  let lastUserScrollAt = 0
  // xterm's scrollOnUserInput scrolls to the bottom on every input-producing
  // keydown. Our custom key handler runs before that scroll, so a timestamp
  // here tells the scroll listener "this bottom event is user intent, not a
  // clamp artefact" — without it typing while parked gets yanked back and the
  // terminal feels frozen.
  let lastUserInputAt = 0
  // Extended on every fitSafely. Under xterm 5 the resize itself fired clamp
  // events reading baseY; xterm 6 fires none (the reflow moves ydisp
  // silently and the dimension clamp is suppressed). The window still earns
  // its keep: until resyncViewport's frame runs, the scrollable element sits
  // on its pre-resize offset, and every scroll call we could make in answer
  // to an event — a write landing on the reflowed buffer — is relative to
  // that stale offset and lands somewhere wrong. Holding still until the
  // resync has run is cheaper than being wrong. A fixed window after the
  // first fit is not enough: a slow drag spaces fits further apart than the
  // window, so it rolls forward from each fit instead.
  let resizeQuietUntil = 0
  // Opt-in scroll forensics for the resize-autoscroll hunt: launch with
  // GITHUTTBR_SCROLL_DEBUG=1 and every decision the listener makes is streamed
  // to userData/githuttbr-scroll-debug.log (readable on packaged builds where
  // DevTools is unavailable) and kept in a ring dumpable from DevTools via
  // __termScrollLog() on dev builds. Off by default.
  // Scroll forensics are off by default (GITHUTTBR_SCROLL_DEBUG=1); anything
  // that only exists to feed the log — regex sweeps, sequence capture — must
  // be gated by this flag, not computed per chunk.
  const debugOn = !!window.api?.scrollDebug?.enabled
  const sdbg = ((): ((msg: string) => void) => {
    const on = debugOn
    const ring: string[] = []
    const g = window as unknown as { __termScrollLog?: () => string[] }
    const prev = g.__termScrollLog
    g.__termScrollLog = () => [...(prev?.() ?? []), ...ring]
    if (!on) return () => {}
    return (msg: string): void => {
      const line = `t+${Date.now() % 100000} [${panelId}] ${msg}`
      ring.push(line)
      if (ring.length > 400) ring.splice(0, ring.length - 400)
      window.api.scrollDebug.push(line)
    }
  })()
  const markUserScroll = (): void => {
    lastUserScrollAt = Date.now()
  }
  // Marker churn: re-registering the anchor marker on every wheel tick pays
  // buffer-marker array ops per scroll event — exactly the work that makes a
  // fast flick feel janky. anchor.y carries the position instantly; the
  // marker (needed only so reflows/trims can follow the content) refreshes
  // once the gesture settles.
  let anchorMarkerTimer = 0
  const refreshAnchorMarker = (): void => {
    anchorMarker?.dispose()
    anchorMarker = null
    const buf = term.buffer.active
    // registerMarker anchors at the cursor's absolute line (baseY + cursorY)
    // plus an offset; the parked viewport line is absolute index anchor.y.
    // Alternate buffers have no scrollback — nothing worth marking.
    if (buf.type !== 'normal' || anchor.kind !== 'line') return
    try {
      anchorMarker = term.registerMarker(anchor.y - buf.baseY - buf.cursorY) ?? null
    } catch {
      anchorMarker = null // anchor.y still works; only reflow/trim tracking is lost
    }
  }
  const parkAt = (y: number): void => {
    anchor = { kind: 'line', y }
    // Dispose the stale marker immediately — anchorTarget() must fall back
    // to anchor.y during the debounce window, never to the previous line.
    anchorMarker?.dispose()
    anchorMarker = null
    if (anchorMarkerTimer) window.clearTimeout(anchorMarkerTimer)
    anchorMarkerTimer = window.setTimeout(() => {
      anchorMarkerTimer = 0
      refreshAnchorMarker()
    }, 400)
  }
  // The xterm viewport element lives for the whole terminal lifetime —
  // resolve it once lazily instead of querying on every pointer event. Since
  // xterm 6 it no longer scrolls — a VS Code scrollable element owns the
  // scroll position, and keeps it in step with ydisp except after a resize
  // (see resyncViewport) — but it still spans the terminal, which is what
  // the edge-zone test below measures.
  let vpEl: HTMLElement | null = null
  const viewportEl = (): HTMLElement | null => {
    if (!vpEl || !vpEl.isConnected) vpEl = container.querySelector('.xterm-viewport')
    return vpEl
  }
  // Capture phase: runs before xterm's own wheel handler applies the delta.
  container.addEventListener('wheel', markUserScroll, true)
  // A scrollbar drag is a scroll gesture; a plain click (focus the pane,
  // place the cursor, start a selection) is not — but marking it as one
  // opened the intent window for coincidental trim/clamp events to poison
  // the anchor. Only the pointer landing on xterm's scrollbar (track or
  // slider of the scrollable element's vertical bar) and moves while that
  // drag is held count.
  let scrollbarDrag = false
  const isScrollbarHit = (e: PointerEvent): boolean =>
    e.target instanceof Element && e.target.closest('.xterm-scrollable-element > .scrollbar') !== null
  container.addEventListener(
    'pointerdown',
    (e) => {
      if (!isScrollbarHit(e)) return
      scrollbarDrag = true
      markUserScroll()
    },
    true
  )
  // A drag released outside the container sends its pointerup elsewhere;
  // without this the flag stays set until the pointer comes back, and
  // everything that waits for the drag to end (snap-back, the resize
  // resync) keeps waiting.
  const endScrollbarDrag = (): void => {
    scrollbarDrag = false
  }
  window.addEventListener('pointerup', endScrollbarDrag, true)
  window.addEventListener('pointercancel', endScrollbarDrag, true)
  cleanups.push(() => {
    window.removeEventListener('pointerup', endScrollbarDrag, true)
    window.removeEventListener('pointercancel', endScrollbarDrag, true)
  })
  container.addEventListener(
    'pointermove',
    (e) => {
      if (e.buttons === 0) {
        scrollbarDrag = false
        return
      }
      if (scrollbarDrag) {
        markUserScroll()
        return
      }
      // Drag-selecting near the viewport edge makes xterm auto-scroll — those
      // scroll events are real user intent (unmarking them would let
      // snap-back fight the selection). Anywhere else a held-button drag is
      // just text selection and must not open the intent window. Only an
      // actual in-progress selection counts: a splitter drag passing through
      // the edge zone with the button held selects nothing and would
      // otherwise mark every resize clamp event as a genuine scroll.
      const vp = viewportEl()
      if (!(vp instanceof HTMLElement) || !term.hasSelection()) return
      const r = vp.getBoundingClientRect()
      if (e.clientY < r.top + 30 || e.clientY > r.bottom - 30) markUserScroll()
    },
    true
  )
  // Every programmatic scroll we perform fires xterm's onScroll
  // SYNCHRONOUSLY — with smoothScrollDuration at its default 0 the scrollable
  // element moves at once and its handler scrolls the buffer, which emits
  // inline — so a scroll call inside the scroll listener re-enters it before
  // returning. Without a
  // guard, restore → emit → listener → restore → emit … is unbounded
  // recursion that wedges the renderer (the "terminal froze" report).
  // Scroll events raised by our own restores carry no user intent, so the
  // listener may ignore everything while the depth is non-zero.
  let selfScrollDepth = 0
  const withSelfScroll = (fn: () => void): void => {
    selfScrollDepth++
    try {
      fn()
    } finally {
      selfScrollDepth--
    }
  }

  // Restore a mid-scroll position after xterm lost it: scrollLines with a
  // negative amount is the only path that re-arms the buffer's
  // "user is scrolling" flag — without it the next write drags the viewport
  // back to the bottom no matter where we scrolled to.
  const restoreLine = (line: number): void => {
    const buf = term.buffer.active
    const target = Math.min(line, buf.baseY)
    withSelfScroll(() => {
      term.scrollToLine(target)
      if (target < buf.baseY) {
        term.scrollLines(1)
        term.scrollToLine(target)
      }
    })
  }

  // Where the anchor wants the viewport, against the NORMAL buffer — the
  // alternate buffer has no scrollback, so anchor math on it is meaningless
  // and its scroll events are not allowed to touch anything.
  const anchorTarget = (): number => {
    const buf = term.buffer.normal
    if (anchor.kind === 'bottom') return buf.baseY
    // The marker rode every reflow/trim since the park, so it points at the
    // same content no matter how the buffer renumbered itself. A disposed
    // marker means the parked line was trimmed out of scrollback entirely —
    // anchor.y is a stale index by then (the buffer renumbered), so the top
    // is the closest valid position left.
    if (anchorMarker) {
      if (anchorMarker.isDisposed) return 0
      return Math.min(anchorMarker.line, buf.baseY)
    }
    // Registration failed (or the park predates markers) — the raw index is
    // all we have.
    return Math.max(0, Math.min(anchor.y, buf.baseY))
  }
  const restoreAnchor = (): void => {
    if (term.buffer.active.type !== 'normal') return
    // A live gesture owns the viewport. Restoring mid-gesture yanks it back
    // to a stale anchor, and our own restore events would land inside the
    // intent window and be parkAt'd — hijacking the anchor. Defer; the
    // gesture's own events drive the position.
    if (scrollbarDrag || Date.now() - lastUserScrollAt <= 150) {
      scheduleSnapBack()
      return
    }
    if (anchor.kind === 'bottom') {
      withSelfScroll(() => term.scrollToBottom())
      return
    }
    const target = anchorTarget()
    if (term.buffer.active.viewportY !== target) restoreLine(target)
  }

  // A collapsed scroll event with no fit coming to correct it. Checked on a
  // short delay — never inside the scroll handler, where re-scrolling feeds
  // the same clamped offset straight back in — and only against the anchor,
  // so it converges instead of chasing a stale index.
  // During a resize the anchor was never poisoned but the clamp is VISIBLE:
  // the viewport paints the bottom for ~50ms per drag step before the
  // timeout snap-back lands. Restore on the next animation frame instead —
  // before the bad frame paints — so the drag produces no flicker at all.
  // The timeout still runs as a backstop for occluded renderers where rAF
  // is throttled, and both firings are idempotent.
  let snapBackTimer = 0
  let snapBackRaf = 0
  const snapBackNow = (): void => {
    if (!container.isConnected || container.clientHeight === 0) return
    if (term.buffer.active.type !== 'normal') return
    // A live gesture owns the viewport — but a silent return DROPS the
    // restore, leaving a clamped offset in place until some unrelated event
    // fixes it (the "scroll feels stuck, circling one spot" report). Re-arm
    // just past the gesture window so the correction still lands once the
    // hand lets go.
    const gestureLeft = 500 - (Date.now() - lastUserScrollAt)
    if (scrollbarDrag || gestureLeft > 0) {
      if (!snapBackTimer) {
        snapBackTimer = window.setTimeout(() => {
          snapBackTimer = 0
          snapBackNow()
        }, Math.max(20, gestureLeft))
      }
      return
    }
    const buf = term.buffer.normal
    if (buf.viewportY !== anchorTarget()) restoreAnchor()
  }
  const scheduleSnapBack = (): void => {
    if (Date.now() < resizeQuietUntil && !snapBackRaf) {
      snapBackRaf = requestAnimationFrame(() => {
        snapBackRaf = 0
        snapBackNow()
      })
    }
    if (snapBackTimer) return
    snapBackTimer = window.setTimeout(() => {
      snapBackTimer = 0
      snapBackNow()
    }, Date.now() < resizeQuietUntil ? 120 : 50)
  }

  // xterm 6 keeps two scroll positions: the buffer's ydisp (what is painted)
  // and the scrollable element's scrollTop (what the wheel, the scrollbar and
  // every scrollLines/scrollToLine/scrollToBottom call move — relative to
  // scrollTop, not ydisp). A resize reflows the buffer and moves ydisp
  // without a scroll event, and the refresh that follows only re-applies
  // scrollTop when ydisp changed since the last scroll the element itself
  // produced — so once the user has scrolled once, it keeps the old offset.
  // Idle after a resize, the next wheel tick then lands relative to that
  // stale offset: the jump of dozens of lines. Output heals it (a write's
  // scroll event re-applies the absolute ydisp), which is why it shows up
  // only with the terminal quiet.
  //
  // Repair it once the refresh has set the new scroll dimensions. The frame
  // callback is requested after fit.fit() queued xterm's refresh callback,
  // so it runs after it in the same frame. Then a -1/+1 nudge: each move
  // that changes the element's (validated) scrollTop makes it emit a scroll,
  // and xterm's handler scrolls the buffer by the difference between the
  // element's row and ydisp — so after the pair, ydisp is the element's row
  // and the relative restore that follows lands where the anchor says. With
  // no scrollback both moves clamp and nothing is emitted, but then both
  // sides are at row 0 already. The public scrollToBottom drops xterm's
  // internal "absolute" flag, so the nudge is how this stays on public API.
  // Our own scroll events, as everywhere, are swallowed by the depth guard.
  let resyncRaf = 0
  let resyncTimer = 0
  let resyncRetries = 0
  const resyncViewportNow = (): void => {
    const plan = planViewportResync({
      visible: container.isConnected && container.clientHeight > 0,
      bufferType: term.buffer.active.type,
      scrollbarDrag,
      msSinceGesture: Date.now() - lastUserScrollAt,
      anchorKind: anchor.kind,
      retries: resyncRetries
    })
    if (plan.action === 'defer') {
      // A gesture owns the viewport and keeps the two in step itself; retry
      // once it lets go, in case it never actually scrolled (a click on the
      // scrollbar that did not move it).
      if (!resyncTimer) {
        resyncRetries++
        resyncTimer = window.setTimeout(() => {
          resyncTimer = 0
          resyncViewportNow()
        }, plan.delayMs)
      }
      return
    }
    resyncRetries = 0
    if (plan.action === 'skip') return
    withSelfScroll(() => {
      term.scrollLines(-1)
      term.scrollLines(1)
    })
    if (plan.to === 'bottom') withSelfScroll(() => term.scrollToBottom())
    else restoreLine(anchorTarget())
    sdbg(`resync a=${anchor.kind}${domState()}`)
  }
  const resyncViewport = (): void => {
    if (resyncRaf) return
    resyncRaf = requestAnimationFrame(() => {
      resyncRaf = 0
      resyncViewportNow()
    })
  }

  // Write-activity counter folded into the event log — separates scroll
  // events driven by output bursts from ones driven by DOM clamps/reflows.
  let writeCount = 0
  let prevBaseY = 0
  term.onWriteParsed(() => {
    writeCount++
  })
  const domState = (): string => ` vy=${term.buffer.active.viewportY} ch=${container.clientHeight}`
  const scrollListener = term.onScroll((y) => {
    // Our own scroll calls emit synchronously and carry no user intent.
    if (selfScrollDepth > 0) return
    if (!container.isConnected || container.clientHeight === 0) return
    // Alternate-buffer apps (vim, less, agent TUIs) scroll their own screen
    // with no scrollback — every event there reports y >= baseY = 0 and would
    // poison the anchor with 'bottom', forgetting the parked position the
    // user returns to when the app exits.
    if (term.buffer.active.type !== 'normal') return
    const buf = term.buffer.active
    // A genuine wipe drops baseY from thousands to ~0 — dump which
    // erase-capable sequences arrived so the culprit is identified by name,
    // not inferred.
    if (prevBaseY > 200 && buf.baseY < prevBaseY - 200) {
      sdbg(`wipe base=${prevBaseY}->${buf.baseY} seqs:${recentSeqs || '(none)'}`)
    }
    prevBaseY = buf.baseY
    // Inside the resize quiet window with no gesture behind it, every event
    // is a clamp artefact of the last fit — there is nothing to do: the fit
    // already re-asserted the anchor synchronously, and the anchor is
    // untouched. Answering here is what creates the continuous scrolling the
    // user sees mid-drag: our snap-back writes the offset, the next clamp
    // rewrites it, another event, another snap — an endless clamp↔restore
    // loop. Suppressed events keep the drag silent; anything still wrong
    // when the window closes converges through the normal path below.
    if (
      Date.now() < resizeQuietUntil &&
      !scrollbarDrag &&
      Date.now() - lastUserScrollAt > 500
    ) {
      sdbg(
        `ev y=${y} base=${buf.baseY} a=${anchor.kind}${anchor.kind === 'line' ? ':' + anchor.y : ''} ` +
          `w=${writeCount}${domState()} -> quiet-suppress`
      )
      return
    }
    sdbg(
      `ev y=${y} base=${buf.baseY} a=${anchor.kind}${anchor.kind === 'line' ? ':' + anchor.y : ''} ` +
        `g=${Date.now() - lastUserScrollAt}ms sd=${scrollbarDrag} q=${resizeQuietUntil - Date.now()}ms ` +
        `w=${writeCount}${domState()}`
    )
    // Following output — whether xterm auto-scrolled for a write or the user
    // scrolled down to it, reaching baseY always means "at the bottom".
    // But a PARKED anchor cannot legitimately arrive at baseY without a
    // gesture: output-following only holds the bottom when the anchor is
    // 'bottom' already, so a parked anchor reading baseY is always a clamp
    // artefact — during a resize, a reflow, or a scrollback trim. Letting it
    // flip the anchor to 'bottom' is the resize auto-scroll the user keeps
    // reporting; snap back instead. (A dead marker already resolves to the
    // top via anchorTarget, so restoring is still the honest fallback.)
    if (y >= buf.baseY) {
      const inputDriven = Date.now() - lastUserInputAt <= 500
      if (
        anchor.kind === 'line' &&
        !scrollbarDrag &&
        !inputDriven &&
        Date.now() - lastUserScrollAt > 500
      ) {
        // Restore inline — deferring this was the visible "scroll to bottom,
        // bounce back" loop: while the snap-back waited, every output write
        // dragged the viewport to baseY again (userScrolling stays cleared)
        // and painted another bottom frame. restoreLine re-arms that flag
        // immediately, so later writes in the same burst can't move it.
        sdbg('  -> fake-bottom restore')
        restoreAnchor()
        return
      }
      if (inputDriven) sdbg('  -> input-follow bottom')
      if (anchor.kind !== 'bottom') sdbg('  -> anchor=bottom')
      anchor = { kind: 'bottom' }
      anchorMarker?.dispose()
      anchorMarker = null
      if (anchorMarkerTimer) {
        window.clearTimeout(anchorMarkerTimer)
        anchorMarkerTimer = 0
      }
      return
    }
    // A real gesture somewhere above the bottom — including the very top,
    // which collapses cannot fake because gestures are timestamped.
    // scrollbarDrag stands in for the timestamp during a scrollbar drag:
    // a hand that holds the slider still sends no pointermove, so the 500ms
    // window alone would expire mid-drag and snap-back would fight it.
    if (scrollbarDrag || Date.now() - lastUserScrollAt <= 500) {
      sdbg(`  -> park y=${y}`)
      parkAt(y)
      return
    }
    // No gesture, not the bottom: a write landing on a reflowed buffer, a
    // trim adjustment, a refresh re-applying the scrollable element's offset.
    // The anchor stays (the marker already followed any trim). Both anchor
    // kinds restore immediately —
    // every 50ms of deferral is a visible "drift then snap" bounce, and for
    // a parked anchor each deferred window is another write that can drag
    // the viewport to the bottom before userScrolling is re-armed.
    sdbg('  -> restore')
    restoreAnchor()
  })
  cleanups.push(() => {
    scrollListener.dispose()
    anchorMarker?.dispose()
    if (anchorMarkerTimer) window.clearTimeout(anchorMarkerTimer)
    if (snapBackTimer) window.clearTimeout(snapBackTimer)
    if (snapBackRaf) cancelAnimationFrame(snapBackRaf)
    if (resyncRaf) cancelAnimationFrame(resyncRaf)
    if (resyncTimer) window.clearTimeout(resyncTimer)
  })

  // Debounce pty resize notifications. A drag produces one fit per step and
  // every step used to hit the pty: each resize delivers SIGWINCH to the
  // program, and shells/TUIs (and ConPTY itself) answer by erasing and
  // rewriting the scrollback — visible as the "random scrolling" that keeps
  // going seconds after the drag ended. Collapse the flood into a single
  // trailing-edge notification carrying the settled dims.
  let pendingPtyResize: { cols: number; rows: number } | null = null
  let ptyResizeTimer = 0
  let lastSentCols = 0
  let lastSentRows = 0
  const sendPtyResize = (cols: number, rows: number): void => {
    pendingPtyResize = { cols, rows }
    if (ptyResizeTimer) return
    ptyResizeTimer = window.setTimeout(() => {
      ptyResizeTimer = 0
      const d = pendingPtyResize
      pendingPtyResize = null
      if (!d || handle.ptyId == null) return
      if (d.cols === lastSentCols && d.rows === lastSentRows) return
      lastSentCols = d.cols
      lastSentRows = d.rows
      sdbg(`pty-resize ${d.cols}x${d.rows}`)
      if (isLaunch) window.api.launch.resize(handle.ptyId, d.cols, d.rows)
      else window.api.term.resize(handle.ptyId, d.cols, d.rows)
    }, 300)
  }
  cleanups.push(() => {
    if (ptyResizeTimer) window.clearTimeout(ptyResizeTimer)
  })

  // ConPTY (and PSReadLine reacting to a resize) answers a pty resize with a
  // repaint containing CSI 3 J — an "erase scrollback" request. That wipe is
  // the visible "random scroll" the user sees: history vanishes, the screen
  // rewrites from row 0. xterm owns the scrollback, so strip the request —
  // the repaint still redraws the screen, the history survives.
  let recentSeqs = ''
  let pendingTail = ''
  const writeToTerm = (data: string): void => {
    if (pendingTail) {
      data = pendingTail + data
      pendingTail = ''
    }
    // The sequence may split across pty chunks — hold an incomplete tail.
    // A bare trailing ESC is held too: "\x1b" + "[?3J" in the next chunk is
    // the same erase and must not slip through.
    const partial = /(?:\x1b(?:\[\??3?;?\d*)?|\x9b\??3?;?\d*)$/.exec(data)?.[0]
    if (partial) {
      pendingTail = partial
      data = data.slice(0, -partial.length)
    }
    // ED 3 clears scrollback as CSI 3 J; DECSED 3 does the same as CSI ? 3 J,
    // and params after a ';' don't change that — cover every variant.
    if (/\x1b\[\??3(?:;\d*)?J|\x9b\??3(?:;\d*)?J/.test(data)) {
      sdbg('strip scrollback-erase')
      data = data.replace(/\x1b\[\??3(?:;\d*)?J|\x9b\??3(?:;\d*)?J/g, '')
    }
    // Forensics: remember every erase/reset-capable sequence so a buffer
    // wipe in the scroll log can be matched to the exact bytes that did it.
    // Debug-only work — the regex costs real time on every pty chunk.
    if (debugOn) {
      const seqs = data.match(/\x1b\[[\d;?]*[JK]|\x1b\[\?\d{3,4}[hl]|\x1bc|\x1b\[!p/g)
      if (seqs) {
        recentSeqs = (recentSeqs + ' ' + seqs.join(' ').replace(/\x1b/g, 'ESC')).slice(-160)
      }
      if (data.includes('\x1bc')) sdbg('saw full-reset')
    }
    if (data) term.write(data)
  }
  // Outbound input logging — escape sequences only (arrows, F-keys, paste
  // markers), never plain typed text. A debug run shows whether an arrow
  // keystroke produced its sequence (xterm emitted) or died earlier (focus /
  // a swallowed keydown), and which form it took (CSI vs application-mode
  // SS3) so a stuck DECCKM is visible too.
  const sendInput = (data: string): void => {
    if (data.includes('\x1b')) sdbg(`in ${JSON.stringify(data).slice(0, 60)}`)
    if (isLaunch) window.api.launch.input(launchId!, data)
    else if (handle.ptyId != null) window.api.term.input(handle.ptyId, data)
  }

  // Programs push their own tab title via OSC 0/2 (claude, vim, ssh…); prefer
  // it over the polled process name, which can be meaningless for some
  // binaries. Disposed together with the terminal.
  term.onTitleChange((title) => useTermTitlesStore.getState().setOsc(panelId, title.trim()))

  const handle: TermHandle = {
    term,
    fit,
    container,
    ptyId: null,
    suspendViewportY: null,
    suspendAtBottom: false,
    suspend() {
      // Called by the host just before detaching, while the terminal is still
      // laid out. Snapshot the NORMAL buffer — parking in it survives an app
      // holding the alternate screen. When the live offset already collapsed,
      // trust the anchor instead.
      const buf = term.buffer.normal
      const expected = anchorTarget()
      handle.suspendViewportY = buf.viewportY === expected ? buf.viewportY : expected
      handle.suspendAtBottom = anchor.kind === 'bottom' || buf.viewportY >= buf.baseY
      sdbg(`suspend y=${buf.viewportY} base=${buf.baseY} -> snap=${handle.suspendViewportY} bot=${handle.suspendAtBottom}`)
    },
    fitSafely() {
      try {
        // A hidden (display:none) or detached host has no usable size; fitting
        // to it collapses the terminal into a degenerate resize that reflows
        // the scrollback and throws the scroll position away — the visible bug
        // when switching terminal groups or repo tabs. Snapshot the anchor
        // instead — a refresh while hidden can re-apply the scrollable
        // element's offset and rewrite viewportY before we get to run again.
        if (!container.isConnected || container.clientWidth === 0 || container.clientHeight === 0) {
          handle.suspend()
          return
        }
        // A snapshot taken at suspend time becomes the new anchor — xterm
        // may already have rewritten the offset behind our back.
        const reattached = handle.suspendViewportY != null
        if (handle.suspendViewportY != null) {
          if (handle.suspendAtBottom) {
            anchor = { kind: 'bottom' }
          } else {
            parkAt(handle.suspendViewportY)
          }
          handle.suspendViewportY = null
          // A reattach settles over more than one frame (layout, the char
          // measure, the refresh that sizes the scrollable element), longer
          // than a drag step; hold the quiet window open for all of it.
          resizeQuietUntil = Date.now() + 400
        }
        const before = { cols: term.cols, rows: term.rows }
        fit.fit()
        // Reflow shifts buffer lines on resize; put the scroll position back
        // — pinned to the bottom when it was already following output,
        // parked on the marker-tracked line otherwise. Best effort only: the
        // scroll calls run against the scrollable element's pre-resize offset
        // and size (the refresh that updates them has not run yet), so they
        // can land on the wrong row or clamp, and the next frame may paint
        // that. resyncViewport corrects it on the frame after the refresh.
        restoreAnchor()
        if (fitNeedsResync(before, { cols: term.cols, rows: term.rows }, reattached)) resyncViewport()
        sdbg(`fit ${before.cols}x${before.rows}->${term.cols}x${term.rows} a=${anchor.kind}${domState()}`)
        // A drag produces a fit per step, so roll the quiet window forward
        // from each fit rather than timing it from the first — never shorter
        // than a reattach window opened just above.
        resizeQuietUntil = Math.max(resizeQuietUntil, Date.now() + 250)
      } catch {
        /* element not visible / zero-size */
      }
    },
    pasteText(text) {
      if (handle.ptyId == null || !text) return
      const send = isLaunch ? window.api.launch.input : window.api.term.input
      send(handle.ptyId, text)
    },
    dispose() {
      cleanups.forEach((c) => c())
      if (handle.ptyId != null) {
        if (isLaunch) window.api.launch.stop(handle.ptyId)
        else window.api.term.kill(handle.ptyId)
      }
      useTermTitlesStore.getState().clear(panelId)
      term.dispose()
      container.remove()
      registry.delete(panelId)
    }
  }
  registry.set(panelId, handle)

  if (isLaunch) {
    // Bind to the already-spawned launch pty (created in main by launch:run).
    handle.ptyId = launchId!
    cleanups.push(window.api.launch.onData(launchId!, writeToTerm))
    cleanups.push(
      window.api.launch.onExit(launchId!, (code) =>
        term.write(`\r\n\x1b[90m${interp(t('terminal.processExitedCode'), { code })}\x1b[0m\r\n`)
      )
    )
    term.onData(sendInput)
    term.onResize(({ cols, rows }) => {
      if (cols > 0 && rows > 0) sendPtyResize(cols, rows)
    })
    // The pty was spawned before this terminal existed — ask for what it has
    // already printed, or a fast program's whole banner is lost.
    window.api.launch.attach(launchId!)
    return handle
  }

  // Defer fit until the container is attached & sized. The shell is read at
  // creation time — an existing session keeps the shell it was spawned with
  // even if the setting changes later.
  // A panel opened from "New terminal with…" brings its own shell.
  const { terminalShell, terminalPoshTheme } = useSettingsStore.getState().settings
  void window.api.term.create(cwd, term.cols || 80, term.rows || 24, shell ?? terminalShell, terminalPoshTheme).then((id) => {
    handle.ptyId = id
    // A custom shell that is gone: say which one and what runs instead.
    void window.api.term.shellNotice(id).then((n) => {
      if (n) term.write(`\x1b[33m${interp(t('terminal.shellMissing'), { missing: n.missing, used: n.used })}\x1b[0m\r\n`)
    })
    cleanups.push(window.api.term.onData(id, writeToTerm))
    cleanups.push(
      window.api.term.onExit(id, () =>
        term.write(`\r\n\x1b[90m${t('terminal.processExited')}\x1b[0m\r\n`)
      )
    )
    suggest = createTermSuggest({ term, container, ptyId: id, send: sendInput })
    const s = suggest
    cleanups.push(() => s.dispose())
    term.onData((data) => {
      sendInput(data)
      s.onInput(data)
    })
    term.onResize(({ cols, rows }) => {
      if (cols > 0 && rows > 0) sendPtyResize(cols, rows)
    })

    // Poll the foreground process name (VSCode-style auto title) — only while this
    // terminal is on screen: a closed panel, another repository's tab or a hidden
    // window asks nothing. The next tick after it shows again catches the title up.
    const poll = (): void => {
      const el = term.element
      if (document.visibilityState !== 'visible' || !el?.isConnected || el.offsetParent === null) return
      void window.api.term.procName(id).then((name) => {
        if (name) useTermTitlesStore.getState().set(panelId, name)
      })
    }
    poll()
    const timer = window.setInterval(poll, 2000)
    cleanups.push(() => window.clearInterval(timer))
  })

  return handle
}
