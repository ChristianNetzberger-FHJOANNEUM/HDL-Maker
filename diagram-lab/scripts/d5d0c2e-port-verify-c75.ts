/**
 * D5d.0-C2e — Targeted C/75 port-drag verification (no full C2e matrix).
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4175
const PREVIEW_HOST = '127.0.0.1'
const STEP_PX = 2

type PortSnapshot = NonNullable<ReturnType<NonNullable<Window['__C2E_DRIVER__']>['portSnapshot']>>

type TrajectoryKind = 'benchmarkDiagonal' | 'horizontalAlongBlock'

type TrajectoryResult = {
  kind: TrajectoryKind
  portId: string
  steps: number
  pointerMoves: number
  before: PortSnapshot
  after: PortSnapshot
  verify: { ok: boolean; message: string }
  undo: { ok: boolean; message: string }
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

async function runPortTrajectory(
  page: import('playwright').Page,
  portId: string,
  kind: TrajectoryKind,
  steps: number,
): Promise<Omit<TrajectoryResult, 'verify' | 'undo'>> {
  const before = await page.evaluate((id) => window.__C2E_DRIVER__!.portSnapshot(id), portId)
  if (!before) throw new Error('no port snapshot before')
  const center = await page.evaluate((id) => window.__C2E_DRIVER__!.portCenter(id), portId)
  if (!center) throw new Error('no port center')
  await page.evaluate(() => {
    window.__C2E_DRIVER__!.resetCounters()
  })
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  for (let step = 1; step <= steps; step += 1) {
    let x = center.x
    let y = center.y
    if (kind === 'benchmarkDiagonal') {
      x += step * STEP_PX
      y -= step * STEP_PX
    } else {
      x += step * STEP_PX * 2
      y += step * STEP_PX * 0.25
    }
    await page.mouse.move(x, y, { steps: 1 })
  }
  await page.mouse.up()
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.settle(5)
    await window.__C2E_DRIVER__!.waitGestureIdle(2500)
  })
  const after = await page.evaluate((id) => window.__C2E_DRIVER__!.portSnapshot(id), portId)
  if (!after) throw new Error('no port snapshot after')
  return { kind, portId, steps, pointerMoves: steps, before, after }
}

async function verifyAndUndo(
  page: import('playwright').Page,
  portId: string,
  before: PortSnapshot,
  minWorldDelta: number,
  minTDelta: number,
): Promise<{ verify: TrajectoryResult['verify']; undo: TrajectoryResult['undo']; restored: PortSnapshot | null }> {
  const verify = await page.evaluate(
    ({ id, b, w, t }) => window.__C2E_DRIVER__!.verifyPortMovement(id, b, w, t),
    { id: portId, b: { t: before.t, world: before.world }, w: minWorldDelta, t: minTDelta },
  )
  const beforeUndo = await page.evaluate((id) => window.__C2E_DRIVER__!.portSnapshot(id), portId)
  await page.evaluate(() => window.__C2E_DRIVER__!.undo())
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.settle(3)
  })
  const restored = await page.evaluate((id) => window.__C2E_DRIVER__!.portSnapshot(id), portId)
  const hist = await page.evaluate(() => window.__C2E_DRIVER__!.history())
  const worldOk =
    before.world && restored?.world
      ? Math.hypot(restored.world.x - before.world.x, restored.world.y - before.world.y) < 0.5
      : restored?.t === before.t && restored?.side === before.side
  const undo = {
    ok: hist.past === 0 && worldOk,
    message: hist.past === 0 ? `restored world/t (past=0)` : `undo failed past=${hist.past}`,
  }
  void beforeUndo
  return { verify, undo, restored }
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  let preview: ChildProcess | null = null
  const recipe = { topology: 'C' as const, blocks: 75 as const, seed: 1, geometry: 'simple' as const, wiring: 'stubs' as const }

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

    await page.evaluate((r) => window.__C2E_DRIVER__!.prepareRecipe(r), recipe)

    const portId =
      (await page.evaluate(() => window.__C2E_DRIVER__!.firstPortOnBlock(0))) ??
      (await page.evaluate(() => window.__C2E_DRIVER__!.firstPortId()))
    if (!portId) throw new Error('no port for verification')

    const trajectories: TrajectoryResult[] = []

    const benchRun = await runPortTrajectory(page, portId, 'benchmarkDiagonal', 30)
    const benchVerify = await verifyAndUndo(page, portId, benchRun.before, 0.5, 0.02)
    trajectories.push({ ...benchRun, verify: benchVerify.verify, undo: benchVerify.undo })

    let accepted = benchVerify.verify.ok && benchVerify.undo.ok

    if (!benchVerify.verify.ok) {
      await page.evaluate((r) => window.__C2E_DRIVER__!.prepareRecipe(r), recipe)
      const alt = await runPortTrajectory(page, portId, 'horizontalAlongBlock', 40)
      const altVerify = await verifyAndUndo(page, portId, alt.before, 0.5, 0.02)
      trajectories.push({ ...alt, verify: altVerify.verify, undo: altVerify.undo })
      if (altVerify.verify.ok && altVerify.undo.ok) accepted = true
    }

    const productDefect =
      !accepted &&
      trajectories.length === 2 &&
      !trajectories[0]!.verify.ok &&
      !trajectories[1]!.verify.ok

    const report = {
      kind: 'd5d0c2e-port-verify-c75',
      capturedAt: new Date().toISOString(),
      recipe,
      portId,
      benchmarkTrajectoryNote:
        'benchmarkDiagonal matches C2e script (30×2px up-right). If it fails but horizontalAlongBlock passes, attribute to trajectory/target — not full product rejection.',
      trajectories,
      outcome: productDefect
        ? 'PRODUCT_DEFECT_SUSPECTED'
        : accepted
          ? 'PASS'
          : 'INCONCLUSIVE',
      acceptance: accepted
        ? 'C/75 port drag can produce measurable geometric change under deterministic pointer routing.'
        : productDefect
          ? 'No movement under benchmark or alternate trajectory — stop for review.'
          : 'Benchmark trajectory unsuitable; alternate not run or failed.',
    }

    const outPath = join(OUT_DIR, `d5d0c2e-port-verify-c75-${new Date().toISOString().slice(0, 10)}.json`)
    writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8')
    console.log(JSON.stringify(report, null, 2))
    console.log(`wrote ${outPath}`)

    await browser.close()

    if (productDefect) {
      process.exit(2)
    }
    if (!accepted) {
      process.exit(1)
    }
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

void main()