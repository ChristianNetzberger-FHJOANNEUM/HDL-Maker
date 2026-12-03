/**
 * G1/G2 — group selection, outline, group/ungroup, duplicate (browser).
 */

import type { ChildProcess } from 'node:child_process'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { g1g2AcceptanceProject, serializeProject } from '../src/core/project'

const SVG_ERROR = /attribute d: Expected path command/i
const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.G1G2_VERIFY_ROOT ?? SCRIPT_ROOT
const PORT = Number(process.env.G1G2_VERIFY_PORT ?? 41800 + Math.floor(Math.random() * 700))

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
    const json = serializeProject(g1g2AcceptanceProject())
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(4)
    })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
    const w1 = page.locator('.vue-flow__node').filter({ hasText: 'W1' }).first()
    await w1.click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })
    const outlineVisible = await page.locator('[data-group-outline]').isVisible()
    if (!outlineVisible) issues.push('group selection outline not visible after clicking W1')
    const inspector = await page.locator('[data-group-inspector]').isVisible()
    if (!inspector) issues.push('group inspector not visible for wired group')
    const memberHint = await page.locator('[data-group-member-count]').isVisible()
    if (!memberHint) issues.push('group member count hint missing')

    // Fix2-F09: context menu preserves group selection and offers Duplicate (before ungroup)
    const blocksBeforeCtxDup = await page.locator('.vue-flow__node').count()
    await w1.click({ button: 'right' })
    const dupMenu = page.locator('[data-context-duplicate]')
    const outlineOnContextOpen = await page.locator('[data-group-outline]').isVisible()
    if (!outlineOnContextOpen) issues.push('Fix2: group outline lost when opening block context menu')
    if (!(await dupMenu.isVisible())) issues.push('Fix2: context-menu Duplicate missing for persistent group')
    await dupMenu.click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const blocksAfterCtxDup = await page.locator('.vue-flow__node').count()
    if (blocksAfterCtxDup < blocksBeforeCtxDup + 2) {
      issues.push(`Fix2: group context Duplicate expected +2 blocks, got ${blocksBeforeCtxDup} -> ${blocksAfterCtxDup}`)
    }
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(4)
    })

    await w1.click()
    await page.locator('[data-group-action="ungroup"]').click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const outlineAfterUngroup = await page.locator('[data-group-outline]').isVisible()
    if (outlineAfterUngroup) issues.push('group outline still visible after ungroup')
    await w1.click({ modifiers: ['Shift'] })
    const gfxB = page.locator('.vue-flow__node').filter({ hasText: 'GfxB' }).first()
    await gfxB.click({ modifiers: ['Shift'] })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })
    await page.locator('[data-group-action="group"]').click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const groupBtnDisabled = await page.locator('[data-group-action="group"]').isDisabled()
    if (groupBtnDisabled) issues.push('group button disabled after creating a new group from mixed selection')

    if (issues.length > 0) {
      console.error('G1/G2 group workflow: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('G1/G2 group workflow: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})