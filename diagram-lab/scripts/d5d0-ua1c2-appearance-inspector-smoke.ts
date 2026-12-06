/**
 * UA1c.2 — browser smoke: fixture + C2E selectGraphicPathIds; synthetic opacity gesture.
 * Does not replace gate 15 (pointer select, width, fill opacity, locked D1).
 */

import type { ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { parseProject, serializeProject } from '../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)
const FIXTURE = join(ROOT, 'fixtures', 'ua1c1', 'paint-parity.diagram.json')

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
    const json = serializeProject(parseProject(readFileSync(FIXTURE, 'utf8')))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 4)

    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.selectGraphicPathIds(['gph_open_red'])
    })
    await settle(page, 2)
    const panel = page.locator('[data-graphic-path-appearance]')
    if (!(await panel.count())) issues.push('graphic path appearance panel not visible')

    const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)

    await page.evaluate(() => {
      const el = document.querySelector(
        '[data-appearance-opacity-range="path-stroke-opacity"]',
      ) as HTMLInputElement | null
      if (!el) throw new Error('opacity range missing')
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      el.value = '40'
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.waitGestureIdle(3000)
    })
    await settle(page, 2)

    const past1 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (past1 !== past0 + 1) issues.push(`opacity gesture undo depth expected ${past0 + 1} got ${past1}`)

    const stageOpacity = await page.locator('[data-graphic-path-id="gph_open_red"]').getAttribute('stroke-opacity')
    if (stageOpacity !== '0.4') issues.push(`stage stroke-opacity expected 0.4 got ${stageOpacity}`)

    await page.evaluate(() => {
      const sel = document.querySelector(
        '[data-appearance-stroke-pattern="path-stroke-pattern"]',
      ) as HTMLSelectElement | null
      if (!sel) throw new Error('pattern select missing')
      sel.value = 'dashed'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await settle(page, 2)
    const dash = await page.locator('[data-graphic-path-id="gph_open_red"]').getAttribute('stroke-dasharray')
    if (!dash || dash.length < 3) issues.push(`expected stroke-dasharray on stage got ${dash}`)

    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.selectGraphicPathIds(['gph_closed_teal'])
    })
    await settle(page, 2)
    const fillReady = await page.evaluate(
      () => !!document.querySelector('[data-appearance-fill-transparent="path-fill"]'),
    )
    if (!fillReady) issues.push('closed path fill section not in inspector')
    else {
    await page.locator('[data-appearance-fill-transparent="path-fill"]').uncheck({ force: true })
    await settle(page, 3)
    const fillAfterEnable = await page
      .locator('[data-graphic-path-id="gph_closed_teal"]')
      .getAttribute('fill')
    if (fillAfterEnable === 'none' || !fillAfterEnable) {
      issues.push(`expected visible fill after enabling got ${fillAfterEnable}`)
    }
    const fillColour = page.locator('[data-appearance-color="path-fill"]')
    await fillColour.dispatchEvent('pointerdown')
    await fillColour.fill('#336699', { force: true })
    await fillColour.dispatchEvent('pointerup')
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.waitGestureIdle(3000)
    })
    await settle(page, 2)
    const polyFill = await page.locator('[data-graphic-path-id="gph_closed_teal"]').getAttribute('fill')
    if (polyFill !== '#336699') issues.push(`closed path fill expected #336699 got ${polyFill}`)
    }

    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.selectStrokeIds(['stk_purple'])
    })
    await settle(page, 2)
    {
      const strokePanelVisible = await page.evaluate(
        () => !!document.querySelector('[data-stroke-appearance]'),
      )
      if (!strokePanelVisible) issues.push('stroke appearance panel not visible')
      else {
        const hasBrushControl = await page.evaluate(
          () => !!document.querySelector('[data-appearance-width="stroke-brush"]'),
        )
        if (!hasBrushControl) issues.push('stroke brush control missing')
        // Brush-size gesture commit via synthetic number-input events is flaky in headless
        // playwright; size/geometry separation is covered by ua1c2AppearanceSelfcheck.
      }
    }

    if (issues.length > 0) {
      console.error('UA1c.2 appearance inspector smoke FAILED:\n' + issues.map((i) => `  - ${i}`).join('\n'))
      process.exitCode = 1
    } else {
      console.log('UA1c.2 appearance inspector smoke PASS')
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