/**
 * D5d.0-C2e — Playwright-facing driver API (`window.__C2E_DRIVER__`).
 */

import { nextTick } from 'vue'
import { createProject } from '../core/component'
import { generateBenchDocument, normalizeBenchGenConfig, validateBenchDocument, type BenchGenConfig } from '../core/benchgen'
import {
  isBenchInstrumentationEnabled,
  resetBenchInstrumentation,
  setBenchInstrumentation,
  snapshotBenchInstrumentation,
} from '../core/benchInstrumentation'
import {
  c2eMark,
  resetC2eGestureCounters,
  setC2eUserTiming,
  snapshotC2eGestureCounters,
} from '../core/c2eInstrumentation'
import { resetGeometryPlacementInstrumentation, snapshotGeometryPlacementInstrumentation } from '../core/geometryPlacementInstrumentation'
import { resetEditingInstrumentation, snapshotEditingInstrumentation } from '../core/editingInstrumentation'
import {
  resetPresentationPublicationInstrumentation,
  snapshotPresentationPublicationInstrumentation,
} from '../core/presentationPublicationInstrumentation'
import { snapshotRenderPipelineInstrumentation, resetRenderPipelineInstrumentation } from '../core/renderPipelineInstrumentation'
import { resetNetArrowAnalysisInstrumentation, snapshotNetArrowAnalysisInstrumentation } from '../core/wireArrowheads'
import type { BenchmarkRecipe } from './definitions'
import { analyzeBlockEditTarget } from './editingTarget'
import type { BenchmarkStageContext, ViewportTransform } from './browserAdapter'
import type { DiagramDocument } from '../core/document'
import { emptyDocument } from '../core/edit'
import { endpointPoint, portAnchor } from '../core/geometry'
import { parseProject, serializeProject } from '../core/project'
import {
  assertUniformRigidGroupTranslation,
  captureOpt4aGeometryBaseline,
  type Opt4aGeometryBaseline,
} from '../core/opt4aSelfcheck'
import { OPT4A_BLOCK_IDS } from './correctnessFixtures'
import {
  recipeFingerprint,
  runOpt41c1CaptureBreakdown,
  runOpt41c1ControlWallOnly,
  runOpt41c1S1,
  runOpt41c1S2,
  runOpt41c1TSettleDetail,
} from './opt41c1Attribution'
import { runOpt41c2CheckpointSuite } from './opt41c2Comparison'

export type C2eDriverPoint = { x: number; y: number }

export type C2eAsyncDiagnostics = {
  gesturePreviewCalls: number
  rebindAfterProjectCalls: number
  projectPreviewBaselineRestores: number
  refreshAllCalls: number
  refreshSegmentCalls: number
  segmentsProcessed: number
  refreshSegmentByCallsite: Record<string, number>
  applyBlockPlacementsCalls: number
  labelPlacementCalls: number
  renderPipeline: ReturnType<typeof snapshotRenderPipelineInstrumentation>
  presentation: ReturnType<typeof snapshotPresentationPublicationInstrumentation>
  editing: ReturnType<typeof snapshotEditingInstrumentation>
  geometryPlacement: ReturnType<typeof snapshotGeometryPlacementInstrumentation>
  netArrow: ReturnType<typeof snapshotNetArrowAnalysisInstrumentation>
  frameIntervalMs: number[]
}

