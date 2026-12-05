import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { woff2Only } from './scripts/woff2-only.mjs'

// Main and preload leave node_modules external — electron-vite's
// `build.externalizeDeps`, on by default since v5, replaces externalizeDepsPlugin.
export default defineConfig({
  main: {
    build: {
      // externalizeDeps only reads `dependencies`, and Rolldown — unlike Rollup —
      // follows a plain `require()`. node-pty is an optional dependency with a
      // native addon loaded by relative path: bundled, it cannot find pty.node and
      // the terminal silently drops to basic shell mode.
      externalizeDeps: { include: ['node-pty'] },
      rolldownOptions: {
        input: {
          index: resolve(__dirname, 'src/main/index.ts'),
          // Headless git-textconv entry, run via ELECTRON_RUN_AS_NODE by
          // resources/cli/githuttbr-textconv — must stay electron-free.
          textconvCli: resolve(__dirname, 'src/main/textconvCli.ts'),
          // Headless `githuttbr doctor|status|repos|…`, run the same way by
          // resources/cli/githuttbr — also electron-free.
          cliEntry: resolve(__dirname, 'src/main/cliEntry.ts')
        }
      }
    }
  },
  preload: {},
  renderer: {
    // Bundled fonts ship as woff2 only (scripts/woff2-only.mjs).
    plugins: [react(), woff2Only()],
    // A font is never inlined: Vite would turn every subset under 4 KB (greek,
    // vietnamese…) into a `data:` URL, which the page's CSP (font-src falls back
    // to default-src 'self') blocks — 43 subsets silently failed to load and the
    // E2E smoke test's clean-console check failed on every run. As files they
    // load from 'self', and the CSP stays as strict as it is.
    build: { assetsInlineLimit: (file: string) => (/\.(woff2?|ttf|otf)$/i.test(file) ? false : undefined) },
    // Transform the renderer's import graph while main builds and Electron boots,
    // instead of one request at a time once the window asks for it.
    server: { warmup: { clientFiles: ['./src/main.tsx'] } }
  }
})
