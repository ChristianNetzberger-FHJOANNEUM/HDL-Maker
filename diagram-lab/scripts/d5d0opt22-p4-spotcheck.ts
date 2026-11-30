/**
 * OPT-2.2 bounded browser P4 spot-check driver.
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4175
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

async function main(): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 10)
  const outPath = join(OUT_DIR, `d5d0opt22-p4-spotcheck-${stamp}.json`)
  let preview: ChildProcess | null = null
  try {
    execSync('npm run build', { cwd: ROOT, stdio: 'inherit' })
    const { chromium } = await import('playwright')
    preview = spawn('npx', ['vite', 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT)], {
      cwd: ROOT,
      stdio: 'pipe',
      shell: true,
    })
    const base = `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`
    await waitForPreview(preview, base)
    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.goto(`${base}?benchmark&opt22spot=auto`, { timeout: 20 * 60_000, waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => document.body.dataset.opt22SpotStatus === 'done' || document.body.dataset.opt22SpotStatus === 'error',
      undefined,
      { timeout: 20 * 60_000 },
    )
    const report = await page.evaluate(() => (window as unknown as { __OPT22_SPOT__?: unknown }).__OPT22_SPOT__)
    if (!report) throw new Error('No __OPT22_SPOT__')
    if (typeof report === 'object' && report !== null && 'error' in report) {
      throw new Error(String((report as { error: string }).error))
    }
    mkdirSync(OUT_DIR, { recursive: true })
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`)
    console.log(`wrote ${outPath}`)
    await browser.close()
  } catch (error) {
    const partial = { stage: 'failed', error: error instanceof Error ? error.message : String(error), capturedAt: new Date().toISOString() }
    mkdirSync(OUT_DIR, { recursive: true })
    writeFileSync(outPath, `${JSON.stringify(partial, null, 2)}\n`)
    console.error(error)
    process.exit(1)
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

void main()