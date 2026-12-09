/**
 * UA1e.1e P4 Fix-3 — U1 hierarchy + mixed Shift/Alt selection on `/` (F3-a1…a14).
 */

import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1eP4Fix3Test28Foundation } from './lib/ua1e1eP4Fix3Test28Foundation'
import {
  assertMixedChrome,
  ensureSelectTool,
  loadProject,
  openProps,
  readSelectionSignature,
  returnToParentViaToolbarUp,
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

async function clickBlock(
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

async function clickGraphicPath(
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

async function clickStroke(
  page: import('playwright').Page,
  strokeId: string,
  options?: { shift?: boolean; alt?: boolean },
): Promise<void> {
  const loc = page.locator(`path.ink[data-stroke-id="${strokeId}"]`).first()
  const mods: ('Shift' | 'Alt')[] = []
  if (options?.shift) mods.push('Shift')
  if (options?.alt) mods.push('Alt')
  await loc.click({ modifiers: mods, force: true })
  await settle(page, 280)
}

function parseSig(sig: string): Set<string> {
  return new Set(sig.split(',').filter(Boolean))
}

async function crumbCount(page: import('playwright').Page): Promise<number> {
  return page.locator('.crumb-label').count()
}

async function dblclickBlock(
  page: import('playwright').Page,
  blockId: string,
  options?: { shift?: boolean },
): Promise<void> {
  const loc = page.locator(`.vue-flow__node[data-id="${blockId}"] .block`).first()
  if (options?.shift) await page.keyboard.down('Shift')
  try {
    await loc.dblclick({ force: true })
  } finally {
    if (options?.shift) await page.keyboard.up('Shift')
  }
  await settle(page, 350)
}

async function selectNineWithoutU1(
  page: import('playwright').Page,
  f: ReturnType<typeof buildUa1e1eP4Fix3Test28Foundation>,
): Promise<void> {
  await clickBlock(page, f.w1BlockId)
  await clickBlock(page, f.w2BlockId, { shift: true })
  await clickBlock(page, f.extBlockId, { shift: true })
  await clickBlock(page, f.gfxAId, { shift: true })
  await clickBlock(page, f.gfxBId, { shift: true })
  await clickGraphicPath(page, 0, { shift: true, alt: true })
  await clickGraphicPath(page, 1, { shift: true, alt: true })
  await clickStroke(page, f.strokeIds[0]!, { shift: true, alt: true })
  await clickStroke(page, f.strokeIds[1]!, { shift: true, alt: true })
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

    const f = buildUa1e1eP4Fix3Test28Foundation()
    await loadProject(page, f.json, 'ua1e1e-p4f3-')
    await ensureSelectTool(page)
    await openProps(page)
    await page.locator('.stage').focus().catch(() => {})

    // F3-a1
    await clickBlock(page, f.u1BlockId)
    let sig = await readSelectionSignature(page)
    if (!sig.includes(f.u1BlockId)) issues.push(`F3-a1: U1 alone (${sig})`)

    // F3-a2 homogeneous blocks
    await clickBlock(page, f.w1BlockId)
    await clickBlock(page, f.u1BlockId, { shift: true })
    sig = await readSelectionSignature(page)
    if (!sig.includes(f.u1BlockId) || !sig.includes(f.w1BlockId)) issues.push(`F3-a2 add (${sig})`)
    await clickBlock(page, f.u1BlockId, { shift: true })
    sig = await readSelectionSignature(page)
    if (sig.includes(f.u1BlockId) || !sig.includes(f.w1BlockId)) issues.push(`F3-a2 remove (${sig})`)

    // F3-a3 / F3-a14 core repro — 9 selected, U1 missing
    await selectNineWithoutU1(page, f)
    sig = await readSelectionSignature(page)
    if (parseSig(sig).size !== 9) issues.push(`F3-a14 setup: expected 9 refs (${sig})`)
    if (sig.includes(f.u1BlockId)) issues.push(`F3-a14 setup: U1 must start unselected (${sig})`)

    await clickBlock(page, f.u1BlockId, { shift: true })
    sig = await readSelectionSignature(page)
    if (parseSig(sig).size !== 10 || !sig.includes(f.u1BlockId)) {
      issues.push(`F3-a3/F3-a14: U1 add after pointer-up (${sig})`)
    }

    await clickBlock(page, f.u1BlockId, { shift: true, alt: true })
    sig = await readSelectionSignature(page)
    if (sig.includes(f.u1BlockId) || parseSig(sig).size !== 9) {
      issues.push(`F3-a6/F3-a14: Alt+Shift toggle U1 off (${sig})`)
    }

    await clickBlock(page, f.u1BlockId, { shift: true })
    sig = await readSelectionSignature(page)
    if (!sig.includes(f.u1BlockId)) issues.push(`F3-a6 Shift+Click U1 again (${sig})`)

    // F3-a7 rapid shift clicks on U1 (toggle stability)
    await clickBlock(page, f.u1BlockId, { shift: true })
    await clickBlock(page, f.u1BlockId, { shift: true })
    await clickBlock(page, f.u1BlockId, { shift: true })
    sig = await readSelectionSignature(page)
    await assertMixedChrome(page, 'F3-a13', issues)
    if ((await crumbCount(page)) > 1) issues.push('F3-a7/F3-a8: hierarchy opened during rapid shift clicks on U1')

    // F3-a9 / F3-a10 — plain dblclick navigation + return restores parent selection
    await loadProject(page, f.json, 'ua1e1e-p4f3-nav2-')
    await ensureSelectTool(page)
    await selectNineWithoutU1(page, f)
    const parentSig = await readSelectionSignature(page)
    await settle(page, 300)
    await dblclickBlock(page, f.u1BlockId)
    if ((await crumbCount(page)) < 2) issues.push('F3-a9: plain dblclick must open child')
    await returnToParentViaToolbarUp(page)
    const restored = await readSelectionSignature(page)
    if (restored !== parentSig) issues.push(`F3-a10: parent selection restore (${parentSig} vs ${restored})`)

    await loadProject(page, f.json, 'ua1e1e-p4f3-nav-')
    await ensureSelectTool(page)
    await selectNineWithoutU1(page, f)
    const crumbsBefore = await crumbCount(page)
    await dblclickBlock(page, f.u1BlockId, { shift: true })
    if ((await crumbCount(page)) > crumbsBefore) issues.push('F3-a8: Shift+dblclick opened hierarchy')

    // F3-a4 order — U1 first then mixed
    await loadProject(page, f.json, 'ua1e1e-p4f3-order-')
    await ensureSelectTool(page)
    await clickBlock(page, f.u1BlockId)
    await clickGraphicPath(page, 0, { shift: true, alt: true })
    sig = await readSelectionSignature(page)
    if (!sig.includes(f.u1BlockId) || !sig.includes('graphicPath:')) issues.push(`F3-a4 U1 first (${sig})`)

    mkdirSync(join(ROOT, 'export-artifacts'), { recursive: true })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error(`d5d0-ua1e1e-p4-fix3-user-path: FAIL (${usePreview ? 'preview' : 'dev'} ${entry})`)
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1e-p4-fix3-user-path: PASS (${usePreview ? 'preview' : 'dev'} ${entry})`)
}

main()