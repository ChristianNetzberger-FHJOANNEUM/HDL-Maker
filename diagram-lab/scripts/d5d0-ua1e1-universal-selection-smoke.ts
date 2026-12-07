/**
 * Gate 29 — UA1e.1 universal selection foundation (UA1e.1a scope).
 */

import type { ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import {
  normalizeRefs,
  refKey,
  setHomogeneousKindIds,
  derivedLegacyViews,
  type ObjectRef,
} from '../src/core/universalSelection'
import { permissionForRef } from '../src/core/selectionCapabilities'
import { emptyDocument, placeTemplate, BLOCK_TEMPLATES } from '../src/core/edit'
import { setBlockLocked } from '../src/core/arrangement'
import { parseProject, serializeProject } from '../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)
const UA1B3_FIXTURE = join(ROOT, 'fixtures', 'ua1b3', 'graphic-path-ops.diagram.json')
const UA1B4_FIXTURE = join(ROOT, 'fixtures', 'ua1b4', 'stroke-ops.diagram.json')

function foundationProjectJson(): string {
  const project = parseProject(readFileSync(UA1B3_FIXTURE, 'utf8'))
  const sheet = project.documents[0]
  if (!sheet) throw new Error('ua1b3 sheet missing')
  const idA = placeTemplate(sheet, BLOCK_TEMPLATES[0]!, false)
  const idB = placeTemplate(sheet, BLOCK_TEMPLATES[0]!, false)
  const blockA = sheet.blocks.find((block) => block.id === idA)
  const blockB = sheet.blocks.find((block) => block.id === idB)
  if (blockA) {
    blockA.x = 80
    blockA.y = 200
  }
  if (blockB) {
    blockB.x = 420
    blockB.y = 200
  }
  const strokes = parseProject(readFileSync(UA1B4_FIXTURE, 'utf8')).documents[0]?.strokes ?? []
  sheet.strokes = strokes.map((stroke) => ({ ...stroke }))
  return serializeProject(project)
}

const NUDGE_STEP = 20

async function worldClick(page: import('playwright').Page, wx: number, wy: number): Promise<void> {
  const c = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x, y), [wx, wy])
  if (!c) throw new Error('worldToClient failed')
  await page.mouse.click(c.x, c.y)
}

async function clickBlock(page: import('playwright').Page, index: number): Promise<void> {
  const blockId = await blockIdAt(page, index)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const center = await page.evaluate((i) => window.__C2E_DRIVER__!.nodeDragCenter(i), index)
    if (!center) throw new Error(`nodeDragCenter failed for block index ${index}`)
    await page.mouse.move(center.x, center.y)
    await page.mouse.down()
    await settle(page, 1)
    let selected = await page.evaluate((id) => {
      const refs = window.__C2E_DRIVER__!.getCanonicalSelectionRefs()
      return refs.length === 1 && refs[0]?.kind === 'block' && refs[0].id === id
    }, blockId)
    if (!selected) {
      await page.mouse.up()
      await settle(page, 1)
      selected = await page.evaluate((id) => {
        const refs = window.__C2E_DRIVER__!.getCanonicalSelectionRefs()
        return refs.length === 1 && refs[0]?.kind === 'block' && refs[0].id === id
      }, blockId)
    } else {
      await page.mouse.up()
    }
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true })
    })
    await settle(page, 2)
    if (selected) return
  }
  const debug = await page.evaluate((id) => ({
    expected: id,
    refs: window.__C2E_DRIVER__!.getCanonicalSelectionRefs(),
    count: window.__C2E_DRIVER__!.selectedBlockCount(),
  }), blockId)
  throw new Error(`clickBlock(${index}) did not select ${blockId}: ${JSON.stringify(debug)}`)
}

async function blockIdAt(page: import('playwright').Page, index: number): Promise<string> {
  const id = await page.evaluate((i) => window.__C2E_DRIVER__!.getDoc().blocks[i]?.id ?? null, index)
  if (!id) throw new Error(`block ${index} id missing`)
  return id
}

async function blockPosition(page: import('playwright').Page, index: number): Promise<{ x: number; y: number }> {
  const id = await blockIdAt(page, index)
  return blockPositionById(page, id)
}

