/**
 * Pkg-OPT-1 — minimal preview attribution diagnostic (C/25, ~2 min).
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4176
const PREVIEW_HOST = '127.0.0.1'
const STEP_PX = 2

async function waitForPreview(proc: ChildProcess, url: string, ms = 120_000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < ms) {
    if (proc.exitCode !== null) throw new Error(`preview exited ${proc.exitCode}`)
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) })
      if (res.ok) return
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 400))
  }
  throw new Error('preview server did not become ready')
}

type Op = 'resize' | 'portDrag'

async function runOp(
  page: import('playwright').Page,
  op: Op,
  steps: number,
): Promise<Record<string, number> & { syncGestureMs?: number }> {
  await page.evaluate(`
    (function () {
      window.__OPT1__ = { domPointerMove: 0, domPointerMoveTarget: 0 }
      window.addEventListener('pointermove', function () { window.__OPT1__.domPointerMove += 1 }, true)
      window.__C2E_DRIVER__.resetCounters()
      window.__C2E_DRIVER__.setInstrumentation(true)
    })()
  `)

  const t0 = Date.now()

  if (op === 'resize') {
    const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    if (!center) throw new Error('no block')
    await page.mouse.click(center.x, center.y)
    await page.waitForTimeout(30)
    const handle = await page.evaluate(() => window.__C2E_DRIVER__!.resizeHandleCenter(0, 'se'))
    if (!handle) throw new Error('no handle')
    await page.mouse.move(handle.x, handle.y)
    await page.mouse.down()
    await page.evaluate(`window.__OPT1__ && (window.__OPT1__.domPointerMove = 0)`)
    for (let step = 1; step <= steps; step += 1) {
      await page.mouse.move(handle.x + step * STEP_PX, handle.y + step * STEP_PX, { steps: 1 })
    }
    await page.mouse.up()
  } else {
    const portId = await page.evaluate(() => window.__C2E_DRIVER__!.firstPortId())
    if (!portId) throw new Error('no port')
    const center = await page.evaluate((id) => window.__C2E_DRIVER__!.portCenter(id), portId)
    if (!center) throw new Error('no port center')
    await page.mouse.move(center.x, center.y)
    await page.mouse.down()
    await page.evaluate(`window.__OPT1__ && (window.__OPT1__.domPointerMove = 0)`)
    for (let step = 1; step <= steps; step += 1) {
      await page.mouse.move(center.x + step * STEP_PX, center.y - step * STEP_PX, { steps: 1 })
    }
    await page.mouse.up()
  }

  await page.evaluate(`
    (async function () {
      await window.__C2E_DRIVER__.settle(5)
      await window.__C2E_DRIVER__.waitGestureIdle(2500)
    })()
  `)

  const counters = await page.evaluate(() => {
    const d = window.__C2E_DRIVER__!.readAsyncDiagnostics()
    const o = window.__OPT1__!
    return {
      domPointerMoveCapture: o.domPointerMove,
      gesturePreviewCalls: d.gesturePreviewCalls,
      rebindCalls: d.rebindAfterProjectCalls,
    }
  })
  return { ...counters, playwrightSteps: steps, syncGestureMs: Date.now() - t0 }
}

declare global {
  interface Window {
    __OPT1__?: { domPointerMove: number; domPointerMoveTarget: number }
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  let preview: ChildProcess | null = null
    const onlyResize = process.argv.includes('--resize-only')
    const recipe = { topology: 'C' as const, blocks: 25 as const, seed: 1, geometry: 'simple' as const, wiring: 'stubs' as const }

  try {
    const { chromium } = await import('playwright')
    preview = spawn('npx', ['vite', 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT)], {
      cwd: ROOT,
      stdio: 'pipe',
      shell: true,
    })
    await waitForPreview(preview, `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`)

    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.goto(`http://${PREVIEW_HOST}:${PREVIEW_PORT}/?benchmark&c2e=driver`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate((r) => window.__C2E_DRIVER__!.prepareRecipe(r), recipe)

    const report: Record<string, unknown> = {
      kind: onlyResize ? 'd5d0opt1-resize-verify' : 'd5d0opt1-preview-diagnostic',
      capturedAt: new Date().toISOString(),
      interpretationNote: 'DOM counts are capture-phase window pointermove events after pointerdown.',
    }

    const recipe50 = { topology: 'C' as const, blocks: 50 as const, seed: 1, geometry: 'simple' as const, wiring: 'stubs' as const }
    for (const spec of [
      { key: 'C25', recipe, steps: 40 },
      { key: 'C50', recipe: recipe50, steps: 40 },
    ] as const) {
      await page.evaluate((r) => window.__C2E_DRIVER__!.prepareRecipe(r), spec.recipe)
      const resize = await runOp(page, 'resize', spec.steps)
      resize.previewsPerDom =
        resize.domPointerMoveCapture > 0 ? resize.gesturePreviewCalls / resize.domPointerMoveCapture : 0
      ;(report as Record<string, unknown>)[spec.key] = { resize }
    }

    if (!onlyResize) {
      await page.evaluate((r) => window.__C2E_DRIVER__!.prepareRecipe(r), recipe)
      const c25Port = await runOp(page, 'portDrag', 30)
      report.C25_portDrag = c25Port
      const recipe75 = { topology: 'C' as const, blocks: 75 as const, seed: 1, geometry: 'simple' as const, wiring: 'stubs' as const }
      await page.evaluate((r) => window.__C2E_DRIVER__!.prepareRecipe(r), recipe75)
      report.C75_portDrag = await runOp(page, 'portDrag', 30)
    }

    const stamp = new Date().toISOString().slice(0, 10)
    const outPath = join(
      OUT_DIR,
      onlyResize ? `d5d0opt1-resize-dedup-${stamp}.json` : `d5d0opt1-preview-diagnostic-${stamp}.json`,
    )
    writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8')
    console.log(JSON.stringify(report, null, 2))
    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

void main()