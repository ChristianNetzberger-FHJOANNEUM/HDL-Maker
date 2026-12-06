/**
 * UA1c.2 Fix4 — line width / brush size must commit to canonical model (numeric spinbox).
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

async function commitWidth(
  page: import('playwright').Page,
  dataAttr: string,
  value: string,
  via: 'enter' | 'blur',
): Promise<void> {
  const input = page.locator(`[data-appearance-width="${dataAttr}"]`)
  await input.click()
  await input.fill(value)
  if (via === 'enter') {
    await input.press('Enter')
  } else {
    await page.locator('[data-graphic-path-appearance], [data-stroke-appearance]').click({ force: true })
  }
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
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('width regression', emptyDocument())))
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 2)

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
    await page.waitForSelector('[data-graphic-path-appearance]', { timeout: 15_000 })

    const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)

    await commitWidth(page, 'path-stroke-width', '5', 'enter')
    const w5 = await page.evaluate(
      (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokeWidth,
      lineId,
    )
    const attr5 = await page.locator(`[data-graphic-path-id="${lineId}"]`).getAttribute('stroke-width')
    if (w5 !== 5) issues.push(`model strokeWidth expected 5 got ${w5}`)
    if (attr5 !== '5') issues.push(`SVG stroke-width expected 5 got ${attr5}`)

    await commitWidth(page, 'path-stroke-width', '10', 'blur')
    const w10 = await page.evaluate(
      (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokeWidth,
      lineId,
    )
    if (w10 !== 10) issues.push(`model strokeWidth expected 10 got ${w10}`)

    const widthInput = page.locator('[data-appearance-width="path-stroke-width"]')
    await widthInput.click()
    await widthInput.press('ArrowUp')
    await widthInput.press('ArrowUp')
    await widthInput.press('Enter')
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })
    await settle(page, 2)
    const wStep = await page.evaluate(
      (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokeWidth,
      lineId,
    )
    if (typeof wStep !== 'number' || wStep <= 10) {
      issues.push(`spinbox increment expected >10 got ${wStep}`)
    }

    await page.evaluate(() => window.__C2E_DRIVER__!.selectGraphicPathIds([]))
    await settle(page, 1)
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id]), lineId)
    await settle(page, 2)
    const inspW = await widthInput.inputValue()
    if (Number(inspW) !== wStep) issues.push(`reselect width expected ${wStep} got ${inspW}`)

    const styleJson = await page.evaluate((pid) => {
      return JSON.stringify(window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style ?? {})
    }, lineId)
    if (!styleJson.includes('"strokeWidth":' + String(wStep))) {
      issues.push(`serialize missing strokeWidth ${wStep}: ${styleJson}`)
    }

    const pastEnd = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (pastEnd < past0 + 2) issues.push(`expected >=2 width undo steps, past=${pastEnd} was ${past0}`)

    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    await settle(page, 2)
    const afterUndo = await page.evaluate(
      (pid) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === pid)?.style?.strokeWidth,
      lineId,
    )
    if (afterUndo === wStep) issues.push('undo should revert last width change')

    if (issues.length > 0) {
      console.error('UA1c.2 width commit regression FAILED:\n' + issues.map((i) => `  - ${i}`).join('\n'))
      process.exitCode = 1
    } else {
      console.log('UA1c.2 width commit regression: PASS')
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