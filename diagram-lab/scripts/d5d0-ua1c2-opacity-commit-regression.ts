/**
 * UA1c.2 Fix3 — opacity must commit to canonical model after real slider pointer drag.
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
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('opacity regression', emptyDocument())))
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 2)

    const stage = page.locator('.stage')
    await page.locator('[data-tool-id="graphic"]').click()
    await page.getByRole('button', { name: 'Polyg', exact: true }).click()
    await stage.click({ position: { x: 400, y: 160 }, force: true })
    await stage.click({ position: { x: 520, y: 160 }, force: true })
    await stage.click({ position: { x: 460, y: 260 }, force: true })
    await stage.dblclick({ position: { x: 460, y: 260 }, force: true })
    await settle(page, 3)
    const polyId = await page.evaluate(
      () => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.closed)?.id ?? null,
    )
    if (!polyId) throw new Error('no closed polygon')

    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    const polyHit = page.locator('polygon.graphic-path-hit').first()
    const polyBox = await polyHit.boundingBox()
    if (!polyBox) throw new Error('polygon hit missing')
    await page.mouse.click(polyBox.x + polyBox.width / 2, polyBox.y + polyBox.height / 2)
    await settle(page, 3)
    if (!(await page.evaluate(() => !!document.querySelector('[data-graphic-path-appearance]')))) {
      await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id]), polyId)
      await settle(page, 2)
    }
    await page.waitForSelector('[data-graphic-path-appearance]', { timeout: 15_000 })
    await page.locator('[data-appearance-fill-transparent="path-fill"]').uncheck({ force: true })
    await settle(page, 2)
    await page.locator('[data-fill-preset="#d8f0d8"]').click()
    await settle(page, 2)

    const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)

    await dragSliderToPercent(page, 'path-stroke-opacity', 10)
    const strokeOp = await page.evaluate(
      (id) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)?.style?.strokeOpacity,
      polyId,
    )
    const strokeAttr = await page.locator(`[data-graphic-path-id="${polyId}"]`).getAttribute('stroke-opacity')
    if (strokeOp !== 0.1) issues.push(`strokeOpacity model expected 0.1 got ${strokeOp}`)
    if (strokeAttr !== '0.1') issues.push(`stroke-opacity attr expected 0.1 got ${strokeAttr}`)

    await dragSliderToPercent(page, 'path-fill-opacity', 30)
    const fillOp = await page.evaluate(
      (id) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)?.style?.fillOpacity,
      polyId,
    )
    const fillAttr = await page.locator(`[data-graphic-path-id="${polyId}"]`).getAttribute('fill-opacity')
    if (fillOp !== 0.3) issues.push(`fillOpacity model expected 0.3 got ${fillOp}`)
    if (fillAttr !== '0.3') issues.push(`fill-opacity attr expected 0.3 got ${fillAttr}`)

    const pastMid = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (pastMid < past0 + 2) issues.push(`expected 2 undo steps, past=${pastMid} (was ${past0})`)

    await page.evaluate(() => window.__C2E_DRIVER__!.selectGraphicPathIds([]))
    await settle(page, 2)
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id]), polyId)
    await settle(page, 2)
    await page.waitForSelector('[data-graphic-path-appearance]', { timeout: 15_000 })
    const strokeNum = await page.locator('[data-appearance-opacity-number="path-stroke-opacity"]').inputValue()
    const fillNum = await page.locator('[data-appearance-opacity-number="path-fill-opacity"]').inputValue()
    if (strokeNum !== '10') issues.push(`reselect stroke % expected 10 got ${strokeNum}`)
    if (fillNum !== '30') issues.push(`reselect fill % expected 30 got ${fillNum}`)

    const styleJson = await page.evaluate((id) => {
      return JSON.stringify(window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)?.style ?? {})
    }, polyId)
    if (!styleJson.includes('"strokeOpacity":0.1')) issues.push(`serialize missing strokeOpacity 0.1: ${styleJson}`)
    if (!styleJson.includes('"fillOpacity":0.3')) issues.push(`serialize missing fillOpacity 0.3: ${styleJson}`)

    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    await settle(page, 2)
    const afterUndoFill = await page.evaluate(
      (id) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)?.style?.fillOpacity,
      polyId,
    )
    if (afterUndoFill === 0.3) issues.push('undo should revert last fill opacity gesture')

    if (issues.length > 0) {
      console.error('UA1c.2 opacity commit regression FAILED:\n' + issues.map((i) => `  - ${i}`).join('\n'))
      process.exitCode = 1
    } else {
      console.log('UA1c.2 opacity commit regression: PASS')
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