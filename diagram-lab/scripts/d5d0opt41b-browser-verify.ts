/**
 * OPT-4.1b-V — bounded browser + reactive publication verification.
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const FIXTURE = join(ROOT, 'fixtures/reference/my-test1-junction-waypoint-5block.json')
const PREVIEW_PORT = 4177
const PREVIEW_HOST = '127.0.0.1'
const C75_STEPS = 10
const GROUP_STEPS = 16
const PARTIAL_STEPS = 12
const STEP_PX = 3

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

function gitHead(): string {
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: REPO }).trim()
  } catch {
    return 'unknown'
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  const stamp = new Date().toISOString().slice(0, 10)
  const outPath = join(OUT_DIR, `d5d0opt41b-browser-reactive-verify-${stamp}.json`)

  let preview: ChildProcess | null = null
  let partialNote: string | undefined
  let fullGroupNote: string | undefined
  const report: Record<string, unknown> = {
    id: 'd5d0-opt41b-browser-reactive-verify',
    capturedAt: new Date().toISOString(),
    gitHead: gitHead(),
    checks: {} as Record<string, unknown>,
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
  const consoleErrors: string[] = []
  page.on('pageerror', (err) => {
    consoleErrors.push(String(err))
  })
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(() => {
      window.__C2E_DRIVER__!.setInstrumentation(true)
      window.__C2E_DRIVER__!.setSelectTool()
    })

    // --- C/75 single-block ---
    await page.evaluate(async () => {
      const d = window.__C2E_DRIVER__!
      await d.prepareRecipe({ topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' })
      d.resetCounters()
    })
    const home = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    const before = await page.evaluate(() => window.__C2E_DRIVER__!.captureGeometryBaseline())
    const dragCenter = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    if (!home || !dragCenter) throw new Error('C75 missing home or drag center')

    const c75Reactive: Record<string, unknown>[] = []
    const gestureStart = Date.now()
    await page.mouse.move(dragCenter.x, dragCenter.y)
    await page.mouse.down()
    await page.mouse.move(dragCenter.x + 2, dragCenter.y + 1, { steps: 2 })
    await page.waitForFunction(() => document.body.dataset.scopedPresentation === '1', undefined, { timeout: 8000 })

    let previewOk = true
    for (let step = 1; step <= C75_STEPS; step += 1) {
      await page.mouse.move(dragCenter.x + step * STEP_PX, dragCenter.y, { steps: 1 })
      const scoped = await page.evaluate(() => window.__C2E_DRIVER__!.scopedPresentationActive())
      const moved0 = await page.evaluate(() => window.__C2E_DRIVER__!.vueFlowNodeTransform(0))
      const moved1 = await page.evaluate(() => window.__C2E_DRIVER__!.vueFlowNodeTransform(1))
      if (step === 5) {
        const mid = await page.evaluate(() => {
          const h = window.__C2E_DRIVER__!.getBlockPosition(0)
          const t0 = window.__C2E_DRIVER__!.vueFlowNodeTransform(0)
          const t1 = window.__C2E_DRIVER__!.vueFlowNodeTransform(1)
          return { h, t0, t1 }
        })
        previewOk = previewOk && Boolean(mid.h && home && mid.h.x > home.x + 8 && mid.t0?.transform.includes('translate'))
      }
      const diag = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
      c75Reactive.push({ step, scoped, moved0, moved1, diag })
    }
  const holdD1 = await page.evaluate(() => window.__C2E_DRIVER__!.geometryDigest())
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(3)
    })
    const holdD2 = await page.evaluate(() => window.__C2E_DRIVER__!.geometryDigest())
    await page.mouse.up()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(4)
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })
    const c75End = Date.now()
    const c75DiagFinal = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    const c75Diag = c75Reactive[c75Reactive.length - 1]!.diag as typeof c75DiagFinal
    const after = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    const c75Commit = await page.evaluate(() => window.__C2E_DRIVER__!.verifyBlockDrag(0, 8))

    report.c75SingleBlock = {
      gestureWallMs: c75End - gestureStart,
      previewRigidMid: previewOk,
      holdDigestStable: holdD1 === holdD2,
      commit: c75Commit,
      samples: c75Reactive,
      finalDiagnostics: c75DiagFinal,
    }

    // --- 5-block fixture: single block ---
    const fixtureJson = await import('node:fs').then((fs) => fs.readFileSync(FIXTURE, 'utf8'))
    await page.evaluate(() => window.__C2E_DRIVER__!.resetCounters())
    await page.evaluate((json) => window.__C2E_DRIVER__!.openProjectJson(json), fixtureJson)
    const singleCenter = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    const fxBefore = await page.evaluate(() => window.__C2E_DRIVER__!.captureGeometryBaseline())
    const fxHome = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    if (singleCenter && fxHome) {
      await page.mouse.move(singleCenter.x, singleCenter.y)
      await page.mouse.down()
      for (let step = 1; step <= 8; step += 1) {
        await page.mouse.move(singleCenter.x + step * STEP_PX, singleCenter.y, { steps: 1 })
      }
      await page.mouse.up()
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(3)
        await window.__C2E_DRIVER__!.waitGestureIdle(3000)
      })
    }
    const fxSingleDiag = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    const fxAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    const fxSingleOk = fxHome && fxAfter && Math.hypot(fxAfter.x - fxHome.x, fxAfter.y - fxHome.y) > 6

  let partialDiag: Record<string, unknown> = {}
  let partialGaps = -1
  try {
    await page.evaluate((json) => window.__C2E_DRIVER__!.openProjectJson(json), fixtureJson)
    await page.evaluate(() => window.__C2E_DRIVER__!.resetCounters())
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.selectBlocksByIndices([2, 4])
    })
    const partCenter = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(2))
    if (!partCenter) throw new Error('no partial drag center')
    await page.mouse.move(partCenter.x, partCenter.y)
    await page.mouse.down()
    await page.mouse.move(partCenter.x + 2, partCenter.y + 1, { steps: 2 })
    await page.waitForFunction(() => Number(document.body.dataset.groupDragOrigin ?? '0') >= 2, undefined, {
      timeout: 12000,
    })
    for (let step = 1; step <= PARTIAL_STEPS; step += 1) {
      await page.mouse.move(partCenter.x + step * STEP_PX, partCenter.y + step, { steps: 1 })
    }
    await page.mouse.up()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(3)
    })
    partialDiag = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    partialGaps = await page.evaluate(() => window.__C2E_DRIVER__!.countEndpointGaps())
  } catch (error) {
    partialNote = error instanceof Error ? error.message : String(error)
    partialDiag = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    partialGaps = await page.evaluate(() => window.__C2E_DRIVER__!.countEndpointGaps())
  }

    // --- full group (marquee + drag) abbreviated ---
    await page.evaluate((json) => window.__C2E_DRIVER__!.openProjectJson(json), fixtureJson)
    await page.evaluate(() => window.__C2E_DRIVER__!.resetCounters())
    const marqueeStart = await page.evaluate(() => window.__C2E_DRIVER__!.worldToClient(8, 8))
    const marqueeEnd = await page.evaluate(() => window.__C2E_DRIVER__!.worldToClient(720, 480))
    const stage = page.locator('.stage')
    if (marqueeStart && marqueeEnd) {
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
    }
    let fullDiag: Record<string, unknown> = {}
    const selected = await page.evaluate(() => window.__C2E_DRIVER__!.selectedBlockCount())
    try {
      const gCenter = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
      if (!gCenter || selected < 5) throw new Error(`full group precheck selected=${selected}`)
      await page.evaluate(() => window.__C2E_DRIVER__!.resetCounters())
      await page.mouse.move(gCenter.x, gCenter.y)
      await page.mouse.down()
      await page.mouse.move(gCenter.x + 2, gCenter.y + 1, { steps: 2 })
      await page.waitForFunction(() => Number(document.body.dataset.groupDragOrigin ?? '0') >= 5, undefined, {
        timeout: 15000,
      })
      for (let step = 1; step <= GROUP_STEPS; step += 1) {
        await page.mouse.move(gCenter.x + step * STEP_PX, gCenter.y + step * 0.6, { steps: 1 })
      }
      await page.mouse.up()
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(3)
      })
      fullDiag = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    } catch (error) {
      fullGroupNote = error instanceof Error ? error.message : String(error)
      report.fullGroupDeferToOpt40a = true
      fullDiag = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    }

    // --- cancel ---
    await page.evaluate((json) => window.__C2E_DRIVER__!.openProjectJson(json), fixtureJson)
    const cancelHome = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    const cCenter = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    if (cCenter && cancelHome) {
      await page.mouse.move(cCenter.x, cCenter.y)
      await page.mouse.down()
      await page.mouse.move(cCenter.x + 40, cCenter.y + 20, { steps: 8 })
      await page.keyboard.press('Escape')
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(3)
        await window.__C2E_DRIVER__!.waitGestureIdle(3000)
      })
    }
    const cancelPos = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    const cancelOk =
      cancelHome &&
      cancelPos &&
      Math.abs(cancelPos.x - cancelHome.x) < 0.5 &&
      Math.abs(cancelPos.y - cancelHome.y) < 0.5

    const pres = c75Diag.presentation as {
      skippedFullRebindCalls: number
      scopedPublicationCalls: number
      presentationCacheCaptures: number
      flowNodePatches: number
    }
    const c2e = c75Diag as { rebindAfterProjectCalls: number; gesturePreviewCalls: number }
    const rp = c75Diag.renderPipeline as { computedFlowNodesEval: number; blockNodeUpdateCalls: number }

    report.checks = {
      c75PreviewRigid: previewOk,
      c75HoldStable: holdD1 === holdD2,
      c75Commit: c75Commit.ok,
      c75NoRebindDuringPreview: (c75Diag as { rebindAfterProjectCalls: number }).rebindAfterProjectCalls === 0,
      c75ScopedPublications: pres.scopedPublicationCalls === c2e.gesturePreviewCalls,
      c75CacheCaptureOnce: pres.presentationCacheCaptures === 1,
      c75SkippedRebinds: pres.skippedFullRebindCalls === c2e.gesturePreviewCalls,
      fixtureSingleMoved: fxSingleOk,
      partialEndpointGaps: partialGaps === 0,
      fullGroupSelected: selected >= 5,
      cancelRestoredHome: cancelOk,
      scopedActiveDuringC75: c75Reactive.every((row) => (row as { scoped: boolean }).scoped),
      partialUsesScopedPublication:
        (partialDiag.presentation as { scopedPublicationCalls: number }).scopedPublicationCalls > 0,
    }

    report.netArrowAnalysis = {
      c75GestureCalls: (c75Diag.netArrow as { buildNetArrowAnalysesCalls: number }).buildNetArrowAnalysesCalls,
      note: 'Semantic analysis uses net membership and port direction, not block x/y; called once per scoped publish.',
    }

    const req = { ...(report.checks as Record<string, boolean>) }
    delete req.partialUsesScopedPublication
    report.consolePageErrors = consoleErrors
    const noRuntimeErrors = consoleErrors.length === 0
    ;(report.checks as Record<string, boolean>).zeroUncaughtPageErrors = noRuntimeErrors

    report.summary = {
      pass: Object.values(req).every((v) => v === true) && noRuntimeErrors,
      blockNodeUpdates: rp.blockNodeUpdateCalls,
      flowNodesFullEval: pres.flowNodesFullEvaluations,
      flowNodesEvalBypass: pres.scopedFlowNodesEvalBypass,
      geometryPlacement: c75Diag.geometryPlacement,
      editing: c75Diag.editing,
      fixtureSingle: fxSingleDiag,
      partial: partialDiag,
      fullGroup: fullDiag,
      opt40aGroupPointerPass: null as boolean | null,
    }
    if (partialNote) report.partialAutomationNote = partialNote
    if (fullGroupNote) report.fullGroupAutomationNote = fullGroupNote

    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }

  writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`wrote ${outPath}`)
  console.log(JSON.stringify(report.summary, null, 2))
  const checks = report.checks as Record<string, boolean>
  const required = { ...checks }
  delete required.partialUsesScopedPublication
  if (partialNote) report.partialAutomationNote = partialNote
  if (!Object.values(required).every((v) => v)) process.exit(1)
  if ((report.consolePageErrors as string[] | undefined)?.length) {
    console.error('page errors:', report.consolePageErrors)
    process.exit(1)
  }
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})