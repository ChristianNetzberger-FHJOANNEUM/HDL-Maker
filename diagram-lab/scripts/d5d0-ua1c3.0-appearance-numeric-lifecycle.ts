/**
 * UA1c.3.0 — shared numeric appearance control lifecycle (supplemental to gates 1–18).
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
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('ua1c30', emptyDocument())))
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 2)

    const stage = page.locator('.stage')
    await page.locator('[data-tool-id="graphic"]').click()
    await page.getByRole('button', { name: 'Line', exact: true }).click()
    await stage.click({ position: { x: 100, y: 200 }, force: true })
    await stage.click({ position: { x: 300, y: 200 }, force: true })
    await settle(page, 2)
    const lineId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths[0]?.id ?? null)
    if (!lineId) throw new Error('missing line')
    await stage.click({ position: { x: 100, y: 300 }, force: true })
    await stage.click({ position: { x: 300, y: 320 }, force: true })
    await settle(page, 2)
    const line2Id = await page.evaluate(
      () => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p, i) => i === 1)?.id ?? null,
    )
    if (!line2Id) throw new Error('missing line2')

    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id!]), lineId)
    await page.waitForSelector('[data-graphic-path-appearance]', { timeout: 15_000 })

    const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    const slider = page.locator('[data-appearance-opacity-range="path-stroke-opacity"]')
    const box = await slider.boundingBox()
    if (!box) throw new Error('slider missing')
    const y = box.y + box.height / 2
    await page.mouse.move(box.x + box.width * 0.25, y)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.5, y, { steps: 6 })
    await slider.evaluate((el) => {
      const input = el as HTMLInputElement
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      set?.call(input, '40')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await settle(page, 1)
    const liveMid = await page.locator(`[data-graphic-path-id="${lineId}"]`).getAttribute('stroke-opacity')
    if (liveMid !== '0.4') issues.push(`expected live stroke-opacity 0.4 during drag got ${liveMid}`)

    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id!]), line2Id)
    await settle(page, 2)
    await page.keyboard.press('Escape')
    const pastAfterSwitch = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (pastAfterSwitch !== past0) issues.push('selection switch during drag must not commit history')
    const opacityLine1 = await page.evaluate(
      (id) => window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)?.style?.strokeOpacity,
      lineId,
    )
    if (opacityLine1 !== 1 && opacityLine1 !== undefined) {
      issues.push(`line1 opacity after abort expected 1 got ${opacityLine1}`)
    }
    const liveAfterSwitch = await page.locator(`[data-graphic-path-id="${lineId}"]`).getAttribute('stroke-opacity')
    if (liveAfterSwitch === '0.4') issues.push('live stroke-opacity must clear after selection switch')

    await page.mouse.up()
    await settle(page, 2)
    const pastAfterUp = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (pastAfterUp !== past0) issues.push('trailing pointerup after selection abort must not commit')


    if (issues.length > 0) {
      console.error('UA1c.3.0 numeric lifecycle:', issues.join('; '))
      process.exitCode = 1
      return
    }
    console.log('UA1c.3.0 appearance numeric lifecycle: PASS')
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
}

void main()