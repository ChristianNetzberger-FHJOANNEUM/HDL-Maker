/**
 * UA1e.1e Gate 33 — mixed nudge on `/` with real keyboard (dev + preview).
 * Fix 1: selection preservation across repeated nudge + mixed block drag guard.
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
const NUDGE_STEP = 20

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

async function readToolbarSelectionCount(page: import('playwright').Page): Promise<number> {
  const toolbar = await page.locator('[data-universal-selection-toolbar-count]').first().textContent()
  const n = Number((toolbar ?? '').replace(/\D/g, ''))
  return Number.isFinite(n) ? n : 0
}

async function isUndoEnabled(page: import('playwright').Page): Promise<boolean> {
  const btn = page.locator('[data-action="undo"]').first()
  const disabled = await btn.getAttribute('disabled')
  return disabled === null
}

async function mixedMarquee(page: import('playwright').Page): Promise<string> {
  await stageMarquee(page, { x: 30, y: 70 }, { x: 900, y: 520 })
  const sig = await readSelectionSignature(page)
  return sig
}

async function assertSelectionStable(
  page: import('playwright').Page,
  label: string,
  expectedSig: string,
  expectedCount: number,
  issues: string[],
): Promise<void> {
  const sig = await readSelectionSignature(page)
  if (sig !== expectedSig) issues.push(`${label}: selection signature changed (${expectedSig} -> ${sig})`)
  const count = await readToolbarSelectionCount(page)
  if (count !== expectedCount) issues.push(`${label}: toolbar count ${count} expected ${expectedCount}`)
  await assertMixedChrome(page, label, issues)
}

async function dragSelectedBlockBody(page: import('playwright').Page, dx: number, dy: number): Promise<void> {
  const center = await page.evaluate(() => {
    for (const node of document.querySelectorAll('.vue-flow__node')) {
      if (!node.querySelector('.block.selected')) continue
      const box = node.getBoundingClientRect()
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    return null
  })
  if (!center) throw new Error('selected block center missing for drag')
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + dx, center.y + dy, { steps: 8 })
  await page.mouse.up()
  await settle(page, 300)
}

async function runFixARepeatedNudge(
  page: import('playwright').Page,
  foundation: ReturnType<typeof buildUa1e1dConnectivityFoundation>,
  issues: string[],
): Promise<void> {
  let sig = await mixedMarquee(page)
  if (!sig.includes('block:') || !sig.includes('graphicPath:') || !sig.includes('stroke:')) {
    issues.push(`G33-FixA: mixed marquee incomplete (${sig})`)
    return
  }
  const count0 = await readToolbarSelectionCount(page)
  await assertMixedChrome(page, 'G33-FixA-pre', issues)

  for (const [label, key] of [
    ['G33-FixA-R1', 'ArrowRight'],
    ['G33-FixA-R2', 'ArrowRight'],
    ['G33-FixA-L', 'ArrowLeft'],
    ['G33-FixA-U', 'ArrowUp'],
    ['G33-FixA-D', 'ArrowDown'],
  ] as const) {
    const blockBefore = await readFirstSelectedBlockTranslate(page)
    const pathXBefore = await readPathBBoxX(page, foundation.graphicPathId)
    await page.keyboard.press(key)
    await settle(page, 280)
    await assertSelectionStable(page, label, sig, count0, issues)
    const blockAfter = await readFirstSelectedBlockTranslate(page)
    const pathXAfter = await readPathBBoxX(page, foundation.graphicPathId)
    if (blockBefore && blockAfter && key === 'ArrowRight') {
      const bdx = blockAfter.x - blockBefore.x
      if (Math.abs(bdx) < 4) issues.push(`${label}: block screen Δ too small (${bdx}px)`)
    }
    if (pathXBefore != null && pathXAfter != null && (key === 'ArrowRight' || key === 'ArrowLeft')) {
      const pdx = pathXAfter - pathXBefore
      if (Math.abs(pdx) < 2 && key === 'ArrowRight') issues.push(`${label}: path screen Δ too small (${pdx}px)`)
    }
  }

  const undoBefore = await isUndoEnabled(page)
  await page.keyboard.press('Control+z')
  await settle(page, 350)
  await assertSelectionStable(page, 'G33-FixA-after-undo', sig, count0, issues)
  if (!undoBefore) issues.push('G33-FixA: undo should be enabled after nudges')

  await page.keyboard.press('Control+Shift+z')
  await settle(page, 350)
  await assertSelectionStable(page, 'G33-FixA-after-redo', sig, count0, issues)
}

async function runFixBMixedBlockDrag(
  page: import('playwright').Page,
  issues: string[],
): Promise<void> {
  const sig = await mixedMarquee(page)
  if (!sig.includes('block:') || !sig.includes('graphicPath:')) {
    issues.push(`G33-FixB: mixed selection missing for drag (${sig})`)
    return
  }
  const blockBefore = await readFirstSelectedBlockTranslate(page)
  const undoBefore = await isUndoEnabled(page)
  await dragSelectedBlockBody(page, 48, 16)
  const blockAfter = await readFirstSelectedBlockTranslate(page)
  const sigAfter = await readSelectionSignature(page)
  if (sigAfter !== sig) issues.push(`G33-FixB: mixed selection changed after block drag (${sig} -> ${sigAfter})`)
  if (blockBefore && blockAfter) {
    const dx = blockAfter.x - blockBefore.x
    const dy = blockAfter.y - blockBefore.y
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      issues.push(`G33-FixB: block moved after forbidden mixed drag (${dx}, ${dy})`)
    }
  }
  const undoAfter = await isUndoEnabled(page)
  if (undoBefore !== undoAfter) issues.push('G33-FixB: undo availability must not change after forbidden drag')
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
    await loadProject(page, foundation.json, 'ua1e1e-nudge-')
    await ensureSelectTool(page)
    await openProps(page)
    await page.locator('.stage').focus().catch(() => {})

    await runFixARepeatedNudge(page, foundation, issues)
    await runFixBMixedBlockDrag(page, issues)

    const sig = await mixedMarquee(page)
    if (!sig.includes('block:') || !sig.includes('graphicPath:') || !sig.includes('stroke:')) {
      issues.push(`G33-2 user-path: mixed marquee incomplete (${sig})`)
    }
    await assertMixedChrome(page, 'G33-mixed-pre', issues)

    const blockBefore = await readFirstSelectedBlockTranslate(page)
    const pathXBefore = await readPathBBoxX(page, foundation.graphicPathId)
    if (!blockBefore) issues.push('G33-2 user-path: no selected block in mixed marquee')

    await page.keyboard.press('ArrowRight')
    await settle(page, 250)
    const status = await readStatus(page)
    if (!/nudg/i.test(status)) issues.push(`G33-2 user-path: expected nudge status got "${status}"`)

    const blockAfter = await readFirstSelectedBlockTranslate(page)
    if (blockBefore && blockAfter) {
      const dx = blockAfter.x - blockBefore.x
      if (Math.abs(dx) < 4) issues.push(`G33-2 user-path: block screen Δ too small (${dx}px)`)
    }
    const pathXAfter = await readPathBBoxX(page, foundation.graphicPathId)
    if (pathXBefore != null && pathXAfter != null) {
      const pdx = pathXAfter - pathXBefore
      if (Math.abs(pdx) < 4) issues.push(`G33-2 user-path: path screen Δ too small (${pdx}px)`)
    }

    const sigAfterOneNudge = await readSelectionSignature(page)
    if (sigAfterOneNudge !== sig) {
      issues.push(`G33-2 user-path: selection lost after single nudge (${sig} -> ${sigAfterOneNudge})`)
    }

    await page.keyboard.press('Control+z')
    await settle(page, 300)
    const blockUndo = await readFirstSelectedBlockTranslate(page)
    if (blockBefore && blockUndo) {
      if (Math.abs(blockUndo.x - blockBefore.x) > 2 || Math.abs(blockUndo.y - blockBefore.y) > 2) {
        issues.push('G33-20 user-path: undo must restore block screen position')
      }
    }

    await stageMarquee(page, { x: 30, y: 70 }, { x: 900, y: 520 })
    await page.locator('[data-universal-lock-all]').click()
    await settle(page, 200)
    await page.evaluate(() => {
      const btn = document.querySelector<HTMLButtonElement>('[data-action="undo"]')
      return btn?.disabled ?? true
    })
    await page.keyboard.press('ArrowRight')
    await settle(page, 200)
    const statusLocked = await readStatus(page)
    if (!/locked/i.test(statusLocked)) {
      issues.push(`G33-7 user-path: all-locked nudge status expected locked message got "${statusLocked}"`)
    }

    mkdirSync(join(ROOT, 'export-artifacts'), { recursive: true })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error(`d5d0-ua1e1e-mixed-nudge-user-path: FAIL (${usePreview ? 'preview' : 'dev'} ${entry})`)
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1e-mixed-nudge-user-path: PASS (${usePreview ? 'preview' : 'dev'} ${entry}, step ${NUDGE_STEP})`)
}

main()