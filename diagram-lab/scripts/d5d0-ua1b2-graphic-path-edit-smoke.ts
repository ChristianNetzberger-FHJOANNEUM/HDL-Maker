/**
 * UA1b.2 — browser smoke: move, vertex, insert, delete, resize, cancel, undo.
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { emptyDocument } from '../src/core/edit'
import { createProject } from '../src/core/component'
import { serializeProject } from '../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)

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
    const json = serializeProject(createProject('UA1b.2 smoke', emptyDocument()))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await settle(page, 3)

    await page.locator('[data-tool-id="graphic"]').click()
    await page.getByRole('button', { name: 'Poly', exact: true }).click()
    const stage = page.locator('.stage')
    const clickStage = async (rx: number, ry: number) => {
      await stage.click({ position: { x: rx, y: ry }, force: true })
    }
    await clickStage(120, 200)
    await clickStage(280, 200)
    await clickStage(280, 320)
    await clickStage(120, 320)
    await page.dblclick('.stage', { position: { x: 120, y: 320 }, force: true })
    await settle(page, 2)
    const pathCount = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
    if (pathCount !== 1) issues.push(`expected 1 path after poly draw, got ${pathCount}`)

    const placementBefore = await page.evaluate(() => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]
      return p ? { x: p.x, y: p.y, n: p.points.length } : null
    })

    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 1)
    const pathMid = await page.evaluate(() => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]
      if (!p || p.points.length < 2) return null
      const a = { x: p.x + p.points[0]!.x, y: p.y + p.points[0]!.y }
      const b = { x: p.x + p.points[1]!.x, y: p.y + p.points[1]!.y }
      const wx = (a.x + b.x) / 2
      const wy = (a.y + b.y) / 2
      return window.__C2E_DRIVER__!.worldToClient(wx, wy)
    })
    if (!pathMid) issues.push('path midpoint worldToClient failed')
    else await page.mouse.click(pathMid.x, pathMid.y)
    await settle(page, 1)
    const editVisible = await page.locator('[data-graphic-path-edit]').count()
    if (editVisible < 1) issues.push('expected edit overlay when path selected')
    const objectMode = await page.locator('[data-graphic-path-edit-mode="object"]').count()
    if (objectMode < 1) issues.push('expected object editing mode after path select')
    const resizeInObject = await page.locator('svg.world .graphic-path-resize-hit').count()
    if (resizeInObject < 1) issues.push('expected resize handles in object mode')
    const vtxInObject = await page.locator('svg.world .graphic-vertex-hit').count()
    if (vtxInObject > 0) issues.push('vertex hits must not show in object mode')

    if (pathMid) {
      await page.mouse.move(pathMid.x, pathMid.y)
      await page.mouse.down()
      await page.mouse.move(pathMid.x + 45, pathMid.y + 25)
      await page.mouse.up()
      await settle(page, 2)
    }
    const placementAfterMove = await page.evaluate(() => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]
      return p ? { x: p.x, y: p.y } : null
    })
    if (
      placementBefore &&
      placementAfterMove &&
      Math.hypot(placementAfterMove.x - placementBefore.x, placementAfterMove.y - placementBefore.y) < 5
    ) {
      issues.push('path body drag did not change placement')
    }

    const east = await page.evaluate(() => {
      const el = document.querySelector('svg.world .graphic-path-resize-hit[data-resize="e"]') as SVGCircleElement | null
      if (!el) return null
      const wx = Number(el.getAttribute('cx'))
      const wy = Number(el.getAttribute('cy'))
      return window.__C2E_DRIVER__!.worldToClient(wx, wy)
    })
    if (!east) issues.push('missing east resize handle in object mode')
    else {
      await page.mouse.move(east.x, east.y)
      await page.mouse.down()
      await page.mouse.move(east.x + 40, east.y)
      await page.mouse.up()
      await settle(page, 2)
    }

    const aspectBeforeProp = await page.evaluate(() => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]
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
      return w > 1 && h > 1 ? { aspect: w / h, w, h } : null
    })
    const se = await page.evaluate(() => {
      const el = document.querySelector('svg.world .graphic-path-resize-hit[data-resize="se"]') as SVGCircleElement | null
      if (!el) return null
      return window.__C2E_DRIVER__!.worldToClient(Number(el.getAttribute('cx')), Number(el.getAttribute('cy')))
    })
    if (!se || !aspectBeforeProp) issues.push('Fix2 setup: SE handle or aspect baseline missing')
    else {
      await page.keyboard.down('Shift')
      await page.mouse.move(se.x, se.y)
      await page.mouse.down()
      await page.mouse.move(se.x + 30, se.y + 12)
      await settle(page, 1)
      const liveAspect = await page.evaluate(() => {
        const p = window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]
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
        return { aspect: w / h, w, h }
      })
      await page.mouse.up()
      await page.keyboard.up('Shift')
      await settle(page, 2)
      const aspectAfterProp = await page.evaluate(() => {
        const p = window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]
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
        return { aspect: w / h, w, h }
      })
      if (liveAspect && Math.abs(liveAspect.aspect - aspectBeforeProp.aspect) > 0.12) {
        issues.push(`Fix2: live Shift resize aspect drift (before=${aspectBeforeProp.aspect.toFixed(2)} live=${liveAspect.aspect.toFixed(2)})`)
      }
      if (aspectAfterProp) {
        if (Math.abs(aspectAfterProp.aspect - aspectBeforeProp.aspect) > 0.12) {
          issues.push(`Fix2: proportional resize aspect changed (${aspectBeforeProp.aspect.toFixed(2)} → ${aspectAfterProp.aspect.toFixed(2)})`)
        }
        if (Math.abs(aspectAfterProp.w - aspectAfterProp.h) < 8 && Math.abs(aspectBeforeProp.w - aspectBeforeProp.h) > 20) {
          issues.push('Fix2: landscape path collapsed toward square')
        }
      }
    }

    const worldVerts = await page.evaluate(() => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]
      if (!p) return null
      return p.points.map((pt) => ({ x: p.x + pt.x, y: p.y + pt.y }))
    })
    await page.locator('button[data-graphic-path-edit-mode="vertex"]').click()
    await settle(page, 1)
    const vtxCount = await page.locator('svg.world .graphic-vertex-hit').count()
    if (vtxCount < 3) issues.push(`expected >=3 vertex hits in vertex mode, got ${vtxCount}`)
    const resizeInVertex = await page.locator('svg.world .graphic-path-resize-hit').count()
    if (resizeInVertex > 0) issues.push('resize hits must not show in vertex mode')
    const dragWorldVertex = async (index: number, dx: number, dy: number) => {
      const hit = page.locator('svg.world .graphic-vertex-hit').nth(index)
      const box = await hit.boundingBox()
      const start =
        box != null
          ? { x: box.x + box.width / 2, y: box.y + box.height / 2 }
          : worldVerts?.[index]
            ? await page.evaluate(
                ([wx, wy]) => window.__C2E_DRIVER__!.worldToClient(wx, wy),
                [worldVerts[index]!.x, worldVerts[index]!.y],
              )
            : null
      if (!start) return null
      await page.mouse.move(start.x, start.y)
      await page.mouse.down()
      await page.mouse.move(start.x + dx, start.y + dy)
      await page.mouse.up()
      await settle(page, 2)
      return start
    }
    const snapBeforeVtx = await page.evaluate(() =>
      JSON.stringify(window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]?.points),
    )
    let pointsAfterVtx = snapBeforeVtx
    const moved = await dragWorldVertex(1, 35, -30)
    if (!moved) issues.push('vertex drag target missing')
    else {
      pointsAfterVtx = await page.evaluate(() => JSON.stringify(window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]?.points))
      if (pointsAfterVtx === snapBeforeVtx) issues.push('vertex drag did not change geometry')
    }
  // Escape during an in-progress vertex drag must revert preview (R07 / Fix1 G02).
    const escHit = page.locator('svg.world .graphic-vertex-hit').nth(2)
    const escBox = await escHit.boundingBox()
    if (!escBox) issues.push('vertex Esc test: missing vertex hit')
    else {
      const ecx = escBox.x + escBox.width / 2
      const ecy = escBox.y + escBox.height / 2
      await page.mouse.move(ecx, ecy)
      await page.mouse.down()
      await page.mouse.move(ecx + 48, ecy - 36, { steps: 8 })
      await page.keyboard.press('Escape')
      await page.mouse.up()
      await settle(page, 3)
      const afterEsc = await page.evaluate(() => JSON.stringify(window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]?.points))
      if (afterEsc !== pointsAfterVtx) issues.push('vertex drag Esc did not revert to last committed geometry')
      const vtxModeAfterEsc = await page.locator('[data-graphic-path-edit][data-graphic-path-edit-mode="vertex"]').count()
      if (vtxModeAfterEsc < 1) issues.push('vertex drag Esc left vertex editing mode')
      const pathCountAfterEsc = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.length ?? 0)
      if (pathCountAfterEsc !== 1) issues.push(`vertex drag Esc corrupted path count (got ${pathCountAfterEsc})`)
    }
    const selectVtx = await page.evaluate(() => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]
      if (!p || p.points.length < 3) return null
      const wx = p.x + p.points[2]!.x
      const wy = p.y + p.points[2]!.y
      return window.__C2E_DRIVER__!.worldToClient(wx, wy)
    })
    if (selectVtx) await page.mouse.click(selectVtx.x, selectVtx.y)
    await settle(page, 1)
    await page.keyboard.press('Delete')
    await settle(page, 2)
    const nAfterDel = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]?.points?.length ?? 0)
    if (nAfterDel !== placementBefore!.n - 1) issues.push(`vertex delete: expected ${placementBefore!.n - 1} points, got ${nAfterDel}`)

    await page.keyboard.press('Control+Z')
    await settle(page, 2)
    const nAfterUndo = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths?.[0]?.points?.length ?? 0)
    if (nAfterUndo !== placementBefore!.n) issues.push('undo did not restore vertex count')

    if (issues.length > 0) {
      console.error('UA1b.2 graphic path edit smoke: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('UA1b.2 graphic path edit smoke: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})