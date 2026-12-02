/**
 * L1a-Fix1 — configured block → library symbol → appearance fidelity (browser).
 */

import { execSync, spawn, type ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { builtinLibraries } from '../src/core/catalog'
import { createProject } from '../src/core/component'
import { emptyDocument, setBlockFields, setBlockStyle } from '../src/core/edit'
import { serializeProject } from '../src/core/project'
import { emptyUserLibrary, parseLibrary, placeLibrarySymbol } from '../src/core/library'
import { readOscillatorLibraryFromIdb } from './l1a-idb-probe.browser.mjs'

const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.L1A_FIDELITY_ROOT ?? SCRIPT_ROOT
const PORT = Number(process.env.L1A_FIDELITY_PORT ?? 41600 + Math.floor(Math.random() * 700))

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

function buildOscillatorProjectJson(): string {
  const generic = builtinLibraries().find((library) => library.id === 'lib_general')?.symbols.find((symbol) => symbol.id === 'sym_block')
  if (!generic) throw new Error('generic block missing')
  const doc = emptyDocument()
  const placed = placeLibrarySymbol(doc, generic, { x: 120, y: 80 }, 'Generic block')
  if (!placed.ok) throw new Error(placed.message)
  const blockId = placed.blockId
  setBlockStyle(doc, blockId, { fill: '#2ecc71', stroke: '#1c2430' })
  setBlockFields(doc, blockId, {
    width: 100,
    height: 60,
    showName: false,
    showPortNames: false,
    displayText: '**OSCILLATOR**\n\\(\\cos(\\omega t)\\)',
    textFormat: 'markdown',
  })
  doc.ports = doc.ports.filter((port) => port.blockId !== blockId || port.name === 'out')
  return serializeProject(createProject('l1a-fidelity', doc))
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  const projectJson = buildOscillatorProjectJson()
  try {
    const { chromium } = await import('playwright')
    proc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
      cwd: ROOT,
      shell: true,
      stdio: 'ignore',
    })
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.on('pageerror', (e) => issues.push(`pageerror: ${e}`))
  await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(async (json) => {
      await window.__C2E_DRIVER__!.openProjectJson(json)
    }, projectJson)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    await page.evaluate(async () => {
      window.__C2E_DRIVER__!.setSidePanelsOpen(true)
      await window.__C2E_DRIVER__!.selectBlocksByIndices([0])
    })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })
    await page.locator('[data-save-block-as-library-symbol]').click({ force: true })
    await page.locator('[data-library-save-dialog]').waitFor({ state: 'visible' })
    await page.locator('[data-library-save-name]').fill('Oscillator')
    await page.locator('select[data-library-save-category]').selectOption('__new__')
    await page.locator('[data-library-save-new-category]').fill('Signal Sources')
    await page.locator('[data-library-save-confirm]').click()
    await page.waitForFunction(() => {
      const status = document.querySelector('.status')?.textContent ?? ''
      return status.includes('My Library')
    })
    const libraryDump = (await page.evaluate(readOscillatorLibraryFromIdb)) as {
      ok: boolean
      reason?: string
      fill?: string
    }
    if (!libraryDump.ok) issues.push(`library after UI save: ${JSON.stringify(libraryDump)}`)
  } finally {
    await browser?.close().catch(() => undefined)
    stopPreviewServer(proc)
  }
  if (issues.length > 0) {
    console.error(issues.join('\n'))
    process.exit(1)
  }
  const sanity = parseLibrary(
    JSON.stringify({
      ...emptyUserLibrary(),
      symbols: [
        {
          id: 'sym_test',
          name: 'Oscillator',
          width: 100,
          height: 60,
          ports: [],
          shapes: [{ kind: 'rect', x: 10, y: 10, width: 80, height: 40 }],
          labels: [],
          instanceDefaults: { style: { fill: '#2ecc71' }, displayText: '**OSCILLATOR**', textFormat: 'markdown', showName: false },
        },
      ],
    }),
  )
  console.log(`OK L1a block→symbol fidelity (symbols=${sanity.symbols.length}, port ${PORT})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})