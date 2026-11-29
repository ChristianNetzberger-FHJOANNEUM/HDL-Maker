/**
 * D5d.0-C2d.3 — Node P1/P3 matrix + production browser editing attribution.
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { cpus } from 'node:os'
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { runC2d3NodeBenchmark } from '../src/bench/c2d3NodeRunner'
import type { NodeBenchEnvironment } from '../src/bench/nodeRunner'
import { C2D3_EDITING_ATTRIBUTION_ID } from '../src/bench/definitions'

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

function captureNodeEnvironment(): NodeBenchEnvironment {
  const git = gitMeta()
  const cpu = cpus()[0]
  return {
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    cpuModel: cpu?.model ?? 'unknown',
    cpuCount: cpus().length,
    gitRevision: git.revision,
    gitDirty: git.dirty,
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
  const env = captureNodeEnvironment()

  const nodePrimary = runC2d3NodeBenchmark(env, { profileId: 'c2d3-editing-node-primary' })
  const nodeDiagnostic = runC2d3NodeBenchmark(env, { profileId: 'c2d3-editing-node-diagnostic' })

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
    const totalTimeout = 120 * 60_000
    await page.goto(`${base}?benchmark&c2d3=auto`, { timeout: totalTimeout, waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => document.body.dataset.c2d3Status === 'done' || document.body.dataset.c2d3Status === 'error',
      undefined,
      { timeout: totalTimeout },
    )
    const browserReport = (await page.evaluate(
      () => (window as unknown as { __C2D3_RESULTS__?: unknown }).__C2D3_RESULTS__,
    )) as Record<string, unknown>
    if (!browserReport) throw new Error('No __C2D3_RESULTS__ on window')
    if (typeof browserReport.error === 'string') throw new Error(browserReport.error)
    await browser.close()

    const stamp = new Date().toISOString().slice(0, 10)
    const merged = {
      benchmarkDefinitionId: C2D3_EDITING_ATTRIBUTION_ID,
      capturedAt: new Date().toISOString(),
      gitRevision: git.revision,
      gitDirty: git.dirty,
      parentCheckpoint: 'a9e455ad94480d17ba632d5011f5ccc82e4883f6',
      nodePrimary,
      nodeDiagnostic,
      browser: browserReport,
      playwright: true,
      previewUrl: base,
      playwrightViewport: { width: 1440, height: 900 },
    }
    mkdirSync(OUT_DIR, { recursive: true })
    const jsonPath = join(OUT_DIR, `d5d0c2d3-editing-${stamp}.json`)
    writeFileSync(jsonPath, `${JSON.stringify(merged, null, 2)}\n`)
    console.log(`wrote ${jsonPath}`)
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})