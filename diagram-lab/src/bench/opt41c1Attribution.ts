/**
 * OPT-4.1c.1 — C/75 single-block scoped preview attribution (browser).
 */

import { nextTick } from 'vue'
import type { BenchmarkStageContext } from './browserAdapter'
import { moveBlocksGroup } from '../core/geometry'
import { setBlockPlacementPreviewMovedIds } from '../core/gestureGeometryContext'
import { setBenchInstrumentation } from '../core/benchInstrumentation'
import { resetEditingInstrumentation, snapshotEditingInstrumentation } from '../core/editingInstrumentation'
import { resetGeometryPlacementInstrumentation, snapshotGeometryPlacementInstrumentation } from '../core/geometryPlacementInstrumentation'
import { resetPresentationPublicationInstrumentation, snapshotPresentationPublicationInstrumentation } from '../core/presentationPublicationInstrumentation'
import { resetRenderPipelineInstrumentation, snapshotRenderPipelineInstrumentation } from '../core/renderPipelineInstrumentation'
import { resetNetArrowAnalysisInstrumentation, snapshotNetArrowAnalysisInstrumentation } from '../core/wireArrowheads'
import { resetSemanticNetArrowInstrumentation, snapshotSemanticNetArrowInstrumentation } from '../core/gestureSemanticNetArrow'
import { resetC2eGestureCounters, snapshotC2eGestureCounters } from '../core/c2eInstrumentation'
import {
  resetPreviewAttributionTiming,
  setPreviewAttributionTiming,
  snapshotPreviewAttributionTiming,
} from '../core/previewAttributionTiming'
import {
  resetBlockNodeAttribution,
  setBlockNodeAttributionEnabled,
  snapshotBlockNodeAttribution,
} from '../core/blockNodeAttribution'
import { analyzeBlockEditTarget } from './editingTarget'
import { durationStatsMs, type DurationStatsMs } from '../core/d5d0bStats'

const PREVIEW_STEPS = 10

export function beginBenchGesture(ctx: BenchmarkStageContext): void {
  const session = ctx.edits() as {
    begin: (opts?: { activeDocumentId: string; previewRestore: 'sheet-local' }) => void
  }
  session.begin({ activeDocumentId: ctx.getDoc().id, previewRestore: 'sheet-local' })
}

export function applyScopedPreview(ctx: BenchmarkStageContext, blockId: string, baseX: number, baseY: number, step: number): void {
  setBlockPlacementPreviewMovedIds(new Set([blockId]))
  ctx.edits().preview((draft) => {
    moveBlocksGroup(draft, new Map([[blockId, { x: baseX + step * 7, y: baseY + step * 4 }]]))
  })
}

export function snapshotCounters() {
  return {
    c2e: snapshotC2eGestureCounters(),
    editing: snapshotEditingInstrumentation(),
    geometry: snapshotGeometryPlacementInstrumentation(),
    presentation: snapshotPresentationPublicationInstrumentation(),
    render: snapshotRenderPipelineInstrumentation(),
    netArrow: snapshotNetArrowAnalysisInstrumentation(),
    semanticNetArrow: snapshotSemanticNetArrowInstrumentation(),
    timing: snapshotPreviewAttributionTiming(),
    blockNode: snapshotBlockNodeAttribution(),
  }
}

function domSvgCounts(): {
  wirePaths: number
  labelGroups: number
  junctionDots: number
  flowNodes: number
  blockNodeUpdates: number
} {
  return {
    wirePaths: document.querySelectorAll('.wires path, .wires line').length,
    labelGroups: document.querySelectorAll('.labels g').length,
    junctionDots: document.querySelectorAll('.junctions circle, [data-junction]').length,
    flowNodes: document.querySelectorAll('.vue-flow__node').length,
    blockNodeUpdates: snapshotRenderPipelineInstrumentation().blockNodeUpdateCalls,
  }
}

export type Opt41c1RunRow = {
  runIndex: number
  previewSteps: number
  syncPreviewWallMs: DurationStatsMs
  perStepSyncMs: DurationStatsMs
  counters: ReturnType<typeof snapshotCounters>
}

export type Opt41c1S1Result = {
  scenario: 'S1-sync'
  warmup: number
  measuredRuns: number
  steps: number
  runs: Opt41c1RunRow[]
  medianRunWallMs: number
  medianPerStepMs: number
}

