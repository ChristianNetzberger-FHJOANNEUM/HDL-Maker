/**
 * Gates 29–30 — UA1e.1 universal selection (UA1e.1a foundation + UA1e.1b mixed click).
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
import { isMixedKindSelection, permissionForRef, selectionSupportsOperation } from '../src/core/selectionCapabilities'
import type { DiagramDocument } from '../src/core/document'
import {
  connectivityTopologyDigest,
  structuralConnectivityDigest,
  wiredGeometryDigest,
} from './lib/ua1e1dConnectivityDigest'
import {
  addPortAt,
  emptyDocument,
  linkPorts,
  placeTemplate,
  BLOCK_TEMPLATES,
} from '../src/core/edit'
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

/** Gate 30 C5a — two wired blocks plus separated path/stroke artwork. */
function wiredFoundationProjectJson(): string {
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
  const outPort = addPortAt(sheet, idA, 'right', 0.5)
  const inPort = addPortAt(sheet, idB, 'left', 0.5)
  if (outPort && inPort) linkPorts(sheet, outPort, inPort, 'sig_gate30')
  const strokes = parseProject(readFileSync(UA1B4_FIXTURE, 'utf8')).documents[0]?.strokes ?? []
  sheet.strokes = strokes.map((stroke) => ({ ...stroke }))
  return serializeProject(project)
}

function functionalConnectivitySnapshot(doc: ReturnType<typeof emptyDocument>): string {
  return JSON.stringify({
    blocks: doc.blocks.map((b) => ({
      id: b.id,
      name: b.name,
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
      symbolId: b.symbolId,
      componentId: b.componentId,
    })),
    ports: doc.ports.map((p) => ({
      id: p.id,
      blockId: p.blockId,
      name: p.name,
      side: p.side,
      t: p.t,
      placed: p.placed,
      x: p.x,
      y: p.y,
    })),
    wires: doc.wires?.map((w) => ({
      id: w.id,
      start: w.start,
      end: w.end,
    })),
    segments: doc.segments.map((s) => ({
      id: s.id,
      netId: s.netId,
      start: s.start,
      end: s.end,
      points: s.points.map((p) => ({ x: p.x, y: p.y })),
    })),
    nets: doc.nets,
    groups: doc.groups,
  })
}

const NUDGE_STEP = 20

type GateMode = '29' | '30' | 'all'

function gateMode(): GateMode {
  const raw = process.env.UA1E1_GATE?.trim() ?? 'all'
  if (raw === '29' || raw === '30') return raw
  return 'all'
}

function gateLabel(): string {
  const mode = gateMode()
  if (mode === '29') return 'Gate 29'
  if (mode === '30') return 'Gate 30'
  return 'Gates 29–30'
}

/** Bench sheet tabs sit above the stage; align world centers of artwork into the stage client rect. */
async function ensureArtworkHitsOnStage(page: import('playwright').Page): Promise<void> {
  const adjusted = await page.evaluate(() => {
    const driver = window.__C2E_DRIVER__!
    const stageEl = document.querySelector('.stage')
    if (!stageEl) return false
    const stageRect = stageEl.getBoundingClientRect()
    const doc = driver.getDoc()
    let wx = 0
    let wy = 0
    let count = 0
    for (const art of [doc.graphicPaths[0], doc.strokes[0]]) {
      if (!art || art.points.length === 0) continue
      let minX = art.points[0]!.x
      let maxX = minX
      let minY = art.points[0]!.y
      let maxY = minY
      for (const p of art.points) {
        minX = Math.min(minX, p.x)
        maxX = Math.max(maxX, p.x)
        minY = Math.min(minY, p.y)
        maxY = Math.max(maxY, p.y)
      }
      wx += (minX + maxX) / 2
      wy += (minY + maxY) / 2
      count += 1
    }
    if (count === 0) return false
    wx /= count
    wy /= count
    const client = driver.worldToClient(wx, wy)
    if (!client) return false
    const margin = 36
    const inside =
      client.y >= stageRect.top + margin &&
      client.y <= stageRect.bottom - margin &&
      client.x >= stageRect.left + margin &&
      client.x <= stageRect.right - margin
    if (inside) return false
    const vp = driver.getViewport()
    const targetClientY = stageRect.top + stageRect.height * 0.35
    const targetClientX = stageRect.left + stageRect.width * 0.35
    driver.setViewport({
      ...vp,
      y: vp.y + (targetClientY - client.y) / vp.zoom,
      x: vp.x + (targetClientX - client.x) / vp.zoom,
    })
    return true
  })
  if (adjusted) await settle(page, 2)
}

/** Pan until path hit[p] maps to a client point on the stage that reaches the path body (not sheet chrome). */
async function ensureGraphicPathBodyAimable(page: import('playwright').Page, index: number): Promise<void> {
  for (let step = 0; step < 8; step += 1) {
    const ready = await page.evaluate((i) => {
      const driver = window.__C2E_DRIVER__!
      const stageEl = document.querySelector('.stage')
      const stageRect = stageEl?.getBoundingClientRect()
      const hits = [...document.querySelectorAll('polyline.graphic-path-hit, polygon.graphic-path-hit')]
      const el = hits[i]
      if (!el || !stageRect || !el.getBBox || !el.getScreenCTM) return false
      const box = el.getBBox()
      const ctm = el.getScreenCTM()!
      const fractions = [0.25, 0.5, 0.75]
      for (let fi = 0; fi < fractions.length; fi += 1) {
        const pt = new DOMPoint(box.x + box.width * fractions[fi]!, box.y + box.height / 2).matrixTransform(ctm)
        if (pt.y < stageRect.top + 12 || pt.y > stageRect.bottom - 12) continue
        if (pt.x < stageRect.left + 8 || pt.x > stageRect.right - 8) continue
        const top = document.elementFromPoint(pt.x, pt.y)
        if (top === el || (top instanceof Node && el.contains(top))) return true
      }
      const vp = driver.getViewport()
      driver.setViewport({ ...vp, y: vp.y + 36 / vp.zoom })
      return false
    }, index)
    await settle(page, 2)
    if (ready) return
  }
  throw new Error(`graphic-path-hit[${index}] not aimable on stage (viewport/chrome collision)`)
}

async function worldClick(page: import('playwright').Page, wx: number, wy: number): Promise<void> {
  const c = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x, y), [wx, wy])
  if (!c) throw new Error('worldToClient failed')
  await page.mouse.click(c.x, c.y)
}

async function shiftWorldClick(page: import('playwright').Page, wx: number, wy: number): Promise<void> {
  await page.keyboard.down('Shift')
  try {
    await worldClick(page, wx, wy)
  } finally {
    await page.keyboard.up('Shift')
  }
  await settle(page, 2)
}

