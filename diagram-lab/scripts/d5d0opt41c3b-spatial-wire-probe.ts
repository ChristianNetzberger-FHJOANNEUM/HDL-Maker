/**
 * Spatial wire pointer probe — investigation only.
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const WIRE_HINT_PREFIX = 'LMB: Add point'

const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.DIAGRAM_LAB_ROOT ?? SCRIPT_ROOT
const REPO = join(ROOT, '..')
const OUT_DIR = join(SCRIPT_ROOT, 'benchmark-results')
const MY_TEST2 = process.env.MY_TEST2_JSON ?? 'C:\\Users\\net\\Downloads\\my-test2.json'
const PORT = Number(process.env.AUDIT_PREVIEW_PORT ?? 4172)
const BUILD_LABEL = process.env.AUDIT_BUILD_LABEL ?? 'current'
const USE_BENCH = process.env.SPATIAL_USE_BENCH !== '0'
const STAMP = new Date().toISOString().slice(0, 10)

type Sample = {
  clientX: number
  clientY: number
  fracY: number
  fracX: number
  inWorldBounds: boolean
  topIsPane: boolean
  topTag: string
  topClass: string
  stack: string[]
  world: { x: number; y: number } | null
  afterClick: {
    status: string
    hasPreview: boolean
    wireHint: boolean
  }
}

async function loadProject(page: import('playwright').Page, json: string, useBench: boolean): Promise<void> {
  if (useBench) {
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    const hasOpen = await page.evaluate(() => typeof window.__C2E_DRIVER__?.openProjectJson === 'function')
    if (hasOpen) {
      await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(4)
      })
      return
    }
  }
  await page.locator('input.file[type="file"]').first().setInputFiles({
    name: 'my-test2.json',
    mimeType: 'application/json',
    buffer: Buffer.from(json, 'utf8'),
  })
  await page.waitForFunction(
    () => document.querySelectorAll('svg.world polyline.wire').length > 0,
    undefined,
    { timeout: 60_000 },
  )
  await page.waitForTimeout(800)
}

async function waitForPreview(proc: ChildProcess): Promise<void> {
  const url = `http://127.0.0.1:${PORT}/`
  for (let i = 0; i < 120; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1200) })
      if (res.ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 400))
  }
  throw new Error('preview timeout')
}

function gitHead(): string {
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: REPO }).trim()
  } catch {
    return 'unknown'
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  const json = readFileSync(MY_TEST2, 'utf8')
  let proc: ChildProcess | null = null
  const report: Record<string, unknown> = {
    id: 'd5d0-opt41c3b-spatial-wire-probe',
    capturedAt: new Date().toISOString(),
    buildLabel: BUILD_LABEL,
    diagramLabRoot: ROOT,
    gitHead: gitHead(),
    useBenchDriver: USE_BENCH,
    port: PORT,
    pageErrors: [] as string[],
    samples: [] as Sample[],
    stageLayout: null as Record<string, unknown> | null,
    postConditions: {} as Record<string, unknown>,
  }

  try {
    const { chromium } = await import('playwright')
    proc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT)], {
      cwd: ROOT,
      shell: true,
      stdio: 'pipe',
    })
    await waitForPreview(proc)
    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    const qs = USE_BENCH ? '?benchmark&c2e=driver' : ''
    await page.goto(`http://127.0.0.1:${PORT}/${qs}`, { waitUntil: 'networkidle' })
    await loadProject(page, json, USE_BENCH)
    await page.locator('[data-tool-id="wire"]').click()
    await page.evaluate(async () => {
      if (window.__C2E_DRIVER__) await window.__C2E_DRIVER__.settle(2)
    })

    const layout = await page.evaluate(() => {
      const stage = document.querySelector('.stage') as HTMLElement | null
      const world = document.querySelector('svg.world') as SVGSVGElement | null
      const pane = document.querySelector('.vue-flow__pane') as HTMLElement | null
      const sr = stage?.getBoundingClientRect()
      const wr = world?.getBoundingClientRect()
      const pr = pane?.getBoundingClientRect()
      const csWorld = world ? getComputedStyle(world) : null
      const csPane = pane ? getComputedStyle(pane) : null
      const gapBottom = sr && wr ? sr.top + sr.height - (wr.top + wr.height) : null
      const gapTop = sr && wr ? wr.top - sr.top : null
      return {
        stage: sr ? { w: sr.width, h: sr.height, top: sr.top, left: sr.left } : null,
        world: wr ? { w: wr.width, h: wr.height, top: wr.top, left: wr.left } : null,
        pane: pr ? { w: pr.width, h: pr.height, top: pr.top, left: pr.left } : null,
        gapBottomPx: gapBottom,
        gapTopPx: gapTop,
        worldPointerEvents: csWorld?.pointerEvents ?? null,
        worldDrawing: world?.classList.contains('drawing') ?? false,
        panePointerEvents: csPane?.pointerEvents ?? null,
        tool: document.querySelector('.stage')?.getAttribute('data-tool'),
      }
    })
    report.stageLayout = layout

    const stageBox = await page.locator('.stage').boundingBox()
    if (!stageBox) throw new Error('no stage box')

    const samples: Sample[] = []
    const cols = [0.15, 0.35, 0.5, 0.65, 0.85]
    const rows = [0.12, 0.28, 0.44, 0.6, 0.76, 0.88]

    for (const fy of rows) {
      for (const fx of cols) {
        const clientX = stageBox.x + stageBox.width * fx
        const clientY = stageBox.y + stageBox.height * fy
        await page.keyboard.press('Escape')
        await page.locator('[data-tool-id="wire"]').click()
        await page.evaluate(async () => {
          if (window.__C2E_DRIVER__) await window.__C2E_DRIVER__.settle(1)
        })
        const probe = await page.evaluate(
          ({ cx, cy }) => {
            const world = document.querySelector('svg.world') as SVGSVGElement | null
            const wr = world?.getBoundingClientRect()
            const inWorldBounds = wr ? cx >= wr.left && cx <= wr.right && cy >= wr.top && cy <= wr.bottom : false
            const stack = document.elementsFromPoint(cx, cy).slice(0, 8).map((el) => {
              const e = el as HTMLElement
              const tag = e.tagName?.toLowerCase() ?? '?'
              const cls = typeof e.className === 'string' ? e.className.split(/\s+/).slice(0, 4).join('.') : ''
              return `${tag}${cls ? `.${cls}` : ''}`
            })
            const top = document.elementFromPoint(cx, cy) as HTMLElement | null
            const topIsPane = Boolean(top?.classList?.contains('vue-flow__pane'))
            return {
              topTag: top?.tagName ?? '?',
              topClass: top?.className?.toString?.() ?? '',
              stack,
              inWorldBounds,
              topIsPane,
            }
          },
          { cx: clientX, cy: clientY },
        )
        await page.mouse.click(clientX, clientY)
        await page.evaluate(async () => {
          if (window.__C2E_DRIVER__) await window.__C2E_DRIVER__.settle(1)
        })
        const after = await page.evaluate((hintPrefix) => {
          const status = document.querySelector('.status')?.textContent ?? ''
          const hasPreview = Boolean(document.querySelector('svg.world polyline.preview'))
          const wireHint = status.startsWith(hintPrefix)
          return { status: status.slice(0, 100), hasPreview, wireHint }
        }, WIRE_HINT_PREFIX)
        samples.push({
          clientX,
          clientY,
          fracX: fx,
          fracY: fy,
          inWorldBounds: probe.inWorldBounds,
          topIsPane: probe.topIsPane,
          topTag: probe.topTag,
          topClass: probe.topClass.slice(0, 120),
          stack: probe.stack,
          world: null,
          afterClick: after,
        })
      }
    }

    // Fit + one low sample
    report.postConditions.fitViewport = 'not-exposed-on-driver'

    report.samples = samples
    report.pageErrors = errors
    report.summary = {
      total: samples.length,
      gapBottomPx: (layout as { gapBottomPx?: number })?.gapBottomPx ?? null,
      pointsOutsideWorld: samples.filter((s) => !s.inWorldBounds).length,
      paneTopHits: samples.filter((s) => s.topIsPane).length,
      wirePreviewCount: samples.filter((s) => s.afterClick.hasPreview).length,
      wireHintCount: samples.filter((s) => s.afterClick.wireHint).length,
      paneSamplesWireHint: samples.filter((s) => s.topIsPane && s.afterClick.wireHint).length,
      byRow: rows.map((fy) => ({
        fracY: fy,
        outsideWorld: samples.filter((s) => s.fracY === fy && !s.inWorldBounds).length,
        paneTop: samples.filter((s) => s.fracY === fy && s.topIsPane).length,
        preview: samples.filter((s) => s.fracY === fy && s.afterClick.hasPreview).length,
        n: samples.filter((s) => s.fracY === fy).length,
      })),
      dominantTopTags: samples.reduce<Record<string, number>>((acc, s) => {
        acc[s.topTag] = (acc[s.topTag] ?? 0) + 1
        return acc
      }, {}),
    }
    await browser.close()
  } finally {
    if (proc && proc.exitCode === null) proc.kill()
  }

  const out = join(OUT_DIR, `d5d0opt41c3b-spatial-wire-probe-${BUILD_LABEL}-${STAMP}.json`)
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`wrote ${out}`)
  console.log(JSON.stringify(report.summary, null, 2))
}

void main().catch((e) => {
  console.error(e)
  process.exit(1)
})