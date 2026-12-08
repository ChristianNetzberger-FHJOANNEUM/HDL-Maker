/**
 * D5d.0-C2c — browser benchmark bridge (canonical stage + EditSession/TransactionManager path).
 * No Node APIs. Reuses the same preview protocol as Package 2.
 */

import { nextTick } from 'vue'
import { createProject } from '../core/component'
import {
  generateBenchDocument,
  normalizeBenchGenConfig,
  validateBenchDocument,
  type BenchGenConfig,
} from '../core/benchgen'
import {
  resetBenchInstrumentation,
  setBenchInstrumentation,
  snapshotBenchInstrumentation,
} from '../core/benchInstrumentation'
import { resetGeometryPlacementInstrumentation } from '../core/geometryPlacementInstrumentation'
import type { DiagramDocument } from '../core/document'
import { setBlockFields, placePort } from '../core/edit'
import { moveBlock } from '../core/geometry'
import { durationStatsMs, type DurationStatsMs } from '../core/d5d0bStats'
import type { EditSession } from '../core/session'
import { snapshotEditingInstrumentation } from '../core/editingInstrumentation'
import type { BenchmarkOperationId, BenchmarkRecipe, EditingOperationDiagnostics, ViewportBenchMode } from './definitions'
import { EDITING_INSTRUMENTATION_ID, RENDER_PIPELINE_INSTRUMENTATION_ID, VIEWPORT_TIMING_ATTRIBUTION_ID } from './definitions'
import {
  recordLongTask,
  snapshotRenderPipelineInstrumentation,
  type RenderPipelineInstrumentationSnapshot,
} from '../core/renderPipelineInstrumentation'
import { blockPositionDigest, documentSerializedHash } from './viewportBench'
import type { D5d0cGestureMetrics, D5d0cLoadMetrics } from './d5d0cBridge'

export type ViewportTransform = { x: number; y: number; zoom: number }

export type BenchmarkStageContext = {
  getDoc: () => DiagramDocument
  getViewport: () => ViewportTransform
  setViewport: (v: ViewportTransform) => void
  getCanvasSize: () => { width: number; height: number }
  getSidePanelsOpen: () => boolean
  setSidePanelsOpen: (open: boolean) => void
  edits: () => EditSession
  openInstalled: (project: ReturnType<typeof createProject>, message: string) => void
  fitViewport: () => void
  getSelectedBlockIds: () => readonly string[]
  setSelectedBlockIds: (ids: readonly string[]) => void
  setSelectedGraphicPathIds?: (ids: readonly string[]) => void
  setSelectedStrokeIds?: (ids: readonly string[]) => void
  getCanonicalSelectionRefs?: () => readonly { kind: 'block' | 'graphicPath' | 'stroke'; id: string }[]
  getSelectionInteractionDomain?: () => 'blocks' | 'graphicPaths' | 'strokes'
  getSpecializedSelection?: () => { port: string | null; segment: string | null }
  getInMemoryClipboardDigest?: () => string | null
  selectionMutationProbe?: () => {
    assignmentUpdatesCanonical: boolean
    inPlaceBlockSetAddIgnored: boolean
    strokeAssignMergeUpdatesCanonical: boolean
  }
  editorKeyDown?: (key: string) => void
  applyMarqueeWorldBox?: (
    box: { x1: number; y1: number; x2: number; y2: number },
    options?: { shift?: boolean; alt?: boolean },
  ) => void
  applyUniversalSelectAll?: () => void
  viewMemoryRoundTripProbe?: () => { ok: boolean; reason?: string; before?: string; after?: string }
  viewMemoryHierarchyRoundTripProbe?: (blockId: string) => { ok: boolean; reason?: string; before?: string; after?: string }
  navigateOpenInstance?: (blockId: string) => void
  navigateGoRoot?: () => void
  hierarchySnapshotProbe?: () => { hasPending: boolean; pendingLength: number }
  getClipPasteCount?: () => number
  benchCopySelection?: () => void
  benchDuplicateSelection?: () => void
  benchPasteSelection?: () => void
  benchDeleteSelection?: () => void
  benchRedo?: () => void
  benchLockAll?: () => void
  benchUnlockAll?: () => void
  historyPast?: () => number
  atomicMixedOpRollbackProbe?: () => { ok: boolean; reason?: string; message?: string; aborted?: boolean }
  structuralConnectivityDigest?: () => string
}

