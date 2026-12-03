/**
 * L2a-Fix2 — library symbol draft isolation, save, and placement (browser).
 */

import { execSync, spawn, type ChildProcess } from 'node:child_process'
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inspectImageBytes } from '../src/core/assets'
import { emptyDocument } from '../src/core/edit'
import {
  emptyUserLibrary,
  parseLibrary,
  saveSymbolToLibrary,
  serializeLibrary,
} from '../src/core/library'
import { addImageAsset, addSymbolShape, defineSymbol } from '../src/core/symbols'

const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.L2A_LIFECYCLE_ROOT ?? SCRIPT_ROOT
const FIXTURE = join(SCRIPT_ROOT, 'audit-evidence', 'oscillator-waveform-matplotlib.svg')
const PORT = Number(process.env.L2A_LIFECYCLE_PORT ?? 42650 + Math.floor(Math.random() * 700))

function stopPreviewServer(proc: ChildProcess | null): void {
  if (!proc || proc.exitCode !== null) return
  const pid = proc.pid
  if (!pid) return
  if (process.platform === 'win32') {
    try {
      execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore' })
    } catch {
      /* */
    }
    return
  }
  try {
    process.kill(-pid, 'SIGTERM')
  } catch {
    try {
      proc.kill('SIGTERM')
    } catch {
      /* */
    }
  }
}

async function waitForPreview(proc: ChildProcess): Promise<void> {
  const url = `http://127.0.0.1:${PORT}/`
  for (let i = 0; i < 120; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1200) })
      if (res.ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`preview timeout on port ${PORT}`)
}

function buildLibraryJson(): string {
  const bytes = new Uint8Array(readFileSync(FIXTURE))
  const inspected = inspectImageBytes(bytes, 'oscillator-waveform-matplotlib.svg')
  if (!inspected.ok) throw new Error(inspected.message)
  const doc = emptyDocument()
  const symId = defineSymbol(doc, {
    name: 'Oscillator L2a lifecycle',
    width: 160,
    height: 80,
    ports: [{ name: 'out', side: 'right', t: 0.5 }],
  })
  const symbol = doc.symbols.find((item) => item.id === symId)
  if (!symbol) throw new Error('symbol missing')
  symbol.shapes.push({ kind: 'rect', x: 0, y: 0, width: 160, height: 80 })
  symbol.instanceDefaults = {
    displayText: '**OSC**',
    textFormat: 'markdown',
    showDisplayText: true,
    style: { fill: '#27ae60', stroke: '#1e8449' },
  }
  const stored = addImageAsset(doc, inspected.draft)
  if (!stored.ok) throw new Error('asset store failed')
  addSymbolShape(doc, symId, {
    kind: 'image',
    assetId: stored.id,
    x: 16,
    y: 18,
    width: 96,
    height: 48,
    lockAspect: true,
  })
  const lib = emptyUserLibrary()
  const saved = saveSymbolToLibrary(lib, symbol, doc.assets)
  if (!saved.ok) throw new Error('library save failed')
  return serializeLibrary(lib)
}

async function stageBlockCount(page: import('playwright').Page): Promise<number> {
  const raw = await page.locator('.stage').getAttribute('data-blocks')
  return Number(raw ?? 0)
}

async function firstSheetImageX(page: import('playwright').Page): Promise<number | null> {
  const img = page.locator('.vue-flow__node image').first()
  if ((await img.count()) === 0) return null
  const x = await img.getAttribute('x')
  return x === null ? null : Number(x)
}

async function editorImageX(page: import('playwright').Page): Promise<number | null> {
  const img = page.locator('.symbol-editor image, .symbol-editor .sym-image').first()
  if ((await img.count()) === 0) return null
  const x = await img.getAttribute('x')
  return x === null ? null : Number(x)
}

async function symbolEditorPins(page: import('playwright').Page): Promise<string> {
  return (await page.locator('.symbol-editor').getAttribute('data-pins')) ?? ''
}

async function placeFromPalette(page: import('playwright').Page, symbolId?: string): Promise<void> {
  const before = await stageBlockCount(page)
  await page.locator('.symbol-palette select').first().selectOption('lib_user')
  const item = symbolId
    ? page.locator(`.palette-item[data-symbol-id="${symbolId}"]`)
    : page.locator('.palette-item').first()
  await item.click()
  await page.waitForFunction(
    (expected) => {
      const stage = document.querySelector('.stage')
      const count = Number(stage?.getAttribute('data-blocks') ?? 0)
      return count > expected
    },
    before,
    { timeout: 10_000 },
  )
}

async function selectEditorArtwork(page: import('playwright').Page): Promise<void> {
  await page.locator('.symbol-editor button:has-text("Select")').click()
  const img = page.locator('.symbol-editor .sym-image, .symbol-editor image').first()
  await img.waitFor({ state: 'visible', timeout: 10_000 })
  const box = await img.boundingBox()
  if (!box) throw new Error('editor artwork missing for selection')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForSelector('.symbol-editor p:has-text("Artwork properties")', { timeout: 8000 })
}

async function setEditorArtworkX(page: import('playwright').Page, value: number): Promise<void> {
  const input = page.locator('.symbol-editor label').filter({ hasText: /^X / }).locator('input')
  await input.fill(String(value))
  await input.dispatchEvent('change')
  await page.waitForTimeout(250)
}

async function openPaletteEdit(page: import('playwright').Page): Promise<void> {
  await page.locator('.symbol-palette select').first().selectOption('lib_user')
  await page.waitForSelector('.symbol-palette .palette-item button:has-text("Edit")', { timeout: 10_000 })
  await page.locator('.symbol-palette .palette-item button:has-text("Edit")').first().click()
  await page.locator('.symbol-editor').waitFor({ state: 'visible', timeout: 20_000 })
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  const payload = buildLibraryJson()
  const tmp = join(SCRIPT_ROOT, 'audit-evidence', `.l2a-lifecycle-${Date.now()}.json`)
  writeFileSync(tmp, payload, 'utf8')
  const libSymbol = parseLibrary(payload).symbols[0]
  const libSymbolId = libSymbol?.id ?? ''
  const libPins =
    libSymbol?.ports
      .map((pin) => (typeof pin.x === 'number' ? `free:${pin.x},${pin.y}` : `${pin.side}:${pin.t}`))
      .join('|') ?? ''
  try {
    const { chromium } = await import('playwright')
    proc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
      cwd: ROOT,
      shell: true,
      stdio: 'ignore',
    })
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    page.on('pageerror', (e) => issues.push(`pageerror: ${e}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') issues.push(`console.error: ${msg.text()}`)
    })
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await page.evaluate(async () => {
      const request = indexedDB.deleteDatabase('diagram-lab')
      await new Promise<void>((resolve, reject) => {
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
        request.onblocked = () => resolve()
      })
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('.symbol-palette button:has-text("Import library")').click()
    await page.locator('input[data-library-import]').setInputFiles(tmp)
    await page.waitForTimeout(800)
    await page.locator('.symbol-palette select').first().selectOption('lib_user')

    await placeFromPalette(page, libSymbolId)
    const instanceAx = await firstSheetImageX(page)
    if (instanceAx !== 16) issues.push(`instance A artwork x expected 16, got ${instanceAx}`)

    await openPaletteEdit(page)
    const overlay = page.locator('.symbol-display-overlay')
  if ((await overlay.count()) === 0) issues.push('symbol editor missing display-text overlay preview')
  const pinsBefore = await symbolEditorPins(page)
  if (pinsBefore !== libPins) issues.push(`symbol editor pins mismatch: ${pinsBefore} vs ${libPins}`)

    await selectEditorArtwork(page)
    await setEditorArtworkX(page, 44)
    const draftX = await editorImageX(page)
    if (draftX !== 44) issues.push(`draft artwork x expected 44, got ${draftX}`)
    const sheetDuring = await firstSheetImageX(page)
    if (sheetDuring !== 16) issues.push(`instance A changed during draft edit: x=${sheetDuring}`)
    const pinsDuring = await symbolEditorPins(page)
    if (pinsDuring !== pinsBefore) issues.push('port geometry changed during artwork edit')

    await page.locator('.symbol-editor button:has-text("Save to library")').click()
    await page
      .waitForFunction(
        () => (document.querySelector('footer .status')?.textContent ?? '').includes('Published revision'),
        { timeout: 10_000 },
      )
      .catch(() => issues.push('save to library did not confirm published revision in status'))
    await page.locator('.symbol-editor button:has-text("Close symbol")').click()
    await page.waitForSelector('.symbol-editor', { state: 'detached', timeout: 10_000 }).catch(() => {
      issues.push('symbol editor did not close after save')
    })
    const instanceAfterSave = await firstSheetImageX(page)
    if (instanceAfterSave !== 16) {
      issues.push(`instance A artwork must stay at x=16 after library publish (got ${instanceAfterSave})`)
    }

    await openPaletteEdit(page)
    const savedX = await editorImageX(page)
    if (savedX !== 44) issues.push(`library revision artwork x expected 44 after save, got ${savedX}`)
    await page.locator('.symbol-editor button:has-text("Close symbol")').click()

    const blocked = await stageBlockCount(page)
    await page.locator('.symbol-palette select').first().selectOption('lib_user')
    await page.locator(`.palette-item[data-symbol-id="${libSymbolId}"]`).click()
    await page.waitForTimeout(400)
    const afterSecondPlace = await stageBlockCount(page)
    const statusAfterPlace = (await page.locator('footer .status').textContent()) ?? ''
    const guardStatus = /revision|different contents/i.test(statusAfterPlace)
    if (afterSecondPlace > blocked) {
      issues.push(
        `second placement must not add blocks (${blocked} -> ${afterSecondPlace}); status: ${statusAfterPlace}`,
      )
    }
    if (!guardStatus && afterSecondPlace === blocked) {
      issues.push(`expected placement guard status when revision differs, got: ${statusAfterPlace}`)
    }

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('.symbol-palette select').first().selectOption('lib_user')
    await placeFromPalette(page, libSymbolId)
    const instanceCx = await firstSheetImageX(page)
    if (instanceCx !== 44) issues.push(`post-reload placement artwork x expected 44, got ${instanceCx}`)

    await openPaletteEdit(page)
    await selectEditorArtwork(page)
    await setEditorArtworkX(page, 52)
    await page.locator('.symbol-editor button:has-text("Close symbol")').click()
    await page.waitForSelector('.symbol-editor', { state: 'detached', timeout: 10_000 }).catch(() => undefined)
    await openPaletteEdit(page)
    const revertedX = await editorImageX(page)
    if (revertedX !== 44) issues.push(`cancel/close should discard draft edits: expected x=44, got ${revertedX}`)
  } finally {
    try {
      unlinkSync(tmp)
    } catch {
      /* */
    }
    await browser?.close().catch(() => undefined)
    stopPreviewServer(proc)
  }
  if (issues.length > 0) {
    console.error(issues.join('\n'))
    process.exit(1)
  }
  console.log(`OK L2a symbol edit lifecycle (port ${PORT})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})