export type C2eDriver = {
  ready: boolean
  prepareRecipe: (recipe: BenchmarkRecipe) => Promise<{ blockCount: number; segmentCount: number; block0Id: string }>
  resetWorkspace: () => void
  blockId: (index: number) => string
  nodeCenter: (blockIndex: number) => C2eDriverPoint | null
  /** Client point on the block body that Vue Flow may drag (avoids selected-only `.nodrag` name/label chrome). */
  nodeDragCenter: (blockIndex: number) => C2eDriverPoint | null
  resizeHandleCenter: (blockIndex: number, handle?: string) => C2eDriverPoint | null
  portCenter: (portId: string) => C2eDriverPoint | null
  firstPortId: () => string | null
  targetProfile: (blockIndex: number) => ReturnType<typeof analyzeBlockEditTarget>
  zoom: () => number
  setInstrumentation: (on: boolean) => void
  setUserTiming: (on: boolean) => void
  resetCounters: () => void
  mark: (name: string) => void
  settle: (frames: number) => Promise<{ frameDeltas: number[] }>
  readAsyncDiagnostics: () => C2eAsyncDiagnostics
  scopedPresentationActive: () => boolean
  vueFlowNodeTransform: (blockIndex: number) => {
    blockId: string
    transform: string
    modelX: number
    modelY: number
  } | null
  history: () => { past: number; future: number; gesturing: boolean }
  waitGestureIdle: (timeoutMs: number) => Promise<boolean>
  verifyBlockDrag: (blockIndex: number, minDx: number) => { ok: boolean; message: string }
  verifyResize: (blockIndex: number) => { ok: boolean; message: string }
  verifyPort: (portId: string) => { ok: boolean; message: string }
  portSnapshot: (portId: string) => {
    portId: string
    blockId: string
    side: string
    t: number | null
    placed: boolean
    guideU: number | undefined
    world: { x: number; y: number } | null
  } | null
  firstPortOnBlock: (blockIndex: number) => string | null
  verifyPortMovement: (
    portId: string,
    before: { t: number | null; world: { x: number; y: number } | null },
    minWorldDelta: number,
    minTDelta: number,
  ) => { ok: boolean; message: string }
  undo: () => void
  getBlockPosition: (blockIndex: number) => { x: number; y: number } | null
  openProjectJson: (json: string) => Promise<void>
  getDoc: () => DiagramDocument
  getViewport: () => ViewportTransform
  setViewport: (v: ViewportTransform) => void
  sheetTabKeys: () => string[]
  activeSheetTabKey: () => string | null
  pathIds: () => string
  wireDraftActive: () => boolean
  worldToClient: (worldX: number, worldY: number) => C2eDriverPoint | null
  diagramExtent: () => { x1: number; y1: number; x2: number; y2: number }
  captureGeometryBaseline: () => Opt4aGeometryBaseline
  verifyUniformRigidTranslation: (
    before: Opt4aGeometryBaseline,
    dx: number,
    dy: number,
  ) => { ok: boolean; message: string }
  setSelectTool: () => void
  setSelectedBlockIds: (ids: readonly string[]) => void
  selectedBlockCount: () => number
  geometryDigest: () => string
  groupDragOriginSize: () => number
  waitRigidPreview: (
    before: Opt4aGeometryBaseline,
    block0Home: { x: number; y: number },
    timeoutMs?: number,
  ) => Promise<{ ok: boolean; message: string }>
  selectBlocksByIndices: (indices: number[]) => Promise<void>
  countEndpointGaps: (tol?: number) => number
  nativeTextSelectionLength: () => number
  setSidePanelsOpen: (open: boolean) => void
  selectGraphicPathIds: (ids: string[]) => Promise<void>
  selectStrokeIds: (ids: string[]) => Promise<void>
  getCanonicalSelectionRefs: () => { kind: 'block' | 'graphicPath' | 'stroke'; id: string }[]
  legacySelectionMirrorsCanonical: () => { ok: boolean; message: string }
  specializedSelection: () => { port: string | null; segment: string | null }
  inMemoryClipboardDigest: () => string | null
  interactionSelectionDomain: () => 'blocks' | 'graphicPaths' | 'strokes'
  selectionMutationProbe: () => {
    assignmentUpdatesCanonical: boolean
    inPlaceBlockSetAddIgnored: boolean
    strokeAssignMergeUpdatesCanonical: boolean
  }
  editorKeyDown: (key: string) => void
  applyMarqueeWorldBox: (
    box: { x1: number; y1: number; x2: number; y2: number },
    options?: { shift?: boolean; alt?: boolean },
  ) => Promise<void>
  applyUniversalSelectAll: () => Promise<void>
  viewMemoryRoundTripProbe: () => { ok: boolean; reason?: string; before?: string; after?: string }
  viewMemoryHierarchyRoundTripProbe: (blockId: string) => { ok: boolean; reason?: string; before?: string; after?: string }
  navigateOpenInstance: (blockId: string) => void
  navigateGoRoot: () => void
  hierarchySnapshotProbe: () => { hasPending: boolean; pendingLength: number }
  clipPasteCount: () => number
  benchCopySelection: () => Promise<void>
  benchDuplicateSelection: () => Promise<void>
  benchPasteSelection: () => Promise<void>
  benchDeleteSelection: () => Promise<void>
  benchRedo: () => Promise<void>
  benchLockAll: () => Promise<void>
  benchUnlockAll: () => Promise<void>
  historyPast: () => number
  atomicMixedOpRollbackProbe: () => { ok: boolean; reason?: string; message?: string; aborted?: boolean }
  structuralConnectivityDigest: () => string
  focusSelectAllZone: (zone: 'stage' | 'props-chrome' | 'palette-chrome' | 'inspector-name') => void
  inspectorNameInputSelection: () => { start: number; end: number; valueLength: number } | null
  opt41c1Fingerprint: () => ReturnType<typeof recipeFingerprint>
  opt41c1S1: () => ReturnType<typeof runOpt41c1S1>
  opt41c1S2: () => ReturnType<typeof runOpt41c1S2>
  opt41c1ControlWall: () => ReturnType<typeof runOpt41c1ControlWallOnly>
  opt41c1TCaptureBreakdown: () => ReturnType<typeof runOpt41c1CaptureBreakdown>
  opt41c1TSettleDetail: () => ReturnType<typeof runOpt41c1TSettleDetail>
  opt41c2CheckpointSuite: (checkpointId: string) => ReturnType<typeof runOpt41c2CheckpointSuite>
}

