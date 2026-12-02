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
    // Transform the renderer's import graph while main builds and Electron boots,
    // instead of one request at a time once the window asks for it.
    server: { warmup: { clientFiles: ['./src/main.tsx'] } }
  }
})
