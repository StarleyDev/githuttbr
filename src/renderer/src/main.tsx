import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { RootErrorBoundary } from './components/RootErrorBoundary'
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/700.css'
import '@fontsource/nunito/800.css'
// Fonts offered in Settings → Themes (lib/appFonts.ts). Only the weights the UI
// and the code views use; a face loads when something on screen asks for it.
import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import './assets/fonts/jetbrains-mono-nl.css'
import '@fontsource/blinker/400.css'
import '@fontsource/blinker/600.css'
import '@fontsource/blinker/700.css'
// The Light weight's faces (scripts/gen-light-fonts.mjs), loaded only when picked.
import './assets/fonts/light-fonts.css'
import '@fontsource/fira-code/400.css'
import '@fontsource/fira-code/700.css'
import '@fontsource/cascadia-code/400.css'
import '@fontsource/cascadia-code/700.css'
import 'hack-font/build/web/hack-subset.css'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/600.css'
import '@fontsource/roboto/700.css'
import '@fontsource/lato/400.css'
import '@fontsource/lato/700.css'
import '@fontsource/noto-sans/400.css'
import '@fontsource/noto-sans/600.css'
import '@fontsource/noto-sans/700.css'
import '@fontsource/manrope/400.css'
import '@fontsource/manrope/600.css'
import '@fontsource/manrope/700.css'
import '@fontsource/figtree/400.css'
import '@fontsource/figtree/600.css'
import '@fontsource/figtree/700.css'
import '@fontsource/saira/400.css'
import '@fontsource/saira/600.css'
import '@fontsource/saira/700.css'
import '@fontsource/source-code-pro/400.css'
import '@fontsource/source-code-pro/700.css'
import '@fontsource/roboto-mono/400.css'
import '@fontsource/roboto-mono/700.css'
import '@fontsource/inconsolata/400.css'
import '@fontsource/inconsolata/700.css'
import '@fontsource/fira-mono/400.css'
import '@fontsource/fira-mono/700.css'
import '@fontsource/geist-mono/400.css'
import '@fontsource/geist-mono/700.css'
import '@fontsource/victor-mono/400.css'
import '@fontsource/victor-mono/700.css'
import '@fontsource/red-hat-mono/400.css'
import '@fontsource/red-hat-mono/700.css'
import '@fontsource/space-mono/400.css'
import '@fontsource/space-mono/700.css'
import '@fontsource/cascadia-mono/400.css'
import '@fontsource/cascadia-mono/700.css'
import '@fontsource/commit-mono/400.css'
import '@fontsource/commit-mono/700.css'
import '@fontsource/monaspace-neon/400.css'
import '@fontsource/monaspace-neon/700.css'
import '@fontsource/share-tech-mono/400.css'
import '@fontsource/anaheim/400.css'
import '@fontsource/anaheim/600.css'
import '@fontsource/anaheim/700.css'
import '@fontsource/kode-mono/400.css'
import '@fontsource/kode-mono/600.css'
import '@fontsource/kode-mono/700.css'
import './styles.css'
// Keyframes for the expressive title-bar avatar; honours prefers-reduced-motion.
import 'blobatar/motion.css'
import '@xterm/xterm/css/xterm.css'

// Screenshot automation: only when main enabled screenshot mode, which needs
// `--shot` on an unpackaged build. Attaches the store bridge the harness drives.
if (window.api?.shotMode) {
  void import('./lib/shotBridge').then((m) => m.installShotBridge())
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </React.StrictMode>
)
