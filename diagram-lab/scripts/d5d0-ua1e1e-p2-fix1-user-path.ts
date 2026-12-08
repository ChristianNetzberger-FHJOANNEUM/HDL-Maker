/**
 * UA1e.1e P2 Fix 1 — mixed block body gesture entry + atomic cancel (G33-F1-A/B on `/`).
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

type FoundationIds = { blockId: string; pathId: string; strokeId: string }

async function readDomGeometryDigest(page: import('playwright').Page, ids: FoundationIds): Promise<string> {
  return page.evaluate((keys) => {
    const blockNode = [...document.querySelectorAll('.vue-flow__node')].find((node) => node.querySelector('.block.selected'))
    let blockXY = { x: 0, y: 0 }
    if (blockNode) {
      const style = (blockNode as HTMLElement).style.transform
      const m =
        /translate(?:3d)?\(\s*([-\d.]+)px(?:,\s*([-\d.]+)px)?/.exec(style) ??
        /matrix\([^,]+,\s*[^,]+,\s*[^,]+,\s*[^,]+,\s*([-\d.]+),\s*([-\d.]+)\)/.exec(style)
      blockXY = { x: m ? parseFloat(m[1]!) : 0, y: m ? parseFloat(m[2] ?? '0') : 0 }
    }
    const pathEl = document.querySelector(`[data-graphic-path-id="${keys.pathId}"]`)
    const pathBox = pathEl?.getBoundingClientRect()
    const strokeEl = document.querySelector(`[data-stroke-id="${keys.strokeId}"]`)
    const strokeBox = strokeEl?.getBoundingClientRect()
    return JSON.stringify({
      block: blockXY,
      path: pathBox ? { x: pathBox.x, y: pathBox.y, w: pathBox.width, h: pathBox.height } : null,
      stroke: strokeBox ? { x: strokeBox.x, y: strokeBox.y, w: strokeBox.width, h: strokeBox.height } : null,
    })
  }, ids)
}

async function undoDisabled(page: import('playwright').Page): Promise<boolean> {
  const disabled = await page.locator('[data-action="undo"]').first().getAttribute('disabled')
  return disabled !== null
}

async function mixedMarquee(page: import('playwright').Page): Promise<string> {
  await stageMarquee(page, { x: 30, y: 70 }, { x: 900, y: 520 })
  return readSelectionSignature(page)
}

async function blockBodyCenter(page: import('playwright').Page): Promise<{ x: number; y: number }> {
  const center = await page.evaluate(() => {
    const block = document.querySelector<HTMLElement>('.block.selected.mixed-body-move, .block.selected')
    if (!block) return null
    const hit = block.querySelector('.symbol-hit')
    const target = hit ?? block
    const r = target.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  if (!center) throw new Error('mixed selected block body center missing')
  return center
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

async function strokeHitCenter(page: import('playwright').Page, strokeId: string): Promise<{ x: number; y: number }> {
  const center = await page.evaluate((id) => {
    const hit = document.querySelector<SVGGeometryElement>(`[data-stroke-id="${id}"].ink`)
    if (!hit) return null
    const r = hit.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, strokeId)
  if (!center) throw new Error('stroke hit center missing')
  return center
}

async function cursorAtBlockBody(page: import('playwright').Page): Promise<string> {
  return page.evaluate(() => {
    const block = document.querySelector<HTMLElement>('.block.selected.mixed-body-move, .block.selected')
    if (!block) return 'missing-block'
    const r = block.getBoundingClientRect()
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    if (!el) return 'missing-target'
    return window.getComputedStyle(el).cursor
  })
}

async function dragFrom(
  page: import('playwright').Page,
  x: number,
  y: number,
  dx: number,
  dy: number,
  opts?: { holdOnEnd?: boolean },
): Promise<void> {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 12 })
  if (!opts?.holdOnEnd) await page.mouse.up()
  await settle(page, opts?.holdOnEnd ? 80 : 320)
}

function movedEnough(before: string, after: string, min = 3): boolean {
  if (before === after) return false
  const a = JSON.parse(after) as { block: { x: number; y: number }; path: { x: number } | null }
  const b = JSON.parse(before) as { block: { x: number; y: number }; path: { x: number } | null }
  const blockDx = Math.abs(a.block.x - b.block.x)
  const pathDx = a.path && b.path ? Math.abs(a.path.x - b.path.x) : 0
  return blockDx >= min || pathDx >= min
}

async function runFixA(
  page: import('playwright').Page,
  foundation: ReturnType<typeof buildUa1e1dConnectivityFoundation>,
  issues: string[],
): Promise<void> {
  const ids: FoundationIds = {
    blockId: foundation.w1BlockId,
    pathId: foundation.graphicPathId,
    strokeId: foundation.strokeId,
  }
  const sig = await mixedMarquee(page)
  if (!sig.includes('block:') || !sig.includes('graphicPath:') || !sig.includes('stroke:')) {
    issues.push(`G33-F1-A1: mixed marquee incomplete (${sig})`)
    return
  }

  const cursor = await cursorAtBlockBody(page)
  if (cursor !== 'grab' && cursor !== 'grabbing') {
    issues.push(`G33-F1-A1: block body cursor must be grab/grabbing (got ${cursor})`)
  }

  const digest0 = await readDomGeometryDigest(page, ids)
  const body = await blockBodyCenter(page)
  await dragFrom(page, body.x, body.y, 52, 22)
  const digest1 = await readDomGeometryDigest(page, ids)
  if (!movedEnough(digest0, digest1)) issues.push('G33-F1-A1: block-body drag must move mixed geometry')
  if (await undoDisabled(page)) issues.push('G33-F1-A1: block-body drag must enable undo')
  const sig1 = await readSelectionSignature(page)
  if (sig1 !== sig) issues.push(`G33-F1-A1: selection changed (${sig} -> ${sig1})`)

  await dragFrom(page, body.x + 52, body.y + 22, 28, 0)
  const digest2 = await readDomGeometryDigest(page, ids)
  if (!movedEnough(digest1, digest2)) issues.push('G33-F1-A2: repeat block-body drag must move again')

  await page.keyboard.press('Control+z')
  await settle(page, 300)
  await page.keyboard.press('Control+z')
  await settle(page, 300)
  await mixedMarquee(page)

  const digestBase = await readDomGeometryDigest(page, ids)
  const pathC = await graphicPathHitCenter(page, 0)
  await dragFrom(page, pathC.x, pathC.y, 40, 10)
  const digestPath = await readDomGeometryDigest(page, ids)
  if (!movedEnough(digestBase, digestPath)) issues.push('G33-F1-A3: path-body drag must move mixed selection')

  await page.keyboard.press('Control+z')
  await settle(page, 280)
  await mixedMarquee(page)
  const strokeC = await strokeHitCenter(page, foundation.strokeId)
  await dragFrom(page, strokeC.x, strokeC.y, 36, 8)
  const digestStroke = await readDomGeometryDigest(page, ids)
  if (!movedEnough(digestBase, digestStroke)) issues.push('G33-F1-A3: stroke-body drag must move mixed selection')

  await page.keyboard.press('Control+z')
  await settle(page, 280)
  await mixedMarquee(page)
  const body2 = await blockBodyCenter(page)
  await dragFrom(page, body2.x, body2.y, 60, 0)
  if (await undoDisabled(page)) issues.push('G33-F1-A4: wired mixed block-body move must enable undo')
}

async function runFixB(
  page: import('playwright').Page,
  foundation: ReturnType<typeof buildUa1e1dConnectivityFoundation>,
  issues: string[],
): Promise<void> {
  const ids: FoundationIds = {
    blockId: foundation.w1BlockId,
    pathId: foundation.graphicPathId,
    strokeId: foundation.strokeId,
  }
  const sig = await mixedMarquee(page)
  const undoBefore = await undoDisabled(page)
  const digest0 = await readDomGeometryDigest(page, ids)

  const pathC = await graphicPathHitCenter(page, 0)
  await dragFrom(page, pathC.x, pathC.y, 48, 20, { holdOnEnd: true })
  const digestMid = await readDomGeometryDigest(page, ids)
  if (!movedEnough(digest0, digestMid)) issues.push('G33-F1-B1: preview must move geometry before Escape')

  await page.keyboard.press('Escape')
  await settle(page, 200)
  const digestEsc = await readDomGeometryDigest(page, ids)
  if (digestEsc !== digest0) issues.push('G33-F1-B1: Escape must restore block/path/stroke screen geometry')

  await page.mouse.up()
  await settle(page, 250)
  const digestUp = await readDomGeometryDigest(page, ids)
  if (digestUp !== digest0) issues.push('G33-F1-B1: pointer up after Escape must not commit')
  const undoAfter = await undoDisabled(page)
  if (undoBefore !== undoAfter) issues.push('G33-F1-B1: Escape must not change undo availability')
  const sigAfter = await readSelectionSignature(page)
  if (sigAfter !== sig) issues.push('G33-F1-B1: selection changed after Escape cancel')

  await mixedMarquee(page)
  const body = await blockBodyCenter(page)
  await dragFrom(page, body.x, body.y, 50, 16)
  if (await undoDisabled(page)) issues.push('G33-F1-B5: mixed move after cancel must commit (undo enabled)')
  await assertMixedChrome(page, 'G33-F1-B5', issues)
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
    await loadProject(page, foundation.json, 'ua1e1e-fix1-')
    await ensureSelectTool(page)
    await openProps(page)
    await page.locator('.stage').focus().catch(() => {})

    await runFixA(page, foundation, issues)
    await runFixB(page, foundation, issues)

    mkdirSync(join(ROOT, 'export-artifacts'), { recursive: true })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error(`d5d0-ua1e1e-p2-fix1-user-path: FAIL (${usePreview ? 'preview' : 'dev'} ${entry})`)
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1e-p2-fix1-user-path: PASS (${usePreview ? 'preview' : 'dev'} ${entry})`)
}

main()