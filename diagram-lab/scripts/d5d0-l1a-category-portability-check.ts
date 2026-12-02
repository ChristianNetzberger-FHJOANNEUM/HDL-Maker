/**
 * L1a-Fix2 — library category metadata survives JSON export/import.
 */

import { execSync, spawn, type ChildProcess } from 'node:child_process'
import { writeFileSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createId } from '../src/core/document'
import { builtinLibraries } from '../src/core/catalog'
import { emptyDocument } from '../src/core/edit'
import {
  emptyUserLibrary,
  mergeLibrary,
  parseLibrary,
  placeLibrarySymbol,
  saveSymbolToLibrary,
  serializeLibrary,
} from '../src/core/library'
import { exportBlockAsLibrarySymbol } from '../src/core/libraryExport'

const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.L1A_CAT_ROOT ?? SCRIPT_ROOT
const PORT = Number(process.env.L1A_CAT_PORT ?? 42200 + Math.floor(Math.random() * 700))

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
  const generic = builtinLibraries().find((library) => library.id === 'lib_general')?.symbols.find((symbol) => symbol.id === 'sym_block')
  if (!generic) throw new Error('generic block missing')
  const doc = emptyDocument()
  const placed = placeLibrarySymbol(doc, generic, { x: 0, y: 0 })
  if (!placed.ok) throw new Error('place failed')
  const catSources = createId('cat')
  const catDsp = createId('cat')
  const lib = emptyUserLibrary()
  lib.categories.push({ id: catSources, name: 'Signal Sources' }, { id: catDsp, name: 'Signal Processing' })
  const osc = exportBlockAsLibrarySymbol(doc, placed.blockId, 'Oscillator', { categoryId: catSources })
  if (!osc.ok) throw new Error(osc.reason)
  saveSymbolToLibrary(lib, osc.symbol, [])
  const dsp = exportBlockAsLibrarySymbol(doc, placed.blockId, 'FIR', { categoryId: catDsp })
  if (dsp.ok) saveSymbolToLibrary(lib, { ...dsp.symbol, id: createId('sym') }, [])
  return serializeLibrary(lib)
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  const payload = buildLibraryJson()
  const tmp = join(SCRIPT_ROOT, 'audit-evidence', `.l1a-cat-${Date.now()}.json`)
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
    await page.locator('.symbol-palette select').nth(1).waitFor({ state: 'visible' })
    const labels = await page.locator('.symbol-palette select').nth(1).locator('option').allTextContents()
    if (!labels.includes('Signal Sources') || !labels.includes('Signal Processing')) {
      issues.push(`category labels after import: ${JSON.stringify(labels)}`)
    }
    const nodeCheck = parseLibrary(payload)
    const fresh = emptyUserLibrary()
    fresh.categories.push({ id: nodeCheck.categories[1]!.id, name: nodeCheck.categories[1]!.id })
    mergeLibrary(fresh, nodeCheck)
    const dsp = fresh.categories.find((item) => item.name === 'Signal Processing')
    if (!dsp) issues.push('node mergeLibrary category names missing')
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
  console.log(`OK L1a category portability (port ${PORT})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})