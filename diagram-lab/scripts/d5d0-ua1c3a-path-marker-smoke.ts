/**
 * UA1c.3a — path markers: user draw/select workflow + stage/export checks (Gate 20).
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { createProject } from '../src/core/component'
import { emptyDocument } from '../src/core/edit'
import { serializeProject, h1aAcceptanceProject } from '../src/core/project'
import { exportSheetSvg } from '../src/export/sheetSvgExport'
import type { DiagramDocument } from '../src/core/document'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)

async function waitForPreview(proc: ChildProcess): Promise<void> {
  const url = `http://127.0.0.1:${PORT}/`
  for (let i = 0; i < 80; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1200) })).ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview timeout')
}

async function settle(page: import('playwright').Page, frames = 2): Promise<void> {
  await page.evaluate(async (n) => {
    await window.__C2E_DRIVER__!.settle(n)
  }, frames)
}

async function clickStage(
  page: import('playwright').Page,
  stage: import('playwright').Locator,
  rx: number,
  ry: number,
): Promise<void> {
  await stage.click({ position: { x: rx, y: ry }, force: true })
  await settle(page, 1)
}

/** Select tool + stage click at path centroid (world → client), same pattern as UA1b smoke. */
async function selectGraphicPathByIndex(page: import('playwright').Page, pathIndex: number): Promise<string> {
  const info = await page.evaluate((idx) => {
    const d = window.__C2E_DRIVER__!
    const path = d.getDoc().graphicPaths[idx]
    if (!path || path.points.length < 2) return null
    const p0 = path.points[0]!
    const p1 = path.points[1]!
    const wx = path.x + (p0.x + p1.x) / 2
    const wy = path.y + (p0.y + p1.y) / 2
    const client = d.worldToClient(wx, wy)
    if (!client) return null
    return { pathId: path.id, closed: path.closed, client }
  }, pathIndex)
  if (!info) throw new Error(`path index ${pathIndex} missing`)
  await page.locator('[data-tool-id="select"]').click()
  await settle(page, 1)
  await page.mouse.click(info.client.x, info.client.y)
  await settle(page, 2)
  return info.pathId
}

