/**
 * UA1e.1e Gate 33 P2 — mixed pointer move on `/` (real pointer, dev + preview).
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

async function readFirstSelectedBlockTranslate(page: import('playwright').Page): Promise<{ id: string; x: number; y: number } | null> {
  return page.evaluate(() => {
    for (const node of document.querySelectorAll('.vue-flow__node')) {
      if (!node.querySelector('.block.selected')) continue
      const id = node.getAttribute('data-id')
      if (!id) continue
      const style = (node as HTMLElement).style.transform
      const m =
        /translate(?:3d)?\(\s*([-\d.]+)px(?:,\s*([-\d.]+)px)?/.exec(style) ??
        /matrix\([^,]+,\s*[^,]+,\s*[^,]+,\s*[^,]+,\s*([-\d.]+),\s*([-\d.]+)\)/.exec(style)
      const x = m ? parseFloat(m[1]!) : 0
      const y = m ? parseFloat(m[2] ?? '0') : 0
      return { id, x, y }
    }
    return null
  })
}

async function readPathBBoxX(page: import('playwright').Page, pathId: string): Promise<number | null> {
  const loc = page.locator(`[data-graphic-path-id="${pathId}"]`).first()
  const box = await loc.boundingBox()
  return box?.x ?? null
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

async function dragFrom(page: import('playwright').Page, x: number, y: number, dx: number, dy: number): Promise<void> {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 10 })
  await page.mouse.up()
  await settle(page, 350)
}

async function mixedMarquee(page: import('playwright').Page): Promise<string> {
  await stageMarquee(page, { x: 30, y: 70 }, { x: 900, y: 520 })
  return readSelectionSignature(page)
}

async function assertSelectionStable(
  page: import('playwright').Page,
  label: string,
  expectedSig: string,
  issues: string[],
): Promise<void> {
  const sig = await readSelectionSignature(page)
  if (sig !== expectedSig) issues.push(`${label}: selection signature changed (${expectedSig} -> ${sig})`)
  await assertMixedChrome(page, label, issues)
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
    await loadProject(page, foundation.json, 'ua1e1e-move-')
    await ensureSelectTool(page)
    await openProps(page)
    await page.locator('.stage').focus().catch(() => {})

    const sig = await mixedMarquee(page)
    if (!sig.includes('block:') || !sig.includes('graphicPath:') || !sig.includes('stroke:')) {
      issues.push(`P2-user: mixed marquee incomplete (${sig})`)
    }
    const blockBefore = await readFirstSelectedBlockTranslate(page)
    const pathXBefore = await readPathBBoxX(page, foundation.graphicPathId)
    const pathCenter = await graphicPathHitCenter(page, 0)

    await dragFrom(page, pathCenter.x, pathCenter.y, 56, 24)
    const status = await readStatus(page)
    if (!/mov/i.test(status)) issues.push(`P2-user: expected move status got "${status}"`)

    await assertSelectionStable(page, 'P2-after-path-drag', sig, issues)
    const blockAfter = await readFirstSelectedBlockTranslate(page)
    const pathXAfter = await readPathBBoxX(page, foundation.graphicPathId)
    if (blockBefore && blockAfter) {
      const dx = blockAfter.x - blockBefore.x
      if (Math.abs(dx) < 4) issues.push(`P2-user: block screen Δ too small (${dx}px)`)
    }
    if (pathXBefore != null && pathXAfter != null) {
      const pdx = pathXAfter - pathXBefore
      if (Math.abs(pdx) < 4) issues.push(`P2-user: path screen Δ too small (${pdx}px)`)
    }

    await page.keyboard.press('Control+z')
    await settle(page, 400)
    await assertSelectionStable(page, 'P2-after-one-undo', sig, issues)
    if (blockBefore && (await readFirstSelectedBlockTranslate(page))) {
      const blockUndo = await readFirstSelectedBlockTranslate(page)
      if (blockUndo && (Math.abs(blockUndo.x - blockBefore.x) > 3 || Math.abs(blockUndo.y - blockBefore.y) > 3)) {
        issues.push('P2-user: single undo did not restore block screen position after one move')
      }
    }

    await page.keyboard.press('Control+Shift+z')
    await settle(page, 350)
    const pathCenter2 = await graphicPathHitCenter(page, 0)
    await dragFrom(page, pathCenter2.x, pathCenter2.y, 32, 0)
    await assertSelectionStable(page, 'P2-repeat-drag', sig, issues)
    const blockRepeat = await readFirstSelectedBlockTranslate(page)
    if (blockBefore && blockRepeat && Math.abs(blockRepeat.x - blockBefore.x) < 4) {
      issues.push('P2-user: repeat mixed drag after redo should move block from baseline')
    }

    await mixedMarquee(page)
    const tinyPath = await graphicPathHitCenter(page, 0)
    const undoBeforeTiny = await page.locator('[data-action="undo"]').first().getAttribute('disabled')
    await dragFrom(page, tinyPath.x, tinyPath.y, 1, 0)
    const undoAfterTiny = await page.locator('[data-action="undo"]').first().getAttribute('disabled')
    if (undoBeforeTiny !== undoAfterTiny) issues.push('P2-user: sub-threshold mixed drag must not add history')

    mkdirSync(join(ROOT, 'export-artifacts'), { recursive: true })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error(`d5d0-ua1e1e-mixed-move-user-path: FAIL (${usePreview ? 'preview' : 'dev'} ${entry})`)
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1e-mixed-move-user-path: PASS (${usePreview ? 'preview' : 'dev'} ${entry})`)
}

main()