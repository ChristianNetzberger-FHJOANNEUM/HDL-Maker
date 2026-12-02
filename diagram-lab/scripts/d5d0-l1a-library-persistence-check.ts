/**
 * L1a — IndexedDB library round-trip in browser (smoke).
 */

import { execSync, spawn, type ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { builtinLibraries } from '../src/core/catalog'
import { emptyDocument } from '../src/core/edit'
import { emptyUserLibrary, parseLibrary, placeLibrarySymbol, saveSymbolToLibrary, serializeLibrary } from '../src/core/library'
import { exportBlockAsLibrarySymbol } from '../src/core/libraryExport'
import { probeIndexedDbLibrary } from './l1a-idb-probe.browser.mjs'

const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.L1A_VERIFY_ROOT ?? SCRIPT_ROOT
const PORT = Number(process.env.L1A_VERIFY_PORT ?? 41400 + Math.floor(Math.random() * 700))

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

/** Stop preview + child processes so Node can exit (Windows shell spawn leaves a process tree). */
function stopPreviewServer(proc: ChildProcess | null): void {
  if (!proc || proc.exitCode !== null) return
  if (proc.stdout) proc.stdout.destroy()
  if (proc.stderr) proc.stderr.destroy()
  if (proc.stdin) proc.stdin.destroy()
  const pid = proc.pid
  if (!pid) return
  if (process.platform === 'win32') {
    try {
      execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore' })
    } catch {
      /* already stopped */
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

function buildSampleLibraryJson(): string {
  const generic = builtinLibraries().find((library) => library.id === 'lib_general')?.symbols.find((symbol) => symbol.id === 'sym_block')
  if (!generic) throw new Error('generic block missing')
  const doc = emptyDocument()
  const placed = placeLibrarySymbol(doc, generic, { x: 0, y: 0 }, 'GEN')
  if (!placed.ok) throw new Error(placed.message)
  const block = doc.blocks[0]
  if (!block) throw new Error('no block')
  block.width = 172
  block.height = 88
  const exported = exportBlockAsLibrarySymbol(doc, block.id, 'L1a probe oscillator', { portPolicy: 'instance' })
  if (!exported.ok) throw new Error(exported.reason)
  const lib = emptyUserLibrary()
  const saved = saveSymbolToLibrary(lib, exported.symbol, doc.assets)
  if (!saved.ok) throw new Error(saved.diagnostics[0]?.message ?? 'save failed')
  return serializeLibrary(lib)
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  const payload = buildSampleLibraryJson()
  try {
    const { chromium } = await import('playwright')
    proc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
      cwd: ROOT,
      shell: true,
      stdio: 'ignore',
    })
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage()
    page.on('pageerror', (e) => issues.push(`pageerror: ${e}`))
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    const roundTrip = (await page.evaluate(probeIndexedDbLibrary, payload)) as {
      ok: boolean
      name?: string
      reason?: string
    }
    if (!roundTrip.ok) issues.push(`idb round-trip: ${JSON.stringify(roundTrip)}`)
  } finally {
    await browser?.close().catch(() => undefined)
    stopPreviewServer(proc)
  }
  if (issues.length > 0) {
    console.error(issues.join('\n'))
    process.exit(1)
  }
  const round = parseLibrary(payload)
  console.log(`OK L1a IDB smoke (${round.symbols.length} symbol(s), port ${PORT})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})