async function assertMarkerInspectorForOpenPath(
  page: import('playwright').Page,
  label: string,
  issues: string[],
): Promise<void> {
  const markers = page.locator('[data-path-markers]')
  if ((await markers.count()) !== 1) {
    issues.push(`${label}: [data-path-markers] not visible`)
    return
  }
  if ((await page.locator('[data-path-marker-start-shape]').count()) !== 1) {
    issues.push(`${label}: start shape control missing`)
  }
  if ((await page.locator('[data-path-marker-end-shape]').count()) !== 1) {
    issues.push(`${label}: end shape control missing`)
  }
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const { chromium } = await import('playwright')
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })

    await page.evaluate(
      (j) => window.__C2E_DRIVER__!.openProjectJson(j),
      serializeProject(createProject('marker smoke', emptyDocument())),
    )
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 3)

    const stage = page.locator('.stage')

    // —— Line: draw tool → select → marker controls (no pre-seeded markers) ——
    await page.locator('[data-tool-id="graphic"]').click()
    await page.getByRole('button', { name: 'Line', exact: true }).click()
    await clickStage(page, stage, 120, 160)
    await clickStage(page, stage, 360, 220)
    await settle(page, 2)
    const lineCount = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
    if (lineCount < 1) issues.push('line draw: expected at least 1 graphic path')

    const lineId = await selectGraphicPathByIndex(page, 0)
    if ((await page.locator('[data-graphic-path-appearance]').count()) !== 1) {
      issues.push('fresh line: appearance panel not visible after stage click selection')
    }
    await assertMarkerInspectorForOpenPath(page, 'fresh line', issues)

    await page.locator('[data-path-marker-start-shape]').selectOption('circle')
    await page.locator('[data-path-marker-end-shape]').selectOption('arrowFilled')
    await settle(page, 2)

    const linePoly = page.locator(`polyline.graphic-path[data-graphic-path-id="${lineId}"]`)
    const msLine = await linePoly.getAttribute('marker-start')
    const meLine = await linePoly.getAttribute('marker-end')
    if (!msLine?.startsWith('url(#dl-pm-')) issues.push(`line: stage marker-start missing after inspector: ${msLine}`)
    if (!meLine?.startsWith('url(#dl-pm-')) issues.push(`line: stage marker-end missing after inspector: ${meLine}`)

    const lineStyle = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((g) => g.id === id)
      return p?.style
    }, lineId)
    if (lineStyle?.markerStart?.shape !== 'circle') issues.push('line: model markerStart not circle')
    if (lineStyle?.markerEnd?.shape !== 'arrowFilled') issues.push('line: model markerEnd not arrowFilled')

    // —— Polyline: same workflow ——
    await page.locator('[data-tool-id="graphic"]').click()
    await page.getByRole('button', { name: 'Poly', exact: true }).click()
    const polyPts: Array<[number, number]> = [
      [140, 320],
      [260, 300],
      [340, 380],
      [220, 420],
    ]
    for (const [x, y] of polyPts) await clickStage(page, stage, x, y)
    await page.keyboard.press('Enter')
    await settle(page, 2)
    const pathCount = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
    if (pathCount < 2) issues.push('polyline draw: expected 2 graphic paths')

    const polyId = await selectGraphicPathByIndex(page, 1)
    const polyClosed = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((g) => g.id === id)?.closed
    }, polyId)
    if (polyClosed) issues.push('polyline draw: path unexpectedly closed')

    await assertMarkerInspectorForOpenPath(page, 'fresh polyline', issues)
    if ((await page.locator('[data-path-marker-end-shape]').count()) === 0) {
      issues.push('fresh polyline: cannot configure end marker — control missing')
    } else {
      await page.locator('[data-path-marker-end-shape]').selectOption('diamondFilled')
    }
    await settle(page, 2)
    const polylineEl = page.locator(`polyline.graphic-path[data-graphic-path-id="${polyId}"]`)
    const mePoly = await polylineEl.getAttribute('marker-end')
    if (!mePoly?.includes('dl-pm-')) issues.push('polyline: inspector end shape did not update marker-end')

    // —— Closed polygon: no marker section ——
    await page.locator('[data-tool-id="graphic"]').click()
    await page.getByRole('button', { name: 'Polyg', exact: true }).click()
    const tri: Array<[number, number]> = [
      [480, 180],
      [560, 280],
      [400, 280],
    ]
    for (const [x, y] of tri) await clickStage(page, stage, x, y)
    await page.keyboard.press('Enter')
    await settle(page, 2)
    const polygId = await selectGraphicPathByIndex(page, 2)
    const closedFlag = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((g) => g.id === id)?.closed
    }, polygId)
    if (!closedFlag) issues.push('polygon draw: expected closed path')
    if ((await page.locator('[data-path-markers]').count()) > 0) {
      issues.push('closed polygon: marker section must be hidden')
    }

    const stageColour = await linePoly.evaluate((el) => getComputedStyle(el).stroke)
    if (!stageColour || stageColour === 'none') issues.push(`line stroke colour missing: ${stageColour}`)

    // —— Export from live doc after inspector marker config ——
    const doc = (await page.evaluate(() =>
      JSON.parse(JSON.stringify(window.__C2E_DRIVER__!.getDoc())),
    )) as DiagramDocument
    const exported = await exportSheetSvg(doc, null, { idPrefix: 'gate3a' })
    const svgExport = exported.svg
    if (!svgExport.includes('marker-start="url(#gate3a-pm-')) issues.push('export missing marker-start')
    if (!svgExport.includes('marker-start="url(#gate3a-pm-') || !svgExport.match(/fill="#[0-9a-fA-F]{6}"/)) {
      issues.push('export missing explicit painted marker defs (D2)')
    }

    const h1aJson = serializeProject(h1aAcceptanceProject())
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), h1aJson)
    await settle(page, 3)
    const wire = page.locator('polyline.wire').first()
    if ((await wire.count()) > 0) {
      const wms = await wire.getAttribute('marker-end')
      if (wms && wms.includes('dl-pm-')) issues.push('wire incorrectly uses path marker id')
    }
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length > 0) {
    console.error(issues.join('\n'))
    process.exit(1)
  }
  console.log('d5d0-ua1c3a-path-marker-smoke: PASS')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})