async function blockPositionById(page: import('playwright').Page, id: string): Promise<{ x: number; y: number }> {
  const pos = await page.evaluate((blockId) => {
    const b = window.__C2E_DRIVER__!.getDoc().blocks.find((item) => item.id === blockId)
    return b ? { x: b.x, y: b.y } : null
  }, id)
  if (!pos) throw new Error(`block ${id} pos missing`)
  return pos
}

async function primarySelectedBlockPosition(
  page: import('playwright').Page,
): Promise<{ x: number; y: number; id: string }> {
  const pos = await page.evaluate(() => {
    const ref = window.__C2E_DRIVER__!.getCanonicalSelectionRefs().find((r) => r.kind === 'block')
    const b = window.__C2E_DRIVER__!.getDoc().blocks.find((item) => item.id === ref?.id)
    return b ? { x: b.x, y: b.y, id: b.id } : null
  })
  if (!pos) throw new Error('no selected block position')
  return pos
}

/** Product `onKey` in Vue context (Playwright physical keys are flaky on bench stage focus). */
async function nudgeKey(page: import('playwright').Page, key: string): Promise<void> {
  await page.evaluate((k) => {
    document.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true })
    window.__C2E_DRIVER__!.editorKeyDown(k)
  }, key)
  await settle(page, 2)
}

async function editorDelete(page: import('playwright').Page): Promise<void> {
  await page.evaluate(() => window.__C2E_DRIVER__!.editorKeyDown('Delete'))
  await settle(page, 1)
}

async function nudgeKeyWithTypingFocus(page: import('playwright').Page, key: string): Promise<void> {
  await page.keyboard.press(key)
  await settle(page, 2)
}

function assertDelta(actual: number, expected: number, label: string, issues: string[], eps = 0.6): void {
  if (Math.abs(actual - expected) > eps) issues.push(`${label}: expected Δ${expected}, got Δ${actual}`)
}

