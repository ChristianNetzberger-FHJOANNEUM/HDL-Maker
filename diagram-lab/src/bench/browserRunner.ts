/**
 * C2c browser benchmark session — async, cooperative cancel, shared definitions.
 */

import { BENCHGEN_RECIPE_VERSION } from '../core/benchgen'
import { C2_CENTER_DEFINITION_ID, recipeKey, type BenchmarkOperationId, type BenchmarkRecipe } from './definitions'
import type { EffectiveMeasurementDefinition } from './definitions'
import {
  BROWSER_ONLY_OPS,
  createBrowserBenchBridge,
  type BenchmarkStageContext,
  type BrowserBenchSettings,
} from './browserAdapter'
import { fingerprintFromEffective, type BenchmarkRunStatus, type ExecutionStatus, type CorrectnessStatus, acceptedForBaselineCompare } from './results'
import { DURATION_STATS_AGGREGATION_ID, durationStatsMs } from '../core/d5d0bStats'
import type { ViewportBenchMode } from './definitions'
import { prepareRecipe } from './nodeMeasure'
import { verifyRecipeLoad } from './recipeCorrectness'
import { correctnessStatusFromVerdicts } from './recipeCorrectness'

export type BenchProgress = {
  recipeKey: string
  operation: string
  recipeIndex: number
  recipeTotal: number
  message: string
}

export type BrowserRecipeRow = {
  recipeKey: string
  recipe: BenchmarkRecipe
  fingerprint: ReturnType<typeof fingerprintFromEffective>
  counts: ReturnType<typeof prepareRecipe>['counts'] & { documentHash: string }
  operations: Array<{
    operation: BenchmarkOperationId
    median: number
    p95: number
    max: number
    samples: number
    perStepMedian?: number
    diagnostics?: {
      previewWallMedianMs?: number
      previewWallP95Ms?: number
      commitMedianMs?: number
      previewSteps?: number
      timingAttributionId?: string
      syncSetViewportMedianMs?: number
      rafWaitMedianMs?: number
      frameIntervalMedianMs?: number
      refreshAllCallsMax?: number
      refreshSegmentCallsMax?: number
      refreshSegmentsProcessedMax?: number
      documentHashUnchanged?: boolean
      blockPositionsUnchanged?: boolean
      historyPastUnchanged?: boolean
      historyFutureUnchanged?: boolean
      steps?: number
      renderPipelinePeak?: Record<string, number>
      editingInstrumentationId?: string
      editPreviewBaselineRestoresMax?: number
      editCommitSerializeCallsMax?: number
    }
    correctness: 'pass' | 'fail' | 'skipped'
    notes: string[]
  }>
  measurementEnvironment?: BenchMeasurementEnvironment
  status: BenchmarkRunStatus
  baselineAccepted: boolean
  errors: string[]
}

export type BenchMeasurementEnvironment = {
  capturedAt: number
  browserViewport: { width: number; height: number } | null
  diagramCanvasCss: { width: number; height: number }
  diagramTransform: { x: number; y: number; zoom: number }
  viewportMode: ViewportBenchMode
  sidePanelsOpen: boolean
  devicePixelRatio: number
  build: string
  statsAggregationId: typeof DURATION_STATS_AGGREGATION_ID
}

export type C2cBrowserSessionReport = {
  benchmarkDefinitionId: typeof C2_CENTER_DEFINITION_ID
  generatorVersion: typeof BENCHGEN_RECIPE_VERSION
  statsAggregationId: typeof DURATION_STATS_AGGREGATION_ID
  runtime: 'browser'
  profileId: string
  sessionStatus: ExecutionStatus
  elapsedMs: number
  environment: Record<string, unknown>
  limits: { note: string; recipeTimeoutMs: number }
  recipes: BrowserRecipeRow[]
  limitations: string[]
}

export type RunBrowserSessionOptions = {
  ctx: BenchmarkStageContext
  definitions: EffectiveMeasurementDefinition[]
  profileId: string
  signal?: AbortSignal
  recipeTimeoutMs?: number
  onProgress?: (event: BenchProgress) => void
  onPartialReport?: (report: C2cBrowserSessionReport) => void
  yieldToUi?: () => Promise<void>
}

