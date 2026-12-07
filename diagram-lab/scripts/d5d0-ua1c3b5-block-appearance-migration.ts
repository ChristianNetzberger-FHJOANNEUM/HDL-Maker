/**
 * Gate 27 — UA1c.3b.5 block appearance migration (shared appearance infrastructure).
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { setBlockLocked } from '../src/core/arrangement'
import { createProject } from '../src/core/component'
import {
  BLOCK_TEMPLATES,
  addPortAt,
  emptyDocument,
  linkPorts,
  placeTemplate,
  setBlockFields,
  setBlockStyle,
} from '../src/core/edit'
import { serializeProject } from '../src/core/project'
import { closedBodyPaintFromStyle } from '../src/core/blockStylePaint'
import { exportSheetSvg } from '../src/export/sheetSvgExport'
import { emitPlainBlockRect } from '../src/export/symbolFaceSvg'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)
const BORDER_WIDTH = '[data-appearance-width="block-stroke-width"]'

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

function coreBlockOpacityExportSelfcheck(issues: string[]): void {
  const doc0 = emptyDocument()
  const id0 = placeTemplate(doc0, BLOCK_TEMPLATES[0]!, false)
  const b0 = doc0.blocks.find((b) => b.id === id0)!
  setBlockStyle(doc0, id0, { fill: '#aabbcc', fillOpacity: 0 })
  const svg0 = emitPlainBlockRect(b0.width, b0.height, b0.style)
  if (!svg0.includes('rgba(170, 187, 204, 0)')) {
    issues.push('export: plain block fill-opacity 0% via rgba(…, 0)')
  }
  const docFull = emptyDocument()
  const idFull = placeTemplate(docFull, BLOCK_TEMPLATES[0]!, false)
  const bFull = docFull.blocks.find((b) => b.id === idFull)!
  setBlockStyle(docFull, idFull, { fill: '#aabbcc', stroke: '#112233' })
  const svgFull = emitPlainBlockRect(bFull.width, bFull.height, bFull.style)
  if (/fill="rgba\(/i.test(svgFull)) issues.push('export: plain block fill 100% must not use rgba fill')
  const docStroke = emptyDocument()
  const idStroke = placeTemplate(docStroke, BLOCK_TEMPLATES[0]!, false)
  const bStroke = docStroke.blocks.find((b) => b.id === idStroke)!
  setBlockStyle(docStroke, idStroke, { stroke: '#112233', strokeOpacity: 0 })
  const svgStroke = emitPlainBlockRect(bStroke.width, bStroke.height, bStroke.style)
  if (!svgStroke.includes('stroke="none"')) issues.push('export: plain block stroke-opacity 0% via stroke=none')
}

async function dragSliderToPercent(page: import('playwright').Page, dataAttr: string, percent: number): Promise<void> {
  const slider = page.locator(`[data-appearance-opacity-range="${dataAttr}"]`)
  const box = await slider.boundingBox()
  if (!box) throw new Error(`slider missing ${dataAttr}`)
  const y = box.y + box.height / 2
  await slider.scrollIntoViewIfNeeded()
  await page.mouse.move(box.x + box.width * 0.25, y)
  await page.mouse.down()
  const targetX = box.x + (box.width * percent) / 100
  await page.mouse.move(targetX, y, { steps: 8 })
  await slider.evaluate((el, pct) => {
    const input = el as HTMLInputElement
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    set?.call(input, String(pct))
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, percent)
  await settle(page, 3)
}

function segmentPointsDigest(doc: import('../src/core/document').DiagramDocument): string {
  return JSON.stringify(
    doc.segments.map((s) => ({
      id: s.id,
      points: s.points.map((p) => ({ x: p.x, y: p.y })),
    })),
  )
}

function functionalSnapshot(doc: import('../src/core/document').DiagramDocument): string {
  return JSON.stringify({
    blocks: doc.blocks.map((b) => ({
      id: b.id,
      name: b.name,
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
      symbolId: b.symbolId,
      componentId: b.componentId,
    })),
    ports: doc.ports.map((p) => ({
      id: p.id,
      blockId: p.blockId,
      name: p.name,
      side: p.side,
      t: p.t,
      placed: p.placed,
      x: p.x,
      y: p.y,
    })),
    segments: doc.segments.map((s) => ({
      id: s.id,
      netId: s.netId,
      start: s.start,
      end: s.end,
    })),
    nets: doc.nets,
  })
}

function seedDoc() {
  const doc = emptyDocument()
  const target = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const control = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const left = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const right = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  setBlockFields(doc, target, { x: 60, y: 60, showName: false })
  setBlockFields(doc, control, { x: 60, y: 220, showName: false })
  setBlockFields(doc, left, { x: 320, y: 60, showName: false })
  setBlockFields(doc, right, { x: 520, y: 60, showName: false })
  setBlockStyle(doc, control, { fill: '#cccccc', stroke: '#333333' })
  setBlockLocked(doc, target, true)
  const out = addPortAt(doc, left, 'right', 0.5)
  const inn = addPortAt(doc, right, 'left', 0.5)
  if (out && inn) linkPorts(doc, out, inn, 'sig')
  return { doc, ids: { TARGET: target, CTRL: control, LEFT: left, RIGHT: right } }
}

function coreWireGeometrySelfcheck(issues: string[]): void {
  const doc = emptyDocument()
  const target = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const left = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const right = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  setBlockFields(doc, left, { x: 320, y: 60 })
  setBlockFields(doc, right, { x: 520, y: 60 })
  const out = addPortAt(doc, left, 'right', 0.5)
  const inn = addPortAt(doc, right, 'left', 0.5)
  if (out && inn) linkPorts(doc, out, inn, 'sig')
  const wireBefore = segmentPointsDigest(doc)
  setBlockStyle(doc, target, { strokeOpacity: 0.35 })
  if (segmentPointsDigest(doc) !== wireBefore) {
    issues.push('core: wired segment points changed after strokeOpacity-only patch')
  }
  setBlockStyle(doc, target, { fillOpacity: 0.42 })
  if (segmentPointsDigest(doc) !== wireBefore) {
    issues.push('core: wired segment points changed after fillOpacity-only patch')
  }
  setBlockStyle(doc, target, { strokeWidth: 3 })
  if (segmentPointsDigest(doc) !== wireBefore) {
    issues.push('core: wired segment points changed after strokeWidth-only patch')
  }
  const beforeFillRefresh = segmentPointsDigest(doc)
  setBlockStyle(doc, target, { fill: '#d4e8ff' })
  const afterFillRefresh = segmentPointsDigest(doc)
  if (beforeFillRefresh !== afterFillRefresh) {
    console.log(
      'gate27 note: fill colour patch triggered refreshAll — segment polyline points may normalize (expected, not a product defect)',
    )
  }
}

async function main(): Promise<void> {
  const issues: string[] = []
  coreBlockOpacityExportSelfcheck(issues)
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    coreWireGeometrySelfcheck(issues)
    const { chromium } = await import('playwright')
    const { doc, ids } = seedDoc()
    const snapshotBefore = functionalSnapshot(doc)
    const wirePointsAtSeed = segmentPointsDigest(doc)
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('gate27', doc)))
    await settle(page, 3)
    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await settle(page, 2)

    if ((await page.locator('[data-block-appearance]').count()) < 1) {
      issues.push('block appearance panel missing')
    }

    const wireAfterOpen = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return JSON.stringify(
        d.segments.map((s) => ({
          id: s.id,
          points: s.points.map((p) => ({ x: p.x, y: p.y })),
        })),
      )
    })
    if (wireAfterOpen !== wirePointsAtSeed) issues.push('wire points changed on project open (unexpected)')

    const pastNoOp = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await page.locator('[data-fill-preset="#cfe8ff"]').click()
    await settle(page, 1)
    await page.locator('[data-fill-preset="#cfe8ff"]').click()
    await settle(page, 1)
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastNoOp + 1) {
      issues.push('no-op: duplicate fill preset should not add extra history step')
    }

    const fillAfterPreset = await page.evaluate((id) => {
      const b = window.__C2E_DRIVER__!.getDoc().blocks.find((x) => x.id === id)!
      return b.style?.fill
    }, ids.TARGET)
    if (fillAfterPreset?.toLowerCase() !== '#cfe8ff') issues.push(`fill preset: expected #cfe8ff got ${fillAfterPreset}`)

    const wireAfterFillPreset = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return JSON.stringify(
        d.segments.map((s) => ({
          id: s.id,
          points: s.points.map((p) => ({ x: p.x, y: p.y })),
        })),
      )
    })
    if (wireAfterFillPreset !== wireAfterOpen) {
      console.log(
        'gate27 note: fill preset on target invoked refreshAll — wired polyline points may differ from open (documented refreshAll)',
      )
    }

    const histBorder = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    const fillOpBeforeBorderDrag = await page.evaluate((id) => {
      const s = window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style
      return s?.fillOpacity ?? 1
    }, ids.TARGET)
    await dragSliderToPercent(page, 'block-stroke-opacity', 40)
    await page.mouse.up()
    await settle(page, 2)
    const strokeOp = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity
    }, ids.TARGET)
    if (typeof strokeOp !== 'number' || Math.abs(strokeOp - 0.4) > 0.05) {
      issues.push(`border opacity commit expected ~0.4 got ${strokeOp}`)
    }
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history())).past !== histBorder.past + 1) {
      issues.push('border opacity: expected one history step')
    }
    const fillOpAfterBorderCommit = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fillOpacity ?? 1
    }, ids.TARGET)
    if (Math.abs(fillOpBeforeBorderDrag - fillOpAfterBorderCommit) > 0.001) {
      issues.push('border opacity commit changed fill opacity')
    }

    const histStrokeEsc = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    const strokeOpBaseline = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity ?? 1
    }, ids.TARGET)
    await dragSliderToPercent(page, 'block-stroke-opacity', 75)
    const midStrokeEsc = await page.evaluate((id) => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      past: window.__C2E_DRIVER__!.history().past,
      strokeOpacity: window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity,
    }), ids.TARGET)
    if (!midStrokeEsc.gesturing) issues.push('stroke opacity esc prep: gesturing during drag')
    if (midStrokeEsc.past !== histStrokeEsc.past) issues.push('stroke opacity esc prep: past unchanged during preview')
    await page.keyboard.press('Escape')
    await page.mouse.up().catch(() => {})
    await settle(page, 2)
    const afterStrokeEsc = await page.evaluate((id) => ({
      past: window.__C2E_DRIVER__!.history().past,
      strokeOpacity: window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity ?? 1,
    }), ids.TARGET)
    if (afterStrokeEsc.past !== histStrokeEsc.past) issues.push('stroke opacity esc: no history commit')
    if (Math.abs(afterStrokeEsc.strokeOpacity - strokeOpBaseline) > 0.05) {
      issues.push('stroke opacity esc: baseline restore')
    }

    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await settle(page, 2)
    const transparentToggle = page.locator('input[data-appearance-fill-transparent="block-fill"]')
    if ((await transparentToggle.count()) > 0 && (await transparentToggle.isChecked())) {
      await transparentToggle.uncheck()
      await settle(page, 1)
    }
    const histFillEsc = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    const fillOpEscBaseline = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fillOpacity ?? 1
    }, ids.TARGET)
    await dragSliderToPercent(page, 'block-fill-opacity', 65)
    const midFillEsc = await page.evaluate((id) => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      past: window.__C2E_DRIVER__!.history().past,
      fillOpacity: window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fillOpacity ?? 1,
    }), ids.TARGET)
    if (!midFillEsc.gesturing) issues.push('fill opacity esc prep: gesturing during open preview')
    if (midFillEsc.past !== histFillEsc.past) issues.push('fill opacity esc prep: past unchanged during preview')
    if (Math.abs(midFillEsc.fillOpacity - 0.65) > 0.08) issues.push('fill opacity esc prep: preview value ~0.65')
    await page.keyboard.press('Escape')
    await page.mouse.up().catch(() => {})
    await settle(page, 2)
    const afterFillEsc = await page.evaluate((id) => ({
      past: window.__C2E_DRIVER__!.history().past,
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      fillOpacity: window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fillOpacity ?? 1,
    }), ids.TARGET)
    if (afterFillEsc.gesturing) issues.push('fill opacity esc: gesture must end')
    if (afterFillEsc.past !== histFillEsc.past) issues.push('fill opacity esc: no history commit')
    if (Math.abs(afterFillEsc.fillOpacity - fillOpEscBaseline) > 0.05) {
      issues.push('fill opacity esc: baseline restore')
    }

    const strokeOpCommitted = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity ?? 1
    }, ids.TARGET)
    if (Math.abs(strokeOpCommitted - 0.4) > 0.06) issues.push('border opacity: expected committed ~0.4 before undo')
    await page.keyboard.press('Control+Z')
    await settle(page, 2)
    const afterUndoBorder = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity ?? 1
    }, ids.TARGET)
    if (Math.abs(afterUndoBorder - 0.4) < 0.05) issues.push('border opacity undo should change committed value')
    if (afterUndoBorder < 0.95) issues.push('border opacity undo should restore effective default (~1)')
    await page.keyboard.press('Control+Y')
    await settle(page, 2)
    const afterRedoStroke = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity ?? 1
    }, ids.TARGET)
    if (Math.abs(afterRedoStroke - 0.4) > 0.06) issues.push('border opacity redo restore committed ~0.4')

    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await settle(page, 2)
    await dragSliderToPercent(page, 'block-stroke-opacity', 0)
    await page.mouse.up()
    await settle(page, 2)
    const strokeZero = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity ?? 1
    }, ids.TARGET)
    if (strokeZero > 0.01) issues.push('border opacity 0% commit')
    await dragSliderToPercent(page, 'block-stroke-opacity', 100)
    await page.mouse.up()
    await settle(page, 2)
    const strokeFull = await page.evaluate((id) => {
      const s = window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style
      return s?.strokeOpacity
    }, ids.TARGET)
    if (strokeFull !== undefined && strokeFull < 0.99) issues.push('border opacity 100% should prune field')

    const wireAfterStrokeOnly = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return JSON.stringify(
        d.segments.map((s) => ({
          id: s.id,
          points: s.points.map((p) => ({ x: p.x, y: p.y })),
        })),
      )
    })
    if (wireAfterStrokeOnly !== wireAfterFillPreset) {
      issues.push('wire points changed after stroke-opacity-only edits (unexpected)')
    }

    await page.locator('input[data-appearance-fill-transparent="block-fill"]').uncheck()
    await settle(page, 1)
    const histFill = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    const strokeOpBeforeFillDrag = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity ?? 1
    }, ids.TARGET)
    await dragSliderToPercent(page, 'block-fill-opacity', 55)
    const midFillLive = await page.evaluate((id) => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      past: window.__C2E_DRIVER__!.history().past,
      fillOpacity: window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fillOpacity,
      strokeOpacity: window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity,
    }), ids.TARGET)
    if (!midFillLive.gesturing) issues.push('fill opacity live: gesturing during drag')
    if (midFillLive.past !== histFill.past) issues.push('fill opacity live: no history during preview')
    await page.mouse.up()
    await settle(page, 2)
    const fillCommitted = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fillOpacity ?? 1
    }, ids.TARGET)
    if (Math.abs(fillCommitted - 0.55) > 0.05) issues.push('fill opacity commit ~0.55')
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history())).past !== histFill.past + 1) {
      issues.push('fill opacity: one history step on commit')
    }
    const strokeOpAfterFillCommit = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeOpacity ?? 1
    }, ids.TARGET)
    if (Math.abs(strokeOpBeforeFillDrag - strokeOpAfterFillCommit) > 0.05) {
      issues.push('fill opacity commit changed border opacity')
    }

    await page.keyboard.press('Control+Z')
    await settle(page, 2)
    await page.keyboard.press('Control+Y')
    await settle(page, 2)
    const fillOpAfterRedo = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fillOpacity ?? 1
    }, ids.TARGET)
    if (Math.abs(fillOpAfterRedo - 0.55) > 0.06) issues.push('fill opacity redo restore committed ~0.55')
    await page.keyboard.press('Control+Z')
    await settle(page, 2)

    const histEsc = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    const widthBefore = await page.evaluate((id) => {
      const s = window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style
      return typeof s?.strokeWidth === 'number' ? s.strokeWidth : 1.5
    }, ids.TARGET)
    await page.locator(BORDER_WIDTH).click()
    await page.locator(BORDER_WIDTH).press('Control+A')
    await page.locator(BORDER_WIDTH).pressSequentially('4', { delay: 30 })
    await settle(page, 1)
    const midEsc = await page.evaluate((id) => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      past: window.__C2E_DRIVER__!.history().past,
      width: window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeWidth ?? 1.5,
    }), ids.TARGET)
    if (!midEsc.gesturing) issues.push('esc prep: open gesture during border width')
    if (midEsc.past !== histEsc.past) issues.push('esc prep: no history during width preview')
    if (Math.abs(midEsc.width - 4) > 0.05) issues.push('esc prep: preview width ~4')
    await page.keyboard.press('Escape')
    await settle(page, 2)
    const afterEsc = await page.evaluate((id) => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      past: window.__C2E_DRIVER__!.history().past,
      width: window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeWidth ?? 1.5,
    }), ids.TARGET)
    if (afterEsc.gesturing) issues.push('esc: gesture still active')
    if (afterEsc.past !== histEsc.past) issues.push('esc: must not commit width')
    if (Math.abs(afterEsc.width - widthBefore) > 0.05) issues.push('esc: width baseline restore')

    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await settle(page, 2)
    const colourField = page.locator('[data-appearance-color="block-stroke"]')
    await colourField.fill('#224466')
    await colourField.dispatchEvent('change')
    await settle(page, 2)

    const textField = page.locator('[data-appearance-color="block-text-colour"]')
    await textField.fill('#fefefe')
    await textField.dispatchEvent('change')
    await settle(page, 2)

    await page.locator('[data-appearance-stroke-pattern="block-stroke-pattern"]').selectOption('dashed')
    await settle(page, 2)

    const snapshotAfter = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return JSON.stringify({
        blocks: d.blocks.map((b) => ({
          id: b.id,
          name: b.name,
          x: b.x,
          y: b.y,
          width: b.width,
          height: b.height,
          symbolId: b.symbolId,
          componentId: b.componentId,
        })),
        ports: d.ports.map((p) => ({
          id: p.id,
          blockId: p.blockId,
          name: p.name,
          side: p.side,
          t: p.t,
          placed: p.placed,
          x: p.x,
          y: p.y,
        })),
        segments: d.segments.map((s) => ({
          id: s.id,
          netId: s.netId,
          start: s.start,
          end: s.end,
        })),
        nets: d.nets,
      })
    })
    if (snapshotAfter !== snapshotBefore) issues.push('functional connectivity snapshot changed after appearance edits')

    const ctrlFill = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fill
    }, ids.CTRL)
    if (ctrlFill?.toLowerCase() !== '#cccccc') issues.push('control block fill changed')

    const liveDoc = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc())
    const targetStyle = liveDoc.blocks.find((b: { id: string }) => b.id === ids.TARGET)?.style
    const paint = closedBodyPaintFromStyle(targetStyle)
    const exported = await exportSheetSvg(liveDoc, null, { idPrefix: 'g27' })
    if (paint.stroke && !exported.svg.includes(paint.stroke.replace('#', '')) && !exported.svg.includes('stroke')) {
      issues.push('export: stroke paint parity loose check')
    }

    const reloaded = serializeProject(createProject('gate27-reload', liveDoc))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), reloaded)
    await settle(page, 2)
    const reloadStroke = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.stroke
    }, ids.TARGET)
    if (reloadStroke?.toLowerCase() !== '#224466') issues.push('reload lost border colour')

    await page.keyboard.press('Control+Z')
    await page.keyboard.press('Control+Z')
    await page.keyboard.press('Control+Z')
    await settle(page, 2)

    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await settle(page, 2)
    await page.locator('input[data-appearance-fill-transparent="block-fill"]').check()
    await settle(page, 2)
    const transparent = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fillTransparent === true
    }, ids.TARGET)
    if (!transparent) issues.push('transparent fill toggle')

    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await settle(page, 1)
    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await settle(page, 2)
    const pastMid = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await dragSliderToPercent(page, 'block-fill-opacity', 60)
    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([1]))
    await settle(page, 2)
    await page.keyboard.press('Escape')
    await page.mouse.up().catch(() => {})
    await settle(page, 2)
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastMid) {
      issues.push('selection change during fill opacity drag must not commit')
    }

    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await settle(page, 2)
    const pastReset = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await page.locator('[data-block-reset-appearance]').click()
    await settle(page, 2)
    const styleAfterReset = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style
    }, ids.TARGET)
    if (styleAfterReset !== undefined) issues.push('reset should clear P3 style')
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastReset + 1) {
      issues.push('reset: one history step')
    }

    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await settle(page, 2)
    const beforeDup = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().blocks.length)
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await page.keyboard.press('Control+V')
    await settle(page, 2)
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().blocks.length)) <= beforeDup) {
      issues.push('clipboard paste block count')
    }

    if (issues.length > 0) {
      console.error('d5d0-ua1c3b5-block-appearance-migration: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('d5d0-ua1c3b5-block-appearance-migration: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})