async function dragSliderToPercent(page: import('playwright').Page, dataAttr: string, percent: number): Promise<void> {
  const slider = page.locator(`[data-appearance-opacity-range="${dataAttr}"]`)
  const box = await slider.boundingBox()
  if (!box) throw new Error(`slider missing ${dataAttr}`)
  const y = box.y + box.height / 2
  await slider.scrollIntoViewIfNeeded()
  await page.mouse.move(box.x + box.width * 0.25, y)
  await page.mouse.down()
  const targetX = box.x + (box.width * percent) / 100
  await page.mouse.move(targetX, y, { steps: 8 })
  await slider.evaluate((el, pct) => {
    const input = el as HTMLInputElement
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    set?.call(input, String(pct))
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, percent)
  await settle(page, 3)
}

/** Automated M-a10 replacement — open appearance gesture, selection change, baseline restore (UA1c.3b.5/6 pattern). */
async function runM10AppearanceGestureCancel(page: import('playwright').Page, issues: string[]): Promise<void> {
  await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
  await settle(page, 2)
  await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
  await settle(page, 2)
  const baseline = await page.evaluate((blockIndex) => {
    const b = window.__C2E_DRIVER__!.getDoc().blocks[blockIndex]!
    return { fillOpacity: b.style?.fillOpacity ?? 1, past: window.__C2E_DRIVER__!.history().past }
  }, 0)
  await dragSliderToPercent(page, 'block-fill-opacity', 35)
  const during = await page.evaluate(() => ({
    gesturing: window.__C2E_DRIVER__!.history().gesturing,
    past: window.__C2E_DRIVER__!.history().past,
  }))
  if (!during.gesturing) issues.push('M-a10: live appearance gesture must be open during opacity drag')
  if (during.past !== baseline.past) issues.push('M-a10: live preview must not add history')
  const pastMid = during.past
  await clickBlock(page, 1)
  await page.mouse.up().catch(() => {})
  await settle(page, 2)
  const after = await page.evaluate((blockIndex) => ({
    gesturing: window.__C2E_DRIVER__!.history().gesturing,
    past: window.__C2E_DRIVER__!.history().past,
    fillOpacity: window.__C2E_DRIVER__!.getDoc().blocks[blockIndex]!.style?.fillOpacity ?? 1,
  }), 0)
  if (after.gesturing) issues.push('M-a10: gesture must end after selection change')
  if (after.past !== pastMid) issues.push('M-a10: selection change during gesture must not commit history')
  if (Math.abs(after.fillOpacity - baseline.fillOpacity) > 0.06) {
    issues.push('M-a10: document fill opacity baseline restored after selection-change cancel')
  }
}

async function runFix1NudgeAndDeleteTests(page: import('playwright').Page, issues: string[]): Promise<void> {
  await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
  await settle(page, 2)

  await runM10AppearanceGestureCancel(page, issues)

  // N1 + N2: click-select block 0, nudge all axes without prior drag
  await clickBlock(page, 0)
  const sel0 = await page.evaluate(() => window.__C2E_DRIVER__!.selectedBlockCount())
  if (sel0 !== 1) issues.push(`N1 expected 1 block selected after click, got ${sel0}`)
  const p0 = await primarySelectedBlockPosition(page)
  const pastBeforeNudge = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await nudgeKey(page, 'ArrowRight')
  const p1 = await primarySelectedBlockPosition(page)
  assertDelta(p1.x - p0.x, NUDGE_STEP, 'N1 ArrowRight', issues)
  if (p1.id !== p0.id) issues.push('N1 primary block id changed during nudge')
  const pastAfterOneNudge = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterOneNudge !== pastBeforeNudge + 1) {
    issues.push(`N3 single nudge should add one history entry (got ${pastAfterOneNudge - pastBeforeNudge})`)
  }

  // N3 undo / redo for that single nudge (before further axis nudges)
  await page.evaluate(() => window.__C2E_DRIVER__!.undo())
  await settle(page, 2)
  const afterUndoOne = await primarySelectedBlockPosition(page)
  if (Math.abs(afterUndoOne.x - p0.x) > 0.6 || Math.abs(afterUndoOne.y - p0.y) > 0.6) {
    issues.push('N3 undo should restore pre-nudge position')
  }
  await page.evaluate(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }),
    )
  })
  await settle(page, 2)
  const afterRedoOne = await primarySelectedBlockPosition(page)
  assertDelta(afterRedoOne.x - p0.x, NUDGE_STEP, 'N3 redo after first nudge', issues)

  // N2 — same click-selection, no re-click between remaining axis nudges
  const afterRight = await primarySelectedBlockPosition(page)
  await nudgeKey(page, 'ArrowLeft')
  const afterLeft = await primarySelectedBlockPosition(page)
  assertDelta(afterRight.x - afterLeft.x, NUDGE_STEP, 'N2 ArrowLeft', issues)
  const midY = afterLeft.y
  await nudgeKey(page, 'ArrowDown')
  const afterDown = await primarySelectedBlockPosition(page)
  assertDelta(afterDown.y - midY, NUDGE_STEP, 'N2 ArrowDown', issues)
  const beforeUp = await primarySelectedBlockPosition(page)
  await nudgeKey(page, 'ArrowUp')
  const afterUp = await primarySelectedBlockPosition(page)
  assertDelta(beforeUp.y - afterUp.y, NUDGE_STEP, 'N2 ArrowUp', issues)

  // N4 selection switch without drag (primary vs other block in a two-block sheet)
  const idA = await blockIdAt(page, 0)
  const idB = await blockIdAt(page, 1)
  await clickBlock(page, 0)
  const primaryA = await primarySelectedBlockPosition(page)
  if (primaryA.id !== idA) {
    issues.push(`N4 click block 0 selected ${primaryA.id}, expected ${idA}`)
  }
  const otherBefore = await page.evaluate((selectedId) => {
    const other = window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id !== selectedId)!
    return { x: other.x, y: other.y, id: other.id }
  }, primaryA.id)
  if (otherBefore.id !== idB) issues.push(`N4 other block id ${otherBefore.id}, expected fixture id ${idB}`)
  const selCountA = await page.evaluate(() => window.__C2E_DRIVER__!.selectedBlockCount())
  if (selCountA !== 1) issues.push(`N4 expected single selection before nudge A, got ${selCountA}`)
  await nudgeKey(page, 'ArrowRight')
  const primaryAfterNudgeA = await primarySelectedBlockPosition(page)
  const otherMid = await page.evaluate((selectedId) => {
    const other = window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id !== selectedId)!
    return { x: other.x, y: other.y }
  }, primaryA.id)
  if (Math.abs(otherMid.x - otherBefore.x) > 0.5 || Math.abs(otherMid.y - otherBefore.y) > 0.5) {
    issues.push('N4 block B moved when A selected')
  }
  await clickBlock(page, 1)
  const primaryB = await primarySelectedBlockPosition(page)
  if (primaryB.id !== idB) issues.push(`N4 click block 1 selected ${primaryB.id}, expected ${idB}`)
  const bBefore = { x: primaryB.x, y: primaryB.y }
  await nudgeKey(page, 'ArrowRight')
  const bAfter = await primarySelectedBlockPosition(page)
  if (Math.abs(bAfter.x - bBefore.x) < 0.5) issues.push('N4 block B should nudge after click select')
  const otherAfterB = await page.evaluate((selectedId) => {
    const other = window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id !== selectedId)!
    return { x: other.x, y: other.y }
  }, idB)
  if (Math.abs(otherAfterB.x - primaryAfterNudgeA.x) > 0.5) issues.push('N4 block A moved when B selected')

  // N11 A drag+nudge then B click nudge then A click nudge
  await clickBlock(page, 0)
  const dragWorld = await page.evaluate((i) => {
    const b = window.__C2E_DRIVER__!.getDoc().blocks[i]!
    return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.72 }
  }, 0)
  const dragFrom = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x, y), [
    dragWorld.x,
    dragWorld.y,
  ])
  const dragTo = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x + 30, y), [
    dragWorld.x,
    dragWorld.y,
  ])
  if (dragFrom && dragTo) {
    await page.mouse.move(dragFrom.x, dragFrom.y)
    await page.mouse.down()
    await page.mouse.move(dragTo.x, dragTo.y, { steps: 4 })
    await page.mouse.up()
    await settle(page, 3)
  }
  await nudgeKey(page, 'ArrowUp')
  await clickBlock(page, 1)
  await settle(page, 2)
  const selB = await page.evaluate(() => window.__C2E_DRIVER__!.selectedBlockCount())
  if (selB !== 1) issues.push(`N11 expected one block selected after click B, got ${selB}`)
  const bBeforeN11 = await primarySelectedBlockPosition(page)
  if (bBeforeN11.id !== idB) issues.push(`N11 primary after click B is ${bBeforeN11.id}, expected ${idB}`)
  await nudgeKey(page, 'ArrowRight')
  const bAfterN11 = await primarySelectedBlockPosition(page)
  if (Math.abs(bAfterN11.x - bBeforeN11.x) < 0.5) {
    issues.push('N11 block B nudge after click-only select (no prior drag on B)')
  }
  await clickBlock(page, 0)
  const aBeforeN11 = await primarySelectedBlockPosition(page)
  await nudgeKey(page, 'ArrowLeft')
  const aAfterN11 = await primarySelectedBlockPosition(page)
  if (Math.abs(aAfterN11.x - aBeforeN11.x) < 0.5) {
    issues.push('N11 block A nudge after click-only re-select')
  }

  // N5 multi-block (both unlocked)
  await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0, 1]))
  await settle(page, 2)
  const m0 = await blockPosition(page, 0)
  const m1 = await blockPosition(page, 1)
  await nudgeKey(page, 'ArrowRight')
  const dm0 = (await blockPosition(page, 0)).x - m0.x
  const dm1 = (await blockPosition(page, 1)).x - m1.x
  assertDelta(dm0, NUDGE_STEP, 'N5 block0 multi', issues)
  assertDelta(dm1, NUDGE_STEP, 'N5 block1 multi', issues)

  // N6 locked block Alt+click — no nudge, no history
  const lockedId = await page.evaluate(() => {
    const blocks = window.__C2E_DRIVER__!.getDoc().blocks
    const id = blocks[0]?.id
    if (!id) return null
    return id
  })
  await page.evaluate((id) => {
    const doc = window.__C2E_DRIVER__!.getDoc()
    const block = doc.blocks.find((b) => b.id === id)
    if (block) block.locked = true
  }, lockedId)
  await page.keyboard.down('Alt')
  await clickBlock(page, 0)
  await page.keyboard.up('Alt')
  const pastLocked = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  const lockedPos = await blockPosition(page, 0)
  await nudgeKey(page, 'ArrowRight')
  if (Math.abs((await blockPosition(page, 0)).x - lockedPos.x) > 0.5) issues.push('N6 locked block nudged')
  if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastLocked) {
    issues.push('N6 locked nudge must not add history')
  }

  // N7 inspector input focus — arrow must not nudge block
  await page.evaluate((id) => {
    const doc = window.__C2E_DRIVER__!.getDoc()
    const block = doc.blocks.find((b) => b.id === id)
    if (block) block.locked = false
  }, lockedId)
  await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([1]))
  const inspPos = await blockPosition(page, 1)
  const nameInput = page.locator('[data-block-name]').first()
  await nameInput.click()
  await nudgeKeyWithTypingFocus(page, 'ArrowRight')
  if (Math.abs((await blockPosition(page, 1)).x - inspPos.x) > 0.5) {
    issues.push('N7 arrow in inspector input must not nudge block')
  }

  // N8 path click nudge
  const pathId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths[0]?.id ?? null)
  if (pathId) {
    const pathCenter = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return { x: p.x + 40, y: p.y }
    }, pathId)
    await worldClick(page, pathCenter.x, pathCenter.y)
    await settle(page, 2)
    const pathX = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return p.x
    }, pathId)
    await nudgeKey(page, 'ArrowRight')
    const pathX2 = await page.evaluate((id) => {
      const p = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((x) => x.id === id)!
      return p.x
    }, pathId)
    if (Math.abs(pathX2 - pathX) < 0.5) issues.push('N8 path nudge after click select')
  }

  // N10 canonical mirror after click/nudge
  await clickBlock(page, 1)
  await nudgeKey(page, 'ArrowUp')
  const mirror = await page.evaluate(() => window.__C2E_DRIVER__!.legacySelectionMirrorsCanonical())
  if (!mirror.ok) issues.push(`N10 mirror: ${mirror.message}`)

  // D1 / DF1–DF2: sole locked block — Delete key, no history (M-a9 companion)
  await page.evaluate((id) => {
    const doc = window.__C2E_DRIVER__!.getDoc()
    const block = doc.blocks.find((b) => b.id === id)
    if (block) block.locked = true
  }, lockedId)
  await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
  const pastDel = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await editorDelete(page)
  const stillThere = await page.evaluate((id) => window.__C2E_DRIVER__!.getDoc().blocks.some((b) => b.id === id), lockedId)
  if (!stillThere) issues.push('D1 locked block must not be deleted')
  if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastDel) {
    issues.push('D1 locked delete must not add history')
  }

  // D2 / DF3–DF4: mixed locked+unlocked blocks delete unlocked only
  const mixA = await blockIdAt(page, 0)
  const mixB = await blockIdAt(page, 1)
  await page.evaluate(({ lockedId: a, unlockedId: b }) => {
    const doc = window.__C2E_DRIVER__!.getDoc()
    const locked = doc.blocks.find((item) => item.id === a)
    const unlocked = doc.blocks.find((item) => item.id === b)
    if (locked) locked.locked = true
    if (unlocked) unlocked.locked = false
  }, { lockedId: mixA, unlockedId: mixB })
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.selectBlocksByIndices([0, 1])
  })
  const pastMix = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await editorDelete(page)
  if (!(await page.evaluate((id) => window.__C2E_DRIVER__!.getDoc().blocks.some((b) => b.id === id), mixA))) {
    issues.push('D2 locked block must remain after mixed delete')
  }
  if (await page.evaluate((id) => window.__C2E_DRIVER__!.getDoc().blocks.some((b) => b.id === id), mixB)) {
    issues.push('D2 unlocked block must be removed from mixed delete')
  }
  if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastMix + 1) {
    issues.push('D2 mixed delete should add one history step when unlocked removed')
  }

  // D3 / DF5: locked graphic path sole selection
  const lockedPathId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths[0]?.id ?? null)
  if (lockedPathId) {
    await page.evaluate((id) => {
      const doc = window.__C2E_DRIVER__!.getDoc()
      const path = doc.graphicPaths.find((item) => item.id === id)
      if (path) path.locked = true
    }, lockedPathId)
    await page.evaluate((ids) => window.__C2E_DRIVER__!.selectGraphicPathIds(ids), [lockedPathId])
    const pastPath = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await editorDelete(page)
    if (!(await page.evaluate((id) => window.__C2E_DRIVER__!.getDoc().graphicPaths.some((p) => p.id === id), lockedPathId))) {
      issues.push('D3 locked graphic path must not be deleted')
    }
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastPath) {
      issues.push('D3 locked path delete must not add history')
    }
    await page.evaluate((id) => {
      const path = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((item) => item.id === id)
      if (path) path.locked = false
    }, lockedPathId)
  }

  // D4 / DF6: locked stroke sole selection
  const strokeId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes[0]?.id ?? null)
  if (strokeId) {
    await page.evaluate((id) => {
      const stroke = window.__C2E_DRIVER__!.getDoc().strokes.find((item) => item.id === id)
      if (stroke) stroke.locked = true
    }, strokeId)
    await page.evaluate((ids) => window.__C2E_DRIVER__!.selectStrokeIds(ids), [strokeId])
    const pastStroke = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await editorDelete(page)
    if (!(await page.evaluate((id) => window.__C2E_DRIVER__!.getDoc().strokes.some((s) => s.id === id), strokeId))) {
      issues.push('D4 locked stroke must not be deleted')
    }
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastStroke) {
      issues.push('D4 locked stroke delete must not add history')
    }
  }

  // D5 / DF8–DF9: unlock then delete removes block
  await page.evaluate((id) => {
    const block = window.__C2E_DRIVER__!.getDoc().blocks.find((b) => b.id === id)
    if (block) {
      block.locked = false
    }
  }, mixA)
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.selectBlocksByIndices([0])
  })
  const pastUnlockDel = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await editorDelete(page)
  if (await page.evaluate((id) => window.__C2E_DRIVER__!.getDoc().blocks.some((b) => b.id === id), mixA)) {
    issues.push('D5 unlocked block must delete after lock cleared')
  }
  if ((await page.evaluate(() => window.__C2E_DRIVER__!.history().past)) !== pastUnlockDel + 1) {
    issues.push('D5 unlock-then-delete should add exactly one history step')
  }
}

