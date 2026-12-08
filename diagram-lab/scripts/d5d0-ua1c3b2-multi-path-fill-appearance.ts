/**
 * UA1c.3b.2 — multi graphic-path fill appearance (Gate 23).
 */

import type { ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { setGraphicPathsLocked } from '../src/core/arrangement'
import { createProject } from '../src/core/component'
import { emptyDocument, setGraphicPathStyle } from '../src/core/edit'
import { addGraphicPath } from '../src/core/commands'
import { parseProject, serializeProject } from '../src/core/project'
import { exportSheetSvg } from '../src/export/sheetSvgExport'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const UA1B3_FIXTURE = join(ROOT, 'fixtures', 'ua1b3', 'graphic-path-ops.diagram.json')
const UA1B4_FIXTURE = join(ROOT, 'fixtures', 'ua1b4', 'stroke-ops.diagram.json')
const PORT = 41820 + Math.floor(Math.random() * 400)

type PathSnapshot = { id: string; x: number; y: number }

async function bodyDragOnSelectedPaths(
  page: import('playwright').Page,
  pathIds: string[],
  holdShiftDuringDrag: boolean,
): Promise<{ deltas: number[]; countAfterDrag: number; countAfterPaste: number; shiftOnDown: string }> {
  const countAfterPaste = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
  const posBefore: PathSnapshot[] = await page.evaluate((ids) => {
    const d = window.__C2E_DRIVER__!.getDoc()
    return ids.map((id) => {
      const p = d.graphicPaths.find((x) => x.id === id)!
      return { id, x: p.x, y: p.y }
    })
  }, pathIds)
  const anchor = await page.evaluate((ids) => {
    const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === ids[0])
    if (!p || p.points.length < 2) return null
    const wx = p.x + (p.points[0]!.x + p.points[1]!.x) / 2
    const wy = p.y + (p.points[0]!.y + p.points[1]!.y) / 2
    return window.__C2E_DRIVER__!.worldToClient(wx, wy)
  }, pathIds)
  if (!anchor) throw new Error('anchor path missing or too few points')
  await page.mouse.move(anchor.x, anchor.y)
  await page.mouse.down()
  const liveCount = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
  const shiftOnDown = await page.evaluate(() => document.body.dataset.gpLastPathPointerDownShift ?? '')
  await page.mouse.move(anchor.x + 55, anchor.y + 35, { steps: 14 })
  await page.mouse.up()
  if (holdShiftDuringDrag) await page.keyboard.up('Shift')
  await settle(page, 3)
  const countAfterDrag = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
  const deltas = await page.evaluate((before) => {
    const d = window.__C2E_DRIVER__!.getDoc()
    return before.map(({ id, x, y }: PathSnapshot) => {
      const p = d.graphicPaths.find((item) => item.id === id)!
      return Math.hypot(p.x - x, p.y - y)
    })
  }, posBefore)
  return { deltas, countAfterDrag, countAfterPaste, liveCountDuringDrag: liveCount, shiftOnDown }
}

function assertClipboardMove(
  issues: string[],
  label: string,
  pathIds: string[],
  result: Awaited<ReturnType<typeof bodyDragOnSelectedPaths>>,
  opts: { minSelected?: number; expectShiftOnDown?: boolean; minMovedIds?: string[]; maxMovedIds?: string[] },
): void {
  if (pathIds.length < (opts.minSelected ?? 1)) {
    issues.push(`${label}: expected ${opts.minSelected ?? 1}+ selected pasted ids, got ${pathIds.length}`)
    return
  }
  if (opts.expectShiftOnDown && result.shiftOnDown !== '1') {
    issues.push(`${label}: pointer-down should observe Shift (sticky modifier)`)
  }
  if (result.liveCountDuringDrag !== result.countAfterPaste) {
    issues.push(`${label}: path count grew during drag (${result.liveCountDuringDrag} vs ${result.countAfterPaste})`)
  }
  if (result.countAfterDrag !== result.countAfterPaste) {
    issues.push(`${label}: path count after drag ${result.countAfterDrag} expected ${result.countAfterPaste}`)
  }
  const movedSet = new Set(opts.minMovedIds ?? pathIds)
  const frozenSet = new Set(opts.maxMovedIds ?? [])
  pathIds.forEach((id, idx) => {
    const delta = result.deltas[idx] ?? 0
    if (movedSet.has(id) && delta <= 8) issues.push(`${label}: expected ${id} to move, delta=${delta}`)
    if (frozenSet.has(id) && delta > 1) issues.push(`${label}: expected ${id} frozen, delta=${delta}`)
  })
}

