/**
 * D5d.0-C2d.2 — production build + Playwright driver for render-pipeline attribution.
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4174
const PREVIEW_HOST = '127.0.0.1'

function gitMeta(): { revision: string; dirty: boolean } {
  try {
    const revision = execSync('git rev-parse HEAD', { cwd: REPO, encoding: 'utf8' }).trim()
    const status = execSync('git status --porcelain', { cwd: REPO, encoding: 'utf8' }).trim()
    return { revision, dirty: status.length > 0 }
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

async function main(): Promise<void> {
  const git = gitMeta()
  let preview: ChildProcess | null = null
  try {
    const { chromium } = await import('playwright')
    preview = spawn('npx', ['vite', 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT)], {
      cwd: ROOT,
      stdio: 'pipe',
      shell: true,
    })
    const base = `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`
    await waitForPreview(preview, base)

    const browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
    const totalTimeout = 90 * 60_000
    await page.goto(`${base}?benchmark&c2d2=auto`, { timeout: totalTimeout, waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => document.body.dataset.c2d2Status === 'done' || document.body.dataset.c2d2Status === 'error',
      undefined,
      { timeout: totalTimeout },
    )
    const report = (await page.evaluate(
      () => (window as unknown as { __C2D2_RESULTS__?: unknown }).__C2D2_RESULTS__,
    )) as Record<string, unknown>
    if (!report) throw new Error('No __C2D2_RESULTS__ on window')
    const merged = {
      ...report,
      gitRevision: git.revision,
      gitDirty: git.dirty,
      playwright: true,
      previewUrl: base,
      playwrightViewport: { width: 1440, height: 900 },
    }
    mkdirSync(OUT_DIR, { recursive: true })
    const stamp = new Date().toISOString().slice(0, 10)
    const jsonPath = join(OUT_DIR, `d5d0c2d2-render-pipeline-${stamp}.json`)
    writeFileSync(jsonPath, `${JSON.stringify(merged, null, 2)}\n`)
    console.log(`wrote ${jsonPath}`)
    if (typeof report.error === 'string') {
      throw new Error(report.error)
    }
    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) {
      preview.kill()
    }
  }
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})