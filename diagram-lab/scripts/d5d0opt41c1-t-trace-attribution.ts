/**
 * OPT-4.1c.1-T — bounded CDP trace recovery + capture/settle attribution.
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page } from 'playwright'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4176
const PREVIEW_HOST = '127.0.0.1'
const STAMP = new Date().toISOString().slice(0, 10)
const TRACE_STEPS = 5
const STEP_PX = 3

type TraceAttempt = {
  mode: string
  ok: boolean
  error?: string
  artifact?: string
  eventCount?: number
  buckets?: Record<string, { count: number; durMs: number }>
}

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

function summarizeTrace(events: { name?: string; dur?: number }[]) {
  const interesting = new Set([
    'RunTask',
    'FunctionCall',
    'EvaluateScript',
    'UpdateLayoutTree',
    'Layout',
    'Paint',
    'PaintImage',
    'Rasterize',
    'CompositeLayers',
    'FireAnimationFrame',
    'RequestAnimationFrame',
    'TimerFire',
    'MinorGC',
    'MajorGC',
    'V8.GCHeapCollect',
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

async function loadC75Driver(page: Page, base: string): Promise<void> {
  await page.goto(`${base}?benchmark&c2e=driver`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
  await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.prepareRecipe({
      topology: 'C',
      blocks: 75,
      seed: 1,
      geometry: 'simple',
      wiring: 'stubs',
    })
  })
}

async function pointerPreviews(page: Page, steps: number): Promise<void> {
  await page.evaluate(() => {
    window.__C2E_DRIVER__!.setInstrumentation(true)
    window.__C2E_DRIVER__!.resetCounters()
  })
  const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
  if (!center) throw new Error('missing drag center')
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 2, center.y + 1, { steps: 2 })
  await page.waitForFunction(() => Number(document.body.dataset.groupDragOrigin ?? '0') >= 1, undefined, {
    timeout: 15000,
  })
  for (let step = 1; step <= steps; step += 1) {
    await page.mouse.move(center.x + step * STEP_PX, center.y + step * 0.5, { steps: 1 })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })
  }
  await page.mouse.up()
}

async function tryCdpTraceConfig(
  page: Page,
  mode: string,
  categories: string[],
  outfile: string,
): Promise<TraceAttempt> {
  const cdp = await page.context().newCDPSession(page)
  try {
    await cdp.send('Tracing.start', {
      transferMode: 'ReturnAsStream',
      traceConfig: {
        recordMode: 'recordUntilFull',
        includedCategories: categories,
      },
    })
    await pointerPreviews(page, TRACE_STEPS)
    const traceEnd = await cdp.send('Tracing.end')
    if (!traceEnd.stream) return { mode, ok: false, error: 'no trace stream' }
    const chunks: Uint8Array[] = []
    let chunk = await cdp.send('IO.read', { handle: traceEnd.stream })
    while (!chunk.eof) {
      chunks.push(Buffer.from(chunk.data!, 'base64'))
      chunk = await cdp.send('IO.read', { handle: traceEnd.stream })
    }
    await cdp.send('IO.close', { handle: traceEnd.stream })
    const raw = Buffer.concat(chunks).toString('utf8')
    writeFileSync(outfile, raw)
    const parsed = JSON.parse(raw) as { traceEvents?: { name?: string; dur?: number }[] }
    const buckets = summarizeTrace(parsed.traceEvents ?? [])
    return {
      mode,
      ok: true,
      artifact: outfile,
      eventCount: parsed.traceEvents?.length ?? 0,
      buckets,
    }
  } catch (error) {
    return { mode, ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

async function tryPlaywrightTrace(page: Page, outfile: string): Promise<TraceAttempt> {
  try {
    await page.context().tracing.start({ screenshots: false, snapshots: false, sources: false })
    await pointerPreviews(page, TRACE_STEPS)
    await page.context().tracing.stop({ path: outfile })
    return { mode: 'playwright-trace', ok: true, artifact: outfile }
  } catch (error) {
    return { mode: 'playwright-trace', ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

async function tryCpuProfile(page: Page, outfile: string): Promise<{ ok: boolean; error?: string }> {
  const cdp = await page.context().newCDPSession(page)
  try {
    await cdp.send('Profiler.enable')
    await cdp.send('Profiler.start')
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.opt41c1TSettleDetail()
    })
    const { profile } = await cdp.send('Profiler.stop')
    writeFileSync(outfile, JSON.stringify(profile, null, 2))
    return { ok: true }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  const git = gitMeta()
  const base = `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`
  let preview: ChildProcess | null = null
  const report: Record<string, unknown> = {
    id: 'd5d0-opt41c1-t-trace-attribution',
    capturedAt: new Date().toISOString(),
    parentCheckpoint: '0f356469878d672a010d212786e07589459cfb8b',
    priorArtifact: 'd5d0opt41c1-performance-attribution-2026-12-01.json',
    gitRevision: git.revision,
    gitDirty: git.dirty,
  }

  try {
    const { chromium } = await import('playwright')
    preview = spawn('npx', ['vite', 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT)], {
      cwd: ROOT,
      shell: true,
      stdio: 'pipe',
    })
    await waitForPreview(preview, base)

    const traceAttempts: TraceAttempt[] = []

    // Attempt 1 — headless CDP traceConfig (minimal categories)
    {
      const browser = await chromium.launch({ headless: true })
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      await loadC75Driver(page, base)
      const out = join(OUT_DIR, `d5d0opt41c1-t-trace-headless-${STAMP}.json`)
      traceAttempts.push(
        await tryCdpTraceConfig(page, 'cdp-headless-traceConfig', ['devtools.timeline', 'blink.user_timing'], out),
      )
      await browser.close()
    }

    // Attempt 2 — headed CDP traceConfig
    {
      const browser = await chromium.launch({ headless: false })
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      await loadC75Driver(page, base)
      const out = join(OUT_DIR, `d5d0opt41c1-t-trace-headed-${STAMP}.json`)
      traceAttempts.push(
        await tryCdpTraceConfig(
          page,
          'cdp-headed-traceConfig',
          ['disabled-by-default-devtools.timeline', 'devtools.timeline', 'blink.user_timing'],
          out,
        ),
      )
      await browser.close()
    }

    // Instrumented attribution (reuse one headed page for consistency with attempt 2)
    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await loadC75Driver(page, base)

    // Attempt 3 — Playwright trace
    {
      const p2 = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      await loadC75Driver(p2, base)
      const out = join(OUT_DIR, `d5d0opt41c1-t-trace-playwright-${STAMP}.zip`)
      traceAttempts.push(await tryPlaywrightTrace(p2, out))
      await p2.close()
    }

    report.traceAttempts = traceAttempts
    report.priorCdpError = 'cdpSession.send: Protocol error (Tracing.start): Invalid parameters (4.1c.1)'

    report.captureBreakdown = await page.evaluate(() => window.__C2E_DRIVER__!.opt41c1TCaptureBreakdown())
    report.settleDetail = await page.evaluate(() => window.__C2E_DRIVER__!.opt41c1TSettleDetail())

    const profilePath = join(OUT_DIR, `d5d0opt41c1-t-cpu-profile-${STAMP}.json`)
    report.cpuProfile = await tryCpuProfile(page, profilePath)
    if (report.cpuProfile.ok) report.cpuProfilePath = profilePath

  // Optional bounded experiment: second settle pass on fresh gesture (steady-state only counter delta)
    await page.evaluate(() => window.__C2E_DRIVER__!.resetCounters())
    report.settleDetailRepeat = await page.evaluate(() => window.__C2E_DRIVER__!.opt41c1TSettleDetail())

    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }

  const outPath = join(OUT_DIR, `d5d0opt41c1-t-trace-attribution-${STAMP}.json`)
  writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`wrote ${outPath}`)
  const anyOk = (report.traceAttempts as TraceAttempt[]).some((a) => a.ok)
  if (!anyOk) {
    console.warn('all trace attempts failed — see manual DevTools procedure in doc')
  }
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})