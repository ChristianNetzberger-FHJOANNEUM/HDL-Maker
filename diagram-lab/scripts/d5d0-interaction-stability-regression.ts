/**
 * Gate 24 — interaction stability (Fix2a resize priority, Fix2b modifier semantics).
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { spawnVitePreview, stopPreviewServer, waitForPreviewUrl } from './previewHarness'
import { pointerShiftKey, blockDragMode } from '../src/view/interactionPolicy'
import { g1g2AcceptanceProject, parseProject, serializeProject } from '../src/core/project'
import { createProject } from '../src/core/component'
import { emptyDocument, setGraphicPathStyle } from '../src/core/edit'
import { addGraphicPath } from '../src/core/commands'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const UA1B3_FIXTURE = join(ROOT, 'fixtures', 'ua1b3', 'graphic-path-ops.diagram.json')
const UA1B4_FIXTURE = join(ROOT, 'fixtures', 'ua1b4', 'stroke-ops.diagram.json')
const PORT = 41820 + Math.floor(Math.random() * 400)

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

function policySelfCheck(issues: string[]): void {
  if (blockDragMode(false) !== 'move') issues.push('policy: blockDragMode false')
  if (blockDragMode(true) !== 'duplicate') issues.push('policy: blockDragMode true')
  const fake = { shiftKey: false, getModifierState: (k: string) => k === 'Shift' }
  if (!pointerShiftKey(fake)) issues.push('policy: pointerShiftKey modifier')
}

function seedClosedRect() {
  const doc = emptyDocument()
  const rect = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 80, y: 80 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 120, y: 0 },
      { x: 120, y: 70 },
      { x: 0, y: 70 },
    ],
    closed: true,
  })
  setGraphicPathStyle(doc, rect.id, {
    stroke: '#243140',
    strokeWidth: 2,
    fill: '#88aadd',
    fillTransparent: false,
    fillOpacity: 1,
  })
  const tri = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 280, y: 90 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 80, y: 0 },
      { x: 40, y: 60 },
    ],
    closed: true,
  })
  setGraphicPathStyle(doc, tri.id, { stroke: '#243140', strokeWidth: 1.5, fill: '#aadd88', fillTransparent: false })
  return { doc, rectId: rect.id, triId: tri.id }
}

async function settle(page: import('playwright').Page, n = 2): Promise<void> {
  await page.evaluate(async (x) => window.__C2E_DRIVER__!.settle(x), n)
}

async function worldClick(page: import('playwright').Page, wx: number, wy: number): Promise<void> {
  const c = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x, y), [wx, wy])
  if (!c) throw new Error('worldToClient failed')
  await page.mouse.click(c.x, c.y)
}

type Bounds = { w: number; h: number; area: number; x: number; y: number }

async function pathBounds(page: import('playwright').Page, pathId: string): Promise<Bounds | null> {
  return page.evaluate((id) => {
    const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)
    if (!p) return null
    let x1 = Infinity
    let x2 = -Infinity
    let y1 = Infinity
    let y2 = -Infinity
    for (const pt of p.points) {
      const wx = p.x + pt.x
      const wy = p.y + pt.y
      x1 = Math.min(x1, wx)
      x2 = Math.max(x2, wx)
      y1 = Math.min(y1, wy)
      y2 = Math.max(y2, wy)
    }
    const w = x2 - x1
    const h = y2 - y1
    return { w, h, area: w * h, x: p.x, y: p.y }
  }, pathId)
}

async function handleClient(
  page: import('playwright').Page,
  handle: string,
  index = 0,
): Promise<{ x: number; y: number } | null> {
  return page.evaluate(
    ([h, i]) => {
      const els = [...document.querySelectorAll(`.graphic-path-resize-hit[data-resize="${h}"]`)]
      const el = els[i] as SVGCircleElement | undefined
      if (!el) return null
      return window.__C2E_DRIVER__!.worldToClient(Number(el.getAttribute('cx')), Number(el.getAttribute('cy')))
    },
    [handle, index],
  )
}

async function dragResizeHandle(
  page: import('playwright').Page,
  handle: string,
  dx: number,
  dy: number,
  shift = false,
): Promise<void> {
  const c = await handleClient(page, handle)
  if (!c) throw new Error(`resize handle ${handle} missing`)
  if (shift) await page.keyboard.down('Shift')
  await page.mouse.move(c.x, c.y)
  await page.mouse.down()
  await page.mouse.move(c.x + dx, c.y + dy, { steps: 12 })
  await page.mouse.up()
  if (shift) await page.keyboard.up('Shift')
  await settle(page, 3)
}

async function dragPathBody(page: import('playwright').Page, pathId: string, dx: number, dy: number, shift = false): Promise<void> {
  const anchor = await page.evaluate((id) => {
    const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
    const wx = p.x + (p.points[0]!.x + p.points[1]!.x) / 2
    const wy = p.y + (p.points[0]!.y + p.points[1]!.y) / 2
    return window.__C2E_DRIVER__!.worldToClient(wx, wy)
  }, pathId)
  if (!anchor) throw new Error('body anchor')
  if (shift) await page.keyboard.down('Shift')
  await page.mouse.move(anchor.x, anchor.y)
  await page.mouse.down()
  const shiftOn = await page.evaluate(() => document.body.dataset.gpLastPathPointerDownShift ?? '')
  await page.mouse.move(anchor.x + dx, anchor.y + dy, { steps: 14 })
  await page.mouse.up()
  if (shift) await page.keyboard.up('Shift')
  await settle(page, 3)
  return void shiftOn
}

async function main(): Promise<void> {
  const issues: string[] = []
  policySelfCheck(issues)
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const { chromium } = await import('playwright')
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreviewUrl(proc, PORT)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', { timeout: 120_000 })

    const { doc } = seedClosedRect()
    const rectIdOf = async () =>
      page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths[0]?.id ?? null) as Promise<string | null>
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('gate24', doc)))
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 2)
    await page.evaluate(() => {
      const id = window.__C2E_DRIVER__!.getDoc().graphicPaths[0]!.id
      return window.__C2E_DRIVER__!.selectGraphicPathIds([id])
    })
    await settle(page, 2)
    let rectId = await rectIdOf()
    if (!rectId) issues.push('setup: rect path missing')
    // Fix2a: all eight handles resize (not duplicate / pure translate) on closed rect at SE corner vertex overlap
    for (const handle of HANDLES) {
      if (!rectId) continue
      const before = await pathBounds(page, rectId)
      const pathCountBefore = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
      const dx = handle.includes('e') ? 35 : handle.includes('w') ? -35 : 8
      const dy = handle.includes('s') ? 28 : handle.includes('n') ? -28 : 8
      try {
        await dragResizeHandle(page, handle, dx, dy, false)
      } catch (e) {
        issues.push(`resize ${handle}: ${e instanceof Error ? e.message : String(e)}`)
        continue
      }
      const after = await pathBounds(page, rectId)
      const pathCountAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
      if (pathCountAfter !== pathCountBefore) issues.push(`resize ${handle}: path count grew (duplicate not resize)`)
      if (!before || !after) issues.push(`resize ${handle}: bounds missing`)
      else if (Math.abs(after.area - before.area) < 80) {
        issues.push(`resize ${handle}: area barely changed ${before.area.toFixed(0)}→${after.area.toFixed(0)}`)
      }
      await page.evaluate(() => window.__C2E_DRIVER__!.undo())
      await settle(page, 2)
      if (rectId) await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id]), rectId)
      await settle(page, 1)
    }

    // proportional resize with Shift on SE
    await page.evaluate(() => window.__C2E_DRIVER__!.selectGraphicPathIds([window.__C2E_DRIVER__!.getDoc().graphicPaths[0]!.id]))
    await settle(page, 1)
    rectId = (await rectIdOf()) ?? rectId
    const aspBefore = rectId ? await pathBounds(page, rectId) : null
    try {
      await dragResizeHandle(page, 'se', 30, 18, true)
    } catch (e) {
      issues.push(`resize SE+Shift: ${e instanceof Error ? e.message : String(e)}`)
    }
    const aspAfter = await pathBounds(page, rectId)
    if (aspBefore && aspAfter) {
      const ratioBefore = aspBefore.w / aspBefore.h
      const ratioAfter = aspAfter.w / aspAfter.h
      if (Math.abs(ratioBefore - ratioAfter) > 0.25) {
        issues.push(`resize SE+Shift: aspect ratio shifted too much ${ratioBefore.toFixed(2)}→${ratioAfter.toFixed(2)}`)
      }
    }
    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    await settle(page, 2)

    // resize after paste (closed rect, side panels open)
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('gate24-paste', doc)))
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 2)
    await page.evaluate(() => window.__C2E_DRIVER__!.selectGraphicPathIds([window.__C2E_DRIVER__!.getDoc().graphicPaths[0]!.id]))
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await page.keyboard.press('Control+V')
    await settle(page, 3)
    const pastedId = await page.evaluate(() => document.querySelector('.graphic-path.selected')?.getAttribute('data-graphic-path-id'))
    if (!pastedId) issues.push('paste resize: no selection')
    else {
      const b0 = await pathBounds(page, pastedId)
      try {
        await dragResizeHandle(page, 'se', 40, 28, false)
        const b1 = await pathBounds(page, pastedId)
        if (b0 && b1 && b1.area <= b0.area + 40) issues.push('paste resize: expected area growth')
      } catch (e) {
        issues.push(`paste resize: ${e instanceof Error ? e.message : String(e)}`)
      }
    }

    // multi-selection resize
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('gate24-multi', doc)))
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 2)
    await page.evaluate(() => {
      const ids = window.__C2E_DRIVER__!.getDoc().graphicPaths.slice(0, 2).map((p) => p.id)
      return window.__C2E_DRIVER__!.selectGraphicPathIds(ids)
    })
    await settle(page, 2)
    const multiRect = await rectIdOf()
    const multiB0 = multiRect ? await pathBounds(page, multiRect) : null
    try {
      await dragResizeHandle(page, 'e', 50, 0, false)
      const multiB1 = multiRect ? await pathBounds(page, multiRect) : null
      if (multiB0 && multiB1 && multiB1.w <= multiB0.w + 5) issues.push('multi resize: width did not grow')
    } catch (e) {
      issues.push(`multi resize: ${e instanceof Error ? e.message : String(e)}`)
    }

    // UA1b.3 overlap: path-0 world midpoint = collective N handle — Shift+drag must resize, not duplicate
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(parseProject(readFileSync(UA1B3_FIXTURE, 'utf8'))))
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 2)
    await worldClick(page, 140, 60)
    await page.keyboard.down('Shift')
    await worldClick(page, 200, 140)
    await page.keyboard.up('Shift')
    await settle(page, 1)
    const overlapN = await page.evaluate(() => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]
      if (!p || p.points.length < 2) return null
      const wx = p.x + (p.points[0]!.x + p.points[1]!.x) / 2
      const wy = p.y + (p.points[0]!.y + p.points[1]!.y) / 2
      const client = window.__C2E_DRIVER__!.worldToClient(wx, wy)
      if (!client) return null
      const el = document.elementFromPoint(client.x, client.y)
      const resize =
        el instanceof Element && el.classList.contains('graphic-path-resize-hit') ? el.getAttribute('data-resize') : null
      return { client, resize, wx, wy }
    })
    if (!overlapN) issues.push('overlap N+Shift: path-0 midpoint client coords missing')
    else if (overlapN.resize !== 'n') {
      issues.push(`overlap N+Shift: expected collective N handle at world midpoint, top=${overlapN.resize ?? 'not resize'}`)
    } else {
      const pathCount0 = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
      try {
        await page.keyboard.down('Shift')
        await page.mouse.move(overlapN.client.x, overlapN.client.y)
        await page.mouse.down({ button: 'left' })
        await page.mouse.move(overlapN.client.x + 0, overlapN.client.y + 55, { steps: 14 })
        await page.mouse.up({ button: 'left' })
        await page.keyboard.up('Shift')
        await settle(page, 2)
      } catch (e) {
        issues.push(`overlap N+Shift: ${e instanceof Error ? e.message : String(e)}`)
      }
      const pathCount1 = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
      if (pathCount1 !== pathCount0) {
        issues.push(`overlap N+Shift: path count ${pathCount0}→${pathCount1} (duplicate, expected resize only)`)
      }
      const phase = await page.evaluate(() => document.body.dataset.graphicPathShiftPhase ?? '')
      if (phase === 'duplicate' || phase === 'duplicate-drag') {
        issues.push('overlap N+Shift: duplicate phase on handle drag')
      }
    }

    // zoom 1.5× then SE resize
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('gate24-zoom', doc)))
    await page.evaluate(() => {
      const vp = window.__C2E_DRIVER__!.getViewport()
      window.__C2E_DRIVER__!.setViewport({ ...vp, zoom: 1.5 })
    })
    await settle(page, 2)
    await page.evaluate(() => window.__C2E_DRIVER__!.selectGraphicPathIds([window.__C2E_DRIVER__!.getDoc().graphicPaths[0]!.id]))
    await settle(page, 1)
    const zoomRect = await rectIdOf()
    const zBefore = zoomRect ? await pathBounds(page, zoomRect) : null
    try {
      await dragResizeHandle(page, 'se', 40, 30, false)
      const zAfter = zoomRect ? await pathBounds(page, zoomRect) : null
      if (zBefore && zAfter && zAfter.area <= zBefore.area + 50) issues.push('zoom resize: expected growth at 1.5×')
    } catch (e) {
      issues.push(`zoom resize: ${e instanceof Error ? e.message : String(e)}`)
    }

    // Fix2b clipboard / modifier
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(parseProject(readFileSync(UA1B3_FIXTURE, 'utf8'))))
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 2)
    await worldClick(page, 140, 60)
    await page.keyboard.down('Shift')
    await worldClick(page, 200, 140)
    await page.keyboard.up('Shift')
    await settle(page, 1)
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await page.keyboard.press('Control+V')
    await settle(page, 3)
    const pastedIds = await page.evaluate(() =>
      [...document.querySelectorAll('.graphic-path.selected')].map((e) => e.getAttribute('data-graphic-path-id')).filter(Boolean),
    )
    const countPaste = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
    const pos0 = await page.evaluate((ids) => {
      const d = window.__C2E_DRIVER__!.getDoc()
      return ids.map((id) => {
        const p = d.graphicPaths.find((x) => x.id === id)!
        return { id, x: p.x, y: p.y }
      })
    }, pastedIds)
    if (pastedIds.length >= 1) {
      const id = pastedIds[0] as string
      await dragPathBody(page, id, 50, 30, false)
      const moved = await page.evaluate(
        ({ id, x, y }) => {
          const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((item) => item.id === id)!
          return Math.hypot(p.x - x, p.y - y)
        },
        { id, x: pos0[0]!.x, y: pos0[0]!.y },
      )
      if (moved < 8) issues.push('modifier: shift-release paste move failed')
      const countAfterMove = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
      if (countAfterMove !== countPaste) issues.push('modifier: paste move changed path count')
    }

    // fresh Shift after paste → duplicate
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(parseProject(readFileSync(UA1B3_FIXTURE, 'utf8'))))
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 2)
    await worldClick(page, 140, 60)
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await page.keyboard.press('Control+V')
    await settle(page, 3)
    const dupTarget = await page.evaluate(() => {
      const id = document.querySelector('.graphic-path.selected')?.getAttribute('data-graphic-path-id')
      return id
    })
    const countBeforeDup = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
    if (dupTarget) {
      await page.keyboard.down('Shift')
      await dragPathBody(page, dupTarget, 40, 25, true)
      await page.keyboard.up('Shift')
      const countDup = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
      if (countDup <= countBeforeDup) issues.push('modifier: fresh Shift after paste should duplicate')
    }

    // held Shift through paste → duplicate on drag (Shift down before C/V, not released until after drag)
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(parseProject(readFileSync(UA1B3_FIXTURE, 'utf8'))))
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 2)
    const heldSourceId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths[0]!.id)
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id]), heldSourceId)
    await page.keyboard.down('Shift')
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await settle(page, 1)
    await page.keyboard.press('Control+V')
    await settle(page, 3)
    const heldCount = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
    const histHeld0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    const heldId = await page.evaluate(() => document.querySelector('.graphic-path.selected')?.getAttribute('data-graphic-path-id'))
    if (heldId) {
      await dragPathBody(page, heldId, 60, 40, false)
      await page.keyboard.up('Shift')
      const heldAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
      const histHeld1 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
      const dupObserved = heldAfter > heldCount || histHeld1 > histHeld0
      if (!dupObserved) issues.push('modifier: held Shift through paste should duplicate on drag')
    }

    // Ctrl+D move without Shift
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(parseProject(readFileSync(UA1B3_FIXTURE, 'utf8'))))
    await page.locator('[data-tool-id="select"]').click()
    await worldClick(page, 140, 60)
    await worldClick(page, 200, 140)
    await page.keyboard.press('Control+D')
    await settle(page, 3)
    const dupSel = await page.evaluate(() => document.querySelector('.graphic-path.selected')?.getAttribute('data-graphic-path-id'))
    const nDup = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
    if (dupSel) {
      const p0 = await page.evaluate((id) => {
        const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
        return { x: p.x, y: p.y }
      }, dupSel)
      await dragPathBody(page, dupSel, 45, 20, false)
      const nMove = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.length)
      if (nMove !== nDup) issues.push('Ctrl+D then move: path count changed')
      const movedD = await page.evaluate(({ id, x, y }) => {
        const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((item) => item.id === id)!
        return Math.hypot(p.x - x, p.y - y)
      }, { id: dupSel, ...p0 })
      if (movedD < 8) issues.push('Ctrl+D then move: no translation')
    }

    // stroke clipboard move
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(parseProject(readFileSync(UA1B4_FIXTURE, 'utf8'))))
    await page.locator('[data-tool-id="select"]').click()
    const ink = page.locator('.ink').first()
    const ib = await ink.boundingBox()
    if (ib) {
      await page.mouse.click(ib.x + ib.width / 2, ib.y + ib.height / 2)
      await page.locator('.stage').focus()
      await page.keyboard.press('Control+C')
      await page.keyboard.press('Control+V')
      await settle(page, 3)
      const pb = await page.locator('.ink.selected').first().boundingBox()
      if (pb) {
        const sx = pb.x + pb.width / 2
        const sy = pb.y + pb.height / 2
        const strokeId = await page.evaluate(() => document.querySelector('.ink.selected')?.getAttribute('data-stroke-id'))
        const pt0 = await page.evaluate((id) => {
          const s = window.__C2E_DRIVER__!.getDoc().strokes.find((x) => x.id === id)!
          return { x: s.points[0]!.x, y: s.points[0]!.y }
        }, strokeId!)
        await page.mouse.move(sx, sy)
        await page.mouse.down()
        await page.mouse.move(sx + 50, sy + 35, { steps: 10 })
        await page.mouse.up()
        await settle(page, 3)
        const pt1 = await page.evaluate((id) => {
          const s = window.__C2E_DRIVER__!.getDoc().strokes.find((x) => x.id === id)!
          return { x: s.points[0]!.x, y: s.points[0]!.y }
        }, strokeId!)
        if (Math.hypot(pt1.x - pt0.x, pt1.y - pt0.y) < 6) issues.push('stroke paste move')
      }
    }

    // block clipboard move (g1g2 W1)
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(g1g2AcceptanceProject()))
    await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
    await settle(page, 3)
    const w1 = page.locator('.vue-flow__node').filter({ hasText: 'W1' }).first()
    await w1.click()
    await settle(page, 2)
    const blk0 = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await page.keyboard.press('Control+V')
    await settle(page, 3)
    const center = await page.evaluate(() => window.__C2E_DRIVER__!.nodeDragCenter(0))
    if (center && blk0) {
      await page.mouse.move(center.x, center.y)
      await page.mouse.down()
      await page.mouse.move(center.x + 55, center.y + 35, { steps: 12 })
      await page.mouse.up()
      await settle(page, 3)
      const blk1 = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
      if (blk1 && Math.hypot(blk1.x - blk0.x, blk1.y - blk0.y) < 8) issues.push('block paste move')
    }

    // vertex editing regression (Tab → vertex hit)
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(createProject('gate24-vtx', doc)))
    await page.locator('[data-tool-id="select"]').click()
    await page.evaluate(() => window.__C2E_DRIVER__!.selectGraphicPathIds([window.__C2E_DRIVER__!.getDoc().graphicPaths[0]!.id]))
    await page.keyboard.press('Tab')
    await settle(page, 2)
    const vtx = await page.evaluate(() => {
      const el = document.querySelector('.graphic-vertex-hit') as SVGCircleElement | null
      if (!el) return null
      return window.__C2E_DRIVER__!.worldToClient(Number(el.getAttribute('cx')), Number(el.getAttribute('cy')))
    })
    if (!vtx) issues.push('vertex mode: hit missing')
    else {
      await page.mouse.move(vtx.x, vtx.y)
      await page.mouse.down()
      await page.mouse.move(vtx.x + 20, vtx.y + 10, { steps: 8 })
      await page.mouse.up()
      await settle(page, 2)
      const mode = await page.locator('[data-graphic-path-edit-mode="vertex"]').count()
      if (mode < 1) issues.push('vertex drag left vertex mode')
    }

    if (issues.length === 0) {
      console.log('d5d0-interaction-stability-regression: PASS')
    } else {
      console.error('d5d0-interaction-stability-regression: FAIL')
      for (const issue of issues) console.error(`  - ${issue}`)
      process.exitCode = 1
    }
  } finally {
    await browser?.close()
    if (proc) stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})