export type ViewportMeasureDiagnostics = {
  timingAttributionId: typeof VIEWPORT_TIMING_ATTRIBUTION_ID
  syncSetViewportMs: DurationStatsMs
  rafWaitMs: DurationStatsMs
  frameIntervalMs: DurationStatsMs
  refreshAllCallsMax: number
  refreshSegmentCallsMax: number
  refreshSegmentsProcessedMax: number
  documentHashUnchanged: boolean
  blockPositionsUnchanged: boolean
  historyPastUnchanged: boolean
  historyFutureUnchanged: boolean
  gesturing: boolean
  initialZoom: number
  finalZoom: number
  renderPipelineInstrumentationId?: typeof RENDER_PIPELINE_INSTRUMENTATION_ID
  renderPipelinePeak?: RenderPipelineInstrumentationSnapshot
}

export type ViewportOperationTiming = {
  steps: number
  samples: number
  medianMs: number
  p95: number
  max: number
  minMs: number
  perStepMs: DurationStatsMs
  diagnostics?: ViewportMeasureDiagnostics
}

export type BrowserBenchSettings = {
  warmup: number
  measuredSamples: number
  previewSteps: number
  instrumentation: boolean
  viewportMode: ViewportBenchMode
}

export type BrowserOperationTiming = {
  operation: BenchmarkOperationId
  durationMs: DurationStatsMs
  previewSteps?: number
  perStepMs?: DurationStatsMs
  notes: string[]
}

export type BrowserBenchBridge = {
  loadRecipe(input: BenchGenConfig | BenchmarkRecipe): Promise<D5d0cLoadMetrics>
  measureBlockDragPreview(blockIndex?: number): Promise<D5d0cGestureMetrics>
  measureBlockDragCommit(blockIndex?: number): Promise<D5d0cGestureMetrics>
  measureResizePreview(blockIndex?: number): Promise<D5d0cGestureMetrics>
  measurePortPreview(): Promise<D5d0cGestureMetrics>
  measurePan(): Promise<ViewportOperationTiming>
  measureZoom(): Promise<ViewportOperationTiming>
  measureUndoRedo(): Promise<{ undoMs: DurationStatsMs; redoMs: DurationStatsMs }>
  verifyDragPreviewSemantics(blockIndex?: number): { ok: boolean; message: string }
}

async function settleFrames(frames = 2): Promise<{ settleMs: number; deltas: number[] }> {
  const deltas: number[] = []
  let last = performance.now()
  for (let i = 0; i < frames; i += 1) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const now = performance.now()
    deltas.push(now - last)
    last = now
  }
  return { settleMs: deltas.reduce((a, b) => a + b, 0), deltas }
}

function stats(samples: number[]): DurationStatsMs {
  return durationStatsMs(samples)
}

/** Match product sheet-local gestures (block / resize / port) in project mode. */
function beginBenchGesture(ctx: BenchmarkStageContext): void {
  const session = ctx.edits() as EditSession & {
    begin: (opts?: { activeDocumentId: string; previewRestore: 'sheet-local' }) => void
  }
  const docId = ctx.getDoc().id
  session.begin({ activeDocumentId: docId, previewRestore: 'sheet-local' })
}

function gestureBlock(doc: DiagramDocument, index = 0) {
  const block = doc.blocks[index]
  if (!block) throw new Error('No block for gesture')
  return block
}

function peakRenderPipeline(
  a: RenderPipelineInstrumentationSnapshot,
  b: RenderPipelineInstrumentationSnapshot,
): RenderPipelineInstrumentationSnapshot {
  return {
    stageViewportSetCalls: Math.max(a.stageViewportSetCalls, b.stageViewportSetCalls),
    flowBridgeSetViewportCalls: Math.max(a.flowBridgeSetViewportCalls, b.flowBridgeSetViewportCalls),
    flowBridgeViewportPublishCalls: Math.max(a.flowBridgeViewportPublishCalls, b.flowBridgeViewportPublishCalls),
    computedWorldStyleEval: Math.max(a.computedWorldStyleEval, b.computedWorldStyleEval),
    computedFlowNodesEval: Math.max(a.computedFlowNodesEval, b.computedFlowNodesEval),
    computedWiresEval: Math.max(a.computedWiresEval, b.computedWiresEval),
    computedLabelsEval: Math.max(a.computedLabelsEval, b.computedLabelsEval),
    blockNodeUpdateCalls: Math.max(a.blockNodeUpdateCalls, b.blockNodeUpdateCalls),
    longTaskCount: Math.max(a.longTaskCount, b.longTaskCount),
    longTaskDurationMs: Math.max(a.longTaskDurationMs, b.longTaskDurationMs),
  }
}