async function assertEffectivePathBodyTarget(
  page: import('playwright').Page,
  clientX: number,
  clientY: number,
): Promise<boolean> {
  return page.evaluate(
    ([x, y]) => {
      const el = document.elementFromPoint(x, y)
      if (!el) return false
      if (el.classList.contains('graphic-resize-hit') || el.getAttribute('data-resize')) return false
      if (el.classList.contains('graphic-vertex-hit')) return false
      return el.classList.contains('graphic-path-hit')
    },
    [clientX, clientY],
  )
}

async function graphicPathHitCenter(
  page: import('playwright').Page,
  index: number,
): Promise<{ x: number; y: number }> {
  const center = await page.evaluate((i) => {
    const hits = [...document.querySelectorAll('polyline.graphic-path-hit, polygon.graphic-path-hit')]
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

async function clientPointOnPathBodyHit(
  page: import('playwright').Page,
  hitIndex: number,
): Promise<{ x: number; y: number }> {
  const hitLoc = page.locator('.graphic-path-hit').nth(hitIndex)
  const box = await hitLoc.boundingBox()
  if (!box) throw new Error(`graphic-path-hit[${hitIndex}] bbox missing`)
  const cy = box.y + box.height / 2
  const xFractions = [0.22, 0.35, 0.5, 0.65, 0.78]
  for (const t of xFractions) {
    const cx = box.x + box.width * t
    if (await assertEffectivePathBodyTarget(page, cx, cy)) return { x: cx, y: cy }
  }
  for (const t of [0.3, 0.7]) {
    for (const dy of [3, -3, 6, -6, 10, -10]) {
      const cx = box.x + box.width * t
      const cy2 = cy + dy
      if (await assertEffectivePathBodyTarget(page, cx, cy2)) return { x: cx, y: cy2 }
    }
  }
  return graphicPathHitCenter(page, hitIndex)
}

async function clickGraphicPathIndex(
  page: import('playwright').Page,
  index: number,
  options?: { shift?: boolean },
): Promise<void> {
  const pathExists = await page.evaluate((i) => window.__C2E_DRIVER__!.getDoc().graphicPaths[i] != null, index)
  if (!pathExists) throw new Error(`graphic path ${index} missing in document`)
  const { x, y } = await clientPointOnPathBodyHit(page, index)
  if (options?.shift) await page.keyboard.down('Shift')
  try {
    await page.mouse.click(x, y)
  } finally {
    if (options?.shift) await page.keyboard.up('Shift')
  }
  await settle(page, 2)
}

async function clickStrokeIndex(
  page: import('playwright').Page,
  index: number,
  options?: { shift?: boolean },
): Promise<void> {
  const id = await page.evaluate((i) => window.__C2E_DRIVER__!.getDoc().strokes[i]?.id ?? null, index)
  if (!id) throw new Error(`stroke ${index} missing`)
  const loc = page.locator(`path.ink[data-stroke-id="${id}"]`).first()
  await loc.scrollIntoViewIfNeeded()
  if (options?.shift) {
    await page.keyboard.down('Shift')
    try {
      await loc.click({ button: 'left' })
    } finally {
      await page.keyboard.up('Shift')
    }
  } else {
    await loc.click({ button: 'left' })
  }
  await settle(page, 2)
}

async function objectCenterWorld(
  page: import('playwright').Page,
  kind: 'graphicPath' | 'stroke',
  index: number,
): Promise<{ x: number; y: number; id: string }> {
  const center = await page.evaluate(
    ([k, i]) => {
      const doc = window.__C2E_DRIVER__!.getDoc()
      if (k === 'graphicPath') {
        const path = doc.graphicPaths[i]
        if (!path || path.points.length === 0) return null
        const xs = path.points.map((p) => p.x)
        const ys = path.points.map((p) => p.y)
        return {
          x: (Math.min(...xs) + Math.max(...xs)) / 2,
          y: (Math.min(...ys) + Math.max(...ys)) / 2,
          id: path.id,
        }
      }
      const stroke = doc.strokes[i]
      if (!stroke || stroke.points.length === 0) return null
      const xs = stroke.points.map((p) => p.x)
      const ys = stroke.points.map((p) => p.y)
      return {
        x: (Math.min(...xs) + Math.max(...xs)) / 2,
        y: (Math.min(...ys) + Math.max(...ys)) / 2,
        id: stroke.id,
      }
    },
    [kind, index] as const,
  )
  if (!center) throw new Error(`${kind} ${index} center missing`)
  return center
}

async function canonicalSetSignature(page: import('playwright').Page): Promise<string> {
  return page.evaluate(() => {
    const refs = window.__C2E_DRIVER__!.getCanonicalSelectionRefs()
    return refs.map((r) => `${r.kind}:${r.id}`).sort().join(',')
  })
}

async function clickBlock(page: import('playwright').Page, index: number): Promise<void> {
  const blockId = await blockIdAt(page, index)
  await page.evaluate((id) => window.__C2E_DRIVER__!.setSelectedBlockIds([id]), blockId)
  await settle(page, 2)
  const selected = await page.evaluate((id) => {
    const refs = window.__C2E_DRIVER__!.getCanonicalSelectionRefs()
    return refs.length === 1 && refs[0]?.kind === 'block' && refs[0].id === id
  }, blockId)
  if (!selected) {
    const debug = await page.evaluate((id) => ({
      expected: id,
      refs: window.__C2E_DRIVER__!.getCanonicalSelectionRefs(),
      count: window.__C2E_DRIVER__!.selectedBlockCount(),
    }), blockId)
    throw new Error(`clickBlock(${index}) did not select ${blockId}: ${JSON.stringify(debug)}`)
  }
  await page.evaluate(() => document.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true }))
}

async function shiftClickBlock(page: import('playwright').Page, index: number): Promise<void> {
  const blockId = await blockIdAt(page, index)
  const loc = page.locator(`.vue-flow__node[data-id="${blockId}"]`).first()
  await loc.click({ modifiers: ['Shift'], force: true })
  await settle(page, 2)
}

async function waitForCanonicalIncludesKind(
  page: import('playwright').Page,
  kind: 'block' | 'graphicPath' | 'stroke',
  timeoutMs = 2000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const ok = await page.evaluate((k) => {
      return window.__C2E_DRIVER__!.getCanonicalSelectionRefs().some((r) => r.kind === k)
    }, kind)
    if (ok) return
    await settle(page, 25)
  }
  const debug = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  throw new Error(`waitForCanonicalIncludesKind(${kind}) timeout: ${JSON.stringify(debug)}`)
}

