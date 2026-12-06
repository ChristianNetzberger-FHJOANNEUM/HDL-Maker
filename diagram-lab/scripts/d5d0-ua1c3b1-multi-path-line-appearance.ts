/**
 * UA1c.3b.1 — multi graphic-path line appearance (Gate 22).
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

function seedDoc() {
  const doc = emptyDocument()
  const openA = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 80, y: 80 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 120, y: 0 },
    ],
    closed: false,
  })
  const openB = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 80, y: 140 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 100, y: 40 },
    ],
    closed: false,
  })
  const closed = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 280, y: 100 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 80, y: 0 },
      { x: 40, y: 60 },
    ],
    closed: true,
  })
  const control = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 480, y: 200 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 60, y: 0 },
    ],
    closed: false,
  })
  setGraphicPathStyle(doc, openA.id, {
    stroke: '#ff4400',
    strokeWidth: 2,
    strokeOpacity: 0.35,
    strokePattern: 'solid',
    markerStart: { shape: 'circleFilled', size: 8, sizeMode: 'absolute' },
  })
  setGraphicPathStyle(doc, openB.id, {
    stroke: '#2244aa',
    strokeWidth: 4,
    strokeOpacity: 0.75,
    strokePattern: 'dashed',
  })
  setGraphicPathStyle(doc, closed.id, {
    stroke: '#00aa66',
    strokeWidth: 1.5,
    strokeOpacity: 1,
    fill: '#ddeeff',
    fillTransparent: false,
    fillOpacity: 0.6,
  })
  setGraphicPathStyle(doc, control.id, { stroke: '#999999', strokeWidth: 1, strokeOpacity: 1 })
  const lockedA = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 200, y: 230 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 70, y: 0 },
    ],
    closed: false,
  })
  const lockedB = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 180, y: 270 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 90, y: 20 },
    ],
    closed: false,
  })
  setGraphicPathsLocked(doc, [lockedA.id, lockedB.id], true)
  return {
    doc,
    ids: { openA: openA.id, openB: openB.id, closed: closed.id, control: control.id, lockedA: lockedA.id, lockedB: lockedB.id },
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

async function readStrokeOpacities(page: import('playwright').Page, ids: string[]): Promise<number[]> {
  return page.evaluate((pathIds) => {
    const doc = window.__C2E_DRIVER__!.getDoc()
    return pathIds.map((id) => doc.graphicPaths.find((p) => p.id === id)?.style?.strokeOpacity ?? 1)
  }, ids)
}

async function selectedPathIdsFromDom(page: import('playwright').Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('.graphic-path.selected')]
      .map((el) => el.getAttribute('data-graphic-path-id'))
      .filter((id): id is string => Boolean(id)),
  )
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
  const found = await page.evaluate(() => {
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
  return found
}

async function marqueeWorldBox(
  page: import('playwright').Page,
  world: { x1: number; y1: number; x2: number; y2: number },
  opts: { alt?: boolean; shift?: boolean } = {},
): Promise<void> {
  const start = await findEmptyWorldPoint(page)
  const a = await page.evaluate(([wx, wy]) => window.__C2E_DRIVER__!.worldToClient(wx, wy), [start.wx, start.wy])
  const b = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x, y), [world.x2, world.y2])
  if (!a || !b) throw new Error('worldToClient failed for marquee')
  const stage = page.locator('.stage')
  const stageBox = await stage.boundingBox()
  if (!stageBox) throw new Error('stage missing for marquee')
  const toLocal = (p: { x: number; y: number }) => ({
    x: Math.max(4, Math.min(stageBox.width - 4, p.x - stageBox.x)),
    y: Math.max(4, Math.min(stageBox.height - 4, p.y - stageBox.y)),
  })
  const from = toLocal(a)
  const to = toLocal(b)
  if (opts.alt) await page.keyboard.down('Alt')
  if (opts.shift) await page.keyboard.down('Shift')
  await stage.dragTo(stage, { sourcePosition: from, targetPosition: to, force: true })
  if (opts.shift) await page.keyboard.up('Shift')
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
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('3b1 line', doc)))
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
    await settle(page, 2)

    // --- Fix1: real pointer + modifier selection (not driver-only) ---
    await pointerClickWorld(page, 140, 80)
    let domSel = await selectedPathIdsFromDom(page)
    if (domSel.length !== 1 || domSel[0] !== ids.openA) issues.push(`click: expected [openA], got ${domSel.join(',')}`)

    await marqueeWorldBox(page, { x1: 60, y1: 60, x2: 380, y2: 210 })
    domSel = await selectedPathIdsFromDom(page)
    const expectNormalMarquee = new Set([ids.openA, ids.openB, ids.closed])
    if (![ids.openA, ids.openB, ids.closed].every((id) => domSel.includes(id))) {
      issues.push(`marquee unlocked: expected openA,B,closed in ${domSel.join(',')}`)
    }
    if (domSel.includes(ids.lockedA) || domSel.includes(ids.lockedB)) {
      issues.push('marquee unlocked: locked paths must be excluded')
    }

    await pointerClickWorld(page, 140, 80)
    await pointerClickWorld(page, 235, 230, { alt: true, shift: true })
    domSel = await selectedPathIdsFromDom(page)
    if (!domSel.includes(ids.openA) || !domSel.includes(ids.lockedA)) {
      issues.push(`alt+shift click add locked: expected openA+lockedA got ${domSel.join(',')}`)
    }

    const geomLockedBefore = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return JSON.stringify({ x: p.x, y: p.y, points: p.points })
    }, ids.lockedA)

    await dragSliderToPercent(page, 'path-stroke-opacity', 40)
    const geomLockedAfter = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return JSON.stringify({ x: p.x, y: p.y, points: p.points })
    }, ids.lockedA)
    if (geomLockedBefore !== geomLockedAfter) issues.push('locked+unlocked appearance: geometry changed')

    await pointerClickWorld(page, 140, 80)
    await marqueeWorldBox(page, { x1: 160, y1: 215, x2: 400, y2: 310 }, { alt: true })
    domSel = await selectedPathIdsFromDom(page)
    if (!domSel.includes(ids.lockedA) || !domSel.includes(ids.lockedB)) {
      issues.push(`alt+marquee: expected both locked paths in ${domSel.join(',')}`)
    }

    await pointerClickWorld(page, 140, 80)
    await marqueeWorldBox(page, { x1: 60, y1: 60, x2: 380, y2: 210 }, { alt: true, shift: true })
    domSel = await selectedPathIdsFromDom(page)
    if (!domSel.includes(ids.openA) || !domSel.includes(ids.closed)) {
      issues.push(`alt+shift+marquee additive open+closed: got ${domSel.join(',')}`)
    }
    if ((await page.locator('[data-path-markers]').count()) !== 0) {
      issues.push('pointer open+closed: markers must be hidden')
    }
    if ((await page.locator('[data-appearance-fill], [data-attr="path-fill"]').count()) > 0) {
      issues.push('pointer open+closed: fill section must be hidden')
    }

  const controlStrokeBeforeFix = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return p.style?.stroke
    }, ids.control)

    const histFix = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await page.locator('[data-appearance-stroke-pattern="path-stroke-pattern"]').selectOption('dashed')
    await settle(page, 2)
    const histFixAfter = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    if (histFixAfter.past !== histFix.past + 1) issues.push('pointer open+closed: expected one history step')
    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    await settle(page, 2)

    const controlStrokeAfterFix = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!.style?.stroke
    }, ids.control)
    if (controlStrokeBeforeFix !== controlStrokeAfterFix) {
      issues.push('pointer open+closed: unselected control stroke changed')
    }

    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('3b1 line', doc)))
    await settle(page, 2)

    // Single selection regression (driver + panel smoke)
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectGraphicPathIds(sel), [ids.openA])
    await settle(page, 2)
    if ((await page.locator('[data-path-markers]').count()) !== 1) issues.push('single: marker section missing')
    if (!(await page.locator('[data-graphic-path-appearance]').isVisible())) issues.push('single: appearance panel missing')

    const beforeMarker = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return JSON.stringify(p.style?.markerStart ?? null)
    }, ids.openA)

    // Multi open — mixed opacity
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectGraphicPathIds(sel), [ids.openA, ids.openB])
    await settle(page, 2)
    if ((await page.locator('[data-appearance-opacity-mixed="path-stroke-opacity"]').count()) !== 1) {
      issues.push('multi: mixed opacity hint missing')
    }
    if ((await page.locator('[data-path-markers]').count()) !== 1) {
      issues.push('multi open: marker section visible for all-open selection (UA1c.3b.3)')
    }

    const opBeforeMix = await readStrokeOpacities(page, [ids.openA, ids.openB])
    const histBefore = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    if (histBefore.gesturing) issues.push('unexpected gesture before edit')

    await dragSliderToPercent(page, 'path-stroke-opacity', 50)
    const opAfter = await readStrokeOpacities(page, [ids.openA, ids.openB])
  if (Math.abs(opAfter[0]! - 0.5) > 0.02 || Math.abs(opAfter[1]! - 0.5) > 0.02) {
      issues.push(`multi: opacity batch expected ~0.5 got ${opAfter.join(',')}`)
    }
    const histAfter = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    if (histAfter.past !== histBefore.past + 1) issues.push(`multi: expected one history step, past=${histAfter.past}`)

    const markerAfterLine = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return JSON.stringify(p.style?.markerStart ?? null)
    }, ids.openA)
    if (markerAfterLine !== beforeMarker) issues.push('marker changed after line-only opacity edit')

    // Undo restores individuals
    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    await settle(page, 2)
    const opUndone = await readStrokeOpacities(page, [ids.openA, ids.openB])
    if (Math.abs(opUndone[0]! - opBeforeMix[0]!) > 0.02 || Math.abs(opUndone[1]! - opBeforeMix[1]!) > 0.02) {
      issues.push(`undo: expected individual baselines ${opBeforeMix} got ${opUndone}`)
    }

    // Mixed open+closed — intersection UI
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectGraphicPathIds(sel), [ids.openA, ids.closed])
    await settle(page, 2)
    if ((await page.locator('[data-path-markers]').count()) !== 0) issues.push('open+closed: markers hidden')
    if ((await page.locator('[data-appearance-fill], [data-attr="path-fill"]').count()) > 0) {
      issues.push('open+closed: fill section should be hidden')
    }
    const fillBefore = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return p.style?.fill
    }, ids.closed)

    await page.locator('[data-appearance-stroke-pattern="path-stroke-pattern"]').selectOption('dotted')
    await settle(page, 2)
    const patA = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return p.style?.strokePattern ?? 'solid'
    }, ids.openA)
    const patC = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return p.style?.strokePattern ?? 'solid'
    }, ids.closed)
    if (patA !== 'dotted' || patC !== 'dotted') issues.push('open+closed: pattern batch failed')

    const fillAfter = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return p.style?.fill
    }, ids.closed)
    if (fillBefore !== fillAfter) issues.push('open+closed: fill changed')

    const controlStrokeBefore = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return p.style?.stroke
    }, ids.control)

    // Locked path in multi selection via pointer (D1)
    await pointerClickWorld(page, 140, 80)
    await pointerClickWorld(page, 235, 230, { alt: true, shift: true })
    await settle(page, 2)
    const widthInput = page.locator('input[data-appearance-width="path-stroke-width"]')
    await widthInput.click()
    await widthInput.fill('6')
    await widthInput.press('Enter')
    await settle(page, 2)
    const wLocked = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style!.strokeWidth!
    }, ids.lockedA)
    const wOpen = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style!.strokeWidth!
    }, ids.openA)
    if (Math.abs(wLocked - 6) > 0.1 || Math.abs(wOpen - 6) > 0.1) {
      issues.push(`pointer locked+unlocked width batch expected 6 got locked=${wLocked} open=${wOpen}`)
    }

    const controlStrokeAfter = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)!.style?.stroke
    }, ids.control)
    if (controlStrokeBefore !== controlStrokeAfter) issues.push('unselected control path stroke changed')

    const docLive = (await page.evaluate(() =>
      JSON.parse(JSON.stringify(window.__C2E_DRIVER__!.getDoc())),
    )) as typeof doc
    const exported = await exportSheetSvg(docLive, null, { idPrefix: 'gate22' })
    if (!exported.svg.includes('stroke-opacity')) issues.push('export: missing stroke-opacity in fixture export')

    if (issues.length === 0) {
      console.log('d5d0-ua1c3b1-multi-path-line-appearance: PASS')
    } else {
      console.error('d5d0-ua1c3b1-multi-path-line-appearance: FAIL')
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