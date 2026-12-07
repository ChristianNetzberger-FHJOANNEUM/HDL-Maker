/**
 * Gate 28 — UA1c.3b.6 multi-block appearance.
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
import {
  applyBlockFillColour,
  applyBlockFillOpacity,
  applyBlockStrokePattern,
  applyBlockStrokeWidth,
} from '../src/core/appearance/blockAppearance'
import { resetBenchInstrumentation, setBenchInstrumentation, snapshotBenchInstrumentation } from '../src/core/benchInstrumentation'
import { serializeProject } from '../src/core/project'
import { exportSheetSvg } from '../src/export/sheetSvgExport'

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

function functionalSnapshot(doc: import('../src/core/document').DiagramDocument): string {
  return JSON.stringify({
    blocks: doc.blocks.map((b) => ({
      id: b.id,
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
    })),
    ports: doc.ports.map((p) => ({ id: p.id, blockId: p.blockId })),
    segments: doc.segments.map((s) => ({ id: s.id, netId: s.netId, start: s.start, end: s.end })),
    nets: doc.nets,
  })
}

function segmentPointsDigest(doc: import('../src/core/document').DiagramDocument): string {
  return JSON.stringify(
    doc.segments.map((s) => ({
      id: s.id,
      points: s.points.map((p) => ({ x: p.x, y: p.y })),
    })),
  )
}

function seedDoc() {
  const doc = emptyDocument()
  const t0 = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const t1 = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const t2 = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const ctrl = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const left = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const right = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  setBlockFields(doc, t0, { x: 40, y: 60, showName: false })
  setBlockFields(doc, t1, { x: 160, y: 60, showName: false })
  setBlockFields(doc, t2, { x: 280, y: 60, showName: false })
  setBlockFields(doc, ctrl, { x: 40, y: 220, showName: false })
  setBlockFields(doc, left, { x: 480, y: 60, showName: false })
  setBlockFields(doc, right, { x: 640, y: 60, showName: false })
  setBlockStyle(doc, t0, { fill: '#aabbcc', stroke: '#111111' })
  setBlockStyle(doc, t1, { fill: '#ddeeff', strokeWidth: 2 })
  setBlockStyle(doc, t2, { fill: '#112233' })
  setBlockStyle(doc, ctrl, { fill: '#cccccc', stroke: '#333333' })
  setBlockLocked(doc, t1, true)
  const out = addPortAt(doc, left, 'right', 0.5)
  const inn = addPortAt(doc, right, 'left', 0.5)
  if (out && inn) linkPorts(doc, out, inn, 'sig')
  return {
    doc,
    ids: { T0: t0, T1: t1, T2: t2, CTRL: ctrl },
    targets: [t0, t1, t2],
    indices: [0, 1, 2],
  }
}

function coreRefreshSelfcheck(issues: string[]): void {
  const doc = emptyDocument()
  const ids = [0, 1, 2].map(() => placeTemplate(doc, BLOCK_TEMPLATES[0]!, false))
  setBenchInstrumentation(true)
  resetBenchInstrumentation()
  applyBlockFillColour(doc, ids, '#eeddcc')
  if (snapshotBenchInstrumentation().refreshAllCalls !== 1) {
    issues.push(`core: fill batch expected 1 refreshAll got ${snapshotBenchInstrumentation().refreshAllCalls}`)
  }
  resetBenchInstrumentation()
  applyBlockFillOpacity(doc, ids, 0.5)
  if (snapshotBenchInstrumentation().refreshAllCalls !== 0) {
    issues.push(`core: opacity batch expected 0 refreshAll got ${snapshotBenchInstrumentation().refreshAllCalls}`)
  }
  resetBenchInstrumentation()
  applyBlockStrokeWidth(doc, ids, 3)
  if (snapshotBenchInstrumentation().refreshAllCalls !== 0) {
    issues.push(`core: width batch expected 0 refreshAll got ${snapshotBenchInstrumentation().refreshAllCalls}`)
  }
  setBenchInstrumentation(false)
  resetBenchInstrumentation()
  applyBlockFillOpacity(doc, ids, 0.5)
  applyBlockFillOpacity(doc, ids, 0.5)
}

function coreWireBatchSelfcheck(issues: string[]): void {
  const doc = emptyDocument()
  const blocks = [0, 1, 2].map(() => placeTemplate(doc, BLOCK_TEMPLATES[0]!, false))
  const left = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const right = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  setBlockFields(doc, left, { x: 400, y: 60 })
  setBlockFields(doc, right, { x: 560, y: 60 })
  const out = addPortAt(doc, left, 'right', 0.5)
  const inn = addPortAt(doc, right, 'left', 0.5)
  if (out && inn) linkPorts(doc, out, inn, 'sig')
  const topoBefore = functionalSnapshot(doc)
  const wireBefore = segmentPointsDigest(doc)
  applyBlockStrokeWidth(doc, blocks, 2.5)
  if (segmentPointsDigest(doc) !== wireBefore) {
    issues.push('core: wire points changed after batch strokeWidth-only')
  }
  if (functionalSnapshot(doc) !== topoBefore) {
    issues.push('core: topology changed after batch strokeWidth-only')
  }
  const wireBeforePattern = segmentPointsDigest(doc)
  applyBlockStrokePattern(doc, blocks, 'dashed')
  if (segmentPointsDigest(doc) !== wireBeforePattern) {
    issues.push('core: wire points changed after batch strokePattern-only')
  }
  if (functionalSnapshot(doc) !== topoBefore) {
    issues.push('core: topology changed after batch strokePattern-only')
  }
  const wireBeforeFill = segmentPointsDigest(doc)
  applyBlockFillColour(doc, blocks, '#ddeeff')
  const wireAfterFill = segmentPointsDigest(doc)
  if (functionalSnapshot(doc) !== topoBefore) {
    issues.push('core: topology changed after batch fill colour (refreshAll)')
  }
  if (wireBeforeFill !== wireAfterFill) {
    console.log(
      'gate28 note: batch fill colour may normalize segment polylines via refreshAll (topology unchanged — expected)',
    )
  }
}

function coreBatchScaleRefreshSelfcheck(issues: string[]): void {
  for (const n of [1, 10, 50] as const) {
    const doc = emptyDocument()
    const ids = Array.from({ length: n }, () => placeTemplate(doc, BLOCK_TEMPLATES[0]!, false))
    setBenchInstrumentation(true)
    resetBenchInstrumentation()
    applyBlockFillColour(doc, ids, '#c0c0c0')
    const fillRefreshes = snapshotBenchInstrumentation().refreshAllCalls
    resetBenchInstrumentation()
    applyBlockFillOpacity(doc, ids, 0.33)
    const opRefreshes = snapshotBenchInstrumentation().refreshAllCalls
    setBenchInstrumentation(false)
    resetBenchInstrumentation()
    if (fillRefreshes !== 1) {
      issues.push(`core: N=${n} fill batch expected 1 refreshAll got ${fillRefreshes}`)
    }
    if (opRefreshes !== 0) {
      issues.push(`core: N=${n} opacity batch expected 0 refreshAll got ${opRefreshes}`)
    }
  }
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    coreRefreshSelfcheck(issues)
    coreWireBatchSelfcheck(issues)
    coreBatchScaleRefreshSelfcheck(issues)
    const { doc, ids, targets, indices } = seedDoc()
    const snapshotBefore = functionalSnapshot(doc)
    const endpointGapsSeed = 0
    const fillsBefore = Object.fromEntries(targets.map((id) => [id, doc.blocks.find((b) => b.id === id)!.style?.fill]))

    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    const { chromium } = await import('playwright')
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('gate28', doc)))
    await settle(page, 3)
    await page.locator('[data-tool-id="select"]').click()

    await page.evaluate((ix) => window.__C2E_DRIVER__!.selectBlocksByIndices(ix), indices)
    await settle(page, 2)
    if ((await page.locator('[data-block-appearance]').count()) < 1) {
      issues.push('multi: block appearance panel missing')
    }
    if ((await page.locator('[data-appearance-color-mixed="block-fill"]').count()) < 1) {
      issues.push('multi: mixed fill hint missing')
    }
    const pastOpen = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await settle(page, 1)
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastOpen) {
      issues.push('multi: opening inspector must not add history')
    }
    const resetBtn = page.locator('[data-block-reset-appearance]')
    if ((await resetBtn.count()) < 1) issues.push('multi: reset control missing')
    else if (!(await resetBtn.isDisabled())) issues.push('multi: reset must stay disabled (OD-6.1)')

    await page.evaluate((ix) => window.__C2E_DRIVER__!.selectBlocksByIndices([ix[0]!]), [indices[0]])
    await settle(page, 2)
    if ((await page.locator('[data-block-appearance]').count()) < 1) issues.push('single regression: panel hidden')

    await page.evaluate((ix) => window.__C2E_DRIVER__!.selectBlocksByIndices(ix), indices)
    await settle(page, 2)
    const distinctSeedFills = new Set(
      targets.map((id) => (fillsBefore[id] ?? '').toLowerCase()).filter(Boolean),
    )
    if (distinctSeedFills.size < 2) {
      issues.push('M3b6-5 prep: expected distinct per-block fill baselines at multi-select')
    }

    const histFill = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await page.locator('[data-fill-preset="#cfe8ff"]').click()
    await settle(page, 2)
    const fillsAfter = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return sel.map((id) => d.blocks.find((b) => b.id === id)!.style?.fill?.toLowerCase())
    }, targets)
    if (!fillsAfter.every((f) => f === '#cfe8ff')) issues.push('multi fill preset batch failed')
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history())).past !== histFill.past + 1) {
      issues.push('multi fill: one history step')
    }

    await page.keyboard.press('Control+Z')
    await settle(page, 2)
    for (const id of targets) {
      const restored = await page.evaluate((bid) => {
        return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === bid)!.style?.fill
      }, id)
      const expected = fillsBefore[id]
      if ((restored ?? undefined) !== (expected ?? undefined) && restored?.toLowerCase() !== expected?.toLowerCase()) {
        issues.push(`undo fill: block ${id} baseline`)
      }
    }

    await page.keyboard.press('Control+Y')
    await settle(page, 2)
    const redoFills = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return sel.every((id) => d.blocks.find((b) => b.id === id)!.style?.fill?.toLowerCase() === '#cfe8ff')
    }, targets)
    if (!redoFills) issues.push('redo fill batch')

    const colourField = page.locator('[data-appearance-color="block-stroke"]')
    await colourField.fill('#445566')
    await colourField.dispatchEvent('change')
    await settle(page, 2)
    const strokeBatch = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return sel.every((id) => d.blocks.find((b) => b.id === id)!.style?.stroke?.toLowerCase() === '#445566')
    }, targets)
    if (!strokeBatch) issues.push('multi stroke colour batch')
    const lockedStroke = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.stroke
    }, ids.T1)
    if (lockedStroke?.toLowerCase() !== '#445566') issues.push('locked block T1 stroke batch')

    await page.locator(BORDER_WIDTH).click()
    await page.locator(BORDER_WIDTH).press('Control+A')
    await page.locator(BORDER_WIDTH).pressSequentially('3', { delay: 30 })
    await page.locator(BORDER_WIDTH).press('Enter')
    await settle(page, 2)
    const widthBatch = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return sel.every((id) => {
        const w = d.blocks.find((b) => b.id === id)!.style?.strokeWidth
        return typeof w === 'number' && Math.abs(w - 3) < 0.05
      })
    }, targets)
    if (!widthBatch) issues.push('multi border width batch')
    const wireBeforeWidth = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return JSON.stringify(
        d.segments.map((s) => ({
          id: s.id,
          points: s.points.map((p) => ({ x: p.x, y: p.y })),
        })),
      )
    })
    await page.locator(BORDER_WIDTH).click()
    await page.locator(BORDER_WIDTH).press('Control+A')
    await page.locator(BORDER_WIDTH).pressSequentially('3.5', { delay: 20 })
    await page.locator(BORDER_WIDTH).press('Enter')
    await settle(page, 2)
    const wireAfterWidthOnly = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return JSON.stringify(
        d.segments.map((s) => ({
          id: s.id,
          points: s.points.map((p) => ({ x: p.x, y: p.y })),
        })),
      )
    })
    if (wireAfterWidthOnly !== wireBeforeWidth) issues.push('wire points changed after width-only batch')

    const histBorderOp = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await dragSliderToPercent(page, 'block-stroke-opacity', 40)
    await page.mouse.up()
    await settle(page, 2)
    const strokeOpBatch = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return sel.map((id) => d.blocks.find((b) => b.id === id)!.style?.strokeOpacity ?? 1)
    }, targets)
    if (strokeOpBatch.some((o) => Math.abs(o - 0.4) > 0.06)) issues.push('multi border opacity commit')
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history())).past !== histBorderOp.past + 1) {
      issues.push('multi border opacity: one history step')
    }

    await page.locator('input[data-appearance-fill-transparent="block-fill"]').uncheck()
    await settle(page, 1)
    await dragSliderToPercent(page, 'block-fill-opacity', 50)
    const midFillLive = await page.evaluate((sel) => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      past: window.__C2E_DRIVER__!.history().past,
      fillOps: sel.map((id) => window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fillOpacity),
    }), targets)
    if (!midFillLive.gesturing) issues.push('multi fill opacity live: gesturing')
    await page.mouse.up()
    await settle(page, 2)

    for (let i = 0; i < indices.length; i += 1) {
      const want = 2 + i
      await page.evaluate((ix) => window.__C2E_DRIVER__!.selectBlocksByIndices([ix]), [indices[i]!])
      await settle(page, 1)
      await page.locator(BORDER_WIDTH).click()
      await page.locator(BORDER_WIDTH).press('Control+A')
      await page.locator(BORDER_WIDTH).pressSequentially(String(want), { delay: 25 })
      await page.locator(BORDER_WIDTH).press('Enter')
      await settle(page, 2)
    }
    await page.evaluate((ix) => window.__C2E_DRIVER__!.selectBlocksByIndices(ix), indices)
    await settle(page, 2)

    const histEsc = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    const widthsBeforeEscPreview = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return sel.map((id) => d.blocks.find((b) => b.id === id)!.style?.strokeWidth ?? 1.5)
    }, targets)
    const distinctEscBaselines = new Set(widthsBeforeEscPreview.map((w) => Math.round(w * 10)))
    if (distinctEscBaselines.size < 2) {
      issues.push(`M3b6-5 prep: distinct per-block width baselines expected got ${widthsBeforeEscPreview}`)
    }
    await page.locator(BORDER_WIDTH).click()
    await page.locator(BORDER_WIDTH).press('Control+A')
    await page.locator(BORDER_WIDTH).pressSequentially('5', { delay: 30 })
    await settle(page, 1)
    const midEscMulti = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return {
        gesturing: window.__C2E_DRIVER__!.history().gesturing,
        past: window.__C2E_DRIVER__!.history().past,
        widths: sel.map((id) => d.blocks.find((b) => b.id === id)!.style?.strokeWidth ?? 1.5),
      }
    }, targets)
    if (!midEscMulti.gesturing) issues.push('multi esc prep: open gesture during border width preview')
    if (midEscMulti.past !== histEsc.past) issues.push('multi esc prep: history unchanged during preview')
    if (!midEscMulti.widths.every((w) => Math.abs(w - 5) < 0.12)) {
      issues.push(`multi esc prep: all blocks preview width ~5 got ${midEscMulti.widths}`)
    }
    await page.keyboard.press('Escape')
    await settle(page, 2)
    const afterEsc = await page.evaluate((sel) => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      past: window.__C2E_DRIVER__!.history().past,
      widths: sel.map((id) => {
        const w = window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.strokeWidth
        return typeof w === 'number' ? w : 3.5
      }),
    }), targets)
    if (afterEsc.gesturing) issues.push('multi esc: gesture must end')
    if (afterEsc.past !== histEsc.past) issues.push('multi esc: no history commit')
    for (let i = 0; i < targets.length; i += 1) {
      if (Math.abs(afterEsc.widths[i]! - widthsBeforeEscPreview[i]!) > 0.08) {
        issues.push(`multi esc: per-block width baseline restore block ${i}`)
      }
    }
    const liveGestureClear = await page.evaluate(() => {
      const hist = window.__C2E_DRIVER__!.history()
      return !hist.gesturing
    })
    if (!liveGestureClear) issues.push('multi esc: live preview gesture must be cleared')

    await page.mouse.up().catch(() => {})
    await page.evaluate((ix) => window.__C2E_DRIVER__!.selectBlocksByIndices(ix), indices)
    await settle(page, 2)
    await page.locator('input[data-appearance-fill-transparent="block-fill"]').uncheck()
    await settle(page, 1)
    const pastMid = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await dragSliderToPercent(page, 'block-fill-opacity', 70)
    await page.evaluate((ix) => window.__C2E_DRIVER__!.selectBlocksByIndices([ix[0]!]), [indices[0]])
    await settle(page, 2)
    await page.keyboard.press('Escape')
    await page.mouse.up().catch(() => {})
    await settle(page, 2)
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastMid) {
      issues.push('selection change during fill opacity drag must not commit')
    }

    await page.evaluate((ix) => window.__C2E_DRIVER__!.selectBlocksByIndices(ix), indices)
    await settle(page, 2)
    const snapshotAfter = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return JSON.stringify({
        blocks: d.blocks.map((b) => ({ id: b.id, x: b.x, y: b.y, width: b.width, height: b.height })),
        ports: d.ports.map((p) => ({ id: p.id, blockId: p.blockId })),
        segments: d.segments.map((s) => ({ id: s.id, netId: s.netId, start: s.start, end: s.end })),
        nets: d.nets,
      })
    })
    if (snapshotAfter !== snapshotBefore) issues.push('topology/geometry snapshot changed after appearance')

    const endpointGapsAfter = await page.evaluate(() => window.__C2E_DRIVER__!.countEndpointGaps())
    if (endpointGapsAfter !== endpointGapsSeed) {
      issues.push(`wire endpoints: gap count ${endpointGapsAfter} expected ${endpointGapsSeed}`)
    }
    const ctrlFill = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.fill
    }, ids.CTRL)
    if (ctrlFill?.toLowerCase() !== '#cccccc') issues.push('control block fill changed')

    const liveDoc = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc())
    const exported = await exportSheetSvg(liveDoc, null, { idPrefix: 'g28' })
    if (!/opacity|stroke-width/i.test(exported.svg)) {
      issues.push('export: style attributes loose check')
    }

    const reloaded = serializeProject(createProject('gate28-reload', liveDoc))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), reloaded)
    await settle(page, 2)
    const reloadStroke = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)!.style?.stroke
    }, ids.T0)
    if (reloadStroke?.toLowerCase() !== '#445566') issues.push('reload lost batch stroke')

    await page.evaluate((ix) => window.__C2E_DRIVER__!.selectBlocksByIndices(ix), indices)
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
      console.error('d5d0-ua1c3b6-multi-block-appearance: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('d5d0-ua1c3b6-multi-block-appearance: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})