async function waitForMixedTripleCanonical(page: import('playwright').Page, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const ok = await page.evaluate(() => {
      const refs = window.__C2E_DRIVER__!.getCanonicalSelectionRefs()
      const kinds = new Set(refs.map((r) => r.kind))
      return refs.length >= 3 && kinds.has('block') && kinds.has('graphicPath') && kinds.has('stroke')
    })
    if (ok) return
    await settle(page, 25)
  }
  const debug = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  throw new Error(`waitForMixedTripleCanonical timeout: ${JSON.stringify(debug)}`)
}

/** One user click sequence; polls canonical after each step (no click retries). */
async function ensureMixedSelectionTriple(page: import('playwright').Page): Promise<void> {
  await ensureGraphicPathBodyAimable(page, 0)
  await clickBlock(page, 0)
  await waitForCanonicalIncludesKind(page, 'block')
  await clickGraphicPathIndex(page, 0, { shift: true })
  await waitForCanonicalIncludesKind(page, 'graphicPath')
  await clickStrokeIndex(page, 0, { shift: true })
  await waitForMixedTripleCanonical(page)
}

type KindStep = 'block' | 'graphicPath' | 'stroke'

async function clickKindStep(
  page: import('playwright').Page,
  kind: KindStep,
  options: { shift: boolean },
): Promise<void> {
  if (kind === 'block') {
    if (options.shift) await shiftClickBlock(page, 0)
    else await clickBlock(page, 0)
    return
  }
  if (kind === 'graphicPath') await clickGraphicPathIndex(page, 0, { shift: options.shift })
  else await clickStrokeIndex(page, 0, { shift: options.shift })
}

async function snapshotDocAndHistory(page: import('playwright').Page): Promise<string> {
  return page.evaluate(() =>
    JSON.stringify({
      blocks: window.__C2E_DRIVER__!.getDoc().blocks.map((b) => ({ id: b.id, x: b.x, y: b.y })),
      past: window.__C2E_DRIVER__!.history().past,
    }),
  )
}

async function tryBlockDragOnMixed(page: import('playwright').Page, blockIndex: number): Promise<void> {
  const center = await page.evaluate((i) => window.__C2E_DRIVER__!.nodeDragCenter(i), blockIndex)
  if (!center) throw new Error('nodeDragCenter for drag')
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 36, center.y + 8, { steps: 4 })
  await page.mouse.up()
  await settle(page, 2)
}

async function tryPathDragOnMixed(page: import('playwright').Page): Promise<void> {
  const id = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths[0]?.id ?? null)
  if (!id) throw new Error('path missing for drag')
  const loc = page.locator(`[data-graphic-path-id="${id}"]`).first()
  const box = await loc.boundingBox()
  if (!box) throw new Error('path bbox')
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 30, cy, { steps: 4 })
  await page.mouse.up()
  await settle(page, 2)
}

/** Sub-threshold Shift+drag — must not commit move/duplicate (UA1e.1e P4 gesture arbitration). */
async function tryShiftDragBlockOnMixed(page: import('playwright').Page, blockIndex: number): Promise<void> {
  const center = await page.evaluate((i) => window.__C2E_DRIVER__!.nodeDragCenter(i), blockIndex)
  if (!center) throw new Error('nodeDragCenter for shift drag')
  await page.keyboard.down('Shift')
  try {
    await page.mouse.move(center.x, center.y)
    await page.mouse.down()
    await page.mouse.move(center.x + 2, center.y + 1, { steps: 2 })
    await page.mouse.up()
    await settle(page, 2)
  } finally {
    await page.keyboard.up('Shift')
  }
}

async function clickFirstPort(page: import('playwright').Page): Promise<string> {
  const pick = await page.evaluate(() => {
    const doc = window.__C2E_DRIVER__!.getDoc()
    const port = doc.ports[0]
    return port ? { blockId: port.blockId, portId: port.id } : null
  })
  if (!pick) throw new Error('port missing in wired fixture')
  const { portId } = pick
  const client = await page.evaluate((pid) => {
    const driver = window.__C2E_DRIVER__!
    const snap = driver.portSnapshot(pid)
    if (!snap?.world) return driver.portCenter(pid)
    return driver.worldToClient(snap.world.x, snap.world.y)
  }, portId)
  if (!client) throw new Error(`port aim failed for ${portId}`)
  await page.mouse.click(client.x, client.y)
  await settle(page, 2)
  return portId
}

async function clickFirstWireSpan(page: import('playwright').Page): Promise<string> {
  const segmentId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().segments[0]?.id ?? null)
  if (!segmentId) throw new Error('segment missing for G30-15')
  const mid = await page.evaluate((segId) => {
    const seg = window.__C2E_DRIVER__!.getDoc().segments.find((s) => s.id === segId)
    if (!seg || seg.points.length < 2) return null
    const a = seg.points[0]!
    const b = seg.points[Math.floor(seg.points.length / 2)]!
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }, segmentId)
  if (!mid) throw new Error('segment midpoint missing')
  const client = await page.evaluate(([x, y]) => window.__C2E_DRIVER__!.worldToClient(x, y), [mid.x, mid.y])
  if (!client) throw new Error('worldToClient segment')
  await page.mouse.move(client.x, client.y)
  await page.mouse.down()
  await settle(page, 1)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await settle(page, 2)
  return segmentId
}

async function tryStrokeDragOnMixed(page: import('playwright').Page): Promise<void> {
  const id = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes[0]?.id ?? null)
  if (!id) throw new Error('stroke missing for drag')
  const loc = page.locator(`path.ink[data-stroke-id="${id}"]`).first()
  const box = await loc.boundingBox()
  if (!box) throw new Error('stroke bbox')
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 28, cy + 6, { steps: 4 })
  await page.mouse.up()
  await settle(page, 2)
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