async function worldClick(page: import('playwright').Page, wx: number, wy: number): Promise<void> {
  const c = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x, y), [wx, wy])
  if (!c) throw new Error('worldToClient failed')
  await page.mouse.click(c.x, c.y)
}

function seedDoc() {
  const doc = emptyDocument()
  const rectA = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 60, y: 60 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 50 },
      { x: 0, y: 50 },
    ],
    closed: true,
  })
  const diamondB = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 220, y: 70 },
    localPoints: [
      { x: 40, y: 0 },
      { x: 80, y: 35 },
      { x: 40, y: 70 },
      { x: 0, y: 35 },
    ],
    closed: true,
  })
  const triC = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 360, y: 80 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 70, y: 0 },
      { x: 35, y: 55 },
    ],
    closed: true,
  })
  const polyD = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 60, y: 200 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 90, y: 10 },
      { x: 50, y: 40 },
    ],
    closed: false,
  })
  const ctrlE = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 520, y: 120 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 60, y: 0 },
      { x: 30, y: 45 },
    ],
    closed: true,
  })
  setGraphicPathStyle(doc, rectA.id, {
    stroke: '#243140',
    strokeWidth: 1.5,
    fill: '#0066cc',
    fillTransparent: false,
    fillOpacity: 1,
  })
  setGraphicPathStyle(doc, diamondB.id, {
    stroke: '#243140',
    strokeWidth: 1.5,
    fill: '#00aa44',
    fillTransparent: false,
    fillOpacity: 0.5,
  })
  setGraphicPathStyle(doc, triC.id, {
    stroke: '#243140',
    strokeWidth: 1.5,
    fill: '#ff8800',
    fillTransparent: true,
    fillOpacity: 0.8,
  })
  setGraphicPathStyle(doc, polyD.id, { stroke: '#667788', strokeWidth: 2 })
  setGraphicPathStyle(doc, ctrlE.id, {
    stroke: '#999999',
    strokeWidth: 1,
    fill: '#cc2222',
    fillTransparent: false,
    fillOpacity: 0.25,
  })
  setGraphicPathsLocked(doc, [diamondB.id], true)
  return {
    doc,
    ids: { A: rectA.id, B: diamondB.id, C: triC.id, D: polyD.id, E: ctrlE.id },
  }
}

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

async function pointerClickWorld(
  page: import('playwright').Page,
  worldX: number,
  worldY: number,
  opts: { alt?: boolean; shift?: boolean } = {},
): Promise<void> {
  const pt = await page.evaluate(([wx, wy]) => window.__C2E_DRIVER__!.worldToClient(wx, wy), [worldX, worldY])
  if (!pt) throw new Error(`worldToClient failed ${worldX},${worldY}`)
  if (opts.alt) await page.keyboard.down('Alt')
  if (opts.shift) await page.keyboard.down('Shift')
  await page.mouse.click(pt.x, pt.y)
  if (opts.shift) await page.keyboard.up('Shift')
  if (opts.alt) await page.keyboard.up('Alt')
  await settle(page, 2)
}

