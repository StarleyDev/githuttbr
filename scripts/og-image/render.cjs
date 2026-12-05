// Electron side of `npm run og-image`: loads card.html once per locale in an
// offscreen window and writes a 1200x630 PNG each. Run by scripts/og-image.mjs,
// which hands it the work folder (card, mascot and graph screenshot side by side).
const { app, BrowserWindow } = require('electron')
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')

const dir = process.argv[process.argv.length - 1]
const locales = ['en', 'pt-BR']

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1200,
    height: 630,
    show: false,
    useContentSize: true,
    frame: false,
    webPreferences: { offscreen: true }
  })
  for (const l of locales) {
    await win.loadURL(`file://${join(dir, 'card.html')}?l=${l}`)
    // Fonts and the two images settle before the capture.
    await new Promise((r) => setTimeout(r, 800))
    const img = await win.webContents.capturePage({ x: 0, y: 0, width: 1200, height: 630 })
    writeFileSync(join(dir, `og-${l}.png`), img.resize({ width: 1200, height: 630 }).toPNG())
  }
  app.quit()
})
