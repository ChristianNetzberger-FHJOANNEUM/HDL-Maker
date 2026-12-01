/**
 * OPT-4.1b — bounded group scoped-publication evidence (reuses OPT-4.0a pointer flows).
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURE = join(ROOT, 'fixtures/reference/my-test1-junction-waypoint-5block.json')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4178
const PREVIEW_HOST = '127.0.0.1'
const FULL_DRAG_STEPS = 12
const PARTIAL_DRAG_STEPS = 10
const STEP_PX = 3
const PARTIAL_INDICES = [2, 4] as const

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

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  const fixtureJson = readFileSync(FIXTURE, 'utf8')
  let preview: ChildProcess | null = null
  const stamp = new Date().toISOString().slice(0, 10)
  const outPath = join(OUT_DIR, `d5d0opt41b-group-scoped-pointer-verify-${stamp}.json`)

  const report: Record<string, unknown> = {
    id: 'd5d0-opt41b-group-scoped-pointer-verify',
    capturedAt: new Date().toISOString(),
    fixture: 'my-test1-junction-waypoint-5block.json',
  }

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
    await page.evaluate(() => {
      window.__C2E_DRIVER__!.setInstrumentation(true)
      window.__C2E_DRIVER__!.setSelectTool()
    })
    await page.evaluate((json) => window.__C2E_DRIVER__!.openProjectJson(json), fixtureJson)

    // --- Partial group (indices 2,4): marquee subset (Playwright drag on driver-only selection skips onDragStart / scoped path) ---
    await page.evaluate(() => window.__C2E_DRIVER__!.resetCounters())
    const partialMarqueeStart = await page.evaluate(() => window.__C2E_DRIVER__!.worldToClient(510, 15))
    const partialMarqueeEnd = await page.evaluate(() => window.__C2E_DRIVER__!.worldToClient(670, 235))
    const stagePartial = page.locator('.stage')
    if (!partialMarqueeStart || !partialMarqueeEnd) throw new Error('partial marquee coords')
    await stagePartial.dispatchEvent('pointerdown', {
      clientX: partialMarqueeStart.x,
      clientY: partialMarqueeStart.y,
      button: 0,
      buttons: 1,
      pointerId: 2,
    })
    await stagePartial.dispatchEvent('pointermove', {
      clientX: partialMarqueeEnd.x,
      clientY: partialMarqueeEnd.y,
      button: 0,
      buttons: 1,
      pointerId: 2,
    })
    await stagePartial.dispatchEvent('pointerup', {
      clientX: partialMarqueeEnd.x,
      clientY: partialMarqueeEnd.y,
      button: 0,
      buttons: 0,
      pointerId: 2,
    })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const partialSelected = await page.evaluate(() => window.__C2E_DRIVER__!.selectedBlockCount())
    if (partialSelected !== PARTIAL_INDICES.length) {
      throw new Error(`partial marquee selected ${partialSelected}, expected ${PARTIAL_INDICES.length}`)
    }
    await page.evaluate(() => window.__C2E_DRIVER__!.resetCounters())
    const partialCenter = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(2))
    if (!partialCenter) throw new Error('partial drag center missing')
    await page.mouse.move(partialCenter.x, partialCenter.y)
    await page.mouse.down()
    await page.mouse.move(partialCenter.x + 2, partialCenter.y + 1, { steps: 2 })
    await page.waitForFunction(() => Number(document.body.dataset.groupDragOrigin ?? '0') >= 2, undefined, {
      timeout: 15000,
    })
    for (let step = 1; step <= PARTIAL_DRAG_STEPS; step += 1) {
      await page.mouse.move(partialCenter.x + step * STEP_PX, partialCenter.y + step * 0.5, { steps: 1 })
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(1)
      })
    }
    const partialMid = await page.evaluate(() => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      scoped: window.__C2E_DRIVER__!.scopedPresentationActive(),
      diag: window.__C2E_DRIVER__!.readAsyncDiagnostics(),
    }))
    await page.mouse.up()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(3)
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })
    const partialAfter = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    const partialGaps = await page.evaluate(() => window.__C2E_DRIVER__!.countEndpointGaps())

    report.partialGroup = {
      indices: [...PARTIAL_INDICES],
      endpointGaps: partialGaps,
      midGesture: partialMid,
      afterCommit: partialAfter,
    }

    // --- Full five-block group ---
    await page.keyboard.press('Escape')
    await page.evaluate((json) => window.__C2E_DRIVER__!.openProjectJson(json), fixtureJson)
    await page.evaluate(() => window.__C2E_DRIVER__!.resetCounters())
    const before = await page.evaluate(() => window.__C2E_DRIVER__!.captureGeometryBaseline())
    const block0Home = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    const marqueeStart = await page.evaluate(() => window.__C2E_DRIVER__!.worldToClient(8, 8))
    const marqueeEnd = await page.evaluate(() => window.__C2E_DRIVER__!.worldToClient(720, 480))
    const stage = page.locator('.stage')
    if (!marqueeStart || !marqueeEnd) throw new Error('marquee coords')
    await stage.dispatchEvent('pointerdown', {
      clientX: marqueeStart.x,
      clientY: marqueeStart.y,
      button: 0,
      buttons: 1,
      pointerId: 1,
    })
    await stage.dispatchEvent('pointermove', {
      clientX: marqueeEnd.x,
      clientY: marqueeEnd.y,
      button: 0,
      buttons: 1,
      pointerId: 1,
    })
    await stage.dispatchEvent('pointerup', {
      clientX: marqueeEnd.x,
      clientY: marqueeEnd.y,
      button: 0,
      buttons: 0,
      pointerId: 1,
    })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const selectedCount = await page.evaluate(() => window.__C2E_DRIVER__!.selectedBlockCount())
    if (selectedCount < 5) throw new Error(`marquee selected ${selectedCount}, expected 5`)

    const dragCenter = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    if (!dragCenter) throw new Error('full group drag center')
    await page.evaluate(() => window.__C2E_DRIVER__!.resetCounters())
    await page.mouse.move(dragCenter.x, dragCenter.y)
    await page.mouse.down()
    await page.mouse.move(dragCenter.x + 2, dragCenter.y + 1, { steps: 2 })
    await page.waitForFunction(() => Number(document.body.dataset.groupDragOrigin ?? '0') >= 5, undefined, {
      timeout: 15000,
    })
    for (let step = 1; step <= FULL_DRAG_STEPS; step += 1) {
      await page.mouse.move(dragCenter.x + step * STEP_PX, dragCenter.y + step * STEP_PX * 0.6, { steps: 1 })
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(1)
      })
    }
    const fullMid = await page.evaluate(() => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      scoped: window.__C2E_DRIVER__!.scopedPresentationActive(),
      diag: window.__C2E_DRIVER__!.readAsyncDiagnostics(),
    }))
    await page.mouse.up()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(4)
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })
    const afterPos = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    const fullAfter = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    const commitVerify =
      block0Home && afterPos
        ? await page.evaluate(
            ({ b, ddx, ddy }) => window.__C2E_DRIVER__!.verifyUniformRigidTranslation(b, ddx, ddy),
            { b: before, ddx: afterPos.x - block0Home.x, ddy: afterPos.y - block0Home.y },
          )
        : { ok: false, message: 'missing position' }

    report.fullGroup = {
      selectedCount,
      midGesture: fullMid,
      commitVerify,
      afterCommit: fullAfter,
    }

    const pMid = partialMid.diag as { presentation?: { scopedPublicationCalls: number }; rebindAfterProjectCalls: number }
    const fMid = fullMid.diag as { presentation?: { scopedPublicationCalls: number }; rebindAfterProjectCalls: number }
    report.checks = {
      partialEndpointGaps: partialGaps === 0,
      partialScopedDuringPreview: partialMid.scoped === true,
      partialScopedPublishCalls: (pMid.presentation?.scopedPublicationCalls ?? 0) >= PARTIAL_DRAG_STEPS,
      partialNoRebindDuringPreview: pMid.rebindAfterProjectCalls === 0,
      fullScopedDuringPreview: fullMid.scoped === true,
      fullScopedPublishCalls: (fMid.presentation?.scopedPublicationCalls ?? 0) >= FULL_DRAG_STEPS,
      fullNoRebindDuringPreview: fMid.rebindAfterProjectCalls === 0,
      fullCommit: commitVerify.ok,
    }
    report.pass = Object.values(report.checks as Record<string, boolean>).every((v) => v)

    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }

  writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`wrote ${outPath}`)
  console.log(`pass=${report.pass}`)
  if (!report.pass) process.exit(1)
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})