async function runGate30MixedSelectionTests(page: import('playwright').Page, issues: string[]): Promise<void> {
  await ensureArtworkHitsOnStage(page)
  try {
    await ensureGraphicPathBodyAimable(page, 0)
  } catch (error) {
    issues.push(`G30 viewport/path aim: ${error instanceof Error ? error.message : String(error)}`)
  }
  await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
  await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(false))
  await settle(page, 2)

  const path0 = await objectCenterWorld(page, 'graphicPath', 0)
  const stroke0 = await objectCenterWorld(page, 'stroke', 0)

  // G30-1 / C1: block → shift path → shift stroke
  try {
    await ensureMixedSelectionTriple(page)
  } catch (error) {
    issues.push(`G30-1 mixed setup failed: ${error instanceof Error ? error.message : String(error)}`)
  }
  let refs = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refs.length < 3) issues.push(`G30-1 expected at least 3 refs, got ${refs.length}`)
  const kinds = new Set(refs.map((r) => r.kind))
  if (!kinds.has('block') || !kinds.has('graphicPath') || !kinds.has('stroke')) {
    issues.push('G30-1 missing kind in mixed selection')
  }

  // G30-3 toggle stroke out
  await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(false))
  await clickStrokeIndex(page, 0, { shift: true })
  refs = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refs.some((r) => r.kind === 'stroke' && r.id === stroke0.id)) {
    issues.push('G30-3 stroke should toggle out of mixed selection')
  }

  // G30-4 normal click replaces mixed with block-only
  await clickGraphicPathIndex(page, 0, { shift: true })
  await clickBlock(page, 0)
  refs = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refs.length !== 1 || refs[0]?.kind !== 'block') issues.push('G30-4 normal click must replace mixed selection')

  const resetJson = wiredFoundationProjectJson()
  await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), resetJson)
  await ensureArtworkHitsOnStage(page)
  await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(false))
  await settle(page, 2)

  const docBefore = await page.evaluate(() =>
    JSON.stringify({
      blocks: window.__C2E_DRIVER__!.getDoc().blocks.map((b) => ({ id: b.id, x: b.x, y: b.y })),
      past: window.__C2E_DRIVER__!.history().past,
    }),
  )
  const connBefore = await readConnectivityDigest(page)
  const topoBefore = await readConnectivityTopology(page)
  const wireGeoBefore = await readWiredGeometry(page)

  await clickBlock(page, 0)
  await clickGraphicPathIndex(page, 0, { shift: true })
  await clickStrokeIndex(page, 0, { shift: true })
  refs = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refs.length < 3) issues.push('mixed setup for C2 failed')
  if (!selectionSupportsOperation(refs, 'nudge')) issues.push('G30-C2 mixed selection must support nudge (UA1e.1e)')

  const pastC2 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  const positionsBefore = await page.evaluate(() =>
    window.__C2E_DRIVER__!.getDoc().blocks.map((b) => ({ id: b.id, x: b.x, y: b.y })),
  )
  await nudgeKey(page, 'ArrowRight')
  const docAfterNudge = await page.evaluate(() =>
    JSON.stringify({
      blocks: window.__C2E_DRIVER__!.getDoc().blocks.map((b) => ({ id: b.id, x: b.x, y: b.y })),
      past: window.__C2E_DRIVER__!.history().past,
    }),
  )
  const parsedAfter = JSON.parse(docAfterNudge) as { past: number; blocks: { id: string; x: number; y: number }[] }
  if (docBefore === docAfterNudge) issues.push('G30-C2 mixed nudge must mutate document positions')
  if (parsedAfter.past !== pastC2 + 1) {
    issues.push(`G30-C2 mixed nudge must add one history step (${pastC2} -> ${parsedAfter.past})`)
  }
  const topoAfterNudge = await readConnectivityTopology(page)
  if (topoBefore !== topoAfterNudge) issues.push('G30-C2 mixed nudge must preserve wire topology')
  const wireGeoAfterNudge = await readWiredGeometry(page)
  if (wireGeoBefore === wireGeoAfterNudge) {
    issues.push('G30-C2 mixed nudge must update wired segment/port geometry')
  }
  const movedBlock = parsedAfter.blocks.find((b) => {
    const before = positionsBefore.find((p) => p.id === b.id)
    return before && Math.abs(b.x - before.x) >= NUDGE_STEP - 0.5
  })
  if (!movedBlock) issues.push('G30-C2 mixed nudge must move at least one block by nudge step')

  await page.evaluate(() => window.__C2E_DRIVER__!.undo())
  await settle(page, 3)
  const docAfterUndoNudge = await page.evaluate(() =>
    JSON.stringify({
      blocks: window.__C2E_DRIVER__!.getDoc().blocks.map((b) => ({ id: b.id, x: b.x, y: b.y })),
      past: window.__C2E_DRIVER__!.history().past,
    }),
  )
  if (docAfterUndoNudge !== docBefore) issues.push('G30-C2 undo after mixed nudge must restore document')
  const wireGeoAfterUndo = await readWiredGeometry(page)
  if (wireGeoAfterUndo !== wireGeoBefore) issues.push('G30-C2 undo must restore full wired geometry')

  await ensureMixedSelectionTriple(page)
  await editorDelete(page)
  const pastAfterDelete = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterDelete !== pastC2 + 1) issues.push('G30-C2 mixed delete must add one history step (UA1e.1d)')
  await page.evaluate(() => window.__C2E_DRIVER__!.undo())
  await settle(page, 3)
  const connAfterUndo = await readConnectivityDigest(page)
  if (connBefore !== connAfterUndo) issues.push('G30-C2 undo after mixed delete must restore connectivity')

  let mirror = await page.evaluate(() => window.__C2E_DRIVER__!.legacySelectionMirrorsCanonical())
  if (!mirror.ok) issues.push(`G30-C1d mirror: ${mirror.message}`)

  const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await clickStrokeIndex(page, 0, { shift: true })
  const past1 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (past1 !== past0) issues.push('G30-9 selection change must not alter history')

  // G30-C4a appearance gesture → shift add kind
  await clickBlock(page, 0)
  await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
  await settle(page, 2)
  const fillBefore = await page.evaluate(() => {
    const b = window.__C2E_DRIVER__!.getDoc().blocks[0]!
    return b.style?.fillOpacity ?? 1
  })
  await dragSliderToPercent(page, 'block-fill-opacity', 40)
  await clickGraphicPathIndex(page, 0, { shift: true })
  await settle(page, 2)
  const fillAfter = await page.evaluate(() => {
    const b = window.__C2E_DRIVER__!.getDoc().blocks[0]!
    return b.style?.fillOpacity ?? 1
  })
  if (Math.abs(fillAfter - fillBefore) > 0.06) {
    issues.push('G30-C4a baseline fill opacity must restore after mixed selection during gesture')
  }
  const gesturing = await page.evaluate(() => window.__C2E_DRIVER__!.history().gesturing)
  if (gesturing) issues.push('G30-C4a gesture must be closed after mixed shift-click')

  // G30-C1a: six permutations → identical canonical set
  const sequences: KindStep[][] = [
    ['block', 'graphicPath', 'stroke'],
    ['block', 'stroke', 'graphicPath'],
    ['graphicPath', 'block', 'stroke'],
    ['graphicPath', 'stroke', 'block'],
    ['stroke', 'block', 'graphicPath'],
    ['stroke', 'graphicPath', 'block'],
  ]
  const expectedSig = await (async () => {
    await clickKindStep(page, 'block', { shift: false })
    await clickKindStep(page, 'graphicPath', { shift: true })
    await clickKindStep(page, 'stroke', { shift: true })
    return canonicalSetSignature(page)
  })()
  for (const seq of sequences) {
    await clickKindStep(page, seq[0]!, { shift: false })
    await clickKindStep(page, seq[1]!, { shift: true })
    await clickKindStep(page, seq[2]!, { shift: true })
    const sig = await canonicalSetSignature(page)
    if (sig !== expectedSig) issues.push(`G30-C1a permutation ${seq.join('→')} sig ${sig} !== ${expectedSig}`)
  }

  // G30-C1b: toggle block and path out
  await clickKindStep(page, 'block', { shift: false })
  await clickKindStep(page, 'graphicPath', { shift: true })
  await clickKindStep(page, 'stroke', { shift: true })
  await shiftClickBlock(page, 0)
  let refsAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refsAfter.some((r) => r.kind === 'block')) issues.push('G30-C1b toggle block out')
  await clickGraphicPathIndex(page, 0, { shift: true })
  refsAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refsAfter.some((r) => r.kind === 'graphicPath')) issues.push('G30-C1b toggle path out')

  // G30-C1c mixed → homogeneous → empty
  await clickKindStep(page, 'block', { shift: false })
  await clickGraphicPathIndex(page, 0, { shift: true })
  await clickBlock(page, 0)
  refsAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refsAfter.length !== 1 || refsAfter[0]?.kind !== 'block') issues.push('G30-C1c homogeneous block')
  const stage = page.locator('.stage')
  const stageBox = await stage.boundingBox()
  if (stageBox) {
    await stage.click({ position: { x: stageBox.width * 0.07, y: stageBox.height * 0.07 }, force: true })
    await settle(page, 2)
    const empty = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
    if (empty.length !== 0) issues.push('G30-C1c empty after canvas click')
  }

  // G30-C1e / duplicate refs guard
  const dupKeys = await page.evaluate(() => {
    const refs = window.__C2E_DRIVER__!.getCanonicalSelectionRefs()
    const keys = refs.map((r) => `${r.kind}:${r.id}`)
    return keys.length === new Set(keys).size
  })
  if (!dupKeys) issues.push('G30-10 / G30-C1d duplicate ObjectRef keys')

  // Mixed ops: setup
  await clickBlock(page, 0)
  await clickGraphicPathIndex(page, 0, { shift: true })
  await clickStrokeIndex(page, 0, { shift: true })
  const beforeOps = await snapshotDocAndHistory(page)
  const handleCount = await page.evaluate(
    () => document.querySelectorAll('[data-graphic-path-resize-hit], [data-stroke-resize-hit]').length,
  )
  if (handleCount > 0) issues.push('G30-C2f resize handles must be inactive for mixed selection')

  const mixedRefsForMove = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (!selectionSupportsOperation(mixedRefsForMove, 'move')) {
    issues.push('G30-C2 mixed selection must support move (UA1e.1e P2)')
  }
  const topoBeforeMixedDrags = await readConnectivityTopology(page)
  let pastMixedOps = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  let docSnapMixedOps = await snapshotDocAndHistory(page)

  await tryBlockDragOnMixed(page, 0)
  if ((await snapshotDocAndHistory(page)) === docSnapMixedOps) {
    issues.push('G30-C2c block drag on mixed must mutate document positions')
  }
  let pastAfterMixed = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterMixed !== pastMixedOps + 1) {
    issues.push(`G30-C2c block drag must add one history step (${pastMixedOps} -> ${pastAfterMixed})`)
  }
  if ((await readConnectivityTopology(page)) !== topoBeforeMixedDrags) {
    issues.push('G30-C2c block drag on mixed must preserve wire topology')
  }
  pastMixedOps = pastAfterMixed
  docSnapMixedOps = await snapshotDocAndHistory(page)

  await ensureMixedSelectionTriple(page)
  await tryPathDragOnMixed(page)
  if ((await snapshotDocAndHistory(page)) === docSnapMixedOps) {
    issues.push('G30-C2d path drag on mixed must mutate document positions')
  }
  pastAfterMixed = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterMixed !== pastMixedOps + 1) {
    issues.push(`G30-C2d path drag must add one history step (${pastMixedOps} -> ${pastAfterMixed})`)
  }
  pastMixedOps = pastAfterMixed
  docSnapMixedOps = await snapshotDocAndHistory(page)

  await ensureMixedSelectionTriple(page)
  await tryStrokeDragOnMixed(page)
  if ((await snapshotDocAndHistory(page)) === docSnapMixedOps) {
    issues.push('G30-C2e stroke drag on mixed must mutate document positions')
  }
  pastAfterMixed = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterMixed !== pastMixedOps + 1) {
    issues.push(`G30-C2e stroke drag must add one history step (${pastMixedOps} -> ${pastAfterMixed})`)
  }

  await ensureMixedSelectionTriple(page)
  await page.evaluate(() => document.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true }))
  await ensureMixedSelectionTriple(page)
  const pastBeforeDup = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await page.keyboard.press('Control+d')
  await settle(page, 2)
  const pastAfterDup = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterDup !== pastBeforeDup + 1) issues.push('G30-C2h mixed duplicate must add one history step (UA1e.1d)')
  await page.keyboard.press('Control+z')
  await settle(page, 2)

  await runGate30C2iShiftDragOnMixed(page, issues)
  await runGate30SpecializedSelectionTransitions(page, issues)
  await runGate30MixedClickPendingLifecycle(page, issues)

  // G30-2 reverse order already covered by C1a permutations

  // G30-7 / empty domain: stroke domain preserved (G30-7 partial via foundation Esc in gate 29)

  // G30-C3: Alt+click locked path in mix — lock policy smoke
  const lockedPathId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths[0]?.id ?? null)
  if (lockedPathId) {
    await page.evaluate((id) => {
      const path = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)
      if (path) path.locked = true
    }, lockedPathId)
    await clickBlock(page, 0)
    const loc = page.locator(`[data-graphic-path-id="${lockedPathId}"]`).first()
    await page.keyboard.down('Alt')
    await page.keyboard.down('Shift')
    try {
      await loc.click({ force: true })
      await settle(page, 2)
    } finally {
      await page.keyboard.up('Shift')
      await page.keyboard.up('Alt')
    }
    refsAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
    if (!refsAfter.some((r) => r.kind === 'graphicPath' && r.id === lockedPathId)) {
      issues.push('G30-C3b Alt+Shift locked path in mixed')
    }
    await page.evaluate((id) => {
      const path = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)
      if (path) path.locked = false
    }, lockedPathId)
  }

  // G30-13 homogeneous block nudge sanity (quick)
  await clickBlock(page, 0)
  const pHom = await primarySelectedBlockPosition(page)
  await nudgeKey(page, 'ArrowRight')
  const pHom2 = await primarySelectedBlockPosition(page)
  assertDelta(pHom2.x - pHom.x, NUDGE_STEP, 'G30-13 homogeneous nudge', issues)

  const resetJsonEnd = wiredFoundationProjectJson()
  await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), resetJsonEnd)
  await ensureArtworkHitsOnStage(page)
  await settle(page, 2)
  await runGate30ClipboardPreservation(page, issues)
  await runGate30C5aWiredConnectivity(page, issues)
}

