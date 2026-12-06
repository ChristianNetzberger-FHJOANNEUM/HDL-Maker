/**
 * Gate 25 — UA1c.3b.3 multi-path marker appearance.
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { setGraphicPathsLocked } from '../src/core/arrangement'
import { createProject } from '../src/core/component'
import { emptyDocument, setGraphicPathStyle } from '../src/core/edit'
import { addGraphicPath } from '../src/core/commands'
import { serializeProject } from '../src/core/project'
import { exportSheetSvg } from '../src/export/sheetSvgExport'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)

const START_SIZE = '[data-appearance-width="path-marker-start-size"]'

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

async function settle(page: import('playwright').Page, n = 2): Promise<void> {
  await page.evaluate(async (x) => window.__C2E_DRIVER__!.settle(x), n)
}

type MarkerSlot = 'marker-start' | 'marker-end'

async function markerPrimitiveAttrs(
  page: import('playwright').Page,
  pathId: string,
  slot: MarkerSlot,
): Promise<{ fill: string | null; fillOpacity: string | null; stroke: string | null; strokeOpacity: string | null } | null> {
  return page.evaluate(
    ({ id, slot: slotName }) => {
      const path = document.querySelector(
        `polyline.graphic-path[data-graphic-path-id="${id}"]`,
      ) as SVGPolylineElement | null
      if (!path) return null
      const ref = path.getAttribute(slotName)
      if (!ref?.startsWith('url(#')) return null
      const markerId = ref.slice(5, -1)
      const marker = document.getElementById(markerId)
      if (!marker) return null
      const painted = marker.querySelector('circle, path, rect')
      if (!painted) return null
      return {
        fill: painted.getAttribute('fill'),
        fillOpacity: painted.getAttribute('fill-opacity'),
        stroke: painted.getAttribute('stroke'),
        strokeOpacity: painted.getAttribute('stroke-opacity'),
      }
    },
    { id: pathId, slot },
  )
}

function seedMultiMarkerDoc() {
  const doc = emptyDocument()
  const a = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 40, y: 80 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 120, y: 0 },
    ],
    closed: false,
  })
  const b = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 40, y: 140 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    closed: false,
  })
  const c = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 40, y: 200 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 80, y: 0 },
    ],
    closed: false,
  })
  const ctrl = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 420, y: 80 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 60, y: 0 },
    ],
    closed: false,
  })
  setGraphicPathStyle(doc, a.id, {
    stroke: '#ff6600',
    strokeOpacity: 0.85,
    markerStart: { shape: 'circle', size: 8, sizeMode: 'absolute' },
    markerEnd: { shape: 'arrowFilled', size: 6, sizeMode: 'strokeRelative' },
  })
  setGraphicPathStyle(doc, b.id, {
    stroke: '#2244aa',
    strokeOpacity: 1,
    markerStart: { shape: 'diamond', size: 10, sizeMode: 'strokeRelative' },
  })
  setGraphicPathStyle(doc, c.id, {
    stroke: '#243140',
    markerEnd: { shape: 'bar', size: 5, sizeMode: 'absolute' },
  })
  setGraphicPathStyle(doc, ctrl.id, {
    stroke: '#888888',
    markerStart: { shape: 'square', size: 7, sizeMode: 'absolute' },
  })
  setGraphicPathsLocked(doc, [b.id], true)
  const closed = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 280, y: 90 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 60, y: 0 },
      { x: 60, y: 50 },
    ],
    closed: true,
  })
  setGraphicPathStyle(doc, closed.id, {
    fill: '#ccddee',
    fillTransparent: false,
    markerStart: { shape: 'circleFilled', size: 6, sizeMode: 'absolute' },
  })
  return { doc, ids: { A: a.id, B: b.id, C: c.id, CTRL: ctrl.id }, closedId: closed.id }
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const { chromium } = await import('playwright')
    const { doc, ids, closedId } = seedMultiMarkerDoc()
    const openIds = [ids.A, ids.B, ids.C]
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('gate25', doc)))
    await settle(page, 3)
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 1)

    await page.evaluate((pathIds) => window.__C2E_DRIVER__!.selectGraphicPathIds(pathIds), openIds)
    await settle(page, 2)
    if ((await page.locator('[data-path-markers]').count()) < 1) issues.push('multi: marker section not visible for 3 open paths')

    const startShapeSelect = page.locator('[data-path-marker-start-shape]')
    if ((await startShapeSelect.locator('option').filter({ hasText: 'Mixed' }).count()) < 1) {
      issues.push('multi: expected Mixed start shape option')
    }
  if ((await page.locator(START_SIZE).count()) > 0) {
      issues.push('partial start: size control should be hidden when not all paths have start marker')
    }

    await startShapeSelect.selectOption('diamond')
    await settle(page, 2)
    const shapes = await page.evaluate((pathIds) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return pathIds.map((id) => d.graphicPaths.find((p) => p.id === id)!.style!.markerStart!.shape)
    }, openIds)
    if (!shapes.every((s) => s === 'diamond')) issues.push(`multi shape: expected all diamond start, got ${shapes.join(',')}`)
    const sizesPreserved = await page.evaluate((pathIds) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      const a = d.graphicPaths.find((p) => p.id === pathIds[0])!.style!.markerStart!
      const b = d.graphicPaths.find((p) => p.id === pathIds[1])!.style!.markerStart!
      return a.size === 8 && b.size === 10
    }, openIds)
    if (!sizesPreserved) issues.push('multi shape: sizes not preserved')

    const endUnchanged = await page.evaluate((id) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      const a = d.graphicPaths.find((p) => p.id === id)!.style!.markerEnd
      return a?.shape === 'arrowFilled'
    }, ids.A)
    if (!endUnchanged) issues.push('start shape change altered end marker on A')

    if ((await page.locator(START_SIZE).count()) < 1) issues.push('all start markers: size control should appear')
    if ((await page.locator('[data-path-marker-start-mode-mixed]').count()) < 1) {
      issues.push('mixed start size mode hint missing')
    }

    const histSize = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await page.locator(START_SIZE).click()
    await page.locator(START_SIZE).fill('9')
    await page.locator(START_SIZE).press('Enter')
    await settle(page, 2)
    const allNine = await page.evaluate((pathIds) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return pathIds.every((id) => {
        const m = d.graphicPaths.find((p) => p.id === id)!.style!.markerStart
        return m && Math.abs(m.size! - 9) < 0.01
      })
    }, openIds)
    if (!allNine) issues.push('multi size commit failed')
    const lockedGotNine = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style!.markerStart!.size
    }, ids.B)
    if (Math.abs(lockedGotNine - 9) > 0.01) issues.push('locked path B should receive marker size batch')
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history())).past !== histSize.past + 1) {
      issues.push('size commit: expected one history step')
    }

    await page.keyboard.press('Control+Z')
    await settle(page, 2)
    const afterUndo = await page.evaluate((pathIds) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return pathIds.map((id) => d.graphicPaths.find((p) => p.id === id)!.style!.markerStart!.size)
    }, openIds)
    if (afterUndo.every((s) => Math.abs(s - 9) < 0.01)) issues.push('undo did not restore marker sizes')

    await page.keyboard.press('Control+Y')
    await settle(page, 2)
    const afterRedo = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style!.markerStart!.size
    }, ids.A)
    if (Math.abs(afterRedo - 9) > 0.01) issues.push('redo did not restore size 9')

    const modeBefore = await page.evaluate((pathIds) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return pathIds.map((id) => d.graphicPaths.find((p) => p.id === id)!.style!.markerStart!.sizeMode)
    }, [ids.A, ids.B])
    await page.locator('[data-path-marker-start-mode]').selectOption('strokeRelative')
    await settle(page, 2)
    const modeAfter = await page.evaluate((pathIds) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return pathIds.map((id) => ({
        mode: d.graphicPaths.find((p) => p.id === id)!.style!.markerStart!.sizeMode,
        size: d.graphicPaths.find((p) => p.id === id)!.style!.markerStart!.size,
      }))
    }, [ids.A, ids.B])
    if (!modeAfter.every((row) => row.mode === 'strokeRelative')) issues.push('batch size mode not applied')
    if (modeAfter.some((row) => Math.abs(row.size - 9) > 0.01)) {
      issues.push('size mode batch changed numeric sizes unexpectedly')
    }

    const ctrlMarkerBefore = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style!.markerStart!.shape
    }, ids.CTRL)
    await startShapeSelect.selectOption('bar')
    await settle(page, 2)
    const ctrlMarkerAfter = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style!.markerStart!.shape
    }, ids.CTRL)
    if (ctrlMarkerBefore !== ctrlMarkerAfter) issues.push('unselected control path marker changed')

    await page.evaluate((pathIds) => window.__C2E_DRIVER__!.selectGraphicPathIds(pathIds), [ids.A])
    await settle(page, 1)
    if ((await page.locator('[data-path-markers]').count()) < 1) issues.push('single regression: markers hidden')

    const orangeStart = await markerPrimitiveAttrs(page, ids.A, 'marker-start')
    const blueId = ids.B
    const blueStart = await markerPrimitiveAttrs(page, blueId, 'marker-start')
    if (!orangeStart || !blueStart) issues.push('D2: marker primitives missing on stage')
    else if (orangeStart.stroke === blueStart.stroke && orangeStart.fill === blueStart.fill) {
      issues.push('D2: distinct strokes should yield distinct marker paint')
    }

    await page.evaluate((pathIds) => window.__C2E_DRIVER__!.selectGraphicPathIds(pathIds), openIds)
    await settle(page, 1)
    const histBeforeEsc = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await page.locator(START_SIZE).click()
    await page.locator(START_SIZE).press('Control+A')
    await page.locator(START_SIZE).pressSequentially('11', { delay: 40 })
    await settle(page, 1)
    const midEscFix = await page.evaluate((pathId) => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      past: window.__C2E_DRIVER__!.history().past,
      size: window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pathId)!.style!.markerStart!.size,
    }), ids.A)
    if (!midEscFix.gesturing) {
      issues.push('esc prep: expected open sheet gesture while marker size spinbox edited')
    }
    if (midEscFix.past !== histBeforeEsc.past) {
      issues.push('esc prep: history must not advance before commit (preview only)')
    }
    if (Math.abs(midEscFix.size - 11) > 0.02) {
      issues.push(`esc prep: expected live preview size ~11 got ${midEscFix.size}`)
    }
    await page.keyboard.press('Escape')
    await settle(page, 2)
    const afterEsc = await page.evaluate(
      (pathId) => ({
        gesturing: window.__C2E_DRIVER__!.history().gesturing,
        past: window.__C2E_DRIVER__!.history().past,
        size: window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pathId)!.style!.markerStart!.size,
      }),
      ids.A,
    )
    if (afterEsc.gesturing) issues.push('esc: gesture still active after cancel')
    if (afterEsc.past !== histBeforeEsc.past) issues.push('esc: must not add history (use undo for committed edits)')
    if (Math.abs(afterEsc.size - 9) > 0.01) issues.push('esc: preview cancel did not restore committed size 9')

    const closedMarkerBefore = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style!.markerStart?.shape
    }, closedId)
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectGraphicPathIds(sel), [ids.A, closedId])
    await settle(page, 1)
    if ((await page.locator('[data-path-markers]').count()) > 0) issues.push('open+closed mix: marker UI should hide')
    const closedMarkerAfter = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style!.markerStart?.shape
    }, closedId)
    if (closedMarkerBefore !== closedMarkerAfter) issues.push('open+closed mix changed closed path marker')

    await page.evaluate((pathIds) => window.__C2E_DRIVER__!.selectGraphicPathIds(pathIds), openIds)
    await settle(page, 1)
    await startShapeSelect.selectOption('none')
    await settle(page, 2)
    const allNone = await page.evaluate((pathIds) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return pathIds.every((id) => !d.graphicPaths.find((p) => p.id === id)!.style!.markerStart)
    }, openIds)
    if (!allNone) issues.push('batch start none failed')
    await startShapeSelect.selectOption('circle')
    await settle(page, 2)
    const noneRemoved = await page.evaluate((pathIds) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return pathIds.every((id) => d.graphicPaths.find((p) => p.id === id)!.style!.markerStart?.shape === 'circle')
    }, openIds)
    if (!noneRemoved) issues.push('none then circle batch failed')

    const liveDoc = await page.evaluate(() => JSON.stringify(window.__C2E_DRIVER__!.getDoc()))
    const docLive = JSON.parse(liveDoc) as ReturnType<typeof emptyDocument>
    const exported = await exportSheetSvg(docLive, null, { idPrefix: 'g25' })
    if (!exported.svg.includes('marker')) issues.push('export: marker defs missing')
    const persisted = docLive
    const reloaded = serializeProject(createProject('gate25-reload', persisted))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), reloaded)
    await settle(page, 2)
    const reloadOk = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return p.style?.markerStart?.shape === 'circle'
    }, ids.A)
    if (!reloadOk) issues.push('JSON reload lost marker fields')

    await page.evaluate((pathIds) => window.__C2E_DRIVER__!.selectGraphicPathIds(pathIds), openIds)
    await page.locator('.stage').focus()
    const markerSnap = await page.evaluate((pathIds) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return pathIds.map((id) => JSON.stringify(d.graphicPaths.find((p) => p.id === id)!.style?.markerStart))
    }, openIds)
    const beforeDup = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
    await page.keyboard.press('Control+D')
    await settle(page, 3)
    const afterDup = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
    if (afterDup !== beforeDup + openIds.length) {
      issues.push(`duplicate: path count ${beforeDup} -> ${afterDup}, expected +${openIds.length}`)
    }
    const dupHasMarkers = await page.evaluate((snaps) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      const tail = d.graphicPaths.slice(-3)
      return tail.every((p, i) => JSON.stringify(p.style?.markerStart) === snaps[i])
    }, markerSnap)
    if (!dupHasMarkers) issues.push('duplicate: marker fields not preserved on copy')

    const beforePaste = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
    await page.evaluate((pathIds) => window.__C2E_DRIVER__!.selectGraphicPathIds(pathIds), openIds)
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await page.keyboard.press('Control+V')
    await settle(page, 2)
    const afterPaste = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
    if (afterPaste <= beforePaste) issues.push('clipboard paste: path count did not grow')

    if (issues.length > 0) {
      console.error('d5d0-ua1c3b3-multi-path-marker-appearance: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('d5d0-ua1c3b3-multi-path-marker-appearance: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})