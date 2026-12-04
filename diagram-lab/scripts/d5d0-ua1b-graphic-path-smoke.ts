/**
 * UA1b.1 — browser smoke: draw, preview, sheet isolation, select, delete, undo.
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { emptyDocument } from '../src/core/edit'
import { createProject } from '../src/core/component'
import { h1aAcceptanceProject, serializeProject } from '../src/core/project'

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
    const json = serializeProject(createProject('UA1b smoke', emptyDocument()))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await settle(page, 3)
    await page.locator('[data-tool-id="graphic"]').click()
    await page.locator('.tool-mode-row button').filter({ hasText: 'Line' }).click()
    const stage = page.locator('.stage')
    const box = await stage.boundingBox()
    if (!box) throw new Error('stage bounding box missing')
    const clickStage = async (rx: number, ry: number) => {
      await stage.click({ position: { x: rx, y: ry }, force: true })
    }
    const moveStage = async (rx: number, ry: number) => {
      await stage.hover({ position: { x: rx, y: ry }, force: true })
    }
    await clickStage(180, 200)
    await settle(page, 1)
    await moveStage(420, 300)
    await settle(page, 1)
    const previewAfterFirstClick = await page.evaluate(() => {
      const el = document.querySelector('svg.world polyline.graphic-path-live')
      if (!el) return { ok: false, reason: 'no preview polyline' }
      const points = el.getAttribute('points') ?? ''
      const nums = points.trim().split(/[\s,]+/).map(Number).filter((n) => !Number.isNaN(n))
      return { ok: nums.length >= 4, reason: `points=${points}` }
    })
    if (!previewAfterFirstClick.ok) {
      issues.push(`F01 line preview after first click: ${previewAfterFirstClick.reason}`)
    }
    await clickStage(420, 300)
    await settle(page, 2)
    const countAfterDraw = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
    if (countAfterDraw !== 1) issues.push(`expected 1 graphic path after line draw, got ${countAfterDraw}`)
    await page.keyboard.press('Control+Z')
    await settle(page, 2)
    const countAfterUndo = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
    if (countAfterUndo !== 0) issues.push(`expected undo to remove path, got ${countAfterUndo}`)
    await page.keyboard.press('Control+Y')
    await settle(page, 2)
    const countAfterRedo = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
    if (countAfterRedo !== 1) issues.push(`expected redo to restore path, got ${countAfterRedo}`)
    await page.locator('[data-tool-id="select"]').click()
    const mid = await page.evaluate(() => window.__C2E_DRIVER__!.worldToClient(200, 150))
    if (!mid) throw new Error('mid worldToClient')
    await page.locator('svg.world .graphic-path-hit').first().click({ force: true }).catch(async () => {
      await page.mouse.click(mid.x, mid.y)
    })
    await settle(page, 1)
    await page.keyboard.press('Delete')
    await settle(page, 2)
    const countAfterDelete = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
    if (countAfterDelete !== 0) issues.push(`expected 0 paths after delete, got ${countAfterDelete}`)

    const h1aJson = serializeProject(h1aAcceptanceProject())
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), h1aJson)
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 4)
    await page.locator('[data-tool-id="select"]').click()
    const u1 = page.locator('.vue-flow__node').filter({ hasText: 'U1' }).first()
    await u1.click()
    await settle(page, 1)
    await page.locator('[data-open-implementation]').click()
    await settle(page, 2)
    const implTabKey = await page.evaluate(() => {
      const keys = window.__C2E_DRIVER__!.sheetTabKeys()
      return keys.length >= 2 ? keys[keys.length - 1] : null
    })
    const rootTabKey = await page.evaluate(() => window.__C2E_DRIVER__!.sheetTabKeys()[0] ?? null)
    if (!implTabKey || !rootTabKey) {
      issues.push('F02 setup: expected root and implementation sheet tabs')
    } else {
      await page.locator(`[data-sheet-tab-key="${rootTabKey}"]`).click()
      await settle(page, 2)
      await page.locator('[data-tool-id="graphic"]').click()
      await page.getByRole('button', { name: 'Poly', exact: true }).click()
      const rootDocId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().id)
      const pathsOnRootBefore = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
      const rootStage = page.locator('.stage')
      const rootBox = await rootStage.boundingBox()
      if (!rootBox) throw new Error('F02 stage box')
      const clickRoot = async (rx: number, ry: number) => {
        await rootStage.click({ position: { x: rx, y: ry }, force: true })
      }
      await clickRoot(160, 180)
      await clickRoot(300, 180)
      await rootStage.hover({ position: { x: 300, y: 280 }, force: true })
      await settle(page, 2)
      const draftVisible = await page.locator('svg.world polyline.graphic-path-live').count()
      if (draftVisible < 1) issues.push('F02 setup: expected draft preview on root before tab switch')
      await page.locator(`[data-sheet-tab-key="${implTabKey}"]`).click()
      await settle(page, 3)
      const draftOnChild = await page.locator('svg.world polyline.graphic-path-live').count()
      if (draftOnChild > 0) issues.push('F02: draft preview visible on child sheet after tab switch')
      const childDocId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().id)
      if (childDocId === rootDocId) issues.push('F02: expected different document after tab switch')
      await clickRoot(240, 220)
      await settle(page, 2)
      const childPaths = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
      if (childPaths > 0) issues.push(`F02: stale click created path on child sheet (count=${childPaths})`)
      await page.locator(`[data-sheet-tab-key="${rootTabKey}"]`).click()
      await settle(page, 2)
      const draftRestored = await page.locator('svg.world polyline.graphic-path-live').count()
      if (draftRestored > 0) issues.push('F02: cancelled draft reappeared on return to root')
      const rootPathsAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
      if (rootPathsAfter !== pathsOnRootBefore) {
        issues.push(`F02: root path count changed (before=${pathsOnRootBefore} after=${rootPathsAfter})`)
      }
    }

    if (issues.length > 0) {
      console.error('UA1b graphic path smoke: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('UA1b graphic path smoke: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})