/**
 * H1a — hierarchy command workflow (browser).
 */

import type { ChildProcess } from 'node:child_process'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { h1aAcceptanceProject, serializeProject } from '../src/core/project'

const SVG_ERROR = /attribute d: Expected path command/i
const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.H1A_VERIFY_ROOT ?? SCRIPT_ROOT
const PORT = Number(process.env.H1A_VERIFY_PORT ?? 41800 + Math.floor(Math.random() * 700))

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
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const { chromium } = await import('playwright')
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1600, height: 960 } })
    page.on('pageerror', (e) => issues.push(`pageerror: ${e}`))
    page.on('console', (msg) => {
      const text = msg.text()
      if (SVG_ERROR.test(text) || (text.includes('<path>') && text.includes('attribute d'))) issues.push(`console: ${text}`)
    })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    const json = serializeProject(h1aAcceptanceProject())
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(4)
    })
    const componentsBefore = await page.evaluate(() => {
      return document.querySelectorAll('[data-component-id]').length
    })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
    const u1 = page.locator('.vue-flow__node').filter({ hasText: 'U1' }).first()
    await u1.click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })
    const componentPanel = await page.locator('[data-properties-component]').isVisible()
    if (!componentPanel) issues.push('component properties section missing on U1')
    await page.locator('[data-rename-component-from-instance]').click()
    const sharedHint = await page.locator('[data-rename-component-shared-hint]').isVisible()
    if (!sharedHint) issues.push('rename component shared-definition hint missing for U1 (Counter shared by U1/U2)')
    await page.locator('[data-rename-component-name]').fill('CounterRenamed')
    await page.locator('[data-rename-component-confirm]').click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const u1NameStill = await page.locator('.vue-flow__node').filter({ hasText: 'U1' }).count()
    if (u1NameStill < 1) issues.push('instance name U1 lost after component rename')
    await page.locator('[data-open-implementation]').click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const renamedTabLabel = await page.evaluate(() =>
      [...document.querySelectorAll('.sheet-tab-main')].some((el) => (el.textContent ?? '').includes('CounterRenamed')),
    )
    if (!renamedTabLabel) issues.push('sheet tab label not updated after component rename')
    await page.locator('.sheet-tab-main').first().click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const u2 = page.locator('.vue-flow__node').filter({ hasText: 'U2' }).first()
    await u2.click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })
    await page.locator('[data-make-unique]:visible').first().click()
    await page.locator('[data-make-unique-name]').fill('Counter16')
    await page.locator('[data-make-unique-confirm]').click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(3)
    })
    const after = await page.evaluate(() => {
      const names = [...document.querySelectorAll('[data-component-id]')].map((el) => el.textContent ?? '')
      const tabs = window.__C2E_DRIVER__!.sheetTabKeys()
      return { names: names.join('|'), tabCount: tabs.length, tabs }
    })
    if (!after.names.includes('Counter16')) issues.push(`make unique component: ${after.names}`)
    if (componentsBefore === after.names.split('|').filter(Boolean).length) issues.push('component count unchanged after make unique')
    if (after.tabCount < 2) issues.push(`expected at least root + impl tab: ${JSON.stringify(after.tabs)}`)
    const makeHierarchyVisible = await page.locator('[data-make-hierarchy]').first().isVisible()
    const flattenVisible = await page.locator('[data-flatten-hierarchy]').first().isVisible()
    if (!makeHierarchyVisible || !flattenVisible) issues.push('hierarchy commands not visible in panel')
    if (issues.length > 0) {
      console.error('H1a hierarchy workflow: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('H1a hierarchy workflow: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})