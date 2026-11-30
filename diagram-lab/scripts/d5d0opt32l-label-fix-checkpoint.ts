/**
 * OPT-3.2-L-Fix bounded checkpoint: paced P4 + pointer sample (after fix).
 */

import { spawn, execSync, type ChildProcess } from 'node:child_process'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4179
const PREVIEW_HOST = '127.0.0.1'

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

async function runBrowserCheckpoint(): Promise<unknown> {
  const { chromium } = await import('playwright')
  let preview: ChildProcess | null = null
  try {
    preview = spawn('npx', ['vite', 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT)], {
      cwd: ROOT,
      stdio: 'pipe',
      shell: true,
    })
    const base = `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`
    await waitForPreview(preview, base)
    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.goto(`${base}?benchmark&opt32l=auto`, { timeout: 25 * 60_000, waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => document.body.dataset.opt32lStatus === 'done' || document.body.dataset.opt32lStatus === 'error',
      undefined,
      { timeout: 25 * 60_000 },
    )
    const report = await page.evaluate(() => (window as unknown as { __OPT32L__?: unknown }).__OPT32L__)
    await browser.close()
    if (report && typeof report === 'object' && 'error' in report) {
      throw new Error(String((report as { error: string }).error))
    }
    return report
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

async function runPointerSample(): Promise<Record<string, unknown>> {
  const { chromium } = await import('playwright')
  let preview: ChildProcess | null = null
  const recipe = { topology: 'C' as const, blocks: 75 as const, seed: 1, geometry: 'simple' as const, wiring: 'stubs' as const }
  const steps = 40
  const stepPx = 3
  try {
    preview = spawn('npx', ['vite', 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT)], {
      cwd: ROOT,
      stdio: 'pipe',
      shell: true,
    })
    await waitForPreview(preview, `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`)
    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.goto(`http://${PREVIEW_HOST}:${PREVIEW_PORT}/?benchmark&c2e=driver`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate((r) => window.__C2E_DRIVER__!.prepareRecipe(r), recipe)
    await page.evaluate(() => {
      window.__C2E_DRIVER__!.setInstrumentation(true)
      window.__C2E_DRIVER__!.resetCounters()
    })
    const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
    if (!center) throw new Error('no block center')
    const wall0 = Date.now()
    await page.mouse.move(center.x, center.y)
    await page.mouse.down()
    for (let step = 1; step <= steps; step += 1) {
      await page.mouse.move(center.x + step * stepPx, center.y, { steps: 1 })
    }
    await page.mouse.up()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(3)
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })
    const wallMs = Date.now() - wall0
    const diag = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
    await browser.close()
    return {
      kind: 'opt32l-pointer-block-drag',
      pointerSteps: steps,
      wallClockMs: wallMs,
      perStepMs: wallMs / steps,
      c2e: diag,
    }
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

async function main(): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 10)
  const outPath = join(OUT_DIR, `d5d0opt32l-label-fix-checkpoint-${stamp}.json`)
  mkdirSync(OUT_DIR, { recursive: true })
  const git = {
    revision: execSync('git rev-parse HEAD', { cwd: REPO, encoding: 'utf8' }).trim(),
    dirty: execSync('git status --porcelain', { cwd: REPO, encoding: 'utf8' }).trim(),
  }
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' })
  const browser = await runBrowserCheckpoint()
  const pointer = await runPointerSample()
  let beforeRef: unknown = null
  try {
    beforeRef = JSON.parse(readFileSync(join(OUT_DIR, 'd5d0opt32t-pointer-p4-triage-2026-11-30.json'), 'utf8'))
  } catch {
    beforeRef = null
  }
  writeFileSync(outPath, JSON.stringify({ capturedAt: new Date().toISOString(), git, browser, pointer, beforeRef }, null, 2), 'utf8')
  console.log(`Wrote ${outPath}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})