export type Opt41c1S2StepSample = {
  step: number
  syncMs: number
  settleMs: number
  frameDeltas: number[]
}

export type Opt41c1S2Result = {
  scenario: 'S2-paced'
  steps: number
  totalWallMs: number
  syncAccumMs: number
  settleAccumMs: number
  stepsSamples: Opt41c1S2StepSample[]
  counters: ReturnType<typeof snapshotCounters>
}

export type Opt41c1S3Result = {
  scenario: 'S3-pointer'
  pointerMoves: number
  holdMs: number
  holdPreviewsDelta: number
  holdBlockNodeDelta: number
  syncGestureMs: number
  settleAfterUpMs: number
  countersMid: ReturnType<typeof snapshotCounters>
  countersAfter: ReturnType<typeof snapshotCounters>
  checks: {
    scopedDuringDrag: boolean
    rebindDuringPreview: number
    previews: number
  }
}

export function recipeFingerprint(ctx: BenchmarkStageContext, blockIndex = 0) {
  const doc = ctx.getDoc()
  const profile = analyzeBlockEditTarget(doc, blockIndex)
  return {
    blocks: doc.blocks.length,
    segments: doc.segments.length,
    ports: doc.ports.length,
    labels: doc.labels.length,
    junctions: doc.junctions.length,
    blockIndex,
    profile,
    dom: domSvgCounts(),
  }
}

export async function runOpt41c1S1(
  ctx: BenchmarkStageContext,
  opts: { warmup: number; measuredRuns: number; instrumented: boolean },
): Promise<Opt41c1S1Result> {
  setBenchInstrumentation(opts.instrumented)
  setPreviewAttributionTiming(opts.instrumented)
  setBlockNodeAttributionEnabled(opts.instrumented)
  const block = ctx.getDoc().blocks[0]
  if (!block) throw new Error('no block 0')
  const baseX = block.x
  const baseY = block.y
  const runs: Opt41c1RunRow[] = []
  const runWalls: number[] = []
  for (let run = 0; run < opts.warmup + opts.measuredRuns; run += 1) {
    resetPreviewAttributionTiming()
    resetEditingInstrumentation()
    resetGeometryPlacementInstrumentation()
    resetPresentationPublicationInstrumentation()
    resetRenderPipelineInstrumentation()
    resetNetArrowAnalysisInstrumentation()
    resetSemanticNetArrowInstrumentation()
    resetC2eGestureCounters()
    resetBlockNodeAttribution()
    beginBenchGesture(ctx)
    const stepTimes: number[] = []
    const tRun0 = performance.now()
    for (let step = 1; step <= PREVIEW_STEPS; step += 1) {
      const t0 = performance.now()
      applyScopedPreview(ctx, block.id, baseX, baseY, step)
      stepTimes.push(performance.now() - t0)
    }
    const wall = performance.now() - tRun0
    ctx.edits().cancel()
  if (run >= opts.warmup) {
      const syncPreviewWallMs = durationStatsMs([wall])
      const perStepSyncMs = durationStatsMs(stepTimes)
      runs.push({
        runIndex: run - opts.warmup,
        previewSteps: PREVIEW_STEPS,
        syncPreviewWallMs,
        perStepSyncMs,
        counters: snapshotCounters(),
      })
      runWalls.push(wall)
    }
    await nextTick()
  }
  setBenchInstrumentation(false)
  setPreviewAttributionTiming(false)
  setBlockNodeAttributionEnabled(false)
  const wallStats = durationStatsMs(runWalls)
  const perStepMedians = runs.map((r) => r.perStepSyncMs.median)
  return {
    scenario: 'S1-sync',
    warmup: opts.warmup,
    measuredRuns: opts.measuredRuns,
    steps: PREVIEW_STEPS,
    runs,
    medianRunWallMs: wallStats.median,
    medianPerStepMs: durationStatsMs(perStepMedians).median,
  }
}

