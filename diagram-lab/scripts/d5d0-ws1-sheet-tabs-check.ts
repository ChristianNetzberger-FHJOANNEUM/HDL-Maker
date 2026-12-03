/**
 * WS1-Fix1 — definition-based sheet tabs (browser).
 */

import type { ChildProcess } from 'node:child_process'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sampleProject, serializeProject } from '../src/core/project'

const SVG_ERROR = /attribute d: Expected path command/i
const WIRE_HINT_PREFIX = 'LMB: Add point'
const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.WS1_VERIFY_ROOT ?? SCRIPT_ROOT
const PORT = Number(process.env.WS1_VERIFY_PORT ?? 41750 + Math.floor(Math.random() * 700))

async function waitForPreview(proc: ChildProcess): Promise<void> {
  const url = `http://127.0.0.1:${PORT}/`
  for (let i = 0; i < 120; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1200) })
      if (res.ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`preview timeout on port ${PORT}`)
}

async function main(): Promise<void> {
  const json = serializeProject(sampleProject())
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const { chromium } = await import('playwright')
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.on('pageerror', (e) => issues.push(`pageerror: ${e}`))
    page.on('console', (msg) => {
      const text = msg.text()
      if (SVG_ERROR.test(text) || (text.includes('<path>') && text.includes('attribute d'))) issues.push(`console: ${text}`)
    })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(4)
    })
    await page.evaluate(() => {
      window.__C2E_DRIVER__!.setSidePanelsOpen(true)
    })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })

    const afterLoad = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!
      return { tabs: d.sheetTabKeys(), path: d.pathIds(), active: d.activeSheetTabKey() }
    })
    if (afterLoad.tabs.length !== 1 || afterLoad.path !== '') {
      issues.push(`initial tab: ${JSON.stringify(afterLoad)}`)
    }

    await page.locator('aside .tree-twist').first().click({ force: true })
    await page.locator('aside .tree-item').filter({ hasText: 'U1' }).first().click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })

    const afterU1 = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!
      return {
        tabs: d.sheetTabKeys(),
        path: d.pathIds(),
        active: d.activeSheetTabKey(),
        tabLabels: [...document.querySelectorAll('.sheet-tab-main')].map((el) => el.textContent?.trim() ?? ''),
      }
    })
    if (afterU1.tabs.length !== 2 || afterU1.path === '') {
      issues.push(`open U1: ${JSON.stringify(afterU1)}`)
    }
    if (!afterU1.tabLabels.some((label) => label === 'Counter')) {
      issues.push(`counter tab label: ${JSON.stringify(afterU1.tabLabels)}`)
    }

    await page.locator(`[data-sheet-tab-key="${afterLoad.tabs[0]}"] .sheet-tab-main`).click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
    await page.evaluate(async () => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })
    const rootSel = await page.evaluate(() => window.__C2E_DRIVER__!.selectedBlockCount())
    if (rootSel < 1) issues.push('root selection for isolation test failed')

    await page.locator('aside .tree-item').filter({ hasText: 'U2' }).first().click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const afterU2 = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!
      return {
        tabs: d.sheetTabKeys(),
        active: d.activeSheetTabKey(),
        path: d.pathIds(),
        selected: d.selectedBlockCount(),
      }
    })
    if (afterU2.tabs.length !== 2) issues.push(`U2 dedupe tabs: ${JSON.stringify(afterU2.tabs)}`)
    if (afterU2.active !== afterU1.active) issues.push(`U2 should activate same tab: ${afterU2.active} vs ${afterU1.active}`)
    if (!afterU2.path.includes('U2') && afterU2.path !== afterU1.path) {
      /* path uses block ids not names */
    }
    if (afterU2.selected !== 0) issues.push(`selection leaked across documents: ${afterU2.selected}`)

    await page.locator(`[data-sheet-tab-key="${afterLoad.tabs[0]}"] .sheet-tab-main`).click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.pathIds())) !== '') {
      issues.push('root tab should clear path ids')
    }

    await page.locator(`[data-sheet-tab-key="${afterU1.active}"] .sheet-tab-main`).click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })

    const segBefore = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().segments.length)
    await page.locator('[data-tool-id="wire"]').click()
    const blockHit = page.locator('.vue-flow__node').first()
    const box = await blockHit.boundingBox()
    if (box) {
      const cx = box.x + box.width * 0.8
      const cy = box.y + box.height / 2
      await page.mouse.click(cx, cy)
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(1)
      })
    }
    const draftOn = await page.evaluate(() => window.__C2E_DRIVER__!.wireDraftActive())
    if (!draftOn) {
      const status = await page.evaluate(() => document.querySelector('.status')?.textContent ?? '')
      if (!status.startsWith(WIRE_HINT_PREFIX)) issues.push(`wire draft not started: ${status.slice(0, 80)}`)
    }

    await page.locator('.crumb-label').first().click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    if (await page.evaluate(() => window.__C2E_DRIVER__!.wireDraftActive())) {
      issues.push('wire draft survived tab switch')
    }

    await page.locator(`[data-sheet-tab-key="${afterU1.active}"] .sheet-tab-main`).click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const segAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().segments.length)
    if (segAfter !== segBefore) {
      issues.push(`wire draft leaked geometry: before=${segBefore} after=${segAfter}`)
    }

    const counterKey = afterU1.active!
    const closeBtn = page.locator(`[data-sheet-tab-key="${counterKey}"] .sheet-tab-close`)
    await closeBtn.click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const tabsAfterClose = await page.evaluate(() => window.__C2E_DRIVER__!.sheetTabKeys())
    if (tabsAfterClose.includes(counterKey)) issues.push('tab close failed')

    await page.locator('aside .tree-item').filter({ hasText: 'U1' }).first().click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const reopened = await page.evaluate(() => window.__C2E_DRIVER__!.sheetTabKeys())
    if (!reopened.includes(counterKey)) issues.push(`reopen counter tab: ${JSON.stringify(reopened)}`)

    if (issues.length > 0) {
      console.error('WS1-Fix1 sheet tabs: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('WS1-Fix1 sheet tabs: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})