/**
 * UA1e.1e P4 Fix-2 — mixed additive Shift+Click + gesture arbitration on `/` (F2-a1…a12).
 */

import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1bShiftClickFoundation } from './lib/ua1e1bShiftClickFoundation'
import { buildUa1e1dConnectivityFoundation } from './lib/ua1e1dConnectivityFoundation'
import {
  assertMixedChrome,
  ensureSelectTool,
  loadProject,
  openProps,
  readSelectionSignature,
  settle,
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

async function clickBlockId(
  page: import('playwright').Page,
  blockId: string,
  options?: { shift?: boolean; alt?: boolean },
): Promise<void> {
  const loc = page.locator(`.vue-flow__node[data-id="${blockId}"] .block`).first()
  const mods: ('Shift' | 'Alt')[] = []
  if (options?.shift) mods.push('Shift')
  if (options?.alt) mods.push('Alt')
  await loc.click({ modifiers: mods, force: true })
  await settle(page, 280)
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

async function clickGraphicPathIndex(
  page: import('playwright').Page,
  index: number,
  options?: { shift?: boolean; alt?: boolean },
): Promise<void> {
  const { x, y } = await graphicPathHitCenter(page, index)
  if (options?.alt) await page.keyboard.down('Alt')
  if (options?.shift) await page.keyboard.down('Shift')
  try {
    await page.mouse.click(x, y)
  } finally {
    if (options?.shift) await page.keyboard.up('Shift')
    if (options?.alt) await page.keyboard.up('Alt')
  }
  await settle(page, 280)
}

async function clickStrokeIndex(
  page: import('playwright').Page,
  strokeId: string,
  options?: { shift?: boolean; alt?: boolean },
): Promise<void> {
  const loc = page.locator(`path.ink[data-stroke-id="${strokeId}"]`).first()
  await loc.scrollIntoViewIfNeeded()
  const mods: ('Shift' | 'Alt')[] = []
  if (options?.shift) mods.push('Shift')
  if (options?.alt) mods.push('Alt')
  await loc.click({ button: 'left', modifiers: mods, force: true })
  await settle(page, 280)
}

function parseSig(sig: string): Set<string> {
  return new Set(sig.split(',').filter(Boolean))
}

async function assertSigKinds(
  issues: string[],
  label: string,
  sig: string,
  expectedCount: number,
  kinds: Array<'block' | 'graphicPath' | 'stroke'>,
): Promise<void> {
  const parts = parseSig(sig)
  if (parts.size !== expectedCount) issues.push(`${label}: expected ${expectedCount} refs after click-up, got ${parts.size} (${sig})`)
  for (const kind of kinds) {
    if (![...parts].some((p) => p.startsWith(`${kind}:`))) {
      issues.push(`${label}: missing kind ${kind} (${sig})`)
    }
  }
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

async function readStatus(page: import('playwright').Page): Promise<string> {
  return (await page.locator('p.status').first().textContent())?.trim() ?? ''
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

    const shiftFix = buildUa1e1bShiftClickFoundation()
    const wiredFix = buildUa1e1dConnectivityFoundation()
    await loadProject(page, shiftFix.json, 'ua1e1e-p4f2-')
    await ensureSelectTool(page)
    await openProps(page)
    await page.locator('.stage').focus().catch(() => {})

    let sig = ''

    // F2-a1 / F2-a2 — W1 → path → stroke (one block in mixed triple)
    await clickBlockId(page, shiftFix.blockAId)
    await clickGraphicPathIndex(page, 0, { shift: true })
    await clickStrokeIndex(page, shiftFix.strokeId, { shift: true })
    sig = await readSelectionSignature(page)
    await assertSigKinds(issues, 'F2-a2', sig, 3, ['block', 'graphicPath', 'stroke'])
    if (sig.includes(shiftFix.blockBId)) issues.push(`F2-a2: block B must not be selected (${sig})`)

    await loadProject(page, shiftFix.json, 'ua1e1e-p4f2b-')
    await ensureSelectTool(page)
    await openProps(page)

    // F2-a3 — path → W1 → stroke
    await clickGraphicPathIndex(page, 0)
    await clickBlockId(page, shiftFix.blockAId, { shift: true })
    await clickStrokeIndex(page, shiftFix.strokeId, { shift: true })
    sig = await readSelectionSignature(page)
    await assertSigKinds(issues, 'F2-a3-path-block-stroke', sig, 3, ['block', 'graphicPath', 'stroke'])

    await loadProject(page, shiftFix.json, 'ua1e1e-p4f2c-')
    await ensureSelectTool(page)
    await openProps(page)

    // F2-a3 — stroke → path → block
    await clickStrokeIndex(page, shiftFix.strokeId)
    await clickGraphicPathIndex(page, 0, { shift: true })
    await clickBlockId(page, shiftFix.blockAId, { shift: true })
    sig = await readSelectionSignature(page)
    await assertSigKinds(issues, 'F2-a3-stroke-path-block', sig, 3, ['block', 'graphicPath', 'stroke'])

    await loadProject(page, shiftFix.json, 'ua1e1e-p4f2-fourth-')
    await ensureSelectTool(page)
    await openProps(page)
    await clickBlockId(page, shiftFix.blockAId)
    await clickGraphicPathIndex(page, 0, { shift: true })
    await clickStrokeIndex(page, shiftFix.strokeId, { shift: true })
    // F2-a4 — fourth additive (W2)
    await clickBlockId(page, shiftFix.blockBId, { shift: true })
    sig = await readSelectionSignature(page)
    if (parseSig(sig).size < 4) issues.push(`F2-a4: fourth shift-click not retained (${sig})`)

    // F2-a5 — deselect W2 (continues from F2-a4 selection)
    await clickBlockId(page, shiftFix.blockBId, { shift: true })
    sig = await readSelectionSignature(page)
    if (sig.includes(shiftFix.blockBId)) issues.push(`F2-a5: toggle-off failed (${sig})`)
    if (parseSig(sig).size !== 3) issues.push(`F2-a5: expected 3 refs after deselect (${sig})`)

    // F2-a6 — inspector + toolbar after full click sequence
    await assertMixedChrome(page, 'F2-a6', issues)

    await loadProject(page, shiftFix.json, 'ua1e1e-p4f2d-')
    await ensureSelectTool(page)
    await openProps(page)

    // F2-a7 — Alt+Shift additive path (locked-object policy: Gate 30 C3)
    await clickBlockId(page, shiftFix.blockAId)
    await clickGraphicPathIndex(page, 0, { shift: true, alt: true })
    sig = await readSelectionSignature(page)
    if (!sig.includes(shiftFix.graphicPathId)) issues.push(`F2-a7: Alt+Shift locked path missing (${sig})`)
    await clickStrokeIndex(page, shiftFix.strokeId, { shift: true, alt: true })
    sig = await readSelectionSignature(page)
    await assertSigKinds(issues, 'F2-a7', sig, 3, ['block', 'graphicPath', 'stroke'])

    // F2-a8 — sub-threshold Shift+pointer (no duplicate)
    const blockCount0 = await page.evaluate(() => document.querySelectorAll('.vue-flow__node').length)
    const pathCenter = await graphicPathHitCenter(page, 0)
    await page.keyboard.down('Shift')
    await page.mouse.move(pathCenter.x, pathCenter.y)
    await page.mouse.down()
    await page.mouse.move(pathCenter.x + 2, pathCenter.y + 1, { steps: 2 })
    await page.mouse.up()
    await page.keyboard.up('Shift')
    await settle(page, 280)
    const blockCountSub = await page.evaluate(() => document.querySelectorAll('.vue-flow__node').length)
    if (blockCountSub !== blockCount0) issues.push('F2-a8: sub-threshold shift gesture must not duplicate')

    // F2-a9 — above-threshold Shift+drag duplicate
    await clickBlockId(page, shiftFix.blockAId)
    await clickGraphicPathIndex(page, 0, { shift: true })
    await clickStrokeIndex(page, shiftFix.strokeId, { shift: true })
    sig = await readSelectionSignature(page)
    await assertSigKinds(issues, 'F2-a9-setup', sig, 3, ['block', 'graphicPath', 'stroke'])
    const beforeDup = await readSelectionSignature(page)
    const pathCenter2 = await graphicPathHitCenter(page, 0)
    await shiftDragFrom(page, pathCenter2.x, pathCenter2.y, 56, 32)
    const statusDup = await readStatus(page)
    if (!/duplicat/i.test(statusDup)) issues.push(`F2-a9: duplicate commit expected (${statusDup})`)
    const afterDup = await readSelectionSignature(page)
    if (parseSig(afterDup).size < parseSig(beforeDup).size) {
      issues.push(`F2-a9: selection lost after duplicate (${beforeDup} -> ${afterDup})`)
    }

    // F2-a10 — normal move after shift-click cycle
    await page.keyboard.press('Control+z')
    await settle(page, 400)
    await clickBlockId(page, shiftFix.blockAId)
    await clickGraphicPathIndex(page, 0, { shift: true })
    const centerW1 = await page.evaluate((id) => {
      const node = document.querySelector(`.vue-flow__node[data-id="${id}"] .block`)
      const r = node?.getBoundingClientRect()
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
    }, shiftFix.blockAId)
    if (centerW1) {
      await page.mouse.move(centerW1.x, centerW1.y)
      await page.mouse.down()
      await page.mouse.move(centerW1.x + 18, centerW1.y + 6, { steps: 6 })
      await page.mouse.up()
      await settle(page, 320)
    }

    // F2-a12 — Gate-30-style triple (post pointer-up)
    await loadProject(page, shiftFix.json, 'ua1e1e-p4f2e-')
    await ensureSelectTool(page)
    await openProps(page)
    await clickBlockId(page, shiftFix.blockAId)
    await clickGraphicPathIndex(page, 0, { shift: true })
    await clickStrokeIndex(page, shiftFix.strokeId, { shift: true })
    sig = await readSelectionSignature(page)
    await assertSigKinds(issues, 'F2-a12', sig, 3, ['block', 'graphicPath', 'stroke'])

    // P4-m6 preparation — W1+W2+path+stroke mixed wired selection; U1/ext unselected
    await loadProject(page, wiredFix.json, 'ua1e1e-p4f2m6-')
    await ensureSelectTool(page)
    await openProps(page)
    await clickBlockId(page, wiredFix.w1BlockId)
    await clickBlockId(page, wiredFix.w2BlockId, { shift: true })
    await clickGraphicPathIndex(page, 0, { shift: true })
    await clickStrokeIndex(page, wiredFix.strokeId, { shift: true })
    sig = await readSelectionSignature(page)
    if (!sig.includes(wiredFix.w1BlockId) || !sig.includes(wiredFix.w2BlockId)) {
      issues.push(`F2-m5-prep: W1/W2 missing (${sig})`)
    }
    if (wiredFix.hierarchyBlockId && sig.includes(wiredFix.hierarchyBlockId)) {
      issues.push(`F2-m5-prep: hierarchy/U1 must stay unselected (${sig})`)
    }
    if (parseSig(sig).size < 4) issues.push(`F2-m5-prep: expected 4-object mixed selection (${sig})`)
    const blockCountWired = await page.evaluate(() => document.querySelectorAll('.vue-flow__node').length)
    const pathHit = await graphicPathHitCenter(page, 0)
    await shiftDragFrom(page, pathHit.x, pathHit.y, 48, 26)
    if (!/duplicat/i.test(await readStatus(page))) issues.push('F2-m5: wired mixed duplicate did not commit')
    const blockCountAfter = await page.evaluate(() => document.querySelectorAll('.vue-flow__node').length)
    if (blockCountAfter <= blockCountWired) issues.push('F2-m5: wired duplicate must add blocks')

    mkdirSync(join(ROOT, 'export-artifacts'), { recursive: true })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error(`d5d0-ua1e1e-p4-fix2-user-path: FAIL (${usePreview ? 'preview' : 'dev'} ${entry})`)
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1e-p4-fix2-user-path: PASS (${usePreview ? 'preview' : 'dev'} ${entry})`)
}

main()