export async function runOpt41c1S2(ctx: BenchmarkStageContext, instrumented: boolean): Promise<Opt41c1S2Result> {
  setBenchInstrumentation(instrumented)
  setPreviewAttributionTiming(instrumented)
  setBlockNodeAttributionEnabled(instrumented)
  resetPreviewAttributionTiming()
  resetEditingInstrumentation()
  resetGeometryPlacementInstrumentation()
  resetPresentationPublicationInstrumentation()
  resetRenderPipelineInstrumentation()
  resetNetArrowAnalysisInstrumentation()
  resetSemanticNetArrowInstrumentation()
  resetC2eGestureCounters()
  resetBlockNodeAttribution()
  const block = ctx.getDoc().blocks[0]!
  const baseX = block.x
  const baseY = block.y
  beginBenchGesture(ctx)
  const stepsSamples: Opt41c1S2StepSample[] = []
  let syncAccum = 0
  let settleAccum = 0
  const tAll0 = performance.now()
  for (let step = 1; step <= PREVIEW_STEPS; step += 1) {
    const t0 = performance.now()
    applyScopedPreview(ctx, block.id, baseX, baseY, step)
    const syncMs = performance.now() - t0
    syncAccum += syncMs
    let frameDeltas: number[] = []
    let last = performance.now()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    await nextTick()
    const now = performance.now()
    const delta = now - last
    frameDeltas = [delta]
    const settleMs = delta
    settleAccum += settleMs
    stepsSamples.push({ step, syncMs, settleMs, frameDeltas })
  }
  const totalWallMs = performance.now() - tAll0
  const counters = snapshotCounters()
  ctx.edits().cancel()
  setBenchInstrumentation(false)
  setPreviewAttributionTiming(false)
  setBlockNodeAttributionEnabled(false)
  return {
    scenario: 'S2-paced',
    steps: PREVIEW_STEPS,
    totalWallMs,
    syncAccumMs: syncAccum,
    settleAccumMs: settleAccum,
    stepsSamples,
    counters,
  }
}

export type Opt41c1TSettleSample = {
  step: number
  syncMs: number
  waitToRafMs: number
  rafToNextTickMs: number
  settleTotalMs: number
  longTasksMs: number
  blockNodeUpdatesDuringSettle: number
}

export type Opt41c1TSettleResult = {
  steps: number
  steadySamples: Opt41c1TSettleSample[]
  medians: {
    syncMs: number
    waitToRafMs: number
    rafToNextTickMs: number
    settleTotalMs: number
    longTasksMs: number
  }
  accounting: {
    syncAccum: number
    settleAccum: number
    wallAccum: number
    remainderMs: number
  }
  blockNode: ReturnType<typeof snapshotBlockNodeAttribution>
  timing: ReturnType<typeof snapshotPreviewAttributionTiming>
}

export async function runOpt41c1CaptureBreakdown(ctx: BenchmarkStageContext): Promise<{
  timing: ReturnType<typeof snapshotPreviewAttributionTiming>
  publication: ReturnType<typeof snapshotPresentationPublicationInstrumentation>
}> {
  setBenchInstrumentation(true)
  setPreviewAttributionTiming(true)
  resetPreviewAttributionTiming()
  resetPresentationPublicationInstrumentation()
  const block = ctx.getDoc().blocks[0]!
  beginBenchGesture(ctx)
  applyScopedPreview(ctx, block.id, block.x, block.y, 1)
  const timing = snapshotPreviewAttributionTiming()
  const publication = snapshotPresentationPublicationInstrumentation()
  ctx.edits().cancel()
  setBenchInstrumentation(false)
  setPreviewAttributionTiming(false)
  return { timing, publication }
}

const SETTLE_DETAIL_STEPS = 5

