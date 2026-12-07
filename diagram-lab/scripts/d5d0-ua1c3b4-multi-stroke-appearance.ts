/**
 * Gate 26 — UA1c.3b.4 multi-stroke appearance.
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { setStrokesLocked } from '../src/core/arrangement'
import { createProject } from '../src/core/component'
import { addStroke } from '../src/core/commands'
import { emptyDocument, setStrokeAppearance } from '../src/core/edit'
import { serializeProject } from '../src/core/project'
import { exportSheetSvg } from '../src/export/sheetSvgExport'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)
const BRUSH = '[data-appearance-width="stroke-brush"]'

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

function seedStrokeDoc() {
  const doc = emptyDocument()
  const a = addStroke(doc, [
    { x: 40, y: 80 },
    { x: 140, y: 82 },
  ])!
  const b = addStroke(doc, [
    { x: 40, y: 120 },
    { x: 120, y: 125 },
  ])!
  const c = addStroke(doc, [
    { x: 40, y: 160 },
    { x: 100, y: 158 },
  ])!
  const ctrl = addStroke(doc, [
    { x: 400, y: 80 },
    { x: 480, y: 80 },
  ])!
  setStrokeAppearance(doc, a.id, { color: '#c0392b', size: 8, opacity: 0.9 })
  setStrokeAppearance(doc, b.id, { color: '#2980b9', size: 12 })
  setStrokeAppearance(doc, c.id, { color: '#27ae60', size: 6, opacity: 0.5 })
  setStrokeAppearance(doc, ctrl.id, { color: '#888888', size: 7 })
  setStrokesLocked(doc, [b.id], true)
  return { doc, ids: { A: a.id, B: b.id, C: c.id, CTRL: ctrl.id } }
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const { chromium } = await import('playwright')
    const { doc, ids } = seedStrokeDoc()
    const strokeIds = [ids.A, ids.B, ids.C]
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('gate26', doc)))
    await settle(page, 3)
    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectStrokeIds(sel), strokeIds)
    await settle(page, 2)

    if ((await page.locator('[data-stroke-appearance]').count()) < 1) {
      issues.push('multi: stroke appearance panel missing')
    }
    if ((await page.locator('[data-appearance-width-mixed="stroke-brush"]').count()) < 1) {
      issues.push('multi: mixed brush hint missing')
    }

    const ptsBefore = await page.evaluate((id) => {
      const s = window.__C2E_DRIVER__!.getDoc().strokes.find((x) => x.id === id)!
      return JSON.stringify({ points: s.points, pressures: s.pressures })
    }, ids.A)

    await page.locator(BRUSH).click()
    await page.locator(BRUSH).press('Control+A')
    await page.locator(BRUSH).pressSequentially('10', { delay: 30 })
    await page.locator(BRUSH).press('Enter')
    await settle(page, 2)
    const allTen = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return sel.every((id) => d.strokes.find((s) => s.id === id)!.size === 10)
    }, strokeIds)
    if (!allTen) issues.push('multi brush size batch failed')
    const lockedTen = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().strokes.find((s) => s.id === id)!.size
    }, ids.B)
    if (lockedTen !== 10) issues.push('locked stroke B brush batch')
    const ptsAfter = await page.evaluate((id) => {
      const s = window.__C2E_DRIVER__!.getDoc().strokes.find((x) => x.id === id)!
      return JSON.stringify({ points: s.points, pressures: s.pressures })
    }, ids.A)
    if (ptsBefore !== ptsAfter) issues.push('brush size changed sample points')

    const hist = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await dragSliderToPercent(page, 'stroke-opacity', 55)
    await page.mouse.up()
    await settle(page, 2)
    const opBatch = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return sel.map((id) => d.strokes.find((s) => s.id === id)!.opacity ?? 1)
    }, strokeIds)
    if (opBatch.some((o) => Math.abs(o - 0.55) > 0.04)) issues.push(`opacity batch expected ~0.55 got ${opBatch}`)
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history())).past !== hist.past + 1) {
      issues.push('opacity: expected one history step')
    }

    await page.keyboard.press('Control+Z')
    await settle(page, 2)

    const colourField = page.locator('[data-appearance-color="stroke-colour"]')
    await colourField.fill('#aa5522')
    await colourField.dispatchEvent('change')
    await settle(page, 2)
    const allColour = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return sel.every((id) => d.strokes.find((s) => s.id === id)!.color === '#aa5522')
    }, strokeIds)
    if (!allColour) issues.push('batch colour failed')

    const ctrlBefore = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getDoc().strokes.find((s) => s.id === id)!.color
    }, ids.CTRL)
    if (ctrlBefore === '#aa5522') issues.push('control stroke colour changed')

    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectStrokeIds(sel), strokeIds)
    await settle(page, 2)
    await page.mouse.up().catch(() => {})
    await dragSliderToPercent(page, 'stroke-opacity', 25)
    const pastMid = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectStrokeIds(sel), [ids.A])
    await settle(page, 2)
    await page.keyboard.press('Escape')
    await page.mouse.up().catch(() => {})
    await settle(page, 2)
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastMid) {
      issues.push('selection change during opacity drag must not commit')
    }

    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectStrokeIds(sel), [ids.A])
    await settle(page, 1)
    if ((await page.locator('[data-stroke-appearance]').count()) < 1) issues.push('single regression: panel hidden')

    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectStrokeIds(sel), strokeIds)
    await settle(page, 2)
    const histEsc = await page.evaluate(() => window.__C2E_DRIVER__!.history())
    await page.locator(BRUSH).click()
    await page.locator(BRUSH).press('Control+A')
    await page.locator(BRUSH).pressSequentially('14', { delay: 30 })
    await settle(page, 1)
    const midEsc = await page.evaluate((id) => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      past: window.__C2E_DRIVER__!.history().past,
      size: window.__C2E_DRIVER__!.getDoc().strokes.find((s) => s.id === id)!.size,
    }), ids.A)
    if (!midEsc.gesturing) issues.push('esc prep: open gesture expected during brush edit')
    if (midEsc.past !== histEsc.past) issues.push('esc prep: history must not advance during preview')
    if (Math.abs(midEsc.size - 14) > 0.01) issues.push('esc prep: preview size ~14')
    await page.keyboard.press('Escape')
    await settle(page, 2)
    const afterEsc = await page.evaluate((id) => ({
      gesturing: window.__C2E_DRIVER__!.history().gesturing,
      past: window.__C2E_DRIVER__!.history().past,
      size: window.__C2E_DRIVER__!.getDoc().strokes.find((s) => s.id === id)!.size,
    }), ids.A)
    if (afterEsc.gesturing) issues.push('esc: gesture still active')
    if (afterEsc.past !== histEsc.past) issues.push('esc: must not commit history')
    if (Math.abs(afterEsc.size - 10) > 0.01) issues.push('esc: brush preview cancel restore')

    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectStrokeIds(sel), strokeIds)
    await settle(page, 2)
    await dragSliderToPercent(page, 'stroke-opacity', 0)
    await page.mouse.up()
    await settle(page, 2)
    const zeroOp = await page.evaluate((sel) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return sel.every((id) => (d.strokes.find((s) => s.id === id)!.opacity ?? 1) <= 0.01)
    }, strokeIds)
    if (!zeroOp) issues.push('opacity 0 batch')

    const liveDoc = await page.evaluate(() => JSON.stringify(window.__C2E_DRIVER__!.getDoc()))
    const exported = await exportSheetSvg(JSON.parse(liveDoc), null, { idPrefix: 'g26' })
    if (!exported.svg.includes('path') && !exported.svg.includes('ink')) issues.push('export: ink paths missing')

    const reloaded = serializeProject(createProject('gate26-reload', JSON.parse(liveDoc)))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), reloaded)
    await settle(page, 2)
    const reloadOk = await page.evaluate((id) => {
      const s = window.__C2E_DRIVER__!.getDoc().strokes.find((x) => x.id === id)!
      return s.color === '#aa5522' && s.size === 10
    }, ids.A)
    if (!reloadOk) issues.push('JSON reload lost stroke appearance')

    await page.evaluate((sel) => window.__C2E_DRIVER__!.selectStrokeIds(sel), strokeIds)
    await page.locator('.stage').focus()
    const beforePaste = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes.length)
    await page.keyboard.press('Control+C')
    await page.keyboard.press('Control+V')
    await settle(page, 2)
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes.length)) <= beforePaste) {
      issues.push('clipboard paste: stroke count')
    }
    await page.keyboard.press('Control+D')
    await settle(page, 3)
    const afterDup = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes.length)
    if (afterDup < beforePaste + 1) issues.push('duplicate: expected more strokes')

    if (issues.length > 0) {
      console.error('d5d0-ua1c3b4-multi-stroke-appearance: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('d5d0-ua1c3b4-multi-stroke-appearance: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})