function captureMeasurementEnvironment(
  ctx: BenchmarkStageContext,
  viewportMode: ViewportBenchMode,
): BenchMeasurementEnvironment {
  return {
    capturedAt: performance.now(),
    browserViewport:
      typeof window !== 'undefined' ? { width: window.innerWidth, height: window.innerHeight } : null,
    diagramCanvasCss: ctx.getCanvasSize(),
    diagramTransform: { ...ctx.getViewport() },
    viewportMode,
    sidePanelsOpen: ctx.getSidePanelsOpen(),
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio : 1,
    build: import.meta.env.MODE,
    statsAggregationId: DURATION_STATS_AGGREGATION_ID,
  }
}

function captureBrowserEnvironment(
  ctx: BenchmarkStageContext,
  viewportMode: ViewportBenchMode,
): Record<string, unknown> {
  const measurement = captureMeasurementEnvironment(ctx, viewportMode)
  return {
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    ...measurement,
    benchViewport: measurement.diagramTransform,
  }
}

function recipeCorrectnessOnCancel(row: BrowserRecipeRow): CorrectnessStatus {
  return row.operations.some((op) => op.correctness === 'fail') ? 'fail' : 'not_run'
}

function wasAborted(signal?: AbortSignal): boolean {
  return Boolean(signal?.aborted)
}

function finalizeRecipeRow(row: BrowserRecipeRow, errors: string[]): void {
  const correctnessFail = row.operations.some((op) => op.correctness === 'fail')
  if (row.status.execution === 'cancelled') {
    row.errors = errors
    row.baselineAccepted = false
    row.status = { execution: 'cancelled', correctness: recipeCorrectnessOnCancel(row) }
    return
  }
  if (row.status.execution === 'timeout' || row.status.execution === 'execution_fail') {
    row.errors = errors
    row.baselineAccepted = false
    row.status = {
      execution: row.status.execution,
      correctness: correctnessFail ? 'fail' : 'not_run',
    }
    return
  }
  if (row.status.execution === 'incomplete') {
    row.errors = errors
    row.baselineAccepted = false
    row.status = { execution: 'incomplete', correctness: correctnessFail ? 'fail' : 'not_run' }
    return
  }
  if (row.status.execution !== 'success') {
    row.errors = errors
    row.baselineAccepted = false
    if (correctnessFail) row.status = { ...row.status, correctness: 'fail' }
    return
  }
  if (row.status.execution === 'success' && row.errors.length === 0 && errors.length) {
    row.status = { execution: 'incomplete', correctness: correctnessFail ? 'fail' : row.status.correctness }
  } else if (row.status.execution === 'success') {
    row.status = {
      execution: 'success',
      correctness: correctnessFail ? 'fail' : row.status.correctness === 'fail' ? 'fail' : 'pass',
    }
  }
  row.baselineAccepted = acceptedForBaselineCompare(row.status) && !correctnessFail
  row.errors = errors
}