async function runGate30ClipboardPreservation(
  page: import('playwright').Page,
  issues: string[],
): Promise<void> {
  await clickBlock(page, 0)
  await page.evaluate(() => document.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true }))
  await page.keyboard.press('Control+c')
  await settle(page, 2)
  const digestHomogeneous = await page.evaluate(() => window.__C2E_DRIVER__!.inMemoryClipboardDigest())
  if (!digestHomogeneous) issues.push('G30-C2g setup: homogeneous copy must populate in-memory clipboard')
  const blockCountBefore = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().blocks.length)
  await ensureMixedSelectionTriple(page)
  const beforeMixedCopy = await snapshotDocAndHistory(page)
  await page.keyboard.press('Control+c')
  await settle(page, 2)
  const digestMixed = await page.evaluate(() => window.__C2E_DRIVER__!.inMemoryClipboardDigest())
  if (!digestMixed) issues.push('G30-C2g mixed copy must populate in-memory clipboard')
  if (digestMixed === digestHomogeneous) {
    issues.push('G30-C2g mixed copy must replace prior homogeneous clipboard digest')
  }
  if ((await snapshotDocAndHistory(page)) !== beforeMixedCopy) {
    issues.push('G30-C2g mixed copy must not mutate document/history')
  }
  await ensureMixedSelectionTriple(page)
  const pastBeforePaste = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await page.keyboard.press('Control+v')
  await settle(page, 3)
  const kindsAfterPaste = await page.evaluate(() => {
    const kinds = new Set(window.__C2E_DRIVER__!.getCanonicalSelectionRefs().map((r) => r.kind))
    return kinds.size
  })
  if (kindsAfterPaste < 2) issues.push('G30-C2g paste after mixed copy must recreate heterogeneous selection')
  const pastAfterPaste = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterPaste !== pastBeforePaste + 1) issues.push('G30-C2g mixed paste must add one history step')
  void blockCountBefore
}