async function findEmptyWorldPoint(page: import('playwright').Page): Promise<{ wx: number; wy: number }> {
  return page.evaluate(() => {
    for (let wx = 4; wx < 120; wx += 6) {
      for (let wy = 4; wy < 120; wy += 6) {
        const c = window.__C2E_DRIVER__!.worldToClient(wx, wy)
        if (!c) continue
        const el = document.elementFromPoint(c.x, c.y)
        if (el?.closest('.graphic-path-hit, .vue-flow__node, .ink')) continue
        if (!el?.closest('.stage, .vue-flow__pane, .vue-flow__viewport')) continue
        return { wx, wy }
      }
    }
    return { wx: 8, wy: 8 }
  })
}

async function marqueeWorldBox(
  page: import('playwright').Page,
  world: { x2: number; y2: number },
  opts: { alt?: boolean } = {},
): Promise<void> {
  const start = await findEmptyWorldPoint(page)
  const a = await page.evaluate(([wx, wy]) => window.__C2E_DRIVER__!.worldToClient(wx, wy), [start.wx, start.wy])
  const b = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x, y), [world.x2, world.y2])
  if (!a || !b) throw new Error('worldToClient failed for marquee')
  const stage = page.locator('.stage')
  const stageBox = await stage.boundingBox()
  if (!stageBox) throw new Error('stage missing')
  const toLocal = (p: { x: number; y: number }) => ({
    x: Math.max(4, Math.min(stageBox.width - 4, p.x - stageBox.x)),
    y: Math.max(4, Math.min(stageBox.height - 4, p.y - stageBox.y)),
  })
  const from = toLocal(a)
  const to = toLocal(b)
  if (opts.alt) await page.keyboard.down('Alt')
  await stage.dragTo(stage, { sourcePosition: from, targetPosition: to, force: true })
  if (opts.alt) await page.keyboard.up('Alt')
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.waitGestureIdle(2500)
  })
  await settle(page, 2)
}

async function dragSliderToPercent(
  page: import('playwright').Page,
  dataAttr: string,
  percent: number,
): Promise<void> {
  const slider = page.locator(`[data-appearance-opacity-range="${dataAttr}"]`)
  const box = await slider.boundingBox()
  if (!box) throw new Error(`slider missing: ${dataAttr}`)
  const targetX = box.x + (box.width * Math.min(100, Math.max(0, percent))) / 100
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * 0.5, y)
  await page.mouse.down()
  await page.mouse.move(targetX, y, { steps: 12 })
  await slider.evaluate((el, pct) => {
    const input = el as HTMLInputElement
    input.value = String(pct)
    input.dispatchEvent(new InputEvent('input', { bubbles: true }))
  }, percent)
  await page.mouse.up()
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.waitGestureIdle(4000)
  })
  await settle(page, 2)
}

type FillStyleSnap = {
  fill?: string
  fillOpacity?: number
  fillTransparent?: boolean
  stroke?: string
  strokeOpacity?: number
}

