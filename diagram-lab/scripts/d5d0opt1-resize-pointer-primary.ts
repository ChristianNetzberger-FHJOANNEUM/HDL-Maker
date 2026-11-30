/**
 * Resize-Dedup — compact C2e-primary resize timing (C/25 + C/50 only).
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { durationStatsMs } from '../src/core/d5d0bStats'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const C2E_FROZEN = join(OUT_DIR, 'd5d0c2e-pointer-gesture-2026-11-29.json')
const PREVIEW_PORT = 4177
const PREVIEW_HOST = '127.0.0.1'
const WARMUP = 2
const SAMPLES = 5
const RESIZE_STEPS = 40
const STEP_PX = 2

type Recipe = { topology: 'C'; blocks: 25 | 50; seed: 1; geometry: 'simple'; wiring: 'stubs' }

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

async function runResize(page: import('playwright').Page): Promise<number> {
  await page.evaluate(() => {
    const d = window.__C2E_DRIVER__!
    d.setInstrumentation(false)
    d.setUserTiming(false)
    d.resetCounters()
  })
  const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
  if (!center) throw new Error('no block center')
  await page.mouse.click(center.x, center.y)
  await page.waitForTimeout(30)
  const handle = await page.evaluate(() => window.__C2E_DRIVER__!.resizeHandleCenter(0, 'se'))
  if (!handle) throw new Error('no resize handle')
  const t0 = Date.now()
  await page.mouse.move(handle.x, handle.y)
  await page.mouse.down()
  for (let step = 1; step <= RESIZE_STEPS; step += 1) {
    await page.mouse.move(handle.x + step * STEP_PX, handle.y + step * STEP_PX, { steps: 1 })
  }
  await page.mouse.up()
  const syncGestureMs = Date.now() - t0
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.settle(5)
    await window.__C2E_DRIVER__!.waitGestureIdle(2500)
  })
  const verify = await page.evaluate(() => window.__C2E_DRIVER__!.verifyResize(0))
  if (!verify.ok) throw new Error(verify.message)
  await page.evaluate(() => window.__C2E_DRIVER__!.undo())
  return syncGestureMs
}

function frozenResize(recipeKey: string): { median: number; p95: number; max: number; min: number; samples: number } | null {
  try {
    const j = JSON.parse(readFileSync(C2E_FROZEN, 'utf8')) as {
      recipes: Array<{
        recipeKey: string
        pass: string
        operations: Array<{ operation: string; syncGestureMs: typeof Object.prototype }>
      }>
    }
    const row = j.recipes.find((r) => r.recipeKey === recipeKey && r.pass === 'primary')
    const op = row?.operations.find((o) => o.operation === 'resize')
    return (op?.syncGestureMs as { median: number; p95: number; max: number; min: number; samples: number }) ?? null
  } catch {
    return null
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  const recipes: Recipe[] = [
    { topology: 'C', blocks: 25, seed: 1, geometry: 'simple', wiring: 'stubs' },
    { topology: 'C', blocks: 50, seed: 1, geometry: 'simple', wiring: 'stubs' },
  ]
  let revision = 'unknown'
  let dirty = true
  try {
    revision = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: REPO }).trim()
    dirty = execSync('git status --porcelain', { encoding: 'utf8', cwd: REPO }).trim().length > 0
  } catch {
    // ignore
  }

  let preview: ChildProcess | null = null
  const results: unknown[] = []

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

    for (const recipe of recipes) {
      const key = `C/${recipe.blocks}`
      await page.evaluate((r) => window.__C2E_DRIVER__!.prepareRecipe(r), recipe)
      const timings: number[] = []
      for (let i = 0; i < WARMUP + SAMPLES; i += 1) {
        const ms = await runResize(page)
        if (i >= WARMUP) timings.push(ms)
      }
      const stats = durationStatsMs(timings)
      const frozen = frozenResize(key)
      const medianDeltaPct =
        frozen && frozen.median > 0 ? ((stats.median - frozen.median) / frozen.median) * 100 : null
      results.push({
        recipeKey: key,
        recipe,
        pass: 'primary',
        operation: 'resize',
        pointerMovesPerGesture: RESIZE_STEPS,
        instrumentation: false,
        protocolNote: 'C2e-compatible syncGestureMs wall; production vite preview; instrumentation off',
        syncGestureMs: stats,
        perPointerMoveMs: { median: stats.median / RESIZE_STEPS },
        frozenC2ePrimary: frozen,
        vsFrozenC2ePrimary: frozen
          ? {
              medianMsDelta: stats.median - frozen.median,
              medianRelativePct: medianDeltaPct,
            }
          : null,
      })
      console.log(`${key} resize median=${stats.median} vs frozen=${frozen?.median ?? 'n/a'}`)
    }

    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }

  const report = {
    kind: 'd5d0opt1-resize-pointer-primary',
    capturedAt: new Date().toISOString(),
    gitRevision: revision,
    gitDirty: dirty,
    baselineArtifact: 'd5d0c2e-pointer-gesture-2026-11-29.json',
    inputProtocol: {
      engine: 'playwright-chromium',
      viewport: { width: 1440, height: 900 },
      resizeSteps: RESIZE_STEPS,
      stepPx: STEP_PX,
      warmup: WARMUP,
      measuredSamples: SAMPLES,
      instrumentation: false,
    },
    results,
  }

  const outPath = join(OUT_DIR, `d5d0opt1-resize-pointer-primary-${new Date().toISOString().slice(0, 10)}.json`)
  writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8')
  console.log(`wrote ${outPath}`)
}

void main()