async function runGate30C2iShiftDragOnMixed(page: import('playwright').Page, issues: string[]): Promise<void> {
  await ensureMixedSelectionTriple(page)
  const before = await snapshotDocAndHistory(page)
  const blockCountBefore = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().blocks.length)
  await tryShiftDragBlockOnMixed(page, 0)
  if ((await snapshotDocAndHistory(page)) !== before) {
    issues.push('G30-C2i mixed Shift+drag must not mutate document/history')
  }
  const blockCountAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().blocks.length)
  if (blockCountAfter !== blockCountBefore) issues.push('G30-C2i mixed Shift+drag must not duplicate blocks')
}

async function readDocSnapshot(page: import('playwright').Page): Promise<DiagramDocument> {
  return page.evaluate(() => JSON.parse(JSON.stringify(window.__C2E_DRIVER__!.getDoc())) as DiagramDocument)
}

async function readConnectivityTopology(page: import('playwright').Page): Promise<string> {
  return connectivityTopologyDigest(await readDocSnapshot(page))
}

async function readWiredGeometry(page: import('playwright').Page): Promise<string> {
  return wiredGeometryDigest(await readDocSnapshot(page))
}

async function readStructuralConnectivity(page: import('playwright').Page): Promise<string> {
  return structuralConnectivityDigest(await readDocSnapshot(page))
}

async function readConnectivityDigest(page: import('playwright').Page): Promise<string> {
  return page.evaluate(() => {
    const doc = window.__C2E_DRIVER__!.getDoc()
    return JSON.stringify({
      blocks: doc.blocks.map((b) => ({
        id: b.id,
        name: b.name,
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        symbolId: b.symbolId,
        componentId: b.componentId,
      })),
      ports: doc.ports.map((p) => ({
        id: p.id,
        blockId: p.blockId,
        name: p.name,
        side: p.side,
        t: p.t,
        placed: p.placed,
        x: p.x,
        y: p.y,
      })),
      wires: doc.wires?.map((w) => ({ id: w.id, start: w.start, end: w.end })),
      segments: doc.segments.map((s) => ({
        id: s.id,
        netId: s.netId,
        start: s.start,
        end: s.end,
        points: s.points.map((p) => ({ x: p.x, y: p.y })),
      })),
      nets: doc.nets,
      groups: doc.groups,
    })
  })
}

async function runGate30SpecializedSelectionTransitions(
  page: import('playwright').Page,
  issues: string[],
): Promise<void> {
  const connBefore = await readConnectivityDigest(page)
  const pastBefore = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)

  await ensureMixedSelectionTriple(page)
  const refsMixed = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refsMixed.length < 2) issues.push('G30-15 mixed setup failed')

  let portId: string
  try {
    portId = await clickFirstPort(page)
  } catch (error) {
    issues.push(`G30-15 port click: ${error instanceof Error ? error.message : String(error)}`)
    return
  }
  const afterPort = await page.evaluate(() => ({
    refs: window.__C2E_DRIVER__!.getCanonicalSelectionRefs(),
    spec: window.__C2E_DRIVER__!.specializedSelection(),
    blocks: window.__C2E_DRIVER__!.selectedBlockCount(),
  }))
  if (afterPort.refs.length !== 0) issues.push('G30-15 port focus must clear canonical universal selection')
  if (afterPort.spec.port !== portId) issues.push('G30-15 expected specialized port selection')
  if (afterPort.spec.segment !== null) issues.push('G30-15 port selection must clear segment')
  if (afterPort.blocks !== 0) issues.push('G30-15 port selection must clear block legacy selection')
  const mirrorPort = await page.evaluate(() => window.__C2E_DRIVER__!.legacySelectionMirrorsCanonical())
  if (!mirrorPort.ok) issues.push(`G30-15 mirror after port: ${mirrorPort.message}`)

  await clickBlock(page, 0)
  const afterBlock = await page.evaluate(() => ({
    refs: window.__C2E_DRIVER__!.getCanonicalSelectionRefs(),
    spec: window.__C2E_DRIVER__!.specializedSelection(),
  }))
  if (afterBlock.spec.port !== null || afterBlock.spec.segment !== null) {
    issues.push('G30-15 block click must clear specialized port/segment selection')
  }
  if (afterBlock.refs.length !== 1 || afterBlock.refs[0]?.kind !== 'block') {
    issues.push('G30-15 return to universal block selection')
  }

  await ensureMixedSelectionTriple(page)
  let segmentId: string
  try {
    segmentId = await clickFirstWireSpan(page)
  } catch (error) {
    issues.push(`G30-15 segment click: ${error instanceof Error ? error.message : String(error)}`)
    return
  }
  const afterSeg = await page.evaluate(() => ({
    refs: window.__C2E_DRIVER__!.getCanonicalSelectionRefs(),
    spec: window.__C2E_DRIVER__!.specializedSelection(),
  }))
  if (afterSeg.refs.length !== 0) issues.push('G30-15 segment focus must clear canonical selection')
  if (afterSeg.spec.segment !== segmentId) issues.push('G30-15 expected specialized segment selection')
  if (afterSeg.spec.port !== null) issues.push('G30-15 segment selection must clear port')

  const connAfter = await readConnectivityDigest(page)
  if (connBefore !== connAfter) issues.push('G30-15 specialized selection transitions must not change connectivity')
  const pastAfter = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfter > pastBefore + 2) {
    issues.push('G30-15 specialized selection must not cause excessive history growth')
  }
}

