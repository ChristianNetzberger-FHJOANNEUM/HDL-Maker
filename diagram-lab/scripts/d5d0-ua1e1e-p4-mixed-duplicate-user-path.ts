/**
 * UA1e.1e P4 — mixed Shift+drag duplicate on `/` (real pointer, dev + preview).
 */

import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1dConnectivityFoundation } from './lib/ua1e1dConnectivityFoundation'
import {
  assertMixedChrome,
  ensureSelectTool,
  loadProject,
  openProps,
  readSelectionSignature,
  settle,
  stageMarquee,
} from './lib/ua1e1cUserPathHelpers'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)
const entry = process.env.UA1E1_DEV_URL ?? `http://127.0.0.1:${PORT}/`
const usePreview = !process.env.UA1E1_DEV_URL

async function waitForPreview(proc: import('node:child_process').ChildProcess): Promise<void> {
  for (let i = 0; i < 80; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      if ((await fetch(entry, { signal: AbortSignal.timeout(1200) })).ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview timeout')
}

async function readStatus(page: import('playwright').Page): Promise<string> {
  return (await page.locator('p.status').first().textContent())?.trim() ?? ''
}

async function graphicPathHitCenter(page: import('playwright').Page, index: number): Promise<{ x: number; y: number }> {
  const center = await page.evaluate((i) => {
    const hits = [...document.querySelectorAll<SVGGeometryElement>('polyline.graphic-path-hit, polygon.graphic-path-hit')]
    const el = hits[i]
    if (!el) return null
    const ctm = el.getScreenCTM()
    if (!el.getBBox || !ctm) {
      const r = el.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    const box = el.getBBox()
    const pt = new DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(ctm)
    return { x: pt.x, y: pt.y }
  }, index)
  if (!center) throw new Error(`graphic path hit center ${index} missing`)
  return center
}

async function mixedMarquee(page: import('playwright').Page): Promise<string> {
  await stageMarquee(page, { x: 28, y: 64 }, { x: 920, y: 560 })
  return readSelectionSignature(page)
}

async function shiftDragFrom(
  page: import('playwright').Page,
  x: number,
  y: number,
  dx: number,
  dy: number,
): Promise<void> {
  await page.keyboard.down('Shift')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 14 })
  await page.mouse.up()
  await page.keyboard.up('Shift')
  await settle(page, 420)
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: import('node:child_process').ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const { chromium } = await import('playwright')
    if (usePreview) {
      proc = spawnVitePreview(ROOT, PORT)
      await waitForPreview(proc)
    }
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(entry.endsWith('/') ? entry : `${entry}/`, { waitUntil: 'networkidle' })
    if (!usePreview) await settle(page, 300)

    const foundation = buildUa1e1dConnectivityFoundation()
    await loadProject(page, foundation.json, 'ua1e1e-p4-')
    await ensureSelectTool(page)
    await openProps(page)
    await page.locator('.stage').focus().catch(() => {})

    const sig0 = await mixedMarquee(page)
    if (!sig0.includes('graphicPath:') || !sig0.includes('stroke:') || sig0.split(',').length < 3) {
      issues.push(`P4-user: mixed marquee incomplete (${sig0})`)
    }
    const blockCount0 = await page.evaluate(() => document.querySelectorAll('.vue-flow__node').length)

    const pathCenter = await graphicPathHitCenter(page, 0)
  // P4-a10 — sub-threshold Shift+movement without duplicate
    await page.keyboard.down('Shift')
    await page.mouse.move(pathCenter.x, pathCenter.y)
    await page.mouse.down()
    await page.mouse.move(pathCenter.x + 2, pathCenter.y + 1, { steps: 2 })
    await page.mouse.up()
    await page.keyboard.up('Shift')
    await settle(page, 220)
    const blockCountSub = await page.evaluate(() => document.querySelectorAll('.vue-flow__node').length)
    if (blockCountSub !== blockCount0) issues.push('P4-a10: sub-threshold shift drag must not duplicate')

    await mixedMarquee(page)
    const pathCenter2 = await graphicPathHitCenter(page, 0)
    await shiftDragFrom(page, pathCenter2.x, pathCenter2.y, 52, 28)
    const statusDup = await readStatus(page)
    if (!/duplicat/i.test(statusDup)) issues.push(`P4-user: expected duplicate commit status (${statusDup})`)
    const blockCount1 = await page.evaluate(() => document.querySelectorAll('.vue-flow__node').length)
    if (blockCount1 <= blockCount0) issues.push('P4-user: duplicate must add block instances on canvas')
    await assertMixedChrome(page, issues, 'P4-a13')

    const undoDisabled = await page.locator('[data-action="undo"]').first().getAttribute('disabled')
    if (undoDisabled !== null) issues.push('P4-a15: duplicate commit must enable undo')

    await page.keyboard.press('Control+z')
    await settle(page, 450)
    await mixedMarquee(page)
    const blockCountUndo = await page.evaluate(() => document.querySelectorAll('.vue-flow__node').length)
    if (blockCountUndo !== blockCount0) issues.push('P4-a15: undo must remove duplicate instances')

    await page.keyboard.press('Control+Shift+z')
    await settle(page, 400)
    const blockCountRedo = await page.evaluate(() => document.querySelectorAll('.vue-flow__node').length)
    if (blockCountRedo !== blockCount1) issues.push('P4-a15: redo must restore duplicates')

    await mixedMarquee(page)
    const pathCenter3 = await graphicPathHitCenter(page, 0)
    await page.keyboard.down('Shift')
    await page.mouse.move(pathCenter3.x, pathCenter3.y)
    await page.mouse.down()
    await page.mouse.move(pathCenter3.x + 40, pathCenter3.y + 20, { steps: 10 })
    await page.keyboard.press('Escape')
    await settle(page, 280)
    await page.mouse.up()
    await settle(page, 320)
    await page.keyboard.up('Shift')
    const blockAfterEsc = await page.evaluate(() => document.querySelectorAll('.vue-flow__node').length)
    if (blockAfterEsc !== blockCountRedo) issues.push('P4-a18: Escape during duplicate drag must restore baseline')

    mkdirSync(join(ROOT, 'export-artifacts'), { recursive: true })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error(`d5d0-ua1e1e-p4-mixed-duplicate-user-path: FAIL (${usePreview ? 'preview' : 'dev'} ${entry})`)
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1e-p4-mixed-duplicate-user-path: PASS (${usePreview ? 'preview' : 'dev'} ${entry})`)
}

main()