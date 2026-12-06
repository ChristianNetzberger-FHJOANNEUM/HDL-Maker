/**
 * UA1c.2 Fix5/Fix6 — live opacity on stage (stroke + fill + ink) + locked selection chrome.
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { createProject } from '../src/core/component'
import { emptyDocument } from '../src/core/edit'
import { serializeProject } from '../src/core/project'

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

async function moveSliderHold(
  page: import('playwright').Page,
  dataAttr: string,
  percent: number,
  hold: boolean,
): Promise<void> {
  const slider = page.locator(`[data-appearance-opacity-range="${dataAttr}"]`)
  const box = await slider.boundingBox()
  if (!box) throw new Error(`slider missing: ${dataAttr}`)
  const targetX = box.x + (box.width * percent) / 100
  const y = box.y + box.height / 2
  if (!hold) {
    await slider.scrollIntoViewIfNeeded()
    await page.mouse.move(box.x + box.width * 0.5, y)
    await page.mouse.down()
  }
  await page.mouse.move(targetX, y, { steps: 8 })
  await slider.evaluate((el, pct) => {
    const input = el as HTMLInputElement
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    set?.call(input, String(pct))
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, percent)
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.settle(2)
  })
}

type LiveOpacityCase = {
  label: string
  dataAttr: string
  svgSelector: string
  attr: 'stroke-opacity' | 'fill-opacity'
  readModel: (id: string) => Promise<number | null | undefined>
  afterCommit: number
}

async function runLiveOpacityCase(
  page: import('playwright').Page,
  issues: string[],
  caseDef: LiveOpacityCase,
): Promise<void> {
  const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await moveSliderHold(page, caseDef.dataAttr, 30, false)
  const live30 = await page.locator(caseDef.svgSelector).getAttribute(caseDef.attr)
  if (live30 !== '0.3') {
    issues.push(`${caseDef.label}: live 30% expected SVG ${caseDef.attr}=0.3 got ${live30}`)
  }
  await moveSliderHold(page, caseDef.dataAttr, 55, true)
  const live55 = await page.locator(caseDef.svgSelector).getAttribute(caseDef.attr)
  if (live55 !== '0.55') {
    issues.push(`${caseDef.label}: live 55% expected SVG ${caseDef.attr}=0.55 got ${live55}`)
  }
  await page.mouse.up()
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.waitGestureIdle(4000)
  })
  await settle(page, 2)
  const idMatch = caseDef.svgSelector.match(/"([^"]+)"\]$/)
  const objectId = idMatch?.[1]
  if (!objectId) throw new Error(`no id in ${caseDef.svgSelector}`)
  const finalVal = await caseDef.readModel(objectId)
  if (finalVal !== caseDef.afterCommit) {
    issues.push(`${caseDef.label}: after release model expected ${caseDef.afterCommit} got ${finalVal}`)
  }
  const pastAfter = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfter !== past0 + 1) {
    issues.push(`${caseDef.label}: expected 1 undo step got ${pastAfter - past0}`)
  }
  await page.evaluate(() => window.__C2E_DRIVER__!.undo())
  await settle(page, 2)
  const pastBeforeEsc = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await moveSliderHold(page, caseDef.dataAttr, 20, false)
  const escSlider = page.locator(`[data-appearance-opacity-range="${caseDef.dataAttr}"]`)
  await escSlider.focus()
  await escSlider.press('Escape')
  await page.mouse.up()
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.waitGestureIdle(4000)
  })
  await settle(page, 2)
  const pastEsc = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastEsc !== pastBeforeEsc) issues.push(`${caseDef.label}: esc should not add history`)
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
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('opacity-live', emptyDocument())))
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 2)

    const stage = page.locator('.stage')

    // Line
    await page.locator('[data-tool-id="graphic"]').click()
    await page.getByRole('button', { name: 'Line', exact: true }).click()
    await stage.click({ position: { x: 100, y: 220 }, force: true })
    await stage.click({ position: { x: 280, y: 220 }, force: true })
    await settle(page, 2)
    const lineId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths[0]?.id ?? null)
    if (!lineId) throw new Error('no line')
    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id!]), lineId)
    await page.waitForSelector('[data-graphic-path-appearance]', { timeout: 15_000 })
    await runLiveOpacityCase(page, issues, {
      label: 'line stroke-opacity',
      dataAttr: 'path-stroke-opacity',
      svgSelector: `[data-graphic-path-id="${lineId}"]`,
      attr: 'stroke-opacity',
      readModel: (id) =>
        page.evaluate(
          (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokeOpacity,
          id,
        ),
      afterCommit: 0.55,
    })

    // Polyline
    await page.locator('[data-tool-id="graphic"]').click()
    await page.getByRole('button', { name: 'Poly', exact: true }).click()
    await stage.click({ position: { x: 120, y: 320 }, force: true })
    await stage.click({ position: { x: 200, y: 300 }, force: true })
    await stage.click({ position: { x: 280, y: 340 }, force: true })
    await stage.dblclick({ position: { x: 280, y: 340 }, force: true })
    await settle(page, 2)
    const polylineId = await page.evaluate(
      () => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => !p.closed && p.points.length > 2)?.id ?? null,
    )
    if (!polylineId) throw new Error('no polyline')
    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id!]), polylineId)
    await runLiveOpacityCase(page, issues, {
      label: 'polyline stroke-opacity',
      dataAttr: 'path-stroke-opacity',
      svgSelector: `[data-graphic-path-id="${polylineId}"]`,
      attr: 'stroke-opacity',
      readModel: (id) =>
        page.evaluate(
          (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokeOpacity,
          id,
        ),
      afterCommit: 0.55,
    })

    // Polygon line opacity
    await page.locator('[data-tool-id="graphic"]').click()
    await page.getByRole('button', { name: 'Polyg', exact: true }).click()
    await stage.click({ position: { x: 400, y: 140 }, force: true })
    await stage.click({ position: { x: 520, y: 140 }, force: true })
    await stage.click({ position: { x: 460, y: 240 }, force: true })
    await stage.dblclick({ position: { x: 460, y: 240 }, force: true })
    await settle(page, 2)
    const polyId = await page.evaluate(
      () => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.closed)?.id ?? null,
    )
    if (!polyId) throw new Error('no polygon')
    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id!]), polyId)
    await runLiveOpacityCase(page, issues, {
      label: 'polygon stroke-opacity',
      dataAttr: 'path-stroke-opacity',
      svgSelector: `[data-graphic-path-id="${polyId}"]`,
      attr: 'stroke-opacity',
      readModel: (id) =>
        page.evaluate(
          (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokeOpacity,
          id,
        ),
      afterCommit: 0.55,
    })

    // Polygon fill opacity
    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id!]), polyId)
    await page.waitForSelector('[data-appearance-fill-transparent="path-fill"]', { timeout: 15_000 })
    await page.locator('[data-appearance-fill-transparent="path-fill"]').uncheck({ force: true })
    await settle(page, 2)
    await runLiveOpacityCase(page, issues, {
      label: 'polygon fill-opacity',
      dataAttr: 'path-fill-opacity',
      svgSelector: `polygon.graphic-path[data-graphic-path-id="${polyId}"]`,
      attr: 'fill-opacity',
      readModel: (id) =>
        page.evaluate(
          (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.fillOpacity,
          id,
        ),
      afterCommit: 0.55,
    })

    // Freehand ink opacity
    await page.locator('[data-tool-id="freehand"]').click()
    const box = await stage.boundingBox()
    if (!box) throw new Error('no stage')
    const sx = box.x + box.width * 0.35
    const sy = box.y + box.height * 0.55
    await page.mouse.move(sx, sy)
    await page.mouse.down()
    for (let i = 1; i <= 8; i += 1) {
      await page.mouse.move(sx + i * 18, sy + Math.sin(i) * 12)
    }
    await page.mouse.up()
    await settle(page, 2)
    const strokeId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes[0]?.id ?? null)
    if (!strokeId) throw new Error('no stroke')
    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectStrokeIds([id!]), strokeId)
    await page.waitForSelector('[data-stroke-appearance]', { timeout: 15_000 })
    await runLiveOpacityCase(page, issues, {
      label: 'freehand fill-opacity',
      dataAttr: 'stroke-opacity',
      svgSelector: `path.ink[data-stroke-id="${strokeId}"]`,
      attr: 'fill-opacity',
      readModel: (id) =>
        page.evaluate((sid) => window.__C2E_DRIVER__!.getDoc().strokes.find((s) => s.id === sid)?.opacity, id),
      afterCommit: 0.55,
    })

    // M5 locked chrome (line)
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id!]), lineId)
    await page.waitForSelector('[data-graphic-path-inspector-locked-input]', { timeout: 15_000 })
    await page.locator('[data-graphic-path-inspector-locked-input]').check({ force: true })
    await settle(page, 2)
    const frame = page.locator('.graphic-path-resize-frame')
    if ((await frame.count()) < 1) issues.push('locked path: selection frame missing')
    else {
      const cls = await frame.first().getAttribute('class')
      if (!cls?.includes('locked')) issues.push('locked path: frame should have locked class')
    }
    if ((await page.locator('.graphic-path-resize-hit').count()) > 0) {
      issues.push('locked path: resize handles should be hidden')
    }

    if (issues.length > 0) {
      console.error('UA1c.2 opacity live regression FAILED:\n' + issues.map((i) => `  - ${i}`).join('\n'))
      process.exitCode = 1
    } else {
      console.log('UA1c.2 opacity live regression: PASS')
    }
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})