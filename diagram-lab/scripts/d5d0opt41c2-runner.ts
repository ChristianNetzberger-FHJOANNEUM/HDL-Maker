/**
 * In-browser runner for opt41c2 checkpoint suite (spawned with preview server).
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PORT = Number(process.env.OPT41C2_PORT ?? 4173)
const HOST = '127.0.0.1'
const CHECKPOINT = process.env.OPT41C2_CHECKPOINT ?? 'unknown'
const STAMP = new Date().toISOString().slice(0, 10)

async function waitForPreview(proc: ChildProcess, url: string): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < 120_000) {
    if (proc.exitCode !== null) throw new Error(`preview exited ${proc.exitCode}`)
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) })
      if (res.ok) return
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400))
  }
  throw new Error('preview timeout')
}

async function pointerC75(page: import('playwright').Page, repetitions: number) {
  const rows: unknown[] = []
  for (let rep = 0; rep < repetitions; rep += 1) {
    await page.evaluate(async () => {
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
    const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    if (!center) throw new Error('no center')
    const t0 = await page.evaluate(() => performance.now())
    await page.mouse.move(center.x, center.y)
    await page.mouse.down()
    await page.mouse.move(center.x + 2, center.y + 1, { steps: 2 })
    await page.waitForFunction(() => Number(document.body.dataset.groupDragOrigin ?? '0') >= 1, undefined, {
      timeout: 15000,
    })
    for (let step = 1; step <= 10; step += 1) {
      await page.mouse.move(center.x + step * 3, center.y + step * 0.5, { steps: 1 })
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(1)
      })
    }
    await page.mouse.up()
    const t1 = await page.evaluate(() => performance.now())
    const diag = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    const scoped = await page.evaluate(() =>
      typeof window.__C2E_DRIVER__!.scopedPresentationActive === 'function'
        ? window.__C2E_DRIVER__!.scopedPresentationActive()
        : false,
    )
    rows.push({
      rep,
      wallMsExclHold: t1 - t0,
      scoped,
      rebindDuringPreview: diag.rebindAfterProjectCalls,
      previews: diag.gesturePreviewCalls,
      blockNodeUpdates: diag.renderPipeline.blockNodeUpdateCalls,
    })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
      await window.__C2E_DRIVER__!.waitGestureIdle(3000)
    })
  }
  return rows
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  let preview: ChildProcess | null = null
  const base = `http://${HOST}:${PORT}/`
  const outPath = join(OUT_DIR, `d5d0opt41c2-checkpoint-${CHECKPOINT}-${STAMP}.json`)

  try {
    const { chromium } = await import('playwright')
    preview = spawn('npx', ['vite', 'preview', '--host', HOST, '--port', String(PORT)], {
      cwd: ROOT,
      shell: true,
      stdio: 'pipe',
    })
    await waitForPreview(preview, base)
    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
    await page.goto(`${base}?benchmark&c2e=driver`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })

    const suite = await page.evaluate(
      (id) => window.__C2E_DRIVER__!.opt41c2CheckpointSuite(id),
      CHECKPOINT,
    )
    await page.evaluate(() => window.__C2E_DRIVER__!.prepareRecipe({
      topology: 'C',
      blocks: 75,
      seed: 1,
      geometry: 'simple',
      wiring: 'stubs',
    }))
    const pointer = await pointerC75(page, 3)
    const verify = await page.evaluate(() => {
      const home = window.__C2E_DRIVER__!.getBlockPosition(0)
      return window.__C2E_DRIVER__!.verifyBlockDrag(0, 20)
    })

    const report = {
      capturedAt: new Date().toISOString(),
      checkpoint: CHECKPOINT,
      diagnosticOverlay: 'opt41c2 identical on both checkpoints',
      suite,
      pointerC75: pointer,
      verifyBlockDrag: verify,
    }
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`)
    console.log(`wrote ${outPath}`)
    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})