async function assertC5aUnchanged(
  page: import('playwright').Page,
  issues: string[],
  fingerprintBefore: string,
  pastBefore: number,
  step: string,
): Promise<boolean> {
  const fingerprintAfter = await readConnectivityDigest(page)
  const pastAfter = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (fingerprintBefore !== fingerprintAfter) {
    const detail = await page.evaluate(() => ({
      blockCount: window.__C2E_DRIVER__!.getDoc().blocks.length,
      refs: window.__C2E_DRIVER__!.getCanonicalSelectionRefs(),
    }))
    issues.push(`G30-C5a connectivity changed after ${step}: ${JSON.stringify(detail)}`)
    return false
  }
  if (pastAfter !== pastBefore) {
    issues.push(`G30-C5a history changed after ${step} (${pastBefore} -> ${pastAfter})`)
    return false
  }
  return true
}

async function runGate30C5aWiredConnectivity(page: import('playwright').Page, issues: string[]): Promise<void> {
  const wireCount = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().segments.length)
  if (wireCount < 1) {
    issues.push('G30-C5a fixture must include wired segments')
    return
  }
  const fingerprintBefore = await readConnectivityDigest(page)
  const topoBefore = await readConnectivityTopology(page)
  const pastBefore = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)

  try {
    await ensureMixedSelectionTriple(page)
  } catch (error) {
    issues.push(`G30-C5a mixed selection with wired block setup failed: ${error instanceof Error ? error.message : String(error)}`)
    return
  }

  const mixedBlockId = await page.evaluate(() => {
    const ref = window.__C2E_DRIVER__!.getCanonicalSelectionRefs().find((r) => r.kind === 'block')
    return ref?.id ?? null
  })
  if (!mixedBlockId) {
    issues.push('G30-C5a mixed selection needs a block')
    return
  }
  const blockBefore = await blockPositionById(page, mixedBlockId)
  const wireGeoBefore = await readWiredGeometry(page)
  await nudgeKey(page, 'ArrowRight')
  const pastAfterNudge = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterNudge !== pastBefore + 1) {
    issues.push(`G30-C5a mixed nudge must add one history step (${pastBefore} -> ${pastAfterNudge})`)
  }
  const topoAfterNudge = await readConnectivityTopology(page)
  if (topoBefore !== topoAfterNudge) issues.push('G30-C5a mixed nudge must preserve wire topology')
  const blockAfter = await blockPositionById(page, mixedBlockId)
  assertDelta(blockAfter.x - blockBefore.x, NUDGE_STEP, 'G30-C5a wired block mixed nudge', issues)
  const wireGeoAfterNudge = await readWiredGeometry(page)
  if (wireGeoBefore === wireGeoAfterNudge) {
    issues.push('G30-C5a mixed nudge must update wired geometry')
  }
  await page.evaluate(() => window.__C2E_DRIVER__!.undo())
  await settle(page, 3)
  const wireGeoAfterUndo = await readWiredGeometry(page)
  if (wireGeoAfterUndo !== wireGeoBefore) issues.push('G30-C5a undo must restore wired geometry')
  await ensureMixedSelectionTriple(page)
  await editorDelete(page)
  const pastAfterDelete = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterDelete !== pastBefore + 1) {
    issues.push(`G30-C5a mixed delete must commit one history step (${pastBefore} -> ${pastAfterDelete})`)
  }
  await page.evaluate(() => window.__C2E_DRIVER__!.undo())
  await settle(page, 3)
  await ensureMixedSelectionTriple(page)
  const pastBeforeMixedBlockDrag = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  const wireGeoBeforeMixedBlockDrag = await readWiredGeometry(page)
  const topoBeforeMixedBlockDrag = await readConnectivityTopology(page)
  await tryBlockDragOnMixed(page, 0)
  const pastAfterMixedBlockDrag = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterMixedBlockDrag !== pastBeforeMixedBlockDrag + 1) {
    issues.push(
      `G30-C5a mixed block drag must add one history step (${pastBeforeMixedBlockDrag} -> ${pastAfterMixedBlockDrag})`,
    )
  }
  if ((await readConnectivityTopology(page)) !== topoBeforeMixedBlockDrag) {
    issues.push('G30-C5a mixed block drag must preserve wire topology')
  }
  const wireGeoAfterMixedBlockDrag = await readWiredGeometry(page)
  if (wireGeoBeforeMixedBlockDrag === wireGeoAfterMixedBlockDrag) {
    issues.push('G30-C5a mixed block drag must update wired geometry')
  }
  await page.evaluate(() => window.__C2E_DRIVER__!.undo())
  await settle(page, 3)
  const wireGeoAfterUndoMixedBlockDrag = await readWiredGeometry(page)
  if (wireGeoAfterUndoMixedBlockDrag !== wireGeoBeforeMixedBlockDrag) {
    issues.push('G30-C5a undo after mixed block drag must restore wired geometry')
  }
  await ensureMixedSelectionTriple(page)
  await page.evaluate(() => document.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true }))
  await page.keyboard.press('Control+c')
  if (!(await assertC5aUnchanged(page, issues, fingerprintBefore, pastBefore, 'mixed copy'))) return
  await ensureMixedSelectionTriple(page)
  const pastBeforeDup = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await page.keyboard.press('Control+d')
  await settle(page, 2)
  const pastAfterDup = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastAfterDup !== pastBeforeDup + 1) {
    issues.push(`G30-C5a mixed duplicate must add one history step (${pastBeforeDup} -> ${pastAfterDup})`)
  }
}