export async function runBrowserBenchmarkSession(options: RunBrowserSessionOptions): Promise<C2cBrowserSessionReport> {
  const { ctx, definitions, profileId, signal, onProgress, onPartialReport, yieldToUi } = options
  const recipeTimeoutMs = options.recipeTimeoutMs ?? 240_000
  const sessionStarted = performance.now()
  const recipes: BrowserRecipeRow[] = []
  const limitations = [
    'Browser blockDragPreview uses project EditSession/TransactionManager path (P4-class), not Node P3.',
    'moveBlock (P1) and P3 probes are Node-only — not executed in this session.',
    'Pan/zoom include rAF; not isolated from viewport paint costs.',
    'Cancel/timeout only checked between recipes and operations.',
    'blockDragCommit reports commitMs median; previewWallMs noted per sample before commit.',
  ]

  const viewportMode = definitions[0]?.viewportMode ?? 'fit'

  const emitPartial = (sessionStatus: ExecutionStatus) => {
    onPartialReport?.(buildBrowserSessionReport({
      recipes,
      profileId,
      ctx,
      viewportMode,
      recipeTimeoutMs,
      limitations,
      sessionStatus,
      sessionStarted,
    }))
  }

  recipeLoop: for (let index = 0; index < definitions.length; index += 1) {
    if (wasAborted(signal)) break recipeLoop
    const definition = definitions[index]!
    const started = performance.now()
    const prepared = prepareRecipe(definition.recipe)
    const errors: string[] = [...prepared.errors]
    const row: BrowserRecipeRow = {
      recipeKey: recipeKey(definition.recipe),
      recipe: definition.recipe,
      fingerprint: fingerprintFromEffective(definition),
      counts: { ...prepared.counts, documentHash: prepared.documentHash },
      operations: [],
      status: { execution: 'success', correctness: 'pass' },
      baselineAccepted: false,
      errors,
    }

    if (prepared.errors.length) {
      row.status = { execution: 'execution_fail', correctness: 'fail' }
      recipes.push(row)
      continue
    }

    const settings: BrowserBenchSettings = {
      warmup: definition.warmup,
      measuredSamples: definition.measuredSamples,
      previewSteps: definition.previewSteps,
      instrumentation: definition.instrumentation,
      viewportMode: definition.viewportMode,
    }
    const bridge = createBrowserBenchBridge(ctx, settings)

    onProgress?.({
      recipeKey: row.recipeKey,
      operation: 'prepare',
      recipeIndex: index,
      recipeTotal: definitions.length,
      message: 'Loading recipe…',
    })

    if (performance.now() - started > recipeTimeoutMs) {
      row.status = { execution: 'timeout', correctness: 'not_run' }
      errors.push('recipe timeout before load')
      finalizeRecipeRow(row, errors)
      recipes.push(row)
      emitPartial('timeout')
      break recipeLoop
    }

    try {
      if (wasAborted(signal)) {
        row.status = { execution: 'cancelled', correctness: 'not_run' }
        errors.push('cancelled before load')
        finalizeRecipeRow(row, errors)
        recipes.push(row)
        emitPartial('cancelled')
        break recipeLoop
      }
      const load = await bridge.loadRecipe(definition.recipe)
      await yieldToUi?.()
      const loadVerdicts = verifyRecipeLoad(prepared.doc)
      if (definition.operations.includes('installMount')) {
        row.operations.push({
          operation: 'installMount',
          median: load.generateMs + load.installMs + load.mountSettleMs,
          p95: load.generateMs + load.installMs + load.mountSettleMs,
          max: load.generateMs + load.installMs + load.mountSettleMs,
          samples: 1,
          correctness: correctnessStatusFromVerdicts(loadVerdicts),
          notes: [`blocks=${load.blockCount}`, `segments=${load.segmentCount}`, `hash=${load.hash.slice(0, 12)}`],
        })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (wasAborted(signal)) {
        row.status = { execution: 'cancelled', correctness: 'not_run' }
        errors.push('cancelled during load')
        finalizeRecipeRow(row, errors)
        recipes.push(row)
        emitPartial('cancelled')
        break recipeLoop
      }
      row.status = { execution: 'execution_fail', correctness: 'fail' }
      errors.push(`load: ${message}`)
      finalizeRecipeRow(row, errors)
      recipes.push(row)
      emitPartial('incomplete')
      continue
    }

    row.measurementEnvironment = captureMeasurementEnvironment(ctx, definition.viewportMode)

    for (const operation of definition.operations) {
      if (wasAborted(signal)) {
        row.status = { execution: 'cancelled', correctness: 'not_run' }
        errors.push(`cancelled before ${operation}`)
        finalizeRecipeRow(row, errors)
        recipes.push(row)
        emitPartial('cancelled')
        break recipeLoop
      }
      if (operation === 'installMount' || !BROWSER_ONLY_OPS.has(operation)) continue
      if (NODE_ONLY_OP_SKIP.has(operation)) continue
      if (performance.now() - started > recipeTimeoutMs) {
        row.status = { execution: 'timeout', correctness: 'not_run' }
        row.errors.push(`timeout before ${operation}`)
        break
      }

      onProgress?.({
        recipeKey: row.recipeKey,
        operation,
        recipeIndex: index,
        recipeTotal: definitions.length,
        message: `Measuring ${operation}…`,
      })

      row.measurementEnvironment = captureMeasurementEnvironment(ctx, definition.viewportMode)

      try {
        const timing = await measureBrowserOperation(bridge, operation, definition.previewSteps)
        let correctness: 'pass' | 'fail' | 'skipped' = 'pass'
        const notes = [...timing.notes]
        if (operation === 'blockDragPreview' || operation === 'blockDragCommit') {
          const verify = bridge.verifyDragPreviewSemantics(0)
          correctness = verify.ok ? 'pass' : 'fail'
          if (!verify.ok) notes.push(verify.message)
        } else if (operation === 'pan' || operation === 'zoom') {
          const d = timing.diagnostics
          const ok =
            d?.documentHashUnchanged &&
            d.blockPositionsUnchanged &&
            d.historyPastUnchanged &&
            d.historyFutureUnchanged &&
            (d.refreshAllCallsMax ?? 0) === 0 &&
            (d.refreshSegmentCallsMax ?? 0) === 0
          correctness = ok ? 'pass' : 'fail'
          if (!ok) notes.push('viewport correctness invariant failed')
        }
        row.operations.push({
          operation,
          median: timing.durationMs.median,
          p95: timing.durationMs.p95,
          max: timing.durationMs.max,
          samples: timing.durationMs.samples,
          perStepMedian: timing.perStepMs?.median,
          diagnostics: timing.diagnostics,
          correctness,
          notes,
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (wasAborted(signal)) {
          row.status = { execution: 'cancelled', correctness: 'not_run' }
          errors.push(`cancelled during ${operation}`)
          finalizeRecipeRow(row, errors)
          recipes.push(row)
          emitPartial('cancelled')
          break recipeLoop
        }
        row.status = { execution: 'execution_fail', correctness: 'fail' }
        errors.push(`${operation}: ${message}`)
        finalizeRecipeRow(row, errors)
        recipes.push(row)
        emitPartial('incomplete')
        break recipeLoop
      }
      await yieldToUi?.()
    }

    if (wasAborted(signal)) break recipeLoop

    finalizeRecipeRow(row, errors)
    recipes.push(row)
    emitPartial('incomplete')
    onProgress?.({
      recipeKey: row.recipeKey,
      operation: 'done',
      recipeIndex: index,
      recipeTotal: definitions.length,
      message: 'Recipe complete',
    })
  }

  const canvasSizes = recipes
    .map((recipe) => recipe.measurementEnvironment?.diagramCanvasCss)
    .filter((size): size is { width: number; height: number } => Boolean(size && size.width > 0))
  if (canvasSizes.length > 1) {
    const first = canvasSizes[0]!
    const drifted = canvasSizes.some((size) => size.width !== first.width || size.height !== first.height)
    if (drifted) {
      limitations.push(
        'Diagram canvas CSS size varied between recipes or operations — treat cross-recipe paint/load comparability as reduced.',
      )
    }
  }

  const sessionStatus: ExecutionStatus = wasAborted(signal)
    ? 'cancelled'
    : recipes.length && recipes.every((recipe) => recipe.status.execution === 'success')
      ? 'success'
      : recipes.length
        ? 'incomplete'
        : 'success'

  return buildBrowserSessionReport({
    recipes,
    profileId,
    ctx,
    viewportMode,
    recipeTimeoutMs,
    limitations,
    sessionStatus,
    sessionStarted,
  })
}

function buildBrowserSessionReport(input: {
  recipes: BrowserRecipeRow[]
  profileId: string
  ctx: BenchmarkStageContext
  viewportMode: ViewportBenchMode
  recipeTimeoutMs: number
  limitations: string[]
  sessionStatus: ExecutionStatus
  sessionStarted: number
}): C2cBrowserSessionReport {
  return {
    benchmarkDefinitionId: C2_CENTER_DEFINITION_ID,
    generatorVersion: BENCHGEN_RECIPE_VERSION,
    statsAggregationId: DURATION_STATS_AGGREGATION_ID,
    runtime: 'browser',
    profileId: input.profileId,
    sessionStatus: input.sessionStatus,
    elapsedMs: Math.round((performance.now() - input.sessionStarted) * 10) / 10,
    environment: captureBrowserEnvironment(input.ctx, input.viewportMode),
    limits: {
      recipeTimeoutMs: input.recipeTimeoutMs,
      note: 'Cooperative cancel only; synchronous measurement loops cannot be interrupted mid-sample.',
    },
    recipes: [...input.recipes],
    limitations: input.limitations,
  }
}

const NODE_ONLY_OP_SKIP = new Set<BenchmarkOperationId>([
  'moveBlock',
  'parseLoad',
  'serialize',
  'refreshAll',
  'refreshSegment',
  'historyTransact',
  'historyTransactProject',
  'pointerDrag',
])

async function measureBrowserOperation(
  bridge: ReturnType<typeof createBrowserBenchBridge>,
  operation: BenchmarkOperationId,
  previewSteps: number,
): Promise<{
  durationMs: ReturnType<typeof durationStatsMs>
  perStepMs?: ReturnType<typeof durationStatsMs>
  diagnostics?: BrowserRecipeRow['operations'][number]['diagnostics']
  notes: string[]
}> {
  switch (operation) {
    case 'blockDragPreview': {
      const g = await bridge.measureBlockDragPreview(0)
      const durationMs = { samples: g.samples, min: g.previewWallMs.median, ...g.previewWallMs }
      const per = durationStatsMs([g.previewWallMs.median / Math.max(1, g.previewSteps)])
      const d = g.editingDiagnostics
      return {
        durationMs,
        perStepMs: per,
        diagnostics: d
          ? {
              previewSteps: d.previewSteps,
              refreshAllCallsMax: d.refreshAllCallsMax,
              refreshSegmentCallsMax: d.refreshSegmentCallsMax,
              refreshSegmentsProcessedMax: d.refreshSegmentsProcessedMax,
              editingInstrumentationId: d.editingInstrumentationId,
              editPreviewBaselineRestoresMax: d.editPreviewBaselineRestoresMax,
              editCommitSerializeCallsMax: d.editCommitSerializeCallsMax,
              renderPipelinePeak: d.renderPipelinePeak,
            }
          : undefined,
        notes: [`previewSteps=${g.previewSteps}`, 'P4-class browser path (EditSession)'],
      }
    }
    case 'blockDragCommit': {
      const g = await bridge.measureBlockDragCommit(0)
      const durationMs = { samples: g.samples, min: g.commitMs.median, ...g.commitMs }
      const d = g.editingDiagnostics
      return {
        durationMs,
        diagnostics: {
          commitMedianMs: g.commitMs.median,
          previewWallMedianMs: g.previewWallMs.median,
          previewWallP95Ms: g.previewWallMs.p95,
          previewSteps: g.previewSteps,
          refreshAllCallsMax: d?.refreshAllCallsMax,
          refreshSegmentCallsMax: d?.refreshSegmentCallsMax,
          refreshSegmentsProcessedMax: d?.refreshSegmentsProcessedMax,
          editingInstrumentationId: d?.editingInstrumentationId,
          editPreviewBaselineRestoresMax: d?.editPreviewBaselineRestoresMax,
          editCommitSerializeCallsMax: d?.editCommitSerializeCallsMax,
          renderPipelinePeak: d?.renderPipelinePeak,
        },
        notes: [
          'metric=commitMs (median column is commit only)',
          `previewWallMs median=${g.previewWallMs.median.toFixed(2)} before commit (diagnostics)`,
          `previewSteps=${g.previewSteps}`,
        ],
      }
    }
    case 'resizeBlock': {
      const g = await bridge.measureResizePreview(0)
      const durationMs = { samples: g.samples, min: g.previewWallMs.median, ...g.previewWallMs }
      const d = g.editingDiagnostics
      return {
        durationMs,
        diagnostics: d
          ? {
              previewSteps: d.previewSteps,
              commitMedianMs: g.commitMs.median,
              refreshAllCallsMax: d.refreshAllCallsMax,
              refreshSegmentCallsMax: d.refreshSegmentCallsMax,
              refreshSegmentsProcessedMax: d.refreshSegmentsProcessedMax,
              editingInstrumentationId: d.editingInstrumentationId,
              editPreviewBaselineRestoresMax: d.editPreviewBaselineRestoresMax,
              renderPipelinePeak: d.renderPipelinePeak,
            }
          : { commitMedianMs: g.commitMs.median, previewSteps: g.previewSteps },
        notes: [`previewSteps=${g.previewSteps}`, 'resize preview metric is preview wall; commit in diagnostics'],
      }
    }
    case 'placePort': {
      const g = await bridge.measurePortPreview()
      const durationMs = { samples: g.samples, min: g.previewWallMs.median, ...g.previewWallMs }
      const d = g.editingDiagnostics
      return {
        durationMs,
        diagnostics: d
          ? {
              previewSteps: d.previewSteps,
              commitMedianMs: g.commitMs.median,
              refreshAllCallsMax: d.refreshAllCallsMax,
              refreshSegmentCallsMax: d.refreshSegmentCallsMax,
              refreshSegmentsProcessedMax: d.refreshSegmentsProcessedMax,
              editingInstrumentationId: d.editingInstrumentationId,
              editPreviewBaselineRestoresMax: d.editPreviewBaselineRestoresMax,
              renderPipelinePeak: d.renderPipelinePeak,
            }
          : { commitMedianMs: g.commitMs.median, previewSteps: g.previewSteps },
        notes: [`previewSteps=${g.previewSteps}`],
      }
    }
    case 'pan': {
      const g = await bridge.measurePan()
      const d = g.diagnostics
      const viewportOk =
        d?.documentHashUnchanged &&
        d.blockPositionsUnchanged &&
        d.historyPastUnchanged &&
        d.historyFutureUnchanged &&
        !d.gesturing &&
        (d.refreshAllCallsMax ?? 0) === 0 &&
        (d.refreshSegmentCallsMax ?? 0) === 0
      return {
        durationMs: {
          samples: g.samples,
          median: g.medianMs,
          p95: g.p95,
          max: g.max,
          min: g.minMs,
        },
        perStepMs: g.perStepMs,
        diagnostics: d
          ? {
              timingAttributionId: d.timingAttributionId,
              syncSetViewportMedianMs: d.syncSetViewportMs.median,
              rafWaitMedianMs: d.rafWaitMs.median,
              frameIntervalMedianMs: d.frameIntervalMs.median,
              refreshAllCallsMax: d.refreshAllCallsMax,
              refreshSegmentCallsMax: d.refreshSegmentCallsMax,
              refreshSegmentsProcessedMax: d.refreshSegmentsProcessedMax,
              documentHashUnchanged: d.documentHashUnchanged,
              blockPositionsUnchanged: d.blockPositionsUnchanged,
              historyPastUnchanged: d.historyPastUnchanged,
              historyFutureUnchanged: d.historyFutureUnchanged,
              steps: g.steps,
              renderPipelinePeak: d.renderPipelinePeak as unknown as Record<string, number>,
            }
          : undefined,
        notes: [
          `steps=${g.steps} per sample`,
          'explicit rAF wait after each setViewport (scheduling, not paint duration)',
          viewportOk ? 'viewport invariants pass' : 'viewport invariant violation — see diagnostics',
        ],
      }
    }
    case 'zoom': {
      const g = await bridge.measureZoom()
      const d = g.diagnostics
      const viewportOk =
        d?.documentHashUnchanged &&
        d.blockPositionsUnchanged &&
        d.historyPastUnchanged &&
        d.historyFutureUnchanged &&
        !d.gesturing &&
        (d.refreshAllCallsMax ?? 0) === 0 &&
        (d.refreshSegmentCallsMax ?? 0) === 0
      return {
        durationMs: {
          samples: g.samples,
          median: g.medianMs,
          p95: g.p95,
          max: g.max,
          min: g.minMs,
        },
        perStepMs: g.perStepMs,
        diagnostics: d
          ? {
              timingAttributionId: d.timingAttributionId,
              syncSetViewportMedianMs: d.syncSetViewportMs.median,
              rafWaitMedianMs: d.rafWaitMs.median,
              frameIntervalMedianMs: d.frameIntervalMs.median,
              refreshAllCallsMax: d.refreshAllCallsMax,
              refreshSegmentCallsMax: d.refreshSegmentCallsMax,
              refreshSegmentsProcessedMax: d.refreshSegmentsProcessedMax,
              documentHashUnchanged: d.documentHashUnchanged,
              blockPositionsUnchanged: d.blockPositionsUnchanged,
              historyPastUnchanged: d.historyPastUnchanged,
              historyFutureUnchanged: d.historyFutureUnchanged,
              steps: g.steps,
              renderPipelinePeak: d.renderPipelinePeak as unknown as Record<string, number>,
            }
          : undefined,
        notes: [
          `steps=${g.steps} per sample`,
          'explicit rAF wait after each setViewport (scheduling, not paint duration)',
          viewportOk ? 'viewport invariants pass' : 'viewport invariant violation — see diagnostics',
        ],
      }
    }
    case 'undo': {
      const g = await bridge.measureUndoRedo()
      return {
        durationMs: { ...g.undoMs },
        notes: ['undo portion of undo/redo pair'],
      }
    }
    case 'redo': {
      const g = await bridge.measureUndoRedo()
      return {
        durationMs: { ...g.redoMs },
        notes: ['redo portion of undo/redo pair'],
      }
    }
    default:
      throw new Error(`unsupported browser operation ${operation}`)
  }
}