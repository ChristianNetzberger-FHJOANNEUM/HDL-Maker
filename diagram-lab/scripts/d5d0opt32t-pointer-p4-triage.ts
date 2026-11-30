/**
 * OPT-3.2-T driver: in-browser P4/product-sim phases + bounded pointer drag with callsite counters.
 */

import { spawn, execSync, type ChildProcess } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4178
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

function gitMeta(): { revision: string; dirty: string } {
  try {
    const revision = execSync('git rev-parse HEAD', { cwd: REPO, encoding: 'utf8' }).trim()
    const dirty = execSync('git status --porcelain', { cwd: REPO, encoding: 'utf8' }).trim()
    return { revision, dirty }
  } catch {
    return { revision: 'unknown', dirty: '' }
  }
}

async function runBrowserTriage(): Promise<unknown> {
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
    await page.goto(`${base}?benchmark&opt32t=auto`, { timeout: 20 * 60_000, waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => document.body.dataset.opt32tStatus === 'done' || document.body.dataset.opt32tStatus === 'error',
      undefined,
      { timeout: 20 * 60_000 },
    )
    const report = await page.evaluate(() => (window as unknown as { __OPT32T__?: unknown }).__OPT32T__)
    await browser.close()
    if (report && typeof report === 'object' && 'error' in report) {
      throw new Error(String((report as { error: string }).error))
    }
    return report
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

type PointerPhase = {
  pointerSteps: number
  includeSettle: boolean
  diag: Record<string, unknown>
}

async function runPointerPhases(stepCounts: number[]): Promise<PointerPhase[]> {
  const { chromium } = await import('playwright')
  let preview: ChildProcess | null = null
  const recipe = { topology: 'C' as const, blocks: 75 as const, seed: 1, geometry: 'simple' as const, wiring: 'stubs' as const }
  const stepPx = 3
  const out: PointerPhase[] = []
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

    for (const steps of stepCounts) {
      await page.evaluate(() => window.__C2E_DRIVER__!.resetWorkspace())
      await page.evaluate((r) => window.__C2E_DRIVER__!.prepareRecipe(r), recipe)
      await page.evaluate(() => {
        window.__C2E_DRIVER__!.setInstrumentation(true)
        window.__C2E_DRIVER__!.resetCounters()
        window.__C2E_DRIVER__!.mark('pointer-phase-start')
      })
      const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
      if (!center) throw new Error('no block center')
      await page.mouse.move(center.x, center.y)
      await page.mouse.down()
      for (let step = 1; step <= steps; step += 1) {
        await page.mouse.move(center.x + step * stepPx, center.y, { steps: 1 })
      }
      await page.mouse.up()
      const dragOnly = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(3)
        await window.__C2E_DRIVER__!.waitGestureIdle(4000)
      })
      const afterSettle = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
      out.push({
        pointerSteps: steps,
        includeSettle: false,
        diag: dragOnly as Record<string, unknown>,
      })
      out.push({
        pointerSteps: steps,
        includeSettle: true,
        diag: afterSettle as Record<string, unknown>,
      })
    }
    await browser.close()
    return out
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

async function main(): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 10)
  const outPath = join(OUT_DIR, `d5d0opt32t-pointer-p4-triage-${stamp}.json`)
  mkdirSync(OUT_DIR, { recursive: true })
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' })
  const git = gitMeta()
  const browserTriage = await runBrowserTriage()
  const pointerPhases = await runPointerPhases([1, 5])
  const merged = {
    capturedAt: new Date().toISOString(),
    git,
    browserTriage,
    pointerPhases,
    opt32dCrossRef: 'docs/d5d0-opt3-2d-browser-bottleneck-attribution.md',
  }
  writeFileSync(outPath, JSON.stringify(merged, null, 2), 'utf8')
  console.log(`Wrote ${outPath}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})