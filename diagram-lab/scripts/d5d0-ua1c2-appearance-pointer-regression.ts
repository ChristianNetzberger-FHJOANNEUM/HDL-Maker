/**
 * UA1c.2 — pointer selection + realistic inspector interactions (no C2E select* helpers).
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
      const res = await fetch(url, { signal: AbortSignal.timeout(1200) })
      if (res.ok) return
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

/** Opacity change via pointer drag on range (manual slider path). */
async function dragSliderToPercent(
  page: import('playwright').Page,
  dataAttr: string,
  percent: number,
): Promise<void> {
  const slider = page.locator(`[data-appearance-opacity-range="${dataAttr}"]`)
  const box = await slider.boundingBox()
  if (!box) throw new Error(`slider missing: ${dataAttr}`)
  const targetX = box.x + (box.width * percent) / 100
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * 0.5, y)
  await page.mouse.down()
  await page.mouse.move(targetX, y, { steps: 14 })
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

async function drawLineAndSelect(page: import('playwright').Page): Promise<string> {
  const stage = page.locator('.stage')
  await page.locator('[data-tool-id="graphic"]').click()
  await page.getByRole('button', { name: 'Line', exact: true }).click()
  await stage.click({ position: { x: 100, y: 220 }, force: true })
  await stage.click({ position: { x: 280, y: 220 }, force: true })
  await settle(page, 2)
  const lineId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths[0]?.id ?? null)
  if (!lineId) throw new Error('no line')
  await page.locator('[data-tool-id="select"]').click()
  const hit = page.locator('polyline.graphic-path-hit').first()
  const box = await hit.boundingBox()
  if (!box) throw new Error('no hit')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await settle(page, 2)
  return lineId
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
    const json = serializeProject(createProject('UA1c.2 pointer regression', emptyDocument()))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 3)

    const lineId = await drawLineAndSelect(page)
    if (!(await page.evaluate(() => !!document.querySelector('[data-graphic-path-appearance]')))) {
      issues.push('appearance panel not visible after pointer select')
    }

    const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)

    await page.evaluate(() => {
      const sel = document.querySelector(
        '[data-appearance-stroke-pattern="path-stroke-pattern"]',
      ) as HTMLSelectElement | null
      if (!sel) throw new Error('pattern select missing')
      sel.value = 'dashed'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await settle(page, 2)
    const dash = await page.locator(`[data-graphic-path-id="${lineId}"]`).getAttribute('stroke-dasharray')
    if (!dash || dash.length < 2) issues.push(`pattern: expected stroke-dasharray got ${dash}`)

    await page.evaluate(() => {
      const el = document.querySelector(
        '[data-appearance-color="path-stroke"]',
      ) as HTMLInputElement | null
      if (!el) throw new Error('stroke colour missing')
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(el, '#ff6600')
      el.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.waitGestureIdle(3000)
    })
    await settle(page, 2)
    const stroke = await page.locator(`[data-graphic-path-id="${lineId}"]`).getAttribute('stroke')
    if (stroke?.toLowerCase() !== '#ff6600') issues.push(`stroke colour: expected #ff6600 got ${stroke}`)

    await dragSliderToPercent(page, 'path-stroke-opacity', 35)
    const opModel = await page.evaluate(
      (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokeOpacity,
      lineId,
    )
    const opAttr = await page.locator(`[data-graphic-path-id="${lineId}"]`).getAttribute('stroke-opacity')
    if (opModel !== 0.35) issues.push(`line stroke opacity: expected model 0.35 got ${opModel}`)
    if (opAttr !== '0.35') issues.push(`line stroke-opacity attr expected 0.35 got ${opAttr}`)

    const pastOpacity = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (pastOpacity < past0 + 2) {
      issues.push(`undo depth: expected >= ${past0 + 2} after pattern+opacity+colour, got ${pastOpacity}`)
    }

    const widthInput = page.locator('[data-appearance-width="path-stroke-width"]')
    await widthInput.click()
    await widthInput.fill('5.5')
    await widthInput.press('Enter')
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })
    await settle(page, 2)
    const swModel = await page.evaluate(
      (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokeWidth,
      lineId,
    )
    const sw = await page.locator(`[data-graphic-path-id="${lineId}"]`).getAttribute('stroke-width')
    if (swModel !== 5.5) issues.push(`line width model: expected 5.5 got ${swModel}`)
    if (sw !== '5.5') issues.push(`line width SVG: expected 5.5 got ${sw}`)

    const stage = page.locator('.stage')
    await page.locator('[data-tool-id="graphic"]').click()
    await page.getByRole('button', { name: 'Polyg', exact: true }).click()
    await stage.click({ position: { x: 400, y: 160 }, force: true })
    await stage.click({ position: { x: 520, y: 160 }, force: true })
    await stage.click({ position: { x: 460, y: 260 }, force: true })
    await stage.dblclick({ position: { x: 460, y: 260 }, force: true })
    await settle(page, 2)

    const polyId = await page.evaluate(
      () => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.closed)?.id ?? null,
    )
    const polyHit = page.locator('polygon.graphic-path-hit').first()
    const polyBox = await polyHit.boundingBox()
    if (!polyBox) issues.push('polygon hit missing')
    else await page.mouse.click(polyBox.x + polyBox.width / 2, polyBox.y + polyBox.height / 2)
    await settle(page, 2)

    await page.locator('[data-appearance-fill-transparent="path-fill"]').uncheck({ force: true })
    await settle(page, 2)
    await page.locator('[data-fill-preset="#d8f0d8"]').click()
    await settle(page, 2)
    const fillAttr = await page.locator(`[data-graphic-path-id="${polyId}"]`).getAttribute('fill')
    if (fillAttr?.toLowerCase() !== '#d8f0d8') issues.push(`fill preset: expected #d8f0d8 got ${fillAttr}`)

    await dragSliderToPercent(page, 'path-stroke-opacity', 10)
    const polyStrokeOp = await page.evaluate(
      (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokeOpacity,
      polyId!,
    )
    if (polyStrokeOp !== 0.1) issues.push(`polygon strokeOpacity expected 0.1 got ${polyStrokeOp}`)

    await dragSliderToPercent(page, 'path-fill-opacity', 30)
    const fillOpModel = await page.evaluate(
      (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.fillOpacity,
      polyId!,
    )
    const fillOpAttr = await page.locator(`[data-graphic-path-id="${polyId}"]`).getAttribute('fill-opacity')
    if (fillOpModel !== 0.3) issues.push(`polygon fillOpacity expected 0.3 got ${fillOpModel}`)
    if (fillOpAttr !== '0.3') issues.push(`polygon fill-opacity attr expected 0.3 got ${fillOpAttr}`)

    await page.mouse.click(30, 30)
    await settle(page, 2)
    if (polyBox) await page.mouse.click(polyBox.x + polyBox.width / 2, polyBox.y + polyBox.height / 2)
    await settle(page, 2)
    const inspStroke = await page.locator('[data-appearance-opacity-number="path-stroke-opacity"]').inputValue()
    const inspFill = await page.locator('[data-appearance-opacity-number="path-fill-opacity"]').inputValue()
    if (inspStroke !== '10') issues.push(`reselect stroke % expected 10 got ${inspStroke}`)
    if (inspFill !== '30') issues.push(`reselect fill % expected 30 got ${inspFill}`)

    const styleJson = await page.evaluate((pid) => {
      return JSON.stringify(window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style ?? {})
    }, polyId!)
    if (!styleJson.includes('"strokeOpacity":0.1')) issues.push(`serialize missing strokeOpacity 0.1: ${styleJson}`)
    if (!styleJson.includes('"fillOpacity":0.3')) issues.push(`serialize missing fillOpacity 0.3: ${styleJson}`)

    await page.locator('[data-graphic-path-inspector-locked-input]').check({ force: true })
    await settle(page, 1)
    await page.evaluate(() => {
      const el = document.querySelector(
        '[data-appearance-stroke-pattern="path-stroke-pattern"]',
      ) as HTMLSelectElement | null
      if (!el) throw new Error('pattern missing')
      el.value = 'dotted'
      el.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await settle(page, 2)
    const lockedPattern = await page.evaluate(
      (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokePattern,
      polyId!,
    )
    if (lockedPattern !== 'dotted') issues.push(`locked path (D1): pattern should update, got ${lockedPattern}`)

    if (issues.length > 0) {
      console.error('UA1c.2 appearance pointer regression FAILED:\n' + issues.map((i) => `  - ${i}`).join('\n'))
      process.exitCode = 1
    } else {
      console.log('UA1c.2 appearance pointer regression: PASS')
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