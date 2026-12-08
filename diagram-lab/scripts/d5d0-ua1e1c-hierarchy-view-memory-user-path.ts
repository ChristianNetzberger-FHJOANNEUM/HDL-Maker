/**
 * UA1e.1c Fix 1 — hierarchical view memory via regular `/` entry (real pointer/UI).
 * Covers VM1, VM3 (UI), VM10 (sheet tabs). No __C2E_DRIVER__ navigation shortcuts.
 */

import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1cFoundation } from './lib/ua1e1cFoundationProject'
import {
  assertMixedChrome,
  ensureSelectTool,
  loadProject,
  openChildViaBlockDoubleClick,
  openProps,
  readSelectionSignature,
  returnToParentViaToolbarUp,
  settle,
  stageMarquee,
} from './lib/ua1e1cUserPathHelpers'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)

async function waitForPreview(proc: import('node:child_process').ChildProcess): Promise<void> {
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

async function runVm1Vm3(page: import('playwright').Page, issues: string[]): Promise<void> {
  const foundation = buildUa1e1cFoundation()
  await loadProject(page, foundation.json, 'ua1e1c-hier-')
  await ensureSelectTool(page)
  await openProps(page)
  await page.locator('.stage').focus().catch(() => {})

  await stageMarquee(page, { x: 40, y: 90 }, { x: 520, y: 420 })
  const before = await readSelectionSignature(page)
  if (!before.includes('block:') || !before.includes('graphicPath:') || !before.includes('stroke:')) {
    issues.push(`VM1: parent mixed signature incomplete (${before})`)
    return
  }

  await openChildViaBlockDoubleClick(page)
  const onChild = await readSelectionSignature(page)
  if (onChild.length > 0) issues.push(`VM1: child should start without parent selection (${onChild})`)

  await returnToParentViaToolbarUp(page)
  const afterOnce = await readSelectionSignature(page)
  if (afterOnce !== before) issues.push(`VM1: selection not restored (${before} vs ${afterOnce})`)
  await assertMixedChrome(page, 'VM1 after parent return', issues)

  await openChildViaBlockDoubleClick(page)
  await returnToParentViaToolbarUp(page)
  await openChildViaBlockDoubleClick(page)
  await returnToParentViaToolbarUp(page)
  const afterTriple = await readSelectionSignature(page)
  if (afterTriple !== before) issues.push(`VM3: selection lost after triple hop (${before} vs ${afterTriple})`)
}

/** VM2 — distinct parent mixed vs child block-only selection (real UI). */
async function runVm2ParentChildUi(page: import('playwright').Page, issues: string[]): Promise<void> {
  const foundation = buildUa1e1cFoundation()
  await loadProject(page, foundation.json, 'ua1e1c-vm2-')
  await ensureSelectTool(page)
  await stageMarquee(page, { x: 40, y: 90 }, { x: 520, y: 420 })
  const parentSig = await readSelectionSignature(page)
  if (!parentSig.includes('graphicPath') || !parentSig.includes('stroke')) {
    issues.push(`VM2 UI: parent mixed incomplete (${parentSig})`)
    return
  }
  await openChildViaBlockDoubleClick(page)
  const childNode = page.locator('.vue-flow__node').first()
  await childNode.click()
  await settle(page, 200)
  const childSig = await readSelectionSignature(page)
  if (!childSig.includes('block:') || childSig.includes('graphicPath')) {
    issues.push(`VM2 UI: child should be block-only (${childSig})`)
  }
  await returnToParentViaToolbarUp(page)
  const parentBack = await readSelectionSignature(page)
  if (parentBack !== parentSig) issues.push(`VM2 UI: parent restore (${parentSig} vs ${parentBack})`)
  await openChildViaBlockDoubleClick(page)
  const childBack = await readSelectionSignature(page)
  if (childBack !== childSig) issues.push(`VM2 UI: child restore (${childSig} vs ${childBack})`)
  await returnToParentViaToolbarUp(page)
}

/** VM10 — two sheet tabs after hierarchy open (foundation); tab click restore. */
async function runVm10SheetTabs(page: import('playwright').Page, issues: string[]): Promise<void> {
  const foundation = buildUa1e1cFoundation()
  await loadProject(page, foundation.json, 'ua1e1c-vm10-')
  await ensureSelectTool(page)
  await stageMarquee(page, { x: 40, y: 90 }, { x: 520, y: 420 })
  const before = await readSelectionSignature(page)
  if (!before.includes('block:')) {
    issues.push(`VM10: parent selection missing (${before})`)
    return
  }
  await openChildViaBlockDoubleClick(page)
  const tabCount = await page.locator('[data-sheet-tab-key]').count()
  if (tabCount < 2) {
    issues.push(`VM10: expected >=2 sheet tabs after child open, got ${tabCount}`)
    return
  }
  const rootTabKey = await page.locator('[data-sheet-tab-key]').nth(0).getAttribute('data-sheet-tab-key')
  const childTabKey = await page.locator('[data-sheet-tab-key]').nth(1).getAttribute('data-sheet-tab-key')
  if (!rootTabKey || !childTabKey) {
    issues.push('VM10: sheet tab keys missing')
    return
  }
  await page.locator(`[data-sheet-tab-key="${rootTabKey}"] .sheet-tab-main`).click()
  await settle(page, 300)
  const restored = await readSelectionSignature(page)
  if (restored !== before) issues.push(`VM10: root tab restore (${before} vs ${restored})`)
  await page.locator(`[data-sheet-tab-key="${childTabKey}"] .sheet-tab-main`).click()
  await settle(page, 280)
  const onChild = await readSelectionSignature(page)
  if (onChild.length > 0) issues.push(`VM10: child tab should clear (${onChild})`)
  await page.locator(`[data-sheet-tab-key="${rootTabKey}"] .sheet-tab-main`).click()
  await settle(page, 280)
  const again = await readSelectionSignature(page)
  if (again !== before) issues.push(`VM10: second root tab restore (${before} vs ${again})`)
}

export async function runHierarchyViewMemoryUserPath(baseUrl: string): Promise<string[]> {
  const issues: string[] = []
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' })
    if (await page.evaluate(() => Boolean((window as { __C2E_DRIVER__?: unknown }).__C2E_DRIVER__))) {
      issues.push('hierarchy user-path must not load benchmark entry')
      return issues
    }
    await runVm1Vm3(page, issues)
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' })
    await runVm2ParentChildUi(page, issues)
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' })
    await runVm10SheetTabs(page, issues)
    const dir = join(ROOT, 'export-artifacts')
    mkdirSync(dir, { recursive: true })
    await page.screenshot({ path: join(dir, 'ua1e1c-hierarchy-view-memory-user-path.png'), fullPage: false })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    await browser.close()
  }
  return issues
}

async function main(): Promise<void> {
  const devUrl = process.env.UA1E1_DEV_URL?.trim()
  const baseUrl = devUrl && devUrl.length > 0 ? devUrl.replace(/\/$/, '') : `http://127.0.0.1:${PORT}`
  let proc: import('node:child_process').ChildProcess | null = null
  try {
    if (!devUrl) {
      proc = spawnVitePreview(ROOT, PORT)
      await waitForPreview(proc)
    }
    const issues = await runHierarchyViewMemoryUserPath(baseUrl)
    if (issues.length) {
      console.error('d5d0-ua1e1c-hierarchy-view-memory-user-path: FAIL')
      for (const i of issues) console.error(`  - ${i}`)
      process.exit(1)
    }
    console.log(`d5d0-ua1e1c-hierarchy-view-memory-user-path: PASS (${devUrl ? 'dev' : 'preview'} ${baseUrl})`)
  } finally {
    if (proc) stopPreviewServer(proc)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})