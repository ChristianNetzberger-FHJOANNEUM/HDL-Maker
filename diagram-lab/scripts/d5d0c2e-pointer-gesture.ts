/**
 * D5d.0-C2e — Playwright pointer-gesture benchmark (production build).
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { durationStatsMs } from '../src/core/d5d0bStats'
import { C2E_POINTER_GESTURE_ID } from '../src/bench/definitions'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4174
const PREVIEW_HOST = '127.0.0.1'
const WARMUP = 2
const SAMPLES = 5
const DRAG_STEPS = 60
const RESIZE_STEPS = 40
const PORT_STEPS = 30
const STEP_PX = 2

type Recipe = { topology: 'C'; blocks: 25 | 50 | 75; seed: 1; geometry: 'simple'; wiring: 'stubs' }

const RECIPES: Recipe[] = [
  { topology: 'C', blocks: 25, seed: 1, geometry: 'simple', wiring: 'stubs' },
  { topology: 'C', blocks: 50, seed: 1, geometry: 'simple', wiring: 'stubs' },
  { topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' },
]

type Op = 'blockDrag' | 'resize' | 'portDrag'

type SampleRow = {
  operation: Op
  syncGestureMs: number
  asyncSettleMs: number
  commitIdleMs: number
  pointerMoves: number
  gesturePreviewCalls?: number
  rebindCalls?: number
  refreshAllCalls?: number
  segmentsProcessed?: number
  renderPipeline?: Record<string, number>
  frameIntervalMedian?: number
  correctness: 'pass' | 'fail'
  correctnessNote: string
}

function gitMeta(): { revision: string; dirty: boolean } {
  try {
    const revision = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: REPO }).trim()
    const status = execSync('git status --porcelain', { encoding: 'utf8', cwd: REPO }).trim()
    return { revision, dirty: status.length > 0 }
  } catch {
    return { revision: 'unknown', dirty: false }
  }
}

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

async function runGesture(
  page: import('playwright').Page,
  op: Op,
  instrumentation: boolean,
): Promise<SampleRow> {
  await page.evaluate((on) => {
    const d = window.__C2E_DRIVER__
    if (!d) throw new Error('no driver')
    d.setInstrumentation(on)
    d.setUserTiming(on)
    d.resetCounters()
    d.mark('sample-start')
  }, instrumentation)

  let pointerMoves = 0
  const t0 = Date.now()

  if (op === 'blockDrag') {
    const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    if (!center) throw new Error('no block center')
    await page.mouse.move(center.x, center.y)
    await page.mouse.down()
    pointerMoves = DRAG_STEPS
    for (let step = 1; step <= DRAG_STEPS; step += 1) {
      await page.mouse.move(center.x + step * STEP_PX, center.y, { steps: 1 })
    }
    await page.mouse.up()
  } else if (op === 'resize') {
    const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    if (!center) throw new Error('no block center')
    await page.mouse.click(center.x, center.y)
    await page.waitForTimeout(30)
    const handle = await page.evaluate(() => window.__C2E_DRIVER__!.resizeHandleCenter(0, 'se'))
    if (!handle) throw new Error('no resize handle')
    await page.mouse.move(handle.x, handle.y)
    await page.mouse.down()
    pointerMoves = RESIZE_STEPS
    for (let step = 1; step <= RESIZE_STEPS; step += 1) {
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
    pointerMoves = PORT_STEPS
    for (let step = 1; step <= PORT_STEPS; step += 1) {
      await page.mouse.move(center.x + step * STEP_PX, center.y - step * STEP_PX, { steps: 1 })
    }
    await page.mouse.up()
  }

  const syncGestureMs = Date.now() - t0

  const settle = await page.evaluate(async () => {
    window.__C2E_DRIVER__!.mark('pointerup')
    const t = performance.now()
    const settled = await window.__C2E_DRIVER__!.settle(5)
    return { asyncSettleMs: performance.now() - t, frameDeltas: settled.frameDeltas }
  })

  const tIdle0 = Date.now()
  await page.evaluate(() => window.__C2E_DRIVER__!.waitGestureIdle(2500))
  const commitIdleMs = Date.now() - tIdle0

  const diag = await page.evaluate(() => {
    const d = window.__C2E_DRIVER__!.readAsyncDiagnostics()
    return d
  })
  diag.frameIntervalMs = settle.frameDeltas

  const verify = await page.evaluate((operation) => {
    const d = window.__C2E_DRIVER__!
    if (operation === 'blockDrag') return d.verifyBlockDrag(0, 1)
    if (operation === 'resize') return d.verifyResize(0)
    const portId = d.firstPortId()!
    return d.verifyPort(portId)
  }, op)

  await page.evaluate(() => window.__C2E_DRIVER__!.undo())

  await page.evaluate(() => window.__C2E_DRIVER__!.mark('sample-end'))

  return {
    operation: op,
    syncGestureMs,
    asyncSettleMs: settle.asyncSettleMs,
    commitIdleMs,
    pointerMoves,
    gesturePreviewCalls: instrumentation ? diag.gesturePreviewCalls : undefined,
    rebindCalls: instrumentation ? diag.rebindAfterProjectCalls : undefined,
    refreshAllCalls: instrumentation ? diag.refreshAllCalls : undefined,
    segmentsProcessed: instrumentation ? diag.segmentsProcessed : undefined,
    renderPipeline: instrumentation ? (diag.renderPipeline as unknown as Record<string, number>) : undefined,
    frameIntervalMedian: settle.frameDeltas.length
      ? durationStatsMs(settle.frameDeltas).median
      : undefined,
    correctness: verify.ok ? 'pass' : 'fail',
    correctnessNote: verify.message,
  }
}

async function main(): Promise<void> {
  const git = gitMeta()
  let c2d3Ref: unknown = null
  try {
    c2d3Ref = JSON.parse(readFileSync(join(OUT_DIR, 'd5d0c2d3-editing-2026-11-29.json'), 'utf8'))
  } catch {
    c2d3Ref = null
  }

  let preview: ChildProcess | null = null
  const recipesOut: unknown[] = []

  try {
    const { chromium } = await import('playwright')
    preview = spawn('npx', ['vite', 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT)], {
      cwd: ROOT,
      stdio: 'pipe',
      shell: true,
    })
    const base = `http://${PREVIEW_HOST}:${PREVIEW_PORT}/?benchmark&c2e=driver`
    await waitForPreview(preview, `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`)

    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })

    for (const recipe of RECIPES) {
      console.log(`recipe C/${recipe.blocks} prepare…`)
      await page.evaluate(
        (r) => window.__C2E_DRIVER__!.prepareRecipe(r),
        recipe,
      )
      const targetProfile = await page.evaluate(() => window.__C2E_DRIVER__!.targetProfile(0))
      for (const pass of ['primary', 'diagnostic'] as const) {
        const instrumentation = pass === 'diagnostic'
        const ops: Op[] = ['blockDrag', 'resize', 'portDrag']
        const byOp: Record<Op, SampleRow[]> = { blockDrag: [], resize: [], portDrag: [] }
        for (const op of ops) {
          const total = WARMUP + SAMPLES
          for (let i = 0; i < total; i += 1) {
            const row = await runGesture(page, op, instrumentation)
            if (i >= WARMUP) byOp[op].push(row)
            if (i === total - 1) {
              console.log(
                `  ${pass} ${op} last sample sync=${row.syncGestureMs}ms previews=${row.gesturePreviewCalls ?? 'n/a'} ok=${row.correctness}`,
              )
            }
          }
        }
        const summary = (op: Op, field: keyof SampleRow) => {
          const vals = byOp[op].map((row) => row[field] as number).filter((v) => typeof v === 'number')
          return durationStatsMs(vals)
        }
        recipesOut.push({
          recipeKey: `C/${recipe.blocks}`,
          recipe,
          pass,
          targetProfile,
          operations: ops.map((op) => ({
            operation: op,
            pointerMovesPerGesture: op === 'blockDrag' ? DRAG_STEPS : op === 'resize' ? RESIZE_STEPS : PORT_STEPS,
            syncGestureMs: summary(op, 'syncGestureMs'),
            asyncSettleMs: summary(op, 'asyncSettleMs'),
            commitIdleMs: summary(op, 'commitIdleMs'),
            samples: byOp[op],
            perPointerMoveMs: {
              median: summary(op, 'syncGestureMs').median / Math.max(1, byOp[op][0]?.pointerMoves ?? 1),
            },
            correctness: byOp[op].every((row) => row.correctness === 'pass') ? 'pass' : 'fail',
          })),
        })
      }
    }

    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }

  const report = {
    benchmarkDefinitionId: C2E_POINTER_GESTURE_ID,
    capturedAt: new Date().toISOString(),
    gitRevision: git.revision,
    gitDirty: git.dirty,
    parentCheckpoint: git.revision,
    c2d3ReferenceArtifact: 'd5d0c2d3-editing-2026-11-29.json',
    inputProtocol: {
      engine: 'playwright-chromium',
      viewport: { width: 1440, height: 900 },
      stepPx: STEP_PX,
      dragSteps: DRAG_STEPS,
      resizeSteps: RESIZE_STEPS,
      portSteps: PORT_STEPS,
      warmup: WARMUP,
      measuredSamples: SAMPLES,
      note: 'Playwright mouse events — not physical hardware; Vue Flow block drag + window listeners for resize/port.',
    },
    diagnosticWindow: 'sync gesture through 5×(rAF+nextTick) settle after pointerup; counters read after settle',
    recipes: recipesOut,
    c2d3ComparisonNote: 'Compare per-pointer-move sync wall vs C2d.3 per-preview-step wall — informational only.',
    c2d3Programmatic: c2d3Ref
      ? {
          blockDragMsPerStep: {
            C25: 16.45,
            C50: 25.57,
            C75: 96.35,
          },
        }
      : null,
    limitations: [
      'Primary pass: instrumentation off; timing = Playwright wall + in-page settle.',
      'Resize/port correctness: history count + geometry change at benchmark scale only.',
      'Coalesced pointer events not available from Playwright — delivered count = requested moves.',
      'Commit deferred via rAF in product — commitIdleMs includes async commit window.',
    ],
  }

  const stamp = new Date().toISOString().slice(0, 10)
  mkdirSync(OUT_DIR, { recursive: true })
  const jsonPath = join(OUT_DIR, `d5d0c2e-pointer-gesture-${stamp}.json`)
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`wrote ${jsonPath}`)
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})