function emptyRenderPipeline(): RenderPipelineInstrumentationSnapshot {
  return snapshotRenderPipelineInstrumentation()
}

function mergeEditingDiagnosticsPeak(
  current: EditingOperationDiagnostics,
  bench: ReturnType<typeof snapshotBenchInstrumentation>,
  edit: ReturnType<typeof snapshotEditingInstrumentation>,
  render: RenderPipelineInstrumentationSnapshot,
  steps: number,
): EditingOperationDiagnostics {
  return {
    editingInstrumentationId: EDITING_INSTRUMENTATION_ID,
    previewSteps: steps,
    refreshAllCallsMax: Math.max(current.refreshAllCallsMax, bench.refreshAllCalls),
    refreshSegmentCallsMax: Math.max(current.refreshSegmentCallsMax, bench.refreshSegmentCalls),
    refreshSegmentsProcessedMax: Math.max(current.refreshSegmentsProcessedMax, bench.segmentsProcessedOnRefreshAll),
    editPreviewBaselineRestoresMax: Math.max(
      current.editPreviewBaselineRestoresMax,
      edit.editPreviewBaselineRestores,
    ),
    projectPreviewBaselineRestoresMax: Math.max(
      current.projectPreviewBaselineRestoresMax,
      edit.projectPreviewBaselineRestores,
    ),
    editCommitSerializeCallsMax: Math.max(current.editCommitSerializeCallsMax, edit.editCommitSerializeCalls),
    projectCommitSerializeCallsMax: Math.max(
      current.projectCommitSerializeCallsMax,
      edit.projectCommitSerializeCalls,
    ),
    renderPipelineInstrumentationId: RENDER_PIPELINE_INSTRUMENTATION_ID,
    renderPipelinePeak: peakRenderPipeline(current.renderPipelinePeak ?? emptyRenderPipeline(), render),
  }
}

function emptyEditingDiagnostics(steps: number): EditingOperationDiagnostics {
  return {
    editingInstrumentationId: EDITING_INSTRUMENTATION_ID,
    previewSteps: steps,
    refreshAllCallsMax: 0,
    refreshSegmentCallsMax: 0,
    refreshSegmentsProcessedMax: 0,
    editPreviewBaselineRestoresMax: 0,
    projectPreviewBaselineRestoresMax: 0,
    editCommitSerializeCallsMax: 0,
    projectCommitSerializeCallsMax: 0,
    renderPipelinePeak: emptyRenderPipeline(),
  }
}

async function applyViewportBenchMode(ctx: BenchmarkStageContext, mode: ViewportBenchMode): Promise<void> {
  if (mode === 'zoom1') {
    const vp = ctx.getViewport()
    ctx.setViewport({ x: vp.x, y: vp.y, zoom: 1 })
    await settleFrames(2)
  }
}

