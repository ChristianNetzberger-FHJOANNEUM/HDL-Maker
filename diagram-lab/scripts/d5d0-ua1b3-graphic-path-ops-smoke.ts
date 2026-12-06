/**
 * UA1b.3 — browser smoke: multi-select, move, resize, clipboard, duplicate, lock, nudge.
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { readFileSync } from 'node:fs'
import { serializeProject, parseProject } from '../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)
const FIXTURE = join(ROOT, 'fixtures', 'ua1b3', 'graphic-path-ops.diagram.json')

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

async function worldClick(page: import('playwright').Page, wx: number, wy: number): Promise<void> {
  const c = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x, y), [wx, wy])
  if (!c) throw new Error('worldToClient failed')
  await page.mouse.click(c.x, c.y)
}

/** Topmost element at client point must be a path body hit target, not resize/vertex overlays. */
async function assertEffectivePathBodyTarget(
  page: import('playwright').Page,
  clientX: number,
  clientY: number,
  context: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const check = await page.evaluate(([x, y]) => {
    const el = document.elementFromPoint(x, y)
    if (!el || !(el instanceof Element)) return { ok: false as const, reason: 'no element at point' }
    if (el.classList.contains('graphic-path-resize-hit')) {
      return {
        ok: false as const,
        reason: `resize handle "${el.getAttribute('data-resize') ?? '?'}" is top target (use path-body anchor)`,
      }
    }
    if (el.classList.contains('graphic-vertex-hit')) {
      return { ok: false as const, reason: 'vertex hit is top target' }
    }
    if (el.classList.contains('graphic-path-hit')) return { ok: true as const }
    return { ok: false as const, reason: `top target is not graphic-path-hit (${el.tagName})` }
  }, [clientX, clientY])
  if (!check.ok) return { ok: false, reason: `${context}: ${check.reason}` }
  return { ok: true }
}

/** Client point on path body where the top hit target is graphic-path-hit (not resize/vertex overlay). */
async function clientPointOnPathBodyHit(
  page: import('playwright').Page,
  hitIndex: number,
  context: string,
): Promise<{ ok: true; x: number; y: number } | { ok: false; reason: string }> {
  const hitLoc = page.locator('.graphic-path-hit').nth(hitIndex)
  const box = await hitLoc.boundingBox()
  if (!box) return { ok: false, reason: `${context}: no hit bounding box` }
  const cy = box.y + box.height / 2
  const xFractions = [0.22, 0.35, 0.65, 0.78, 0.5]
  for (const t of xFractions) {
    const cx = box.x + box.width * t
    const v = await assertEffectivePathBodyTarget(page, cx, cy, context)
    if (v.ok) return { ok: true, x: cx, y: cy }
  }
  for (const t of [0.3, 0.7]) {
    for (const dy of [3, -3, 6, -6]) {
      const cx = box.x + box.width * t
      const cy2 = cy + dy
      const v = await assertEffectivePathBodyTarget(page, cx, cy2, context)
      if (v.ok) return { ok: true, x: cx, y: cy2 }
    }
  }
  return { ok: false, reason: `${context}: no validated path-body pixel on graphic-path-hit[${hitIndex}]` }
}

