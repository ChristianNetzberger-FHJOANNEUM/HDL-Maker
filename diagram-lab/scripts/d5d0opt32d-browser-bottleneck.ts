/**
 * OPT-3.2-D driver: bounded P4 checkpoint (OPT-3.2 incremental vs OPT-3.1 full build) + pointer sample.
 */

import { spawn, execSync, type ChildProcess } from 'node:child_process'
import { writeFileSync, mkdirSync, readFileSync, copyFileSync, existsSync, renameSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const GEOMETRY = join(ROOT, 'src/core/geometry.ts')
const SELFCHECK = join(ROOT, 'src/core/selfcheck.ts')
const OPT32_TEST = join(ROOT, 'src/core/opt32Selfcheck.ts')
const GEOMETRY_BACKUP = join(OUT_DIR, '.opt32d-geometry-working.ts')
const SELFCHECK_BACKUP = join(OUT_DIR, '.opt32d-selfcheck-working.ts')
const OPT32_TEST_HIDDEN = join(OUT_DIR, '.opt32d-opt32selfcheck-hidden.ts')
const PREVIEW_PORT = 4177
const PREVIEW_HOST = '127.0.0.1'
const OPT31_COMMIT = '35327f3'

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

function gitMeta(): { revision: string; dirty: boolean } {
  try {
    const revision = execSync('git rev-parse HEAD', { cwd: REPO, encoding: 'utf8' }).trim()
    const status = execSync('git status --porcelain', { cwd: REPO, encoding: 'utf8' }).trim()
    return { revision, dirty: status.length > 0 }
  } catch {
    return { revision: 'unknown', dirty: false }
  }
}

async function runAutobench(geometryMode: 'incremental' | 'full'): Promise<unknown> {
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
    await page.goto(`${base}?benchmark&opt32d=auto&geometryMode=${geometryMode}`, {
      timeout: 25 * 60_000,
      waitUntil: 'domcontentloaded',
    })
    await page.waitForFunction(
      () => document.body.dataset.opt32dStatus === 'done' || document.body.dataset.opt32dStatus === 'error',
      undefined,
      { timeout: 25 * 60_000 },
    )
    const report = await page.evaluate(() => (window as unknown as { __OPT32D__?: unknown }).__OPT32D__)
    await browser.close()
    if (report && typeof report === 'object' && 'error' in report) {
      throw new Error(String((report as { error: string }).error))
    }
    return report
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

async function runPointerBlockDrag(): Promise<Record<string, unknown>> {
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
    await page.evaluate(() => {
      ;(window as unknown as { __OPT32D_PTR__?: { moves: number } }).__OPT32D_PTR__ = { moves: 0 }
      window.addEventListener('pointermove', () => {
        const o = (window as unknown as { __OPT32D_PTR__?: { moves: number } }).__OPT32D_PTR__
        if (o) o.moves += 1
      }, true)
    })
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
      await window.__C2E_DRIVER__!.settle(5)
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })
    const wallMs = Date.now() - wall0
    const diag = await page.evaluate(() => window.__C2E_DRIVER__!.readAsyncDiagnostics())
  const domMoves = await page.evaluate(() => {
      const o = (window as unknown as { __OPT32D_PTR__?: { moves: number } }).__OPT32D_PTR__
      return o?.moves ?? null
    })
    await browser.close()
    return {
      kind: 'opt32d-pointer-block-drag',
      recipe: 'C/75',
      pointerSteps: steps,
      stepPx,
      wallClockMs: wallMs,
      perStepMs: wallMs / steps,
      domPointerMoves: domMoves,
      c2e: diag,
      limitations: ['Headless pointer; not representative of all GPUs', 'Small sample n=1'],
    }
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

async function main(): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 10)
  const outPath = join(OUT_DIR, `d5d0opt32d-browser-bottleneck-${stamp}.json`)
  mkdirSync(OUT_DIR, { recursive: true })
  const git = gitMeta()
  copyFileSync(GEOMETRY, GEOMETRY_BACKUP)
  copyFileSync(SELFCHECK, SELFCHECK_BACKUP)
  const incrementalGeometry = readFileSync(GEOMETRY, 'utf8')
  const incrementalSelfcheck = readFileSync(SELFCHECK, 'utf8')
  let opt31Report: unknown = null
  let opt32Report: unknown = null
  const restoreSources = (): void => {
    writeFileSync(GEOMETRY, incrementalGeometry, 'utf8')
    writeFileSync(SELFCHECK, incrementalSelfcheck, 'utf8')
    if (existsSync(OPT32_TEST_HIDDEN) && !existsSync(OPT32_TEST)) {
      renameSync(OPT32_TEST_HIDDEN, OPT32_TEST)
    }
  }
  try {
    const opt31Geometry = execSync(`git show ${OPT31_COMMIT}:diagram-lab/src/core/geometry.ts`, {
      cwd: REPO,
      encoding: 'utf8',
    })
    const opt31Selfcheck = execSync(`git show ${OPT31_COMMIT}:diagram-lab/src/core/selfcheck.ts`, {
      cwd: REPO,
      encoding: 'utf8',
    })
    writeFileSync(GEOMETRY, opt31Geometry, 'utf8')
    writeFileSync(SELFCHECK, opt31Selfcheck, 'utf8')
    if (existsSync(OPT32_TEST)) {
      if (existsSync(OPT32_TEST_HIDDEN)) writeFileSync(OPT32_TEST_HIDDEN, readFileSync(OPT32_TEST))
      else renameSync(OPT32_TEST, OPT32_TEST_HIDDEN)
    }
    execSync('npm run build', { cwd: ROOT, stdio: 'inherit' })
    opt31Report = await runAutobench('full')
    restoreSources()
    execSync('npm run build', { cwd: ROOT, stdio: 'inherit' })
    opt32Report = await runAutobench('incremental')
  } catch (e) {
    restoreSources()
    throw e
  }
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' })
  let pointer: Record<string, unknown> | null = null
  try {
    pointer = await runPointerBlockDrag()
  } catch (error) {
    pointer = { error: error instanceof Error ? error.message : String(error) }
  }
  const nodeNote = {
    c75_60_gesture_incremental_ms: 464,
    c75_60_gesture_full_test_ms: 652,
    source: 'OPT-3.2 compact Node probe (same process)',
  }
  const merged = {
    package: 'OPT-3.2-D',
    capturedAt: new Date().toISOString(),
    git: { ...git, opt31BaselineCommit: OPT31_COMMIT },
    browserPrimary: { opt31_full_refresh_build: opt31Report, opt32_incremental_build: opt32Report },
    pointerDiagnostic: pointer,
    nodeReference: nodeNote,
    workingTree: execSync('git status --short', { cwd: REPO, encoding: 'utf8' }).trim(),
  }
  writeFileSync(outPath, `${JSON.stringify(merged, null, 2)}\n`)
  console.log(`wrote ${outPath}`)
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})