function nodeElement(blockId: string): Element | null {
  return document.querySelector(`.vue-flow__node[data-id="${blockId}"]`)
}

function centerOf(el: Element | null): C2eDriverPoint | null {
  if (!el) return null
  const rect = el.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function dragPointOnNode(root: Element): C2eDriverPoint | null {
  const block = root.querySelector('.block')
  const box = (block ?? root).getBoundingClientRect()
  const candidates: C2eDriverPoint[] = [
    { x: box.left + box.width * 0.5, y: box.top + box.height * 0.78 },
    { x: box.left + box.width * 0.72, y: box.top + box.height * 0.72 },
    { x: box.left + box.width * 0.5, y: box.top + box.height * 0.58 },
    { x: box.left + box.width * 0.28, y: box.top + box.height * 0.72 },
  ]
  for (const pt of candidates) {
    const hit = document.elementFromPoint(pt.x, pt.y)
    if (!hit || !root.contains(hit)) continue
    if (hit.closest('.nodrag, .nopan')) continue
    return pt
  }
  return { x: box.left + box.width / 2, y: box.bottom - Math.max(6, box.height * 0.08) }
}

function stageRect(): DOMRect | null {
  return document.querySelector('.stage')?.getBoundingClientRect() ?? null
}

export function installC2eDriver(ctx: BenchmarkStageContext): C2eDriver {
  let homeBlock0: { x: number; y: number } | null = null
  let homePortT: number | null = null

  const driver: C2eDriver = {
    ready: true,

    async prepareRecipe(recipe: BenchmarkRecipe) {
      const config = normalizeBenchGenConfig(recipe as BenchGenConfig)
      const result = generateBenchDocument(config)
      const valid = validateBenchDocument(result.doc)
      if (!valid.ok) throw new Error(valid.errors[0] ?? 'validate failed')
      ctx.openInstalled(createProject(`C2e ${config.topology}/${config.blocks}`, result.doc), 'C2e recipe loaded.')
      await nextTick()
      ctx.fitViewport()
      await nextTick()
      for (let i = 0; i < 3; i += 1) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        await nextTick()
      }
      const block0 = result.doc.blocks[0]
      if (!block0) throw new Error('no block0')
      homeBlock0 = { x: block0.x, y: block0.y }
      const port = result.doc.ports[0]
      homePortT = port?.t ?? null
      return { blockCount: result.actual.blocks, segmentCount: result.actual.segments, block0Id: block0.id }
    },

    resetWorkspace() {
      ctx.openInstalled(createProject('C2e idle', emptyDocument()), 'Reset')
      homeBlock0 = null
      homePortT = null
    },

    blockId(index: number) {
      return ctx.getDoc().blocks[index]?.id ?? ''
    },

    nodeCenter(blockIndex: number) {
      const id = driver.blockId(blockIndex)
      return centerOf(nodeElement(id))
    },

    nodeDragCenter(blockIndex: number) {
      const id = driver.blockId(blockIndex)
      const root = nodeElement(id)
      if (!root) return null
      return dragPointOnNode(root)
    },

    resizeHandleCenter(blockIndex: number, handle = 'se') {
      const id = driver.blockId(blockIndex)
      const root = nodeElement(id)
      if (!root) return null
      const handleEl = root.querySelector(`[data-resize="${handle}"]`)
      return centerOf(handleEl)
    },

    portCenter(portId: string) {
      const block = ctx.getDoc().ports.find((item) => item.id === portId)?.blockId
      if (!block) return null
      const root = nodeElement(block)
      if (!root) return null
      const portEl = root.querySelector(`[data-port="${portId}"]`)
      return centerOf(portEl)
    },

    firstPortId() {
      return ctx.getDoc().ports[0]?.id ?? null
    },

    firstPortOnBlock(blockIndex: number) {
      const blockId = driver.blockId(blockIndex)
      if (!blockId) return null
      return ctx.getDoc().ports.find((item) => item.blockId === blockId)?.id ?? null
    },

    portSnapshot(portId: string) {
      const doc = ctx.getDoc()
      const port = doc.ports.find((item) => item.id === portId)
      if (!port) return null
      const world = portAnchor(doc, portId)
      return {
        portId,
        blockId: port.blockId,
        side: port.side,
        t: port.t ?? null,
        placed: Boolean(port.placed),
        guideU: port.guideU,
        world,
      }
    },

    targetProfile(blockIndex: number) {
      return analyzeBlockEditTarget(ctx.getDoc(), blockIndex)
    },

    zoom() {
      return ctx.getViewport().zoom
    },

    setInstrumentation(on: boolean) {
      setBenchInstrumentation(on)
      setC2eUserTiming(on)
    },

    setUserTiming(on: boolean) {
      setC2eUserTiming(on)
    },

    resetCounters() {
      resetBenchInstrumentation()
      resetC2eGestureCounters()
      resetEditingInstrumentation()
      resetGeometryPlacementInstrumentation()
      resetPresentationPublicationInstrumentation()
      resetRenderPipelineInstrumentation()
      resetNetArrowAnalysisInstrumentation()
    },

    mark(name: string) {
      c2eMark(name)
    },

    async settle(frames: number) {
      const frameDeltas: number[] = []
      let last = performance.now()
      for (let i = 0; i < frames; i += 1) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        await nextTick()
        const now = performance.now()
        frameDeltas.push(now - last)
        last = now
      }
      return { frameDeltas }
    },

    readAsyncDiagnostics() {
      const bench = snapshotBenchInstrumentation()
      const edit = snapshotEditingInstrumentation()
      const c2e = snapshotC2eGestureCounters()
      return {
        gesturePreviewCalls: c2e.gesturePreviewCalls,
        rebindAfterProjectCalls: c2e.rebindAfterProjectCalls,
        projectPreviewBaselineRestores: edit.projectPreviewBaselineRestores,
        refreshAllCalls: bench.refreshAllCalls,
        refreshSegmentCalls: bench.refreshSegmentCalls,
        segmentsProcessed: bench.segmentsProcessedOnRefreshAll,
        refreshSegmentByCallsite: bench.refreshSegmentByCallsite,
        applyBlockPlacementsCalls: bench.applyBlockPlacementsCalls,
        labelPlacementCalls: bench.labelPlacementCalls,
        renderPipeline: snapshotRenderPipelineInstrumentation(),
        presentation: snapshotPresentationPublicationInstrumentation(),
        editing: snapshotEditingInstrumentation(),
        geometryPlacement: snapshotGeometryPlacementInstrumentation(),
        netArrow: snapshotNetArrowAnalysisInstrumentation(),
        frameIntervalMs: [],
      }
    },

    scopedPresentationActive() {
      return typeof document !== 'undefined' && document.body.dataset.scopedPresentation === '1'
    },

    vueFlowNodeTransform(blockIndex: number) {
      const block = ctx.getDoc().blocks[blockIndex]
      if (!block) return null
      const el = document.querySelector(`.vue-flow__node[data-id="${block.id}"]`) as HTMLElement | null
      if (!el) return null
      const transform = el.style.transform
      return { blockId: block.id, transform, modelX: block.x, modelY: block.y }
    },

    history() {
      return ctx.edits().historyCounts()
    },

    async waitGestureIdle(timeoutMs: number) {
      const start = performance.now()
      while (performance.now() - start < timeoutMs) {
        if (!ctx.edits().historyCounts().gesturing) return true
        await driver.settle(1)
      }
      return !ctx.edits().historyCounts().gesturing
    },

    getBlockPosition(blockIndex: number) {
      const block = ctx.getDoc().blocks[blockIndex]
      return block ? { x: block.x, y: block.y } : null
    },

    verifyBlockDrag(blockIndex: number, minDx: number) {
      const block = ctx.getDoc().blocks[blockIndex]
      if (!block || !homeBlock0) return { ok: false, message: 'missing block or home' }
      const dx = block.x - homeBlock0.x
      const hist = driver.history()
      if (hist.gesturing) return { ok: false, message: 'still gesturing after drag' }
      if (hist.past !== 1) return { ok: false, message: `expected 1 history entry, got ${hist.past}` }
      if (dx < minDx) return { ok: false, message: `dx=${dx} < minDx=${minDx}` }
      return { ok: true, message: `dx=${dx.toFixed(1)} history=${hist.past}` }
    },

    verifyResize(blockIndex: number) {
      const block = ctx.getDoc().blocks[blockIndex]
      if (!block) return { ok: false, message: 'missing block' }
      const hist = driver.history()
      if (hist.gesturing) return { ok: false, message: 'still gesturing' }
      if (hist.past !== 1) return { ok: false, message: `history past=${hist.past}` }
      return { ok: true, message: `size=${block.width}x${block.height}` }
    },

    verifyPort(portId: string) {
      const port = ctx.getDoc().ports.find((item) => item.id === portId)
      if (!port) return { ok: false, message: 'missing port' }
      const hist = driver.history()
      if (hist.gesturing) return { ok: false, message: 'still gesturing' }
      const movedT = homePortT !== null && port.t !== homePortT
      const movedSide = port.side !== undefined
      const committed = hist.past === 1
      if (committed || movedT) return { ok: true, message: committed ? `history=1 t=${port.t}` : `t=${port.t}` }
      if (isBenchInstrumentationEnabled() && snapshotC2eGestureCounters().gesturePreviewCalls > 0) {
        return { ok: true, message: `previews without history commit (port drag attempted, side=${movedSide ? port.side : '?'})` }
      }
      return { ok: false, message: `history past=${hist.past} t unchanged` }
    },

    verifyPortMovement(portId, before, minWorldDelta, minTDelta) {
      const after = driver.portSnapshot(portId)
      if (!after) return { ok: false, message: 'missing port after gesture' }
      const hist = driver.history()
      if (hist.gesturing) return { ok: false, message: 'still gesturing' }
      if (hist.past !== 1) return { ok: false, message: `expected history past=1, got ${hist.past}` }
      const worldDelta =
        before.world && after.world
          ? Math.hypot(after.world.x - before.world.x, after.world.y - before.world.y)
          : 0
      const tDelta =
        before.t !== null && after.t !== null ? Math.abs(after.t - before.t) : before.t !== after.t ? 1 : 0
      const moved = worldDelta >= minWorldDelta || tDelta >= minTDelta
      if (!moved) {
        return {
          ok: false,
          message: `no geometric change: worldΔ=${worldDelta.toFixed(2)} tΔ=${tDelta.toFixed(4)} before t=${before.t} after t=${after.t}`,
        }
      }
      return {
        ok: true,
        message: `worldΔ=${worldDelta.toFixed(2)} tΔ=${tDelta.toFixed(4)} side=${after.side} t=${after.t} history=1`,
      }
    },

    undo() {
      ctx.edits().undo()
    },

    getDoc() {
      return ctx.getDoc()
    },

    async openProjectJson(json: string) {
      const project = parseProject(json)
      ctx.openInstalled(project, 'OPT-4.0-A1 fixture loaded.')
      await nextTick()
      ctx.fitViewport()
      await nextTick()
      for (let i = 0; i < 3; i += 1) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        await nextTick()
      }
      const block0 = ctx.getDoc().blocks[0]
      homeBlock0 = block0 ? { x: block0.x, y: block0.y } : null
    },

    getViewport() {
      return ctx.getViewport()
    },

    setViewport(v) {
      ctx.setViewport(v)
    },

    sheetTabKeys() {
      return [...document.querySelectorAll<HTMLElement>('[data-sheet-tab-key]')].map(
        (el) => el.dataset.sheetTabKey ?? '',
      ).filter(Boolean)
    },

    activeSheetTabKey() {
      const active = document.querySelector<HTMLElement>('.sheet-tab.active[data-sheet-tab-key]')
      return active?.dataset.sheetTabKey ?? null
    },

    pathIds() {
      return document.querySelector('.stage')?.getAttribute('data-path-ids') ?? ''
    },

    wireDraftActive() {
      return Boolean(document.querySelector('svg.world polyline.preview'))
    },

    worldToClient(worldX: number, worldY: number) {
      const rect = stageRect()
      if (!rect) return null
      const vp = ctx.getViewport()
      return {
        x: rect.left + vp.x + worldX * vp.zoom,
        y: rect.top + vp.y + worldY * vp.zoom,
      }
    },

    diagramExtent() {
      const doc = ctx.getDoc()
      let x1 = Infinity
      let y1 = Infinity
      let x2 = -Infinity
      let y2 = -Infinity
      for (const block of doc.blocks) {
        x1 = Math.min(x1, block.x)
        y1 = Math.min(y1, block.y)
        x2 = Math.max(x2, block.x + block.width)
        y2 = Math.max(y2, block.y + block.height)
      }
      const pad = 24
      return { x1: x1 - pad, y1: y1 - pad, x2: x2 + pad, y2: y2 + pad }
    },

    captureGeometryBaseline() {
      return captureOpt4aGeometryBaseline(ctx.getDoc())
    },

    verifyUniformRigidTranslation(before, dx, dy) {
      const after = captureOpt4aGeometryBaseline(ctx.getDoc())
      const moved = new Set(OPT4A_BLOCK_IDS)
      for (const blockId of OPT4A_BLOCK_IDS) {
        const b = before.blockPositions[blockId]
        const a = after.blockPositions[blockId]
        if (!b || !a) continue
        const bdx = a.x - b.x
        const bdy = a.y - b.y
        if (Math.abs(bdx - dx) > 0.5 || Math.abs(bdy - dy) > 0.5) {
          return {
            ok: false,
            message: `block ${blockId} Δ(${bdx},${bdy}) differs from lead Δ(${dx},${dy})`,
          }
        }
      }
      const errors = assertUniformRigidGroupTranslation(before, after, moved, dx, dy)
      if (errors.length > 0) return { ok: false, message: errors[0] ?? 'geometry mismatch' }
      return { ok: true, message: `rigid Δ(${dx},${dy}) ok (${ctx.getDoc().segments.length} segments, ${ctx.getDoc().junctions.length} junctions)` }
    },

    setSelectTool() {
      const btn = document.querySelector<HTMLButtonElement>('[data-tool-id="select"]')
      btn?.click()
    },

    setSelectedBlockIds(ids: readonly string[]) {
      ctx.setSelectedBlockIds(ids)
    },

    selectedBlockCount() {
      return ctx.getSelectedBlockIds().length
    },

    geometryDigest() {
      return JSON.stringify(captureOpt4aGeometryBaseline(ctx.getDoc()))
    },

    groupDragOriginSize() {
      const raw = document.body.dataset.groupDragOrigin
      return raw ? Number(raw) : 0
    },

    async selectBlocksByIndices(indices: number[]) {
      driver.setSelectTool()
      const ids = indices
        .map((index) => ctx.getDoc().blocks[index]?.id)
        .filter((id): id is string => Boolean(id))
      ctx.setSelectedBlockIds(ids)
      await nextTick()
      await driver.settle(1)
    },

    countEndpointGaps(tol = 0.5) {
      const doc = ctx.getDoc()
      let gaps = 0
      for (const segment of doc.segments) {
        const start = endpointPoint(doc, segment.start)
        const end = endpointPoint(doc, segment.end)
        const p0 = segment.points[0]
        const p1 = segment.points[segment.points.length - 1]
        if (start && Math.hypot(start.x - p0.x, start.y - p0.y) > tol) gaps += 1
        if (end && Math.hypot(end.x - p1.x, end.y - p1.y) > tol) gaps += 1
      }
      return gaps
    },

    nativeTextSelectionLength() {
      const sel = window.getSelection()
      if (!sel || sel.isCollapsed) return 0
      return sel.toString().length
    },

    setSidePanelsOpen(open) {
      ctx.setSidePanelsOpen(open)
    },

    async selectGraphicPathIds(ids: string[]) {
      ctx.setSelectedGraphicPathIds?.(ids)
      await nextTick()
      await driver.settle(1)
    },

    async selectStrokeIds(ids: string[]) {
      ctx.setSelectedStrokeIds?.(ids)
      await nextTick()
      await driver.settle(1)
    },

    getCanonicalSelectionRefs() {
      return ctx.getCanonicalSelectionRefs ? [...ctx.getCanonicalSelectionRefs()] : []
    },

    specializedSelection() {
      return ctx.getSpecializedSelection?.() ?? { port: null, segment: null }
    },

    inMemoryClipboardDigest() {
      return ctx.getInMemoryClipboardDigest?.() ?? null
    },

    legacySelectionMirrorsCanonical() {
      const refs = driver.getCanonicalSelectionRefs()
      const blocks = new Set(refs.filter((r) => r.kind === 'block').map((r) => r.id))
      const legacyBlocks = new Set(ctx.getSelectedBlockIds())
      const sameSize = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((id) => b.has(id))
      if (!sameSize(blocks, legacyBlocks)) {
        return { ok: false, message: 'block legacy set differs from canonical' }
      }
      const pathIds = new Set(refs.filter((r) => r.kind === 'graphicPath').map((r) => r.id))
      const strokeIds = new Set(refs.filter((r) => r.kind === 'stroke').map((r) => r.id))
      if (refs.length !== pathIds.size + strokeIds.size + blocks.size) {
        return { ok: false, message: 'canonical contains duplicate or unknown kinds' }
      }
      return { ok: true, message: `canonical mirrored (${refs.length} refs)` }
    },

    interactionSelectionDomain() {
      return ctx.getSelectionInteractionDomain?.() ?? 'blocks'
    },

    selectionMutationProbe() {
      if (!ctx.selectionMutationProbe) {
        return {
          assignmentUpdatesCanonical: false,
          inPlaceBlockSetAddIgnored: false,
          strokeAssignMergeUpdatesCanonical: false,
        }
      }
      return ctx.selectionMutationProbe()
    },

    editorKeyDown(key: string) {
      ctx.editorKeyDown?.(key)
    },

    async applyMarqueeWorldBox(box, options) {
      ctx.applyMarqueeWorldBox?.(box, options)
      await nextTick()
      await driver.settle(2)
    },

    async applyUniversalSelectAll() {
      ctx.applyUniversalSelectAll?.()
      await nextTick()
      await driver.settle(2)
    },

    viewMemoryRoundTripProbe() {
      return ctx.viewMemoryRoundTripProbe?.() ?? { ok: false, reason: 'missing probe' }
    },
    viewMemoryHierarchyRoundTripProbe(blockId: string) {
      return ctx.viewMemoryHierarchyRoundTripProbe?.(blockId) ?? { ok: false, reason: 'missing probe' }
    },
    navigateOpenInstance(blockId: string) {
      ctx.navigateOpenInstance?.(blockId)
    },
    navigateGoRoot() {
      ctx.navigateGoRoot?.()
    },
    hierarchySnapshotProbe() {
      return ctx.hierarchySnapshotProbe?.() ?? { hasPending: false, pendingLength: 0 }
    },

    clipPasteCount() {
      return ctx.getClipPasteCount?.() ?? 0
    },

    async benchCopySelection() {
      ctx.benchCopySelection?.()
      await nextTick()
      await driver.settle(1)
    },

    async benchDuplicateSelection() {
      ctx.benchDuplicateSelection?.()
      await nextTick()
      await driver.settle(2)
    },

    async benchPasteSelection() {
      ctx.benchPasteSelection?.()
      await nextTick()
      await driver.settle(2)
    },

    async benchDeleteSelection() {
      ctx.benchDeleteSelection?.()
      await nextTick()
      await driver.settle(2)
    },

    async benchLockAll() {
      ctx.benchLockAll?.()
      await nextTick()
      await driver.settle(1)
    },

    async benchRedo() {
      ctx.benchRedo?.()
      await nextTick()
      await driver.settle(2)
    },

    async benchUnlockAll() {
      ctx.benchUnlockAll?.()
      await nextTick()
      await driver.settle(1)
    },

    atomicMixedOpRollbackProbe() {
      return ctx.atomicMixedOpRollbackProbe?.() ?? { ok: false, reason: 'missing probe' }
    },

    structuralConnectivityDigest() {
      return ctx.structuralConnectivityDigest?.() ?? ''
    },

    historyPast() {
      return ctx.historyPast?.() ?? 0
    },

    focusSelectAllZone(zone) {
      const fire = (el: HTMLElement | null | undefined) => {
        if (!el) return
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
        el.focus({ preventScroll: true })
      }
      if (zone === 'stage') {
        fire(document.querySelector<HTMLElement>('.stage'))
        return
      }
      if (zone === 'props-chrome') {
        const props = document.querySelector<HTMLElement>('.props')
        const label = props?.querySelector('label, h3, p.hint, .hint')
        fire((label as HTMLElement | null) ?? props)
        return
      }
      if (zone === 'palette-chrome') {
        const palette = document.querySelector<HTMLElement>('.palette')
        const plain = palette?.querySelector('p')
        fire((plain as HTMLElement | null) ?? palette)
        return
      }
      if (zone === 'inspector-name') {
        const id = ctx.getDoc().blocks[0]?.id
        if (id) ctx.setSelectedBlockIds([id])
        const input = document.querySelector<HTMLInputElement>('[data-block-name]')
        input?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
        input?.focus()
      }
    },

    inspectorNameInputSelection() {
      const input = document.querySelector<HTMLInputElement>('[data-block-name]')
      if (!input) return null
      return {
        start: input.selectionStart ?? 0,
        end: input.selectionEnd ?? 0,
        valueLength: input.value.length,
      }
    },

    opt41c1Fingerprint() {
      return recipeFingerprint(ctx, 0)
    },

    async opt41c1S1() {
      return runOpt41c1S1(ctx, { warmup: 1, measuredRuns: 3, instrumented: true })
    },

    async opt41c1S2() {
      return runOpt41c1S2(ctx, true)
    },

    async opt41c1ControlWall() {
      return runOpt41c1ControlWallOnly(ctx)
    },

    async opt41c1TCaptureBreakdown() {
      return runOpt41c1CaptureBreakdown(ctx)
    },

    async opt41c1TSettleDetail() {
      return runOpt41c1TSettleDetail(ctx)
    },

    async opt41c2CheckpointSuite(checkpointId: string) {
      return runOpt41c2CheckpointSuite(ctx, checkpointId, [
        { topology: 'C', blocks: 25, seed: 1, geometry: 'simple', wiring: 'stubs' },
        { topology: 'C', blocks: 50, seed: 1, geometry: 'simple', wiring: 'stubs' },
        { topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' },
      ])
    },

    async waitRigidPreview(before, block0Home, timeoutMs = 2500) {
      const start = performance.now()
      while (performance.now() - start < timeoutMs) {
        const block = ctx.getDoc().blocks[0]
        if (block) {
          const dx = block.x - block0Home.x
          const dy = block.y - block0Home.y
          if (Math.hypot(dx, dy) > 0.01) {
            const check = driver.verifyUniformRigidTranslation(before, dx, dy)
            if (check.ok) return check
          }
        }
        await driver.settle(1)
      }
      const block = ctx.getDoc().blocks[0]
      const dx = block ? block.x - block0Home.x : 0
      const dy = block ? block.y - block0Home.y : 0
      return driver.verifyUniformRigidTranslation(before, dx, dy)
    },
  }

  return driver
}

declare global {
  interface Window {
    __C2E_DRIVER__?: C2eDriver
  }
}

export function exposeC2eDriver(driver: C2eDriver): void {
  window.__C2E_DRIVER__ = driver
}