export function createBrowserBenchBridge(ctx: BenchmarkStageContext, settings: BrowserBenchSettings): BrowserBenchBridge {
  const { warmup, measuredSamples, previewSteps, instrumentation, viewportMode } = settings

  async function runPreviewLoop(
    apply: (draft: DiagramDocument, step: number) => void,
    steps = previewSteps,
    useInstrumentation = instrumentation,
  ): Promise<{ previewWall: number[]; previewSteps: number; editingDiagnostics?: EditingOperationDiagnostics }> {
    setBenchInstrumentation(useInstrumentation)
    resetBenchInstrumentation()
    const previewWall: number[] = []
    let editingPeak = emptyEditingDiagnostics(steps)
    for (let sample = 0; sample < warmup + measuredSamples; sample += 1) {
      if (useInstrumentation) {
        resetBenchInstrumentation()
        resetGeometryPlacementInstrumentation()
      }
      beginBenchGesture(ctx)
      const t0 = performance.now()
      for (let step = 0; step < steps; step += 1) {
        ctx.edits().preview((draft) => apply(draft, step))
      }
      previewWall.push(performance.now() - t0)
      ctx.edits().cancel()
      if (useInstrumentation) {
        editingPeak = mergeEditingDiagnosticsPeak(
          editingPeak,
          snapshotBenchInstrumentation(),
          snapshotEditingInstrumentation(),
          snapshotRenderPipelineInstrumentation(),
          steps,
        )
      }
    }
    setBenchInstrumentation(false)
    return {
      previewWall: previewWall.slice(warmup),
      previewSteps: steps,
      editingDiagnostics: useInstrumentation ? editingPeak : undefined,
    }
  }

  async function measureCommitAfterPreview(apply: (draft: DiagramDocument, step: number) => void, steps = previewSteps): Promise<number[]> {
    const commits: number[] = []
    for (let sample = 0; sample < warmup + measuredSamples; sample += 1) {
      beginBenchGesture(ctx)
      for (let step = 0; step < steps; step += 1) {
        ctx.edits().preview((draft) => apply(draft, step))
      }
      const t0 = performance.now()
      ctx.edits().commit()
      commits.push(performance.now() - t0)
    }
    return commits.slice(warmup)
  }

  async function measureViewportSteps(
    steps: number,
    applyStep: (step: number, vp0: ViewportTransform) => ViewportTransform,
  ): Promise<ViewportOperationTiming> {
    const wallSamples: number[] = []
    const syncSamples: number[] = []
    const rafSamples: number[] = []
    const frameDeltas: number[] = []
    let maxRefreshAll = 0
    let maxRefreshSeg = 0
    let maxSegmentsProcessed = 0
    const vp0 = { ...ctx.getViewport() }
    const docHashBefore = documentSerializedHash(ctx.getDoc())
    const blockDigestBefore = blockPositionDigest(ctx.getDoc())
    const historyBefore = ctx.edits().historyCounts()
    let renderPipelinePeak = emptyRenderPipeline()
    let longTaskObserver: PerformanceObserver | undefined

    setBenchInstrumentation(instrumentation)
    if (instrumentation && typeof PerformanceObserver !== 'undefined') {
      try {
        longTaskObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            recordLongTask(entry.duration)
          }
        })
        longTaskObserver.observe({ type: 'longtask', buffered: true } as PerformanceObserverInit)
      } catch {
        longTaskObserver = undefined
      }
    }

    for (let sample = 0; sample < warmup + measuredSamples; sample += 1) {
      if (instrumentation) resetBenchInstrumentation()
      ctx.setViewport({ ...vp0 })
      const tWall0 = performance.now()
      let syncAcc = 0
      let rafAcc = 0
      for (let step = 0; step < steps; step += 1) {
        const target = applyStep(step, vp0)
        const tSync = performance.now()
        ctx.setViewport(target)
        syncAcc += performance.now() - tSync
        const tRaf = performance.now()
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        const afterRaf = performance.now()
        const delta = afterRaf - tRaf
        rafAcc += delta
        frameDeltas.push(delta)
      }
      wallSamples.push(performance.now() - tWall0)
      syncSamples.push(syncAcc)
      rafSamples.push(rafAcc)
      const snap = snapshotBenchInstrumentation()
      maxRefreshAll = Math.max(maxRefreshAll, snap.refreshAllCalls)
      maxRefreshSeg = Math.max(maxRefreshSeg, snap.refreshSegmentCalls)
      maxSegmentsProcessed = Math.max(maxSegmentsProcessed, snap.segmentsProcessedOnRefreshAll)
      if (instrumentation) {
        renderPipelinePeak = peakRenderPipeline(renderPipelinePeak, snapshotRenderPipelineInstrumentation())
      }
    }

    longTaskObserver?.disconnect()

    const docHashAfter = documentSerializedHash(ctx.getDoc())
    const blockDigestAfter = blockPositionDigest(ctx.getDoc())
    const historyAfter = ctx.edits().historyCounts()
    const finalVp = ctx.getViewport()
    ctx.setViewport(vp0)
    setBenchInstrumentation(false)

    const measuredWall = wallSamples.slice(warmup)
    const s = stats(measuredWall)
    const perStep = stats(measuredWall.map((wall) => wall / Math.max(1, steps)))

    const result: ViewportOperationTiming = {
      steps,
      samples: s.samples,
      medianMs: s.median,
      p95: s.p95,
      max: s.max,
      minMs: s.min,
      perStepMs: perStep,
      diagnostics: {
        timingAttributionId: VIEWPORT_TIMING_ATTRIBUTION_ID,
        syncSetViewportMs: stats(syncSamples.slice(warmup)),
        rafWaitMs: stats(rafSamples.slice(warmup)),
        frameIntervalMs: stats(frameDeltas),
        refreshAllCallsMax: maxRefreshAll,
        refreshSegmentCallsMax: maxRefreshSeg,
        refreshSegmentsProcessedMax: maxSegmentsProcessed,
        documentHashUnchanged: docHashBefore === docHashAfter,
        blockPositionsUnchanged: blockDigestBefore === blockDigestAfter,
        historyPastUnchanged: historyBefore.past === historyAfter.past,
        historyFutureUnchanged: historyBefore.future === historyAfter.future,
        gesturing: historyAfter.gesturing,
        initialZoom: vp0.zoom,
        finalZoom: finalVp.zoom,
        renderPipelineInstrumentationId: instrumentation ? RENDER_PIPELINE_INSTRUMENTATION_ID : undefined,
        renderPipelinePeak: instrumentation ? renderPipelinePeak : undefined,
      },
    }

    return result
  }

  function toGestureMetrics(previewWall: number[], commitTimes: number[], steps: number): D5d0cGestureMetrics {
    const wall = stats(previewWall)
    const commit = stats(commitTimes)
    return {
      samples: wall.samples,
      previewSteps: steps,
      previewWallMs: { median: wall.median, p95: wall.p95, max: wall.max },
      rafSamples: 0,
      frameDeltaMs: { median: 0, p95: 0, max: 0 },
      commitMs: { median: commit.median, p95: commit.p95, max: commit.max },
      instrumentationOff: !instrumentation,
    }
  }

  return {
    async loadRecipe(input) {
      const config = normalizeBenchGenConfig(input as BenchGenConfig)
      const tGen0 = performance.now()
      const result = generateBenchDocument(config)
      const generateMs = performance.now() - tGen0
      const tInst0 = performance.now()
      ctx.openInstalled(createProject(`Benchmark ${config.topology}/${config.blocks}`, result.doc), 'Benchmark recipe loaded.')
      await nextTick()
      const installMs = performance.now() - tInst0
      ctx.fitViewport()
      await nextTick()
      await applyViewportBenchMode(ctx, viewportMode)
      const { settleMs } = await settleFrames(3)
      const valid = validateBenchDocument(ctx.getDoc())
      if (!valid.ok) throw new Error(valid.errors[0] ?? 'validate failed')
      return {
        generateMs,
        installMs,
        mountSettleMs: settleMs,
        segmentCount: result.actual.segments,
        blockCount: result.actual.blocks,
        hash: result.hash,
      }
    },

    async measureBlockDragPreview(blockIndex = 0) {
      const doc = ctx.getDoc()
      const block = gestureBlock(doc, blockIndex)
      const baseX = block.x
      const baseY = block.y
      const { previewWall, previewSteps: steps, editingDiagnostics } = await runPreviewLoop(
        (draft, step) => moveBlock(draft, block.id, baseX + step, baseY),
        previewSteps,
        instrumentation,
      )
      return { ...toGestureMetrics(previewWall, [], steps), editingDiagnostics }
    },

    async measureBlockDragCommit(blockIndex = 0) {
      const block = gestureBlock(ctx.getDoc(), blockIndex)
      const baseX = block.x
      const baseY = block.y
      const previewWall: number[] = []
      const commitTimes: number[] = []
      let editingPeak = emptyEditingDiagnostics(previewSteps)
      setBenchInstrumentation(instrumentation)
      for (let sample = 0; sample < warmup + measuredSamples; sample += 1) {
        if (instrumentation) resetBenchInstrumentation()
        beginBenchGesture(ctx)
        const t0 = performance.now()
        for (let step = 0; step < previewSteps; step += 1) {
          ctx.edits().preview((draft) => moveBlock(draft, block.id, baseX + step, baseY))
        }
        previewWall.push(performance.now() - t0)
        const tC = performance.now()
        ctx.edits().commit()
        commitTimes.push(performance.now() - tC)
        if (instrumentation) {
          editingPeak = mergeEditingDiagnosticsPeak(
            editingPeak,
            snapshotBenchInstrumentation(),
            snapshotEditingInstrumentation(),
            snapshotRenderPipelineInstrumentation(),
            previewSteps,
          )
        }
      }
      setBenchInstrumentation(false)
      return {
        ...toGestureMetrics(previewWall.slice(warmup), commitTimes.slice(warmup), previewSteps),
        editingDiagnostics: instrumentation ? editingPeak : undefined,
      }
    },

    async measureResizePreview(blockIndex = 0) {
      const block = gestureBlock(ctx.getDoc(), blockIndex)
      const w0 = block.width
      const h0 = block.height
      const resizeSteps = Math.min(40, previewSteps)
      const { previewWall, editingDiagnostics } = await runPreviewLoop((draft, step) => {
        setBlockFields(draft, block.id, { width: w0 + step, height: h0 + (step % 3) })
      }, resizeSteps, instrumentation)
      ctx.edits().cancel()
      const commits = await measureCommitAfterPreview((draft, step) => {
        setBlockFields(draft, block.id, { width: w0 + step, height: h0 + (step % 3) })
      }, resizeSteps)
      return { ...toGestureMetrics(previewWall, commits, resizeSteps), editingDiagnostics }
    },

    async measurePortPreview() {
      const port = ctx.getDoc().ports[0]
      if (!port) throw new Error('No port')
      const t0 = port.t ?? 0.5
      const portSteps = Math.min(30, previewSteps)
      const { previewWall, editingDiagnostics } = await runPreviewLoop(
        (draft, step) => placePort(draft, port.id, port.side, Math.min(0.92, t0 + step * 0.01)),
        portSteps,
        instrumentation,
      )
      ctx.edits().cancel()
      const commits = await measureCommitAfterPreview(
        (draft, step) => placePort(draft, port.id, port.side, Math.min(0.92, t0 + step * 0.01)),
        portSteps,
      )
      return { ...toGestureMetrics(previewWall, commits, portSteps), editingDiagnostics }
    },

    async measurePan() {
      return measureViewportSteps(40, (step, vp0) => ({
        x: vp0.x + step * 4,
        y: vp0.y + step * 2,
        zoom: vp0.zoom,
      }))
    },

    async measureZoom() {
      return measureViewportSteps(20, (step, vp0) => ({
        x: vp0.x,
        y: vp0.y,
        zoom: Math.min(2, Math.max(0.35, vp0.zoom + step * 0.02)),
      }))
    },

    async measureUndoRedo() {
      const block = gestureBlock(ctx.getDoc(), 0)
      const undos: number[] = []
      const redos: number[] = []
      for (let sample = 0; sample < warmup + measuredSamples; sample += 1) {
        ctx.edits().execute((draft) => moveBlock(draft, block.id, block.x + 20, block.y))
        const tu0 = performance.now()
        ctx.edits().undo()
        undos.push(performance.now() - tu0)
        const tr0 = performance.now()
        ctx.edits().redo()
        redos.push(performance.now() - tr0)
      }
      return {
        undoMs: stats(undos.slice(warmup)),
        redoMs: stats(redos.slice(warmup)),
      }
    },

    verifyDragPreviewSemantics(blockIndex = 0) {
      const doc = ctx.getDoc()
      const block = gestureBlock(doc, blockIndex)
      const snap = `${doc.blocks.length}:${doc.segments.length}:${block.x}:${block.y}`
      beginBenchGesture(ctx)
      for (let step = 0; step < previewSteps; step += 1) {
        ctx.edits().preview((draft) => moveBlock(draft, block.id, block.x + step, block.y))
      }
      const afterPreview = ctx.getDoc().blocks.find((item) => item.id === block.id)
      const expectedX = block.x + previewSteps - 1
      const previewOk = afterPreview?.x === expectedX
      ctx.edits().cancel()
      const restored = ctx.getDoc().blocks.find((item) => item.id === block.id)
      const cancelOk = restored?.x === block.x
      const snapAfter = `${ctx.getDoc().blocks.length}:${ctx.getDoc().segments.length}:${restored?.x}:${restored?.y}`
      const ok = Boolean(previewOk && cancelOk && snap === snapAfter)
      return {
        ok,
        message: ok
          ? 'browser preview+cancel semantics ok'
          : `preview ok=${previewOk} cancel ok=${cancelOk}`,
      }
    },
  }
}

export const BROWSER_ONLY_OPS = new Set<BenchmarkOperationId>([
  'installMount',
  'blockDragPreview',
  'blockDragCommit',
  'resizeBlock',
  'placePort',
  'pan',
  'zoom',
  'undo',
  'redo',
])

export const NODE_ONLY_OPS = new Set<BenchmarkOperationId>(['moveBlock', 'parseLoad', 'serialize', 'refreshAll', 'refreshSegment', 'historyTransact', 'historyTransactProject'])

export const FUTURE_OPS = new Set<BenchmarkOperationId>(['pointerDrag'])
// pointerDrag → C2e; detailed P4/P5 attribution → C2d. Browser blockDragPreview is P4-class (not Node P3).