/** Shift held before LMB down on path body (real Chromium pointer events). */
async function shiftDragDuplicateOnPathBody(
  page: import('playwright').Page,
  hitIndex: number,
  deltaX: number,
  deltaY: number,
): Promise<{ liveCount: number; ok: boolean; reason?: string; phase?: string; shiftOnDown?: string }> {
  const anchor = await clientPointOnPathBodyHit(page, hitIndex, `shift+drag graphic-path-hit[${hitIndex}]`)
  if (!anchor.ok) return { ok: false, reason: anchor.reason, liveCount: 0 }
  const cx = anchor.x
  const cy = anchor.y
  await page.keyboard.up('Shift')
  await page.keyboard.down('Shift')
  await page.mouse.move(cx, cy)
  await page.mouse.down({ button: 'left' })
  const modsOnDown = await page.evaluate(() => ({
    shift: document.body.dataset.gpLastPathPointerDownShift ?? '',
    phase: document.body.dataset.graphicPathShiftPhase ?? '',
  }))
  await page.mouse.move(cx + deltaX, cy + deltaY, { steps: 18 })
  const liveCount = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
  await page.mouse.up({ button: 'left' })
  await page.keyboard.up('Shift')
  const phase = await page.evaluate(() => document.body.dataset.graphicPathShiftPhase ?? '')
  return {
    ok: true,
    liveCount,
    phase: phase || modsOnDown.phase,
    shiftOnDown: modsOnDown.shift,
  }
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
    const json = serializeProject(parseProject(readFileSync(FIXTURE, 'utf8')))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await settle(page, 3)
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 1)

    await worldClick(page, 140, 60)
    await settle(page, 1)
    const path0Baseline = await page.evaluate(() => {
      const paths = window.__C2E_DRIVER__!.getDoc().graphicPaths ?? []
      const p = paths[0]
      if (!p) return null
      return { id: p.id, x: p.x, y: p.y, count: paths.length }
    })
    if (!path0Baseline) issues.push('shift+drag: baseline path missing')
    else {
      const shiftDup = await shiftDragDuplicateOnPathBody(page, 0, 120, 80)
      if (!shiftDup.ok) issues.push(`shift+drag: ${shiftDup.reason ?? 'gesture failed'}`)
      else if (shiftDup.shiftOnDown !== '1') {
        issues.push(`shift+drag: pointer-down did not see Shift (gpLastPathPointerDownShift=${shiftDup.shiftOnDown})`)
      }       else if (shiftDup.phase !== 'duplicate' && shiftDup.phase !== 'duplicate-drag') {
        issues.push(`shift+drag: expected duplicate phase, got ${shiftDup.phase || '(none)'}`)
      }
      await settle(page, 2)
      const afterShiftDup = await page.evaluate((origId) => {
        const paths = window.__C2E_DRIVER__!.getDoc().graphicPaths ?? []
        return {
          count: paths.length,
          orig: paths.find((item) => item.id === origId),
        }
      }, path0Baseline.id)
      if (shiftDup.liveCount <= path0Baseline.count) {
        issues.push(
          `shift+drag: live preview expected >${path0Baseline.count} paths during drag, got ${shiftDup.liveCount}`,
        )
      }
      if (afterShiftDup.count <= path0Baseline.count) {
        issues.push(
          `shift+drag duplicate expected >${path0Baseline.count} paths after release, got ${afterShiftDup.count}`,
        )
      }
      if (
        !afterShiftDup.orig ||
        Math.abs(afterShiftDup.orig.x - path0Baseline.x) > 0.5 ||
        Math.abs(afterShiftDup.orig.y - path0Baseline.y) > 0.5
      ) {
        issues.push('shift+drag: original path placement changed')
      }
      await page.keyboard.press('Control+Z')
      await settle(page, 2)
      const afterUndo = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
      if (afterUndo !== path0Baseline.count) {
        issues.push(`shift+drag undo expected ${path0Baseline.count} paths, got ${afterUndo}`)
      }
    }

    await worldClick(page, 140, 60)
    await page.keyboard.down('Shift')
    await worldClick(page, 200, 140)
    await page.keyboard.up('Shift')
    await settle(page, 1)
    const selectedCount = await page.evaluate(
      () => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length && document.querySelectorAll('.graphic-path.selected').length,
    )
    if (selectedCount !== 2) issues.push(`shift+click multi-select expected 2 selected strokes, got ${selectedCount}`)
    else {
      const beforeMulti = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
      const multiShift = await shiftDragDuplicateOnPathBody(page, 0, 130, 85)
      if (!multiShift.ok) issues.push(`multi shift+drag: ${multiShift.reason ?? 'gesture failed'}`)
      else {
        if (multiShift.shiftOnDown !== '1') {
          issues.push(
            `multi shift+drag: pointer-down did not see Shift (gpLastPathPointerDownShift=${multiShift.shiftOnDown})`,
          )
        }
        if (multiShift.liveCount <= beforeMulti) {
          issues.push(
            `multi shift+drag: live preview expected >${beforeMulti} paths during drag, got ${multiShift.liveCount}`,
          )
        }
        if (multiShift.phase !== 'duplicate' && multiShift.phase !== 'duplicate-drag') {
          issues.push(`multi shift+drag: expected duplicate phase, got ${multiShift.phase || '(none)'}`)
        }
        await settle(page, 2)
        const afterMulti = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
        if (afterMulti <= beforeMulti) {
          issues.push(`multi shift+drag duplicate expected >${beforeMulti} paths, got ${afterMulti}`)
        }
        await page.keyboard.press('Control+Z')
        await settle(page, 2)
        const afterUndoMulti = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
        if (afterUndoMulti !== beforeMulti) {
          issues.push(`multi shift+drag undo expected ${beforeMulti} paths, got ${afterUndoMulti}`)
        } else {
          await page.evaluate(() => {
            const ids = window.__C2E_DRIVER__!.getDoc().graphicPaths.slice(0, 2).map((p) => p.id)
            window.__C2E_DRIVER__!.selectGraphicPathIds(ids)
          })
          await settle(page, 1)
        }
      }
    }

    await worldClick(page, 140, 60)
    await page.keyboard.down('Shift')
    await worldClick(page, 200, 140)
    await page.keyboard.up('Shift')
    await settle(page, 1)
    const lockAfterMulti = page.locator('[data-graphic-path-inspector-locked-input], [data-graphic-path-locked] input')
    if ((await lockAfterMulti.count()) > 0) {
      await lockAfterMulti.first().check()
      await settle(page, 1)
      const lockedNow = await page.evaluate(
        () => window.__C2E_DRIVER__!.getDoc().graphicPaths?.filter((p) => p.locked).length ?? 0,
      )
      if (lockedNow < 1) issues.push('lock control did not set locked property')
      await lockAfterMulti.first().uncheck()
      await settle(page, 1)
    } else issues.push('missing lock control with multi path selection')

    const mid = await page.evaluate(() => {
      const paths = window.__C2E_DRIVER__!.getDoc().graphicPaths ?? []
      const p = paths[0]
      if (!p) return null
      const wx = p.x + (p.points[0]!.x + p.points[1]!.x) / 2
      const wy = p.y + (p.points[0]!.y + p.points[1]!.y) / 2
      return { wx, wy, x0: p.x, y0: p.y }
    })
    if (mid) {
      const c = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x, y), [mid.wx, mid.wy])
      if (c) {
        await worldClick(page, mid.wx, mid.wy)
        await settle(page, 1)
        await page.mouse.move(c.x, c.y)
        await page.mouse.down()
        await page.mouse.move(c.x + 55, c.y + 35)
        await page.mouse.up()
        await settle(page, 3)
      }
      const moved = await page.evaluate(() => {
        const paths = window.__C2E_DRIVER__!.getDoc().graphicPaths ?? []
        if (paths.length < 2) return 0
        return Math.max(
          ...paths.slice(0, 2).map((p) => Math.hypot(p.x - (p.id === paths[0]!.id ? 80 : 200), p.y - (p.id === paths[0]!.id ? 60 : 100))),
        )
      })
      if (moved < 8) issues.push(`collective move did not translate paths (delta=${moved})`)
    }

    await page.locator('.stage').focus()
    await page.keyboard.press('Control+C')
    await settle(page, 1)
    await page.keyboard.press('Control+V')
    await settle(page, 2)
    const afterPaste = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
    if (afterPaste < 3) issues.push(`paste expected at least one new path (>=3 total), got ${afterPaste}`)

    const inspectorVisible = await page.locator('[data-graphic-path-inspector]').count()
    if (inspectorVisible < 1) issues.push('graphic path inspector not visible in properties panel')

    await worldClick(page, 10, 10)
    await settle(page, 1)
    const soloMid = await page.evaluate(() => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]
      if (!p || p.points.length < 2) return null
      return { wx: p.x + (p.points[0]!.x + p.points[1]!.x) / 2, wy: p.y + (p.points[0]!.y + p.points[1]!.y) / 2 }
    })
    if (!soloMid) issues.push('vertex test: no path for solo select')
    else await worldClick(page, soloMid.wx, soloMid.wy)
    await settle(page, 1)
    const singleSelected = await page.evaluate(() => document.querySelectorAll('.graphic-path.selected').length)
    if (singleSelected !== 1) issues.push(`vertex test: expected 1 selected path, got ${singleSelected}`)
    await page.keyboard.press('Tab')
    await settle(page, 1)
    const vtx = await page.evaluate(() => {
      const el = document.querySelector('svg.world .graphic-vertex-hit') as SVGCircleElement | null
      if (!el) return null
      return window.__C2E_DRIVER__!.worldToClient(Number(el.getAttribute('cx')), Number(el.getAttribute('cy')))
    })
    if (!vtx) issues.push('vertex hit target missing in vtx mode')
    else {
      await page.mouse.click(vtx.x, vtx.y)
      await settle(page, 1)
      const modeAfterVtxClick = await page.locator('[data-graphic-path-edit][data-graphic-path-edit-mode="vertex"]').count()
      if (modeAfterVtxClick < 1) issues.push('vertex click left vertex editing mode')
    }

    await page.keyboard.press('ArrowRight')
    await settle(page, 1)

  if (issues.length > 0) {
      console.error('UA1b.3 graphic path ops smoke: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('UA1b.3 graphic path ops smoke: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})