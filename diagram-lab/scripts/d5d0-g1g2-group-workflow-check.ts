/**
 * G1/G2 — group selection, outline, group/ungroup, duplicate (browser).
 */

import type { ChildProcess } from 'node:child_process'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { g1g2AcceptanceProject, serializeProject } from '../src/core/project'

const SVG_ERROR = /attribute d: Expected path command/i
const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.G1G2_VERIFY_ROOT ?? SCRIPT_ROOT
const PORT = Number(process.env.G1G2_VERIFY_PORT ?? 41800 + Math.floor(Math.random() * 700))

async function waitForPreview(proc: ChildProcess): Promise<void> {
  const url = `http://127.0.0.1:${PORT}/`
  for (let i = 0; i < 120; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1200) })
      if (res.ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`preview timeout on port ${PORT}`)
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
    const page = await browser.newPage({ viewport: { width: 1600, height: 960 } })
    page.on('pageerror', (e) => issues.push(`pageerror: ${e}`))
    page.on('console', (msg) => {
      const text = msg.text()
      if (SVG_ERROR.test(text) || (text.includes('<path>') && text.includes('attribute d'))) issues.push(`console: ${text}`)
    })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    const json = serializeProject(g1g2AcceptanceProject())
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(4)
    })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
    const w1 = page.locator('.vue-flow__node').filter({ hasText: 'W1' }).first()
    const gfxA = page.locator('.vue-flow__node').filter({ hasText: 'GfxA' }).first()
    // Formal group: node click expands to full group (same as manual R01); marquee + driver-only select skips Vue Flow drag start.
    await gfxA.click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const gfxSelected = await page.evaluate(() => window.__C2E_DRIVER__!.selectedBlockCount())
    if (gfxSelected !== 2) issues.push(`Fix2F2: GfxA click should select graphical group (2), got ${gfxSelected}`)
    const dragCenter = await page.evaluate(() => window.__C2E_DRIVER__!.nodeDragCenter(0))
    if (!dragCenter) {
      issues.push('Fix2F2: GfxA drag center missing for group preview test')
    } else if (gfxSelected >= 2) {
      const homeA = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(0))
      const homeB = await page.evaluate(() => window.__C2E_DRIVER__!.getBlockPosition(1))
      await page.mouse.move(dragCenter.x, dragCenter.y)
      await page.mouse.down()
      await page.mouse.move(dragCenter.x + 2, dragCenter.y + 1, { steps: 2 })
      await page.waitForFunction(() => Number(document.body.dataset.groupDragOrigin ?? '0') >= 2, undefined, {
        timeout: 15_000,
      })
      for (let step = 1; step <= 10; step += 1) {
        await page.mouse.move(dragCenter.x + step * 4, dragCenter.y + step * 3, { steps: 1 })
        await page.evaluate(async () => {
          await window.__C2E_DRIVER__!.settle(1)
        })
      }
      const midDrag = await page.evaluate(
        ([ha, hb]) => {
          const d = window.__C2E_DRIVER__!
          const pa = d.getBlockPosition(0)
          const pb = d.getBlockPosition(1)
          if (!pa || !pb || !ha || !hb) return { ok: false, reason: 'missing block positions' }
          const dax = pa.x - ha.x
          const day = pa.y - ha.y
          const dbx = pb.x - hb.x
          const dby = pb.y - hb.y
          if (Math.abs(dax) < 8 || Math.abs(dax - dbx) > 2 || Math.abs(day - dby) > 2) {
            return { ok: false, reason: `GfxA Δ(${dax},${day}) GfxB Δ(${dbx},${dby})` }
          }
          const ta = d.vueFlowNodeTransform(0)
          const tb = d.vueFlowNodeTransform(1)
          if (!ta || !tb) return { ok: false, reason: 'missing vue flow transforms' }
          if (Math.abs(ta.modelX - pa.x) > 1 || Math.abs(tb.modelX - pb.x) > 1) {
            return { ok: false, reason: 'model/transform mismatch during preview' }
          }
          return { ok: true, reason: '' }
        },
        [homeA, homeB],
      )
      await page.mouse.up()
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(2)
        await window.__C2E_DRIVER__!.waitGestureIdle(4000)
      })
      if (!midDrag.ok) issues.push(`Fix2F2: graphical group mid-drag preview — ${midDrag.reason}`)
    }

    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(4)
    })
    await w1.click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })

    const outlineVisible = await page.locator('[data-group-outline]').isVisible()
    if (!outlineVisible) issues.push('group selection outline not visible after clicking W1')
    const functionalGroupHandles = await page.locator('[data-group-resize-handle]').count()
    if (functionalGroupHandles < 8) {
      issues.push(`Fix2F1: functional group expected 8 resize handles, got ${functionalGroupHandles}`)
    }
    const inspector = await page.locator('[data-group-inspector]').isVisible()
    if (!inspector) issues.push('group inspector not visible for wired group')
    const memberHint = await page.locator('[data-group-member-count]').isVisible()
    if (!memberHint) issues.push('group member count hint missing')

    // Fix2-F09: context menu preserves group selection and offers Duplicate (before ungroup)
    const blocksBeforeCtxDup = await page.locator('.vue-flow__node').count()
    await w1.click({ button: 'right' })
    const dupMenu = page.locator('[data-context-duplicate]')
    const outlineOnContextOpen = await page.locator('[data-group-outline]').isVisible()
    if (!outlineOnContextOpen) issues.push('Fix2: group outline lost when opening block context menu')
    if (!(await dupMenu.isVisible())) issues.push('Fix2: context-menu Duplicate missing for persistent group')
    await dupMenu.click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const blocksAfterCtxDup = await page.locator('.vue-flow__node').count()
    if (blocksAfterCtxDup < blocksBeforeCtxDup + 2) {
      issues.push(`Fix2: group context Duplicate expected +2 blocks, got ${blocksBeforeCtxDup} -> ${blocksAfterCtxDup}`)
    }
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(4)
    })

    await w1.click()
    await page.locator('[data-group-action="ungroup"]').click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const outlineAfterUngroup = await page.locator('[data-group-outline]').isVisible()
    if (outlineAfterUngroup) issues.push('group outline still visible after ungroup')
    await w1.click({ modifiers: ['Shift'] })
    const gfxB = page.locator('.vue-flow__node').filter({ hasText: 'GfxB' }).first()
    await gfxB.click({ modifiers: ['Shift'] })
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })
    await page.locator('[data-group-action="group"]').click()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(2)
    })
    const groupBtnDisabled = await page.locator('[data-group-action="group"]').isDisabled()
    if (groupBtnDisabled) issues.push('group button disabled after creating a new group from mixed selection')
    const mixedGroupHandles = await page.locator('[data-group-resize-handle]').count()
  // W1 (Cell) + GfxB (plain rect): all members free-XY → eight handles.
    if (mixedGroupHandles !== 8) {
      issues.push(`Fix2F1: W1+GfxB group expected 8 free-XY resize handles, got ${mixedGroupHandles}`)
    }
    const memberBlockHandles = await page.locator('.vue-flow__node .resize-handle').count()
    if (memberBlockHandles > 0) {
      issues.push(`Fix2F1: member block resize handles visible during full group selection (${memberBlockHandles})`)
    }

    if (issues.length > 0) {
      console.error('G1/G2 group workflow: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('G1/G2 group workflow: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})