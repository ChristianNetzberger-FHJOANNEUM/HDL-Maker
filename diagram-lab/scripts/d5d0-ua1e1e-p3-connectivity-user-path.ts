/**
 * UA1e.1e P3 — wired mixed-move connectivity on `/` (real pointer, dev + preview).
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
import { wireGeometryDomDigestFn, wireTopologyDomDigestFn } from './lib/ua1e1eWireDomDigest'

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

async function wireGeometryDom(page: import('playwright').Page): Promise<string> {
  return page.evaluate(wireGeometryDomDigestFn)
}

async function wireTopologyDom(page: import('playwright').Page): Promise<string> {
  return page.evaluate(wireTopologyDomDigestFn)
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
  await page.mouse.move(x + dx, y + dy, { steps: 12 })
  await page.mouse.up()
  await settle(page, 380)
}

async function mixedMarquee(page: import('playwright').Page): Promise<string> {
  await stageMarquee(page, { x: 28, y: 64 }, { x: 920, y: 560 })
  return readSelectionSignature(page)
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
    await loadProject(page, foundation.json, 'ua1e1e-p3-')
    await ensureSelectTool(page)
    await openProps(page)
    await page.locator('.stage').focus().catch(() => {})

    const sig = await mixedMarquee(page)
    const blockCount = sig.split(',').filter((p) => p.startsWith('block:')).length
    if (blockCount < 2 || !sig.includes('graphicPath:') || !sig.includes('stroke:')) {
      issues.push(`P3-user: need ≥2 blocks + path + stroke (${sig})`)
    }
    const topo0 = await wireTopologyDom(page)
    const geo0 = await wireGeometryDom(page)
    const undoBefore = await page.locator('[data-action="undo"]').first().getAttribute('disabled')

    const pathCenter = await graphicPathHitCenter(page, 0)
    await dragFrom(page, pathCenter.x, pathCenter.y, 48, 22)
    if (!/mov/i.test(await readStatus(page))) issues.push('P3-user: expected move commit status')
    const topo1 = await wireTopologyDom(page)
    if (topo1 !== topo0) issues.push('P3-user: wire topology proxy changed after move')
    const geo1 = await wireGeometryDom(page)
    if (geo1 === geo0) issues.push('P3-user: wire geometry must change after mixed move')

    const undoAfterMove = await page.locator('[data-action="undo"]').first().getAttribute('disabled')
    if (undoAfterMove !== null) issues.push('P3-user: successful move must enable undo')

    await page.keyboard.press('Escape')
    await settle(page, 200)
    const geoAfterEsc = await wireGeometryDom(page)
    if (geoAfterEsc !== geo1) {
      issues.push('P3-user: Escape after commit must not rewind committed geometry (no active gesture)')
    }

    await page.keyboard.press('Control+z')
    await settle(page, 450)
    await mixedMarquee(page)
    const geoUndo = await wireGeometryDom(page)
    if (geoUndo !== geo0) issues.push('P3-user: undo must restore wire DOM geometry')

    await page.keyboard.press('Control+Shift+z')
    await settle(page, 400)
    const geoRedo = await wireGeometryDom(page)
    if (geoRedo !== geo1) issues.push('P3-user: redo must restore committed wire geometry')

    const pathCenter2 = await graphicPathHitCenter(page, 0)
    const geoBeforeCancelDrag = await wireGeometryDom(page)
    await page.mouse.move(pathCenter2.x, pathCenter2.y)
    await page.mouse.down()
    await page.mouse.move(pathCenter2.x + 36, pathCenter2.y + 14, { steps: 8 })
    await page.keyboard.press('Escape')
    await settle(page, 280)
    await page.mouse.up()
    await settle(page, 320)
    const geoCancel = await wireGeometryDom(page)
    if (geoCancel !== geoBeforeCancelDrag) {
      issues.push('P3-user: Escape cancel must restore wired DOM geometry during mixed drag')
    }

    await mixedMarquee(page)
    const pathCenter3 = await graphicPathHitCenter(page, 0)
    await dragFrom(page, pathCenter3.x, pathCenter3.y, 30, 0)
    if (undoAfterMove === null) {
      const pastAfterRepeat = await page.locator('[data-action="undo"]').first().getAttribute('disabled')
      if (pastAfterRepeat !== null) issues.push('P3-user: repeat mixed move must keep undo enabled')
    }

    mkdirSync(join(ROOT, 'export-artifacts'), { recursive: true })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error(`d5d0-ua1e1e-p3-connectivity-user-path: FAIL (${usePreview ? 'preview' : 'dev'} ${entry})`)
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1e-p3-connectivity-user-path: PASS (${usePreview ? 'preview' : 'dev'} ${entry})`)
}

main()