async function readFillStyles(page: import('playwright').Page, ids: string[]): Promise<FillStyleSnap[]> {
  return page.evaluate((pathIds) => {
    const doc = window.__C2E_DRIVER__!.getDoc()
    return pathIds.map((id) => {
      const s = doc.graphicPaths.find((p) => p.id === id)!.style ?? {}
      return {
        fill: s.fill,
        fillOpacity: s.fillOpacity,
        fillTransparent: s.fillTransparent,
        stroke: s.stroke,
        strokeOpacity: s.strokeOpacity,
      }
    })
  }, ids)
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  const { doc, ids } = seedDoc()
  try {
    const { chromium } = await import('playwright')
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('3b2 fill', doc)))
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
    await settle(page, 2)

    // Single closed regression (panel smoke)
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectGraphicPathIds(sel), [ids.A])
    await settle(page, 2)
    if ((await page.locator('[data-appearance-color="path-fill"]').count()) < 1) {
      issues.push('single: fill colour control missing')
    }
    if ((await page.locator('[data-graphic-path-appearance]').count()) < 1) {
      issues.push('single: appearance panel missing')
    }

    // Pointer marquee: three closed polygons A, B, E (not driver-only selection)
    await pointerClickWorld(page, 8, 8)
    await marqueeWorldBox(page, { x2: 450, y2: 175 })
    const marqueeSel = await page.evaluate(() =>
      [...document.querySelectorAll('.graphic-path.selected')]
        .map((el) => el.getAttribute('data-graphic-path-id'))
        .filter(Boolean),
    )
    if (!marqueeSel.includes(ids.A) || marqueeSel.length < 2) {
      issues.push(`pointer marquee closed: expected A plus another polygon, got ${marqueeSel.join(',')}`)
    }
    if (marqueeSel.includes(ids.D)) issues.push('pointer marquee must not select open polyline D')

    const histSel = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectGraphicPathIds(sel), [ids.A, ids.B, ids.C])
    await settle(page, 2)
    const histAfterSel = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    if (histAfterSel.past !== histSel.past) issues.push('selection alone must not create history')

    if ((await page.locator('[data-appearance-color-mixed="path-fill"]').count()) !== 1) {
      issues.push('multi: mixed fill colour hint missing')
    }
    if ((await page.locator('[data-appearance-opacity-mixed="path-fill-opacity"]').count()) !== 1) {
      issues.push('multi: mixed fill opacity hint missing')
    }
    if ((await page.locator('[data-appearance-nofill-mixed="path-fill"]').count()) !== 1) {
      issues.push('multi: mixed no-fill hint missing')
    }

    const beforeBatch = await readFillStyles(page, [ids.A, ids.B, ids.C])
    const strokeABefore = beforeBatch[0]!.stroke
    const histColour = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await page.locator('[data-fill-preset="#d8f0d8"]').click()
    await settle(page, 2)
    const afterColour = await readFillStyles(page, [ids.A, ids.B, ids.C])
    if (afterColour[0]!.fill?.toLowerCase() !== '#d8f0d8' || afterColour[1]!.fill?.toLowerCase() !== '#d8f0d8') {
      issues.push('batch fill colour failed on filled paths')
    }
    if (afterColour[2]!.fillTransparent !== true) issues.push('no-fill path must stay no-fill after colour batch')
    if (Math.abs((afterColour[0]!.fillOpacity ?? 1) - 1) > 0.02) issues.push('A opacity must survive colour batch')
    if (Math.abs((afterColour[1]!.fillOpacity ?? 1) - 0.5) > 0.02) issues.push('B opacity must survive colour batch')
    if (afterColour[0]!.stroke !== strokeABefore) issues.push('line stroke changed during fill colour batch')
    const histAfterColour = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    if (histAfterColour.past !== histColour.past + 1) issues.push('colour batch: expected one history step')

    // Fill opacity batch + undo/redo
    const opBefore = await readFillStyles(page, [ids.A, ids.B, ids.C])
    const histOp = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await dragSliderToPercent(page, 'path-fill-opacity', 60)
    const opAfter = await readFillStyles(page, [ids.A, ids.B, ids.C])
    if (Math.abs((opAfter[0]!.fillOpacity ?? 1) - 0.6) > 0.03 || Math.abs((opAfter[1]!.fillOpacity ?? 1) - 0.6) > 0.03) {
      issues.push(`fill opacity batch expected ~0.6 got ${opAfter.map((x) => x.fillOpacity).join(',')}`)
    }
    if (opAfter[2]!.fillTransparent !== true) issues.push('no-fill during opacity batch')
    const histOpAfter = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    if (histOpAfter.past !== histOp.past + 1) issues.push('opacity gesture: expected one history step')

    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    await settle(page, 2)
    const opUndone = await readFillStyles(page, [ids.A, ids.B, ids.C])
    if (Math.abs((opUndone[0]!.fillOpacity ?? 1) - (opBefore[0]!.fillOpacity ?? 1)) > 0.03) {
      issues.push('undo: fill opacity A baseline')
    }

    // No-fill toggle from mixed: indeterminate click -> all no-fill; second click -> enable all
    const histNoFill = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    const noFillCheckbox = page.locator('[data-appearance-fill-transparent="path-fill"]')
    await noFillCheckbox.click()
    await settle(page, 2)
    const allOff = await readFillStyles(page, [ids.A, ids.B, ids.C])
    if (allOff.some((s) => s.fillTransparent !== true)) issues.push('mixed no-fill: first toggle should disable fill on all')
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history())).past !== histNoFill.past + 1) {
      issues.push('no-fill on: one history step')
    }
    await noFillCheckbox.click()
    await settle(page, 2)
    const enabled = await readFillStyles(page, [ids.A, ids.B, ids.C])
    if (enabled.some((s) => s.fillTransparent === true)) issues.push('second toggle should enable fill on all')
    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    await settle(page, 2)

    // Locked B in fill batch (driver selection; Alt+pointer covered in Gate 22)
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectGraphicPathIds(sel), [ids.A, ids.B])
    await settle(page, 2)
    if ((await page.locator('[data-appearance-opacity-range="path-fill-opacity"]').count()) !== 1) {
      issues.push('locked pair: fill opacity control missing')
    } else {
    await dragSliderToPercent(page, 'path-fill-opacity', 35)
    }
    const lockedBatch = await readFillStyles(page, [ids.A, ids.B])
    if (Math.abs((lockedBatch[1]!.fillOpacity ?? 1) - 0.35) > 0.03) issues.push('locked polygon fill opacity batch')

    // Open + closed — hide fill
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('3b2 fill', doc)))
    await settle(page, 2)
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectGraphicPathIds(sel), [ids.A, ids.D])
    await settle(page, 2)
    if ((await page.locator('[data-attr="path-fill"]').count()) > 0) issues.push('open+closed: fill hidden')
    const fillBeforeMix = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style?.fill
    }, ids.A)
    await page.locator('[data-appearance-stroke-pattern="path-stroke-pattern"]').selectOption('dashed')
    await settle(page, 2)
    const fillAfterMix = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style?.fill
    }, ids.A)
    if (fillBeforeMix !== fillAfterMix) issues.push('open+closed: fill changed without UI')

  const ctrlBefore = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style?.fill
    }, ids.E)
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectGraphicPathIds(sel), [ids.A])
    await page.locator('[data-fill-preset="#fff4cc"]').click()
    await settle(page, 2)
    const ctrlAfter = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style?.fill
    }, ids.E)
    if (ctrlBefore !== ctrlAfter) issues.push('unselected control fill changed')

    // No-op: re-select same preset on A only when already uniform
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectGraphicPathIds(sel), [ids.A])
    await settle(page, 2)
    const histNoop = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await page.locator('[data-fill-preset="#fff4cc"]').click()
    await settle(page, 2)
    const histNoop2 = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    if (histNoop2.past !== histNoop.past) issues.push('no-op preset should not add history')

    // Fix1 — clipboard / duplicate move (ua1b3; pointer selection + real Ctrl+C/V / Ctrl+D; side panels open)
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    const ua1b3Json = serializeProject(parseProject(readFileSync(UA1B3_FIXTURE, 'utf8')))

    const openUa1b3SelectTool = async (): Promise<void> => {
      await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), ua1b3Json)
      await page.locator('[data-tool-id="select"]').click()
      await settle(page, 2)
    }

    const selectedPathIds = async (): Promise<string[]> =>
      page.evaluate(() =>
        [...document.querySelectorAll('.graphic-path.selected')]
          .map((e) => e.getAttribute('data-graphic-path-id'))
          .filter((id): id is string => Boolean(id)),
      )

    // F1-1: Shift multi-select, Shift released before paste, immediate move (M3b2-10 repro semantics)
    await openUa1b3SelectTool()
    await worldClick(page, 140, 60)
    await page.keyboard.down('Shift')
    await worldClick(page, 200, 140)
    await page.keyboard.up('Shift')
    await settle(page, 1)
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await settle(page, 1)
    await page.keyboard.press('Control+V')
    await settle(page, 3)
    const multiPasted = await selectedPathIds()
    const posBeforeMove = await page.evaluate((ids) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return ids.map((id) => {
        const p = d.graphicPaths.find((x) => x.id === id)!
        return { id, x: p.x, y: p.y }
      })
    }, multiPasted)
    try {
      const moveMulti = await bodyDragOnSelectedPaths(page, multiPasted, false)
      assertClipboardMove(issues, 'F1-1 multi paste move', multiPasted, moveMulti, {
        minSelected: 2,
      })
      await page.evaluate(() => window.__C2E_DRIVER__!.undo())
      await settle(page, 2)
      const afterUndo = await page.evaluate((before: PathSnapshot[]) => {
        const d = window.__C2E_DRIVER__!.getDoc()
        return before.map(({ id, x, y }) => {
          const p = d.graphicPaths.find((item) => item.id === id)!
          return Math.hypot(p.x - x, p.y - y)
        })
      }, posBeforeMove)
      if (!afterUndo.every((d) => d < 1)) issues.push('F1-1 undo did not restore pre-move positions')
    } catch (err) {
      issues.push(`F1-1: ${err instanceof Error ? err.message : String(err)}`)
    }

    // F1-2: single path Ctrl+C/V, Shift released before drag
    await openUa1b3SelectTool()
    await worldClick(page, 140, 60)
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await settle(page, 1)
    await page.keyboard.press('Control+V')
    await settle(page, 3)
    const singlePasted = await selectedPathIds()
    try {
      const moveSingle = await bodyDragOnSelectedPaths(page, singlePasted, false)
      assertClipboardMove(issues, 'F1-2 single paste move', singlePasted, moveSingle, { minSelected: 1 })
    } catch (err) {
      issues.push(`F1-2: ${err instanceof Error ? err.message : String(err)}`)
    }

    // F1-3: Ctrl+D duplicate then move (marquee multi-select — avoids Shift+click duplicate gesture)
    await openUa1b3SelectTool()
    await worldClick(page, 140, 60)
    await marqueeWorldBox(page, { x2: 320, y2: 220 })
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+D')
    await settle(page, 3)
    const dupIds = await selectedPathIds()
    if (dupIds.length < 2) issues.push(`F1-3: expected 2 paths selected before duplicate, got ${dupIds.length}`)
    try {
      if (dupIds.length < 1) throw new Error('no selection for duplicate move')
      const moveDup = await bodyDragOnSelectedPaths(page, dupIds, false)
      assertClipboardMove(issues, 'F1-3 Ctrl+D move', dupIds, moveDup, { minSelected: 2 })
    } catch (err) {
      issues.push(`F1-3: ${err instanceof Error ? err.message : String(err)}`)
    }

    // F1-4: locked source + unlocked source → paste yields unlocked copies (UA1e.1d OD-d3); sources unchanged on sheet
    const { doc: lockDoc, ids: lockSeedIds } = seedDoc()
    await page.evaluate(
      (j) => window.__C2E_DRIVER__!.openProjectJson(j),
      serializeProject(createProject('F1-4 lock mix', lockDoc)),
    )
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 2)
    // Driver selects locked B + unlocked A (Alt-marquee is covered in Gate 22); clipboard ops remain real Ctrl+C/V.
    await page.evaluate(
      (pair) => window.__C2E_DRIVER__!.selectGraphicPathIds(pair),
      [lockSeedIds.A, lockSeedIds.B],
    )
    await settle(page, 2)
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await settle(page, 1)
    await page.keyboard.press('Control+V')
    await settle(page, 3)
    const mixedPasted = await selectedPathIds()
    const lockedFlags = await page.evaluate((ids) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return ids.map((id) => ({ id, locked: d.graphicPaths.find((p) => p.id === id)?.locked === true }))
    }, mixedPasted)
    const unlockedPasted = lockedFlags.filter((r) => !r.locked).map((r) => r.id)
    const lockedPasted = lockedFlags.filter((r) => r.locked).map((r) => r.id)
    if (lockedPasted.length > 0) issues.push('F1-4: pasted copies must be unlocked (UA1e.1d OD-d3)')
    if (unlockedPasted.length < 2) issues.push('F1-4: expected two unlocked pasted copies')
    try {
      const moveMixed = await bodyDragOnSelectedPaths(page, mixedPasted, false)
      assertClipboardMove(issues, 'F1-4 locked mix', mixedPasted, moveMixed, {
        minSelected: 2,
        minMovedIds: unlockedPasted,
        maxMovedIds: [],
      })
    } catch (err) {
      issues.push(`F1-4: ${err instanceof Error ? err.message : String(err)}`)
    }

    // F1-6: stroke Ctrl+C/V then body move (modifier semantics — Gate 24 has extended stroke coverage)
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(parseProject(readFileSync(UA1B4_FIXTURE, 'utf8'))))
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 2)
    const ink = page.locator('.ink').first()
    const inkBox = await ink.boundingBox()
    if (!inkBox) issues.push('F1-6 stroke: ink bbox missing')
    else {
      const ix = inkBox.x + inkBox.width / 2
      const iy = inkBox.y + inkBox.height / 2
      await page.mouse.click(ix, iy)
      await page.locator('.stage').focus()
      await page.keyboard.press('Control+C')
      await settle(page, 1)
      await page.keyboard.press('Control+V')
      await settle(page, 3)
      const strokeId = await page.evaluate(() => {
        const sel = document.querySelector('.ink.selected')
        return sel?.getAttribute('data-stroke-id') ?? null
      })
      if (!strokeId) issues.push('F1-6 stroke: pasted stroke not selected')
      else {
      const pastedInk = page.locator('.ink.selected').first()
      const pastedBox = await pastedInk.boundingBox()
      if (!pastedBox) issues.push('F1-6 stroke: pasted ink bbox missing')
      else {
      const px = pastedBox.x + pastedBox.width / 2
      const py = pastedBox.y + pastedBox.height / 2
      const beforePt = await page.evaluate((id) => {
        const s = window.__C2E_DRIVER__!.getDoc().strokes.find((x) => x.id === id)!
        return { x: s.points[0]!.x, y: s.points[0]!.y }
      }, strokeId)
      await page.mouse.move(px, py)
      await page.mouse.down()
      await page.mouse.move(px + 50, py + 40, { steps: 12 })
      await page.mouse.up()
      await settle(page, 3)
      const afterPt = await page.evaluate((id) => {
        const s = window.__C2E_DRIVER__!.getDoc().strokes.find((x) => x.id === id)!
        return { x: s.points[0]!.x, y: s.points[0]!.y }
      }, strokeId)
      if (Math.hypot(afterPt.x - beforePt.x, afterPt.y - beforePt.y) < 8) {
        issues.push('F1-6 stroke paste move did not translate')
      }
      }
      }
    }

    const docLive = (await page.evaluate(() =>
      JSON.parse(JSON.stringify(window.__C2E_DRIVER__!.getDoc())),
    )) as typeof doc
    const exported = await exportSheetSvg(docLive, null, { idPrefix: 'gate23' })
    if (!exported.svg.includes('fill=')) issues.push('export: expected fill attributes')

    if (issues.length === 0) {
      console.log('d5d0-ua1c3b2-multi-path-fill-appearance: PASS')
    } else {
      console.error('d5d0-ua1c3b2-multi-path-fill-appearance: FAIL')
      for (const issue of issues) console.error(`  - ${issue}`)
      process.exitCode = 1
    }
  } finally {
    await browser?.close()
    if (proc) stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})