export async function runOpt41c1TSettleDetail(ctx: BenchmarkStageContext): Promise<Opt41c1TSettleResult> {
  setBenchInstrumentation(true)
  setPreviewAttributionTiming(true)
  setBlockNodeAttributionEnabled(true)
  resetPreviewAttributionTiming()
  resetBlockNodeAttribution()
  resetRenderPipelineInstrumentation()
  const block = ctx.getDoc().blocks[0]!
  const baseX = block.x
  const baseY = block.y
  beginBenchGesture(ctx)
  const steadySamples: Opt41c1TSettleSample[] = []
  let syncAccum = 0
  let settleAccum = 0
  let wallAccum = 0
  const longTaskObserver =
    typeof PerformanceObserver !== 'undefined'
      ? new PerformanceObserver(() => {
          /* drained per sample */
        })
      : undefined
  try {
    longTaskObserver?.observe({ type: 'longtask', buffered: false } as PerformanceObserverInit)
  } catch {
    // unsupported
  }
  for (let step = 1; step <= SETTLE_DETAIL_STEPS; step += 1) {
    const stepWall0 = performance.now()
    const t0 = performance.now()
    applyScopedPreview(ctx, block.id, baseX, baseY, step)
    const syncMs = performance.now() - t0
    const blockNodesBefore = snapshotRenderPipelineInstrumentation().blockNodeUpdateCalls
    let longTasksMs = 0
    const longTasks: PerformanceEntry[] = []
    const ltObs =
      typeof PerformanceObserver !== 'undefined'
        ? new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) longTasks.push(entry)
          })
        : undefined
    try {
      ltObs?.observe({ type: 'longtask', buffered: false } as PerformanceObserverInit)
    } catch {
      // ignored
    }
    const wait0 = performance.now()
    let rafAt = wait0
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => {
        rafAt = performance.now()
        resolve()
      }),
    )
    await nextTick()
    const nextDone = performance.now()
    ltObs?.disconnect()
    for (const entry of longTasks) longTasksMs += entry.duration
    const blockNodesAfter = snapshotRenderPipelineInstrumentation().blockNodeUpdateCalls
    const waitToRafMs = rafAt - wait0
    const rafToNextTickMs = nextDone - rafAt
    const settleTotalMs = nextDone - wait0
    const sample: Opt41c1TSettleSample = {
      step,
      syncMs,
      waitToRafMs,
      rafToNextTickMs,
      settleTotalMs,
      longTasksMs,
      blockNodeUpdatesDuringSettle: blockNodesAfter - blockNodesBefore,
    }
    if (step > 1) steadySamples.push(sample)
    syncAccum += syncMs
    settleAccum += settleTotalMs
    wallAccum += performance.now() - stepWall0
  }
  longTaskObserver?.disconnect()
  const medians = {
    syncMs: durationStatsMs(steadySamples.map((s) => s.syncMs)).median,
    waitToRafMs: durationStatsMs(steadySamples.map((s) => s.waitToRafMs)).median,
    rafToNextTickMs: durationStatsMs(steadySamples.map((s) => s.rafToNextTickMs)).median,
    settleTotalMs: durationStatsMs(steadySamples.map((s) => s.settleTotalMs)).median,
    longTasksMs: durationStatsMs(steadySamples.map((s) => s.longTasksMs)).median,
  }
  const timing = snapshotPreviewAttributionTiming()
  const blockNode = snapshotBlockNodeAttribution()
  ctx.edits().cancel()
  setBenchInstrumentation(false)
  setPreviewAttributionTiming(false)
  setBlockNodeAttributionEnabled(false)
  return {
    steps: SETTLE_DETAIL_STEPS,
    steadySamples,
    medians,
    accounting: {
      syncAccum,
      settleAccum,
      wallAccum,
      remainderMs: wallAccum - syncAccum - settleAccum,
    },
    blockNode,
    timing,
  }
}

export async function runOpt41c1ControlWallOnly(ctx: BenchmarkStageContext): Promise<{ medianPerStepMs: number; medianRunMs: number }> {
  setBenchInstrumentation(false)
  setPreviewAttributionTiming(false)
  setBlockNodeAttributionEnabled(false)
  const block = ctx.getDoc().blocks[0]!
  const baseX = block.x
  const baseY = block.y
  const walls: number[] = []
  const stepMedians: number[] = []
  for (let run = 0; run < 3; run += 1) {
    beginBenchGesture(ctx)
    const steps: number[] = []
    const t0 = performance.now()
    for (let step = 1; step <= PREVIEW_STEPS; step += 1) {
      const ts = performance.now()
      applyScopedPreview(ctx, block.id, baseX, baseY, step)
      steps.push(performance.now() - ts)
    }
    walls.push(performance.now() - t0)
    stepMedians.push(durationStatsMs(steps).median)
    ctx.edits().cancel()
    await nextTick()
  }
  return {
    medianRunMs: durationStatsMs(walls).median,
    medianPerStepMs: durationStatsMs(stepMedians).median,
  }
}