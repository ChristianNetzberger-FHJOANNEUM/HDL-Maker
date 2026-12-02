/**
 * OPT-4.1c.3-B-S — cross-operation stability audit (investigation only).
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const ROOT = process.env.DIAGRAM_LAB_ROOT
  ? process.env.DIAGRAM_LAB_ROOT.replace(/\\/g, '/').replace(/\/$/, '')
  : join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(ROOT, '..')
const OUT_DIR = join(ROOT, 'benchmark-results')
const MY_TEST2 = process.env.MY_TEST2_JSON ?? 'C:\\Users\\net\\Downloads\\my-test2.json'
const FIVE_BLOCK = join(ROOT, 'fixtures/reference/my-test1-junction-waypoint-5block.json')
const PREVIEW_PORT = Number(process.env.AUDIT_PREVIEW_PORT ?? 4176)
const PREVIEW_HOST = '127.0.0.1'
const STAMP = new Date().toISOString().slice(0, 10)

type CaseResult = {
  id: string
  ok: boolean
  note?: string
  segmentsBefore: number
  segmentsAfter: number
  segmentDelta: number
  statusAfter: string
  wirePaths: number
  wirePreviewVisible: boolean
  scopedPresentation?: boolean
  consoleErrors: string[]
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
  throw new Error('preview not ready')
}

function gitHead(): string {
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: REPO }).trim()
  } catch {
    return 'unknown'
  }
}

async function runWireCase(
  page: import('playwright').Page,
  id: string,
  preamble: () => Promise<void>,
): Promise<CaseResult> {
  const consoleErrors: string[] = []
  const handler = (err: Error) => consoleErrors.push(String(err))
  page.on('pageerror', handler)
  await page.evaluate(() => {
    window.__C2E_DRIVER__!.resetCounters()
  })
  await preamble()
  const segmentsBefore = await page.evaluate(() => {
    const digest = JSON.parse(window.__C2E_DRIVER__!.geometryDigest())
    return Object.keys(digest.segmentPoints ?? {}).length
  })
  const scopedBeforeWire = await page.evaluate(() => window.__C2E_DRIVER__!.scopedPresentationActive())
  await wireTwoBlocksPreamble(page, '')
  const after = await page.evaluate(() => ({
    segments: Object.keys(JSON.parse(window.__C2E_DRIVER__!.geometryDigest()).segmentPoints ?? {}).length,
    status: document.querySelector('.status')?.textContent ?? '',
    wirePaths: document.querySelectorAll('svg .wires path, svg .wires line, .wires path, .wires line').length,
    wirePreview: Boolean(document.querySelector('polyline.preview')),
    scoped: window.__C2E_DRIVER__!.scopedPresentationActive(),
  }))
  const segmentDelta = after.segments - segmentsBefore
  const wireToolHint = 'LMB: Add point'
  const draftStarted = !after.status.startsWith(wireToolHint) || after.wirePreview
  const ok = segmentDelta >= 1 && draftStarted && consoleErrors.length === 0
  page.off('pageerror', handler)
  return {
    id,
    ok,
    note: `scopedBeforeWire=${scopedBeforeWire}`,
    segmentsBefore,
    segmentsAfter: after.segments,
    segmentDelta,
    statusAfter: after.status.slice(0, 120),
    wirePaths: after.wirePaths,
    wirePreviewVisible: after.wirePreview,
    scopedPresentation: after.scoped,
    consoleErrors,
  }
}

async function openJsonIfNeeded(page: import('playwright').Page, json: string): Promise<void> {
  if (!json) return
  await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.settle(3)
  })
}

async function wireTwoBlocksPreamble(page: import('playwright').Page, json: string): Promise<void> {
  await openJsonIfNeeded(page, json)
  await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
  const wireBtn = page.locator('[data-tool-id="wire"]')
  await wireBtn.click()
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.settle(2)
  })
  const anchors = await page.evaluate(() => {
    const digest = JSON.parse(window.__C2E_DRIVER__!.geometryDigest())
    const ids = Object.keys(digest.blockPositions ?? {})
    if (ids.length < 2) return null
    const aId = ids[0]!
    const bId = ids[1]!
    const a = digest.blockPositions[aId]!
    const b = digest.blockPositions[bId]!
    const elA = document.querySelector(`[data-id="${aId}"]`) as HTMLElement | null
    const elB = document.querySelector(`[data-id="${bId}"]`) as HTMLElement | null
    const wa = elA?.offsetWidth ?? 60
    const ha = elA?.offsetHeight ?? 70
    const hb = elB?.offsetHeight ?? 70
    return {
      from: { x: a.x + wa, y: a.y + ha * 0.5 },
      to: { x: b.x, y: b.y + hb * 0.5 },
    }
  })
  if (!anchors) throw new Error('need 2 blocks')
  const c1 = await page.evaluate(({ x, y }) => window.__C2E_DRIVER__!.worldToClient(x, y), anchors.from)
  const c2 = await page.evaluate(({ x, y }) => window.__C2E_DRIVER__!.worldToClient(x, y), anchors.to)
  const mid = await page.evaluate(({ x, y }) => window.__C2E_DRIVER__!.worldToClient(x, y), {
    x: (anchors.from.x + anchors.to.x) / 2,
    y: anchors.from.y + 40,
  })
  if (!c1 || !c2 || !mid) throw new Error('worldToClient failed')
  const stage = page.locator('.stage')
  await stage.dispatchEvent('pointerdown', { clientX: c1.x, clientY: c1.y, button: 0, buttons: 1, pointerId: 11, isPrimary: true })
  await page.evaluate(async () => window.__C2E_DRIVER__!.settle(1))
  await stage.dispatchEvent('pointerdown', { clientX: mid.x, clientY: mid.y, button: 0, buttons: 1, pointerId: 12, isPrimary: true })
  await page.evaluate(async () => window.__C2E_DRIVER__!.settle(1))
  await stage.dispatchEvent('pointerdown', { clientX: c2.x, clientY: c2.y, button: 0, buttons: 1, pointerId: 13, isPrimary: true })
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.settle(3)
  })
}

async function dragThenWire(page: import('playwright').Page, json: string): Promise<void> {
  await openJsonIfNeeded(page, json)
  await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
  const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
  if (!center) throw new Error('no block center')
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 30, center.y + 20, { steps: 4 })
  await page.mouse.up()
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.settle(4)
    await window.__C2E_DRIVER__!.waitGestureIdle(3000)
  })
  await wireTwoBlocksPreamble(page, '')
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  const myTest2 = readFileSync(MY_TEST2, 'utf8')
  const fiveBlock = readFileSync(FIVE_BLOCK, 'utf8')

  let preview: ChildProcess | null = null
  const report: Record<string, unknown> = {
    id: 'd5d0-opt41c3b-stability-audit',
    capturedAt: new Date().toISOString(),
    gitHead: gitHead(),
    myTest2Path: MY_TEST2,
    buildLabel: process.env.AUDIT_BUILD_LABEL ?? 'current-working-tree',
    cases: [] as CaseResult[],
    globalConsoleErrors: [] as string[],
  }

  try {
    const { chromium } = await import('playwright')
    preview = spawn('npx', ['vite', 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT)], {
      cwd: ROOT,
      shell: true,
      stdio: 'pipe',
    })
    const base = `http://${PREVIEW_HOST}:${PREVIEW_PORT}/?benchmark&c2e=driver`
    await waitForPreview(preview, `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`)
    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const globalErrors: string[] = []
    page.on('pageerror', (e) => globalErrors.push(String(e)))
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })

    const cases: Array<{ id: string; run: () => Promise<void> }> = [
      {
        id: 'T2-fresh-load-my-test2-wire',
        run: async () => {
          await openJsonIfNeeded(page, myTest2)
        },
      },
      {
        id: 'T3-minimal-recipe-wire',
        run: async () => {
          await page.evaluate(async () => {
            await window.__C2E_DRIVER__!.prepareRecipe({
              topology: 'C',
              blocks: 10,
              seed: 99,
              geometry: 'simple',
              wiring: 'stubs',
            })
          })
          await page.evaluate(async () => window.__C2E_DRIVER__!.settle(2))
        },
      },
      {
        id: 'block-drag-then-wire-my-test2',
        run: async () => {
          await openJsonIfNeeded(page, myTest2)
          await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
          const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
          if (!center) throw new Error('no node center')
          await page.mouse.move(center.x, center.y)
          await page.mouse.down()
          await page.mouse.move(center.x + 35, center.y + 25, { steps: 5 })
          await page.mouse.up()
          await page.evaluate(async () => {
            await window.__C2E_DRIVER__!.settle(4)
            await window.__C2E_DRIVER__!.waitGestureIdle(3000)
          })
        },
      },
      {
        id: 'five-block-fresh-wire',
        run: async () => {
          await openJsonIfNeeded(page, fiveBlock)
        },
      },
      {
        id: 'five-block-drag-then-wire',
        run: async () => {
          await openJsonIfNeeded(page, fiveBlock)
          await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
          const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeCenter(0))
          if (!center) throw new Error('no node center')
          await page.mouse.move(center.x, center.y)
          await page.mouse.down()
          await page.mouse.move(center.x + 30, center.y + 20, { steps: 4 })
          await page.mouse.up()
          await page.evaluate(async () => {
            await window.__C2E_DRIVER__!.settle(4)
            await window.__C2E_DRIVER__!.waitGestureIdle(3000)
          })
        },
      },
    ]

    for (const c of cases) {
      try {
        const result = await runWireCase(page, c.id, c.run)
        report.cases.push(result)
      } catch (error) {
        report.cases.push({
          id: c.id,
          ok: false,
          note: error instanceof Error ? error.message : String(error),
          segmentsBefore: -1,
          segmentsAfter: -1,
          consoleErrors: [],
        })
      }
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    }

    report.globalConsoleErrors = globalErrors
    await browser.close()
  } finally {
    if (preview && preview.exitCode === null) preview.kill()
  }

  const out = join(OUT_DIR, `d5d0opt41c3b-stability-audit-${STAMP}.json`)
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`wrote ${out}`)
  console.log(JSON.stringify(report.cases, null, 2))
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})