async function waitForPreview(proc: ChildProcess): Promise<void> {
  const url = `http://127.0.0.1:${PORT}/`
  for (let i = 0; i < 80; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1200) })).ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview timeout')
}

async function settle(page: import('playwright').Page, n = 2): Promise<void> {
  await page.evaluate(async (x) => window.__C2E_DRIVER__!.settle(x), n)
}

function runCoreFoundationAssertions(issues: string[]): void {
  const mixed = normalizeRefs([
    { kind: 'block', id: 'a' },
    { kind: 'graphicPath', id: 'a' },
    { kind: 'block', id: 'a' },
  ])
  if (mixed.length !== 2) issues.push(`dedupe/order expected 2 got ${mixed.length}`)
  if (refKey(mixed[0]!) !== 'block:a' || refKey(mixed[1]!) !== 'graphicPath:a') {
    issues.push('kind+id identity ordering')
  }

  const hom = setHomogeneousKindIds([], 'stroke', ['s1', 's2'])
  const views = derivedLegacyViews(hom)
  if (views.domain !== 'strokes' || views.strokeIds.size !== 2) issues.push('derived legacy stroke domain')

  const doc = emptyDocument()
  const blockId = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  setBlockLocked(doc, blockId, true)
  const ref: ObjectRef = { kind: 'block', id: blockId }
  if (permissionForRef(doc, ref, 'move')) issues.push('locked move should be false')
  if (!permissionForRef(doc, ref, 'appearance')) issues.push('locked appearance should be true')
}

