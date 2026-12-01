/**
 * OPT-4.0-A1 — Playwright marquee + group drag (commit + continuous preview stability).
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURE = join(ROOT, 'fixtures/reference/my-test1-junction-waypoint-5block.json')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4176
const PREVIEW_HOST = '127.0.0.1'
const DRAG_STEPS = 24
const PARTIAL_DRAG_STEPS = 16
const STEP_PX = 3

const PARTIAL_CASES = [
  { name: 'both-circles', indices: [2, 4] },
  { name: 'two-rects', indices: [0, 1] },
  { name: 'mixed-pair', indices: [2, 3] },
  { name: 'three-mixed', indices: [0, 2, 3] },
  { name: 'four-blocks', indices: [0, 1, 2, 3] },
] as const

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
  const stamp = new Date().toISOString()
  const result: Record<string, unknown> = {
    id: 'd5d0-opt40a-group-pointer-verify',
    capturedAt: stamp,
    fixture: 'my-test1-junction-waypoint-5block.json',
    steps: DRAG_STEPS,
    stepPx: STEP_PX,
  }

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

    await page.evaluate(() => {
      window.__C2E_DRIVER__!.setInstrumentation(true)
      window.__C2E_DRIVER__!.setSelectTool()
    })
    await page.evaluate((json) => window.__C2E_DRIVER__!.openProjectJson(json), fixtureJson)

    const before = await page.evaluate(() => window.__C2E_DRIVER__!.captureGeometryBaseline())
    const block0Home = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))

    const marqueeStart = await page.evaluate(() => window.__C2E_DRIVER__!.worldToClient(8, 8))
    const marqueeEnd = await page.evaluate(() => window.__C2E_DRIVER__!.worldToClient(720, 480))
    if (!marqueeStart || !marqueeEnd) throw new Error('worldToClient failed for marquee')

    const stage = page.locator('.stage')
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
    if (selectedCount < 5) {
      throw new Error(`marquee selected ${selectedCount} blocks, expected 5`)
    }

    const dragCenter = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    if (!dragCenter) throw new Error('no block center for group drag')

    await page.evaluate(() => window.__C2E_DRIVER__!.resetCounters())
    await page.mouse.move(dragCenter.x, dragCenter.y)
    await page.mouse.down()
    await page.mouse.move(dragCenter.x + 2, dragCenter.y + 1, { steps: 2 })
    await page.waitForFunction(() => Number(document.body.dataset.groupDragOrigin ?? '0') >= 5, undefined, {
      timeout: 5000,
    })
    const previewChecks: { step: number; ok: boolean; message: string }[] = []
    let holdDigestStable: boolean | null = null
    const holdStep = 10
    for (let step = 1; step <= DRAG_STEPS; step += 1) {
      await page.mouse.move(dragCenter.x + step * STEP_PX, dragCenter.y + step * STEP_PX * 0.6, { steps: 1 })
      const verify = await page.evaluate(
        async ({ b, home }) => window.__C2E_DRIVER__!.waitRigidPreview(b, home, 1500),
        { b: before, home: block0Home! },
      )
      if (step % 4 === 0 || step === holdStep) previewChecks.push({ step, ok: verify.ok, message: verify.message })
      if (step === holdStep) {
        const d1 = await page.evaluate(() => window.__C2E_DRIVER__!.geometryDigest())
        await page.evaluate(async () => {
          await window.__C2E_DRIVER__!.settle(2)
        })
        const d2 = await page.evaluate(() => window.__C2E_DRIVER__!.geometryDigest())
        holdDigestStable = d1 === d2
      }
    }
    // Direction reversal: step back toward origin while pointer down
    for (let step = DRAG_STEPS - 1; step >= Math.floor(DRAG_STEPS / 3); step -= 2) {
      await page.mouse.move(dragCenter.x + step * STEP_PX, dragCenter.y + step * STEP_PX * 0.6, { steps: 1 })
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(1)
      })
    }
    await page.mouse.up()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(5)
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })

    const afterPos = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    if (!block0Home || !afterPos) throw new Error('block position missing')
    const dx = afterPos.x - block0Home.x
    const dy = afterPos.y - block0Home.y
    const commitVerify = await page.evaluate(
      ({ b, ddx, ddy }) => window.__C2E_DRIVER__!.verifyUniformRigidTranslation(b, ddx, ddy),
      { b: before, ddx: dx, ddy: dy },
    )

    const diag = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    const refreshAllOk = (diag.refreshAllCalls ?? 0) === 0

    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(3)
    })
    const undoPos = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    const undoOk =
      undoPos &&
      block0Home &&
      Math.abs(undoPos.x - block0Home.x) < 0.5 &&
      Math.abs(undoPos.y - block0Home.y) < 0.5

    const previewOk = previewChecks.length > 0 && previewChecks.every((row) => row.ok)
    const partialResults: { name: string; endpointGaps: number; selected: number; pass: boolean }[] = []
    for (const cas of PARTIAL_CASES) {
      await page.keyboard.press('Escape')
      await page.evaluate((json) => window.__C2E_DRIVER__!.openProjectJson(json), fixtureJson)
      await page.evaluate(async (indices) => {
        await window.__C2E_DRIVER__!.selectBlocksByIndices(indices)
      }, [...cas.indices])
      const selected = await page.evaluate(() => window.__C2E_DRIVER__!.selectedBlockCount())
      if (selected !== cas.indices.length) {
        throw new Error(`${cas.name}: selected ${selected}, expected ${cas.indices.length}`)
      }
      const leadIndex = cas.indices[0]!
      const dragCenter = await page.evaluate((i) => window.__C2E_DRIVER__!.nodeCenter(i), leadIndex)
      if (!dragCenter) throw new Error(`no drag center for ${cas.name}`)
      await page.mouse.move(dragCenter.x, dragCenter.y)
      await page.mouse.down()
      await page.mouse.move(dragCenter.x + 2, dragCenter.y + 1, { steps: 2 })
      await page.waitForFunction(() => window.__C2E_DRIVER__!.history().gesturing === true, undefined, {
        timeout: 8000,
      })
      for (let step = 1; step <= PARTIAL_DRAG_STEPS; step += 1) {
        await page.mouse.move(dragCenter.x + step * STEP_PX, dragCenter.y + step * STEP_PX * 0.5, { steps: 1 })
        await page.evaluate(async () => {
          await window.__C2E_DRIVER__!.settle(1)
        })
      }
      await page.mouse.up()
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(4)
        await window.__C2E_DRIVER__!.waitGestureIdle(3000)
      })
      const endpointGaps = await page.evaluate(() => window.__C2E_DRIVER__!.countEndpointGaps())
      partialResults.push({
        name: cas.name,
        endpointGaps,
        selected,
        pass: endpointGaps === 0 && selected === cas.indices.length,
      })
    }
    result.fullGroup = {
      displacement: { dx, dy },
      previewChecks,
      holdDigestStable,
      commit: commitVerify,
      refreshAllCalls: diag.refreshAllCalls,
      undoRestoredHome: undoOk,
    }
    result.partialCases = partialResults
    const partialOk = partialResults.every((row) => row.pass)
    result.pass =
      commitVerify.ok &&
      previewOk &&
      holdDigestStable === true &&
      refreshAllOk &&
      Boolean(undoOk) &&
      Math.hypot(dx, dy) > 8 &&
      partialOk

    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }

  const outPath = join(OUT_DIR, `d5d0opt40a-group-pointer-verify-${stamp.slice(0, 10)}.json`)
  writeFileSync(outPath, `${JSON.stringify(result, null, 2)}\n`)
  console.log(`wrote ${outPath}`)
  const fg = result.fullGroup as { commit?: { ok: boolean } } | undefined
  console.log(`pass=${result.pass} fullCommit=${JSON.stringify(fg?.commit)} partial=${JSON.stringify(result.partialCases)}`)
  if (!result.pass) process.exit(1)
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})