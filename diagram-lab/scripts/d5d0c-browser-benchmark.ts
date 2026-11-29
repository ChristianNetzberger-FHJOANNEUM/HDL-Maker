/**
 * D5d.0-C Package 2 — production build + Playwright driver.
 * Requires: npm run build, playwright chromium (npx playwright install chromium once).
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
    await new Promise((r) => setTimeout(r, 400))
  }
  throw new Error('preview server did not become ready')
}

function writeMarkdownReport(jsonPath: string, report: Record<string, unknown>): void {
  const recipes = (report.recipes ?? []) as Array<{
    recipeId: string
    load: { generateMs: number; installMs: number; mountSettleMs: number; segmentCount: number }
    dragPreview: { previewWallMs: { median: number; p95: number } }
    dragCommit: { previewWallMs: { median: number }; commitMs: { median: number; p95: number } }
    undoRedo: { undoMedianMs: number; redoMedianMs: number }
    errors: string[]
  }>
  const lines = [
    '# D5d.0-C Package 2 — Browser benchmark (initial)',
    '',
    `**Definition:** \`d5d0c-pkg2-browser-v1\` | **Build:** production | **Git:** \`${String(report.gitRevision ?? '')}\``,
    '',
    '| Recipe | gen ms | install ms | settle ms | segs | preview wall med | commit med | undo med |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ]
  for (const row of recipes) {
    lines.push(
      `| ${row.recipeId} | ${row.load.generateMs.toFixed(1)} | ${row.load.installMs.toFixed(1)} | ${row.load.mountSettleMs.toFixed(1)} | ${row.load.segmentCount} | ${row.dragPreview.previewWallMs.median.toFixed(1)} | ${row.dragCommit.commitMs.median.toFixed(1)} | ${row.undoRedo.undoMedianMs.toFixed(1)} |`,
    )
  }
  lines.push('', '## Limitations', '')
  for (const note of (report.limitations as string[]) ?? []) lines.push(`- ${note}`)
  lines.push('', '## Preliminary observations', '')
  for (const note of (report.preliminaryObservations as string[]) ?? []) lines.push(`- ${note}`)
  lines.push('', `JSON: \`${jsonPath.replace(/\\/g, '/')}\``)
  writeFileSync(join(REPO, 'docs', 'd5d0c-pkg2-browser-benchmark-report.md'), `${lines.join('\n')}\n`)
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
    const totalTimeout = 45 * 60_000
    await page.goto(`${base}?d5d0c=auto`, { timeout: totalTimeout, waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => document.body.dataset.d5d0cStatus === 'done' || document.body.dataset.d5d0cStatus === 'error',
      undefined,
      { timeout: totalTimeout },
    )
    const report = (await page.evaluate(() => (window as unknown as { __D5D0C_RESULTS__?: unknown }).__D5D0C_RESULTS__)) as Record<
      string,
      unknown
    >
    if (!report) throw new Error('No __D5D0C_RESULTS__ on window')
    const merged = {
      ...report,
      gitRevision: git.revision,
      gitDirty: git.dirty,
      playwright: true,
      previewUrl: base,
    }
    mkdirSync(OUT_DIR, { recursive: true })
    const stamp = new Date().toISOString().slice(0, 10)
    const jsonPath = join(OUT_DIR, `d5d0c-pkg2-browser-${stamp}.json`)
    writeFileSync(jsonPath, `${JSON.stringify(merged, null, 2)}\n`)
    writeMarkdownReport(jsonPath, merged)
    console.log(`wrote ${jsonPath}`)
    console.log(`wrote ${join(REPO, 'docs', 'd5d0c-pkg2-browser-benchmark-report.md')}`)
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

main().catch((error) => {
  console.error(error)
  process.exit(1)
})