async function main(): Promise<void> {
  const issues: string[] = []
  runCoreFoundationAssertions(issues)

  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const projectJson = foundationProjectJson()
    const { chromium } = await import('playwright')
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(async (j) => {
      await window.__C2E_DRIVER__!.openProjectJson(j)
    }, projectJson)
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 2)

    const pathIds = await page.evaluate(() =>
      window.__C2E_DRIVER__!.getDoc().graphicPaths.map((p) => p.id),
    )
    if (pathIds.length < 2) issues.push('fixture paths missing')

    await page.evaluate((ids) => window.__C2E_DRIVER__!.selectGraphicPathIds([ids[0]!]), pathIds)
    let mirror = await page.evaluate(() => window.__C2E_DRIVER__!.legacySelectionMirrorsCanonical())
    if (!mirror.ok) issues.push(`path select mirror: ${mirror.message}`)
    const refsPath = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
    if (refsPath.length !== 1 || refsPath[0]!.kind !== 'graphicPath') issues.push('canonical path select')

    const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await page.evaluate((ids) => window.__C2E_DRIVER__!.selectGraphicPathIds([ids[0]!, ids[1]!]), pathIds)
    const past1 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (past1 !== past0) issues.push('selection change must not create document history')

    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    mirror = await page.evaluate(() => window.__C2E_DRIVER__!.legacySelectionMirrorsCanonical())
    if (!mirror.ok) issues.push(`block select mirror: ${mirror.message}`)
    const refsBlock = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
    if (refsBlock.length !== 1 || refsBlock[0]!.kind !== 'block') issues.push('canonical block select homogenous')

    const strokeIds = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes.map((s) => s.id))
    if (strokeIds.length >= 1) {
      await page.evaluate((id) => window.__C2E_DRIVER__!.selectStrokeIds([id!]), strokeIds[0])
      const refsStroke = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
      if (refsStroke.length !== 1 || refsStroke[0]!.kind !== 'stroke') issues.push('canonical stroke select')
    }

    // Mixed-type click not enabled — selecting block after path must replace, not merge.
    await page.evaluate((ids) => window.__C2E_DRIVER__!.selectGraphicPathIds([ids[0]!]), pathIds)
    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    const refsNoMix = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
    if (refsNoMix.some((r) => r.kind === 'graphicPath')) issues.push('mixed canonical refs after homogenous block select')

    const mutation = await page.evaluate(() => window.__C2E_DRIVER__!.selectionMutationProbe())
    if (!mutation.assignmentUpdatesCanonical) issues.push('block assign must update canonical')
    if (!mutation.inPlaceBlockSetAddIgnored) issues.push('in-place Set.add must not mutate canonical')
    if (!mutation.strokeAssignMergeUpdatesCanonical) issues.push('stroke assign via new Set().add must update canonical')

    const strokeIds2 = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes.map((s) => s.id))
    if (strokeIds2.length >= 1) {
      await page.evaluate((id) => window.__C2E_DRIVER__!.selectStrokeIds([id!]), strokeIds2[0])
      const domainBefore = await page.evaluate(() => window.__C2E_DRIVER__!.interactionSelectionDomain())
      if (domainBefore !== 'strokes') issues.push(`expected strokes domain before empty click, got ${domainBefore}`)
      const stage = page.locator('.stage')
      const stageBox = await stage.boundingBox()
      if (!stageBox) issues.push('stage box missing')
      else {
        await stage.click({ position: { x: stageBox.width * 0.08, y: stageBox.height * 0.08 }, force: true })
        await settle(page, 2)
        const refsEmpty = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
        const domainAfter = await page.evaluate(() => window.__C2E_DRIVER__!.interactionSelectionDomain())
        if (refsEmpty.length !== 0) issues.push('empty canvas click should clear canonical selection')
        if (domainAfter !== 'strokes') issues.push('empty canvas click should preserve interaction domain')
      }
      await page.evaluate((id) => window.__C2E_DRIVER__!.selectStrokeIds([id!]), strokeIds2[0])
      await page.keyboard.press('Escape')
      await settle(page, 1)
      const refsEsc = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
      const domainEsc = await page.evaluate(() => window.__C2E_DRIVER__!.interactionSelectionDomain())
      if (refsEsc.length !== 0) issues.push('Escape should clear selection')
      if (domainEsc !== 'blocks') issues.push('Escape with selection should restore blocks interaction domain')
    }

    await runFix1NudgeAndDeleteTests(page, issues)
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }

  if (issues.length) {
    console.error('d5d0-ua1e1-universal-selection-smoke: FAIL')
    for (const issue of issues) console.error(`  - ${issue}`)
    process.exit(1)
  }
  console.log('d5d0-ua1e1-universal-selection-smoke: PASS')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})