async function runGate30MixedClickPendingLifecycle(
  page: import('playwright').Page,
  issues: string[],
): Promise<void> {
  await ensureMixedSelectionTriple(page)
  const sigBefore = await canonicalSetSignature(page)
  const pathId = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths[0]?.id ?? null)
  if (!pathId) throw new Error('path for pending lifecycle')
  const loc = page.locator(`[data-graphic-path-id="${pathId}"]`).first()
  const box = await loc.boundingBox()
  if (!box) throw new Error('path bbox pending')
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 24, cy, { steps: 4 })
  await page.mouse.up()
  await settle(page, 2)
  const sigAfterDrag = await canonicalSetSignature(page)
  if (sigAfterDrag !== sigBefore) issues.push('G30 mixed path drag must not replace mixed selection')

  await ensureMixedSelectionTriple(page)
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await settle(page, 1)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await settle(page, 2)
  const sigAfterEsc = await canonicalSetSignature(page)
  if (sigAfterEsc !== sigBefore) issues.push('G30 Esc during mixed path press must not apply replace')

  await clickGraphicPathIndex(page, 0, { shift: false })
  await settle(page, 2)
  const refsReplace = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refsReplace.length !== 1 || refsReplace[0]?.kind !== 'graphicPath') {
    issues.push('G30 normal click replace from prior mixed context')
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

  const mixedOps: ObjectRef[] = [
    { kind: 'block', id: 'b' },
    { kind: 'graphicPath', id: 'p' },
  ]
  if (!isMixedKindSelection(mixedOps)) issues.push('mixed kind detect')
  for (const op of ['copy', 'duplicate', 'delete', 'lock'] as const) {
    if (!selectionSupportsOperation(mixedOps, op)) issues.push(`mixed ${op} must be supported (UA1e.1d)`)
  }
  if (!selectionSupportsOperation(mixedOps, 'nudge')) issues.push('mixed nudge must be supported (UA1e.1e P1)')
  if (!selectionSupportsOperation(mixedOps, 'move')) issues.push('mixed move must be supported (UA1e.1e P2)')
  for (const op of ['appearance', 'resize'] as const) {
    if (selectionSupportsOperation(mixedOps, op)) issues.push(`mixed ${op} must remain blocked until authorized slice`)
  }
}

async function runBrowserGate29Foundation(page: import('playwright').Page, issues: string[]): Promise<void> {
  const pathIds = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().graphicPaths.map((p) => p.id))
  if (pathIds.length < 2) issues.push('Gate29: fixture paths missing')

  await page.evaluate((ids) => window.__C2E_DRIVER__!.selectGraphicPathIds([ids[0]!]), pathIds)
  let mirror = await page.evaluate(() => window.__C2E_DRIVER__!.legacySelectionMirrorsCanonical())
  if (!mirror.ok) issues.push(`Gate29 path select mirror: ${mirror.message}`)
  const refsPath = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refsPath.length !== 1 || refsPath[0]!.kind !== 'graphicPath') issues.push('Gate29 canonical path select')

  const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  await page.evaluate((ids) => window.__C2E_DRIVER__!.selectGraphicPathIds([ids[0]!, ids[1]!]), pathIds)
  const past1 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (past1 !== past0) issues.push('Gate29: selection change must not create document history')

  await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
  mirror = await page.evaluate(() => window.__C2E_DRIVER__!.legacySelectionMirrorsCanonical())
  if (!mirror.ok) issues.push(`Gate29 block select mirror: ${mirror.message}`)
  const refsBlock = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refsBlock.length !== 1 || refsBlock[0]!.kind !== 'block') issues.push('Gate29 canonical block select homogenous')

  const strokeIds = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes.map((s) => s.id))
  if (strokeIds.length >= 1) {
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectStrokeIds([id!]), strokeIds[0])
    const refsStroke = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
    if (refsStroke.length !== 1 || refsStroke[0]!.kind !== 'stroke') issues.push('Gate29 canonical stroke select')
  }

  await page.evaluate((ids) => window.__C2E_DRIVER__!.selectGraphicPathIds([ids[0]!]), pathIds)
  await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
  const refsNoMix = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refsNoMix.some((r) => r.kind === 'graphicPath')) {
    issues.push('Gate29: homogenous block select must not leave graphicPath refs')
  }

  const mutation = await page.evaluate(() => window.__C2E_DRIVER__!.selectionMutationProbe())
  if (!mutation.assignmentUpdatesCanonical) issues.push('Gate29 block assign must update canonical')
  if (!mutation.inPlaceBlockSetAddIgnored) issues.push('Gate29 in-place Set.add must not mutate canonical')
  if (!mutation.strokeAssignMergeUpdatesCanonical) issues.push('Gate29 stroke assign must update canonical')

  const strokeIds2 = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes.map((s) => s.id))
  if (strokeIds2.length >= 1) {
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectStrokeIds([id!]), strokeIds2[0])
    const domainBefore = await page.evaluate(() => window.__C2E_DRIVER__!.interactionSelectionDomain())
    if (domainBefore !== 'strokes') issues.push(`Gate29 expected strokes domain before empty click, got ${domainBefore}`)
    const stage = page.locator('.stage')
    const stageBox = await stage.boundingBox()
    if (!stageBox) issues.push('Gate29 stage box missing')
    else {
      await stage.click({ position: { x: stageBox.width * 0.08, y: stageBox.height * 0.08 }, force: true })
      await settle(page, 2)
      const refsEmpty = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
      const domainAfter = await page.evaluate(() => window.__C2E_DRIVER__!.interactionSelectionDomain())
      if (refsEmpty.length !== 0) issues.push('Gate29 empty canvas click should clear canonical selection')
      if (domainAfter !== 'strokes') issues.push('Gate29 empty canvas click should preserve interaction domain')
    }
    await page.evaluate((id) => window.__C2E_DRIVER__!.selectStrokeIds([id!]), strokeIds2[0])
    await page.keyboard.press('Escape')
    await settle(page, 1)
    const refsEsc = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
    const domainEsc = await page.evaluate(() => window.__C2E_DRIVER__!.interactionSelectionDomain())
    if (refsEsc.length !== 0) issues.push('Gate29 Escape should clear selection')
    if (domainEsc !== 'blocks') issues.push('Gate29 Escape should restore blocks interaction domain')
  }

  await runFix1NudgeAndDeleteTests(page, issues)
}

async function main(): Promise<void> {
  const mode = gateMode()
  const issues: string[] = []
  runCoreFoundationAssertions(issues)

  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    if (mode === '29' || mode === '30' || mode === 'all') {
      const projectJson = mode === '29' ? foundationProjectJson() : wiredFoundationProjectJson()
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

      if (mode === '30' || mode === 'all') {
        await runGate30MixedSelectionTests(page, issues)
      }
      if (mode === '29' || mode === 'all') {
        await runBrowserGate29Foundation(page, issues)
      }
    }
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }

  if (issues.length) {
    console.error(`d5d0-ua1e1-universal-selection-smoke: ${gateLabel()} FAIL`)
    for (const issue of issues) console.error(`  - ${issue}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1-universal-selection-smoke: ${gateLabel()} PASS`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})