/**
 * OPT-4.1c.1 — C/75 block-drag performance attribution (bounded).
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4177
const PREVIEW_HOST = '127.0.0.1'
const POINTER_STEPS = 10
const HOLD_MS = 2000
const STEP_PX = 3
const STAMP = new Date().toISOString().slice(0, 10)

function gitMeta() {
  try {
    return {
      revision: execSync('git rev-parse HEAD', { cwd: REPO, encoding: 'utf8' }).trim(),
      dirty: execSync('git status --porcelain', { cwd: REPO, encoding: 'utf8' }).trim().length > 0,
    }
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

function summarizeTraceEvents(events: { name?: string; dur?: number; cat?: string }[]) {
  const interesting = new Set([
    'RunTask',
    'FunctionCall',
    'EvaluateScript',
    'UpdateLayoutTree',
    'Layout',
    'Paint',
    'Rasterize',
    'CompositeLayers',
    'FireAnimationFrame',
    'RequestAnimationFrame',
    'TimerFire',
    'MinorGC',
    'MajorGC',
  ])
  const rows: Record<string, { count: number; durMs: number }> = {}
  for (const e of events) {
    if (!e.name || !interesting.has(e.name)) continue
    const row = rows[e.name] ?? { count: 0, durMs: 0 }
    row.count += 1
    row.durMs += (e.dur ?? 0) / 1000
    rows[e.name] = row
  }
  return rows
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  const git = gitMeta()
  let preview: ChildProcess | null = null
  const meta = {
    id: 'd5d0-opt41c1-performance-attribution',
    capturedAt: new Date().toISOString(),
    parentCheckpoint: '0f356469878d672a010d212786e07589459cfb8b',
    gitRevision: git.revision,
    gitDirty: git.dirty,
    buildMode: 'production',
    browser: 'chromium-headless',
    viewport: { width: 1440, height: 900 },
    devicePixelRatio: 1,
    recipe: { topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs', blockIndex: 0 },
    previewSteps: POINTER_STEPS,
  }

  const report: Record<string, unknown> = { meta }

  try {
    const { chromium } = await import('playwright')
    preview = spawn('npx', ['vite', 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT)], {
      cwd: ROOT,
      shell: true,
      stdio: 'pipe',
    })
    const base = `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`
    await waitForPreview(preview, base)
    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
    await page.goto(`${base}?benchmark&c2e=driver`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(() => {
      window.__C2E_DRIVER__!.setSelectTool()
    })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.prepareRecipe({
        topology: 'C',
        blocks: 75,
        seed: 1,
        geometry: 'simple',
        wiring: 'stubs',
      })
    })
    report.fingerprint = await page.evaluate(() => window.__C2E_DRIVER__!.opt41c1Fingerprint())

    report.controlUninstrumented = await page.evaluate(() => window.__C2E_DRIVER__!.opt41c1ControlWall())
    report.s1Sync = await page.evaluate(() => window.__C2E_DRIVER__!.opt41c1S1())
    report.s2Paced = await page.evaluate(() => window.__C2E_DRIVER__!.opt41c1S2())

    // --- S3 pointer + hold (with trace on duplicate page) ---
    const tracePage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const cdp = await tracePage.context().newCDPSession(tracePage)
    await tracePage.goto(`${base}?benchmark&c2e=driver`, { waitUntil: 'domcontentloaded' })
    await tracePage.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await tracePage.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
    await tracePage.evaluate(async () => {
      await window.__C2E_DRIVER__!.prepareRecipe({
        topology: 'C',
        blocks: 75,
        seed: 1,
        geometry: 'simple',
        wiring: 'stubs',
      })
      window.__C2E_DRIVER__!.setInstrumentation(true)
      window.__C2E_DRIVER__!.resetCounters()
    })
    const home = await tracePage.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    const center = await tracePage.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    if (!home || !center) throw new Error('S3 missing home/center')

    let tracingActive = false
    try {
      await cdp.send('Tracing.start', {
        categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'],
        transferMode: 'ReturnAsStream',
      })
      tracingActive = true
    } catch (error) {
      report.traceNote = error instanceof Error ? error.message : String(error)
    }

    await tracePage.mouse.move(center.x, center.y)
    const tGesture0 = await tracePage.evaluate(() => performance.now())
    await tracePage.mouse.down()
    await tracePage.mouse.move(center.x + 2, center.y + 1, { steps: 2 })
    await tracePage.waitForFunction(() => Number(document.body.dataset.groupDragOrigin ?? '0') >= 1, undefined, {
      timeout: 15000,
    })
    for (let step = 1; step <= POINTER_STEPS; step += 1) {
      await tracePage.mouse.move(center.x + step * STEP_PX, center.y + step * 0.5, { steps: 1 })
      await tracePage.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(1)
      })
    }
    const midDiag = await tracePage.evaluate(() => ({
      scoped: window.__C2E_DRIVER__!.scopedPresentationActive(),
      diag: window.__C2E_DRIVER__!.readAsyncDiagnostics(),
    }))
    const holdBefore = await tracePage.evaluate(() => ({
      previews: window.__C2E_DRIVER__!.readAsyncDiagnostics().gesturePreviewCalls,
      blockNode: window.__C2E_DRIVER__!.readAsyncDiagnostics().renderPipeline.blockNodeUpdateCalls,
    }))
    await tracePage.waitForTimeout(HOLD_MS)
    const holdAfter = await tracePage.evaluate(() => ({
      previews: window.__C2E_DRIVER__!.readAsyncDiagnostics().gesturePreviewCalls,
      blockNode: window.__C2E_DRIVER__!.readAsyncDiagnostics().renderPipeline.blockNodeUpdateCalls,
    }))
    await tracePage.mouse.up()
    const tGestureUp = await tracePage.evaluate(() => performance.now())
    await tracePage.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(3)
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })
    const tSettleDone = await tracePage.evaluate(() => performance.now())

    let traceSummary: Record<string, unknown> = { note: tracingActive ? 'trace stream not parsed' : 'tracing not started' }
    if (!tracingActive) {
      // skip
    } else {
    const traceEnd = await cdp.send('Tracing.end')
    if (traceEnd.stream) {
      const chunks: Uint8Array[] = []
      let chunk = await cdp.send('IO.read', { handle: traceEnd.stream })
      while (!chunk.eof) {
        chunks.push(Buffer.from(chunk.data!, 'base64'))
        chunk = await cdp.send('IO.read', { handle: traceEnd.stream })
      }
      await cdp.send('IO.close', { handle: traceEnd.stream })
      const raw = Buffer.concat(chunks).toString('utf8')
      const tracePath = join(OUT_DIR, `d5d0opt41c1-trace-${STAMP}.json`)
      writeFileSync(tracePath, raw)
      try {
        const parsed = JSON.parse(raw) as { traceEvents?: { name?: string; dur?: number; cat?: string }[] }
        traceSummary = {
          file: tracePath,
          events: parsed.traceEvents?.length ?? 0,
          mainThreadBuckets: summarizeTraceEvents(parsed.traceEvents ?? []),
        }
      } catch {
        traceSummary = { file: tracePath, parseError: true }
      }
    }
    }

    report.s3Pointer = {
      pointerMoves: POINTER_STEPS,
      holdMs: HOLD_MS,
      holdPreviewsDelta: holdAfter.previews - holdBefore.previews,
      holdBlockNodeDelta: holdAfter.blockNode - holdBefore.blockNode,
      syncGestureMs: tGestureUp - tGesture0,
      settleAfterUpMs: tSettleDone - tGestureUp,
      midGesture: midDiag,
      checks: {
        scopedDuringDrag: midDiag.scoped === true,
        rebindDuringPreview: (midDiag.diag as { rebindAfterProjectCalls: number }).rebindAfterProjectCalls,
        previews: (midDiag.diag as { gesturePreviewCalls: number }).gesturePreviewCalls,
      },
      trace: traceSummary,
    }

    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }

  const outPath = join(OUT_DIR, `d5d0opt41c1-performance-attribution-${STAMP}.json`)
  writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`wrote ${outPath}`)
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})