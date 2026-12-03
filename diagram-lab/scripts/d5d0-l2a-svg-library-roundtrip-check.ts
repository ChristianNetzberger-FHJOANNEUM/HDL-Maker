/**
 * L2a — SVG artwork in user library survives import and renders in palette preview.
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
const ROOT = process.env.L2A_SVG_ROOT ?? SCRIPT_ROOT
const FIXTURE = join(SCRIPT_ROOT, 'audit-evidence', 'oscillator-waveform-matplotlib.svg')
const PORT = Number(process.env.L2A_SVG_PORT ?? 42500 + Math.floor(Math.random() * 700))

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
    name: 'Oscillator Waveform',
    width: 160,
    height: 100,
    ports: [{ name: 'out', side: 'right', t: 0.5 }],
  })
  const stored = addImageAsset(doc, inspected.draft)
  if (!stored.ok) throw new Error('asset store failed')
  addSymbolShape(doc, symId, {
    kind: 'image',
    assetId: stored.id,
    x: 16,
    y: 18,
    width: 128,
    height: 64,
    lockAspect: true,
  })
  const symbol = doc.symbols.find((item) => item.id === symId)
  if (!symbol) throw new Error('symbol missing')
  const lib = emptyUserLibrary()
  const saved = saveSymbolToLibrary(lib, symbol, doc.assets)
  if (!saved.ok) throw new Error('library save failed')
  return serializeLibrary(lib)
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  const payload = buildLibraryJson()
  const parsed = parseLibrary(payload)
  if (!parsed.assets.some((asset) => asset.mime === 'image/svg+xml')) {
    issues.push('fixture library missing svg asset')
  }
  const tmp = join(SCRIPT_ROOT, 'audit-evidence', `.l2a-svg-${Date.now()}.json`)
  writeFileSync(tmp, payload, 'utf8')
  try {
    const { chromium } = await import('playwright')
    proc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
      cwd: ROOT,
      shell: true,
      stdio: 'ignore',
    })
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    page.on('pageerror', (e) => issues.push(`pageerror: ${e}`))
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' })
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
    const previewImage = page.locator('.palette-preview image, .palette-preview image[*|href]').first()
    await previewImage.waitFor({ state: 'attached', timeout: 10_000 }).catch(() => {
      issues.push('palette preview missing image element')
    })
    const href = await previewImage.getAttribute('href').catch(() => null)
    const xlink = await previewImage.getAttribute('xlink:href').catch(() => null)
    const data = href ?? xlink ?? ''
    if (!data.startsWith('data:image/svg+xml')) {
      issues.push(`palette preview href not embedded svg: ${data.slice(0, 80)}`)
    }
    await page.locator('.palette-item button:has-text("Edit")').first().click()
    await page.waitForSelector('.symbol-editor', { timeout: 10_000 })
    const editorImage = page.locator('.symbol-editor svg image, .symbol-editor image').first()
    const editorHref = (await editorImage.getAttribute('href')) ?? (await editorImage.getAttribute('xlink:href')) ?? ''
    if (!editorHref.startsWith('data:image/svg+xml')) {
      issues.push('symbol editor missing embedded svg preview')
    }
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
  console.log(`OK L2a SVG library round-trip (port ${PORT})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})