/**
 * D5d.0-C2b — shared benchmark engine (no Node fs/DOM/Vue).
 */

import type { BenchmarkOperationId, BenchmarkRecipe, EffectiveMeasurementDefinition } from './definitions'
import { recipeKey } from './definitions'
import { durationStatsMs, type DurationStatsMs } from '../core/d5d0bStats'
import type { BenchmarkRunStatus, DefinitionFingerprint } from './results'
import { acceptedForBaselineCompare, fingerprintFromEffective } from './results'
import type { CorrectnessStatus, ExecutionStatus } from './results'
import type { CorrectnessVerdict } from './correctness'

export type BenchClock = {
  now(): number
}

export const defaultClock: BenchClock = {
  now(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now()
  },
}

export type CancellationKind = 'none' | 'cooperative' | 'recipe_timeout' | 'total_timeout'

export type ExecutionLimits = {
  /** Checked only at operation / preview-step boundaries (cannot stop mid-sync JS). */
  recipeTimeoutMs: number
  totalTimeoutMs?: number
  signal?: AbortSignal
}

export type BenchProgressEvent = {
  recipeIndex: number
  recipeTotal: number
  recipeKey: string
  phase: string
  /** 0–100 within the current recipe. */
  recipePercent: number
}

export type TimedSampleBatch = {
  warmup: number
  samples: number
  timings: number[]
  cancelled: CancellationKind
}

export type OperationMeasureContext = {
  definition: EffectiveMeasurementDefinition
  recipe: BenchmarkRecipe
  limits: ExecutionLimits
  clock: BenchClock
  signal: AbortSignal
  onProgress(phase: string, recipePercent: number): void
  /** Cooperative cancel / elapsed limit before the next timed iteration. */
  checkBoundary(label: string): CancellationKind
}

export type OperationInstrumentationPeak = {
  refreshAllCallsPeak?: number
  refreshSegmentCallsPeak?: number
  segmentsProcessedPeak?: number
  editPreviewBaselineRestoresPeak?: number
  projectPreviewBaselineRestoresPeak?: number
  projectPreviewSheetLocalRestoresPeak?: number
  projectPreviewActiveDocumentClonesPeak?: number
  projectPreviewInactiveDocumentAliasesPeak?: number
  projectGestureBaselineCapturesPeak?: number
  editCommitSerializeCallsPeak?: number
  projectCommitSerializeCallsPeak?: number
}

export type OperationMeasureResult = {
  operation: BenchmarkOperationId
  durationMs: DurationStatsMs
  /** Optional sub-phase stats (e.g. P3 preview vs commit). */
  phases?: Record<string, DurationStatsMs>
  instrumentationPeak?: OperationInstrumentationPeak
  correctness: CorrectnessStatus
  correctnessNotes: string[]
  verdicts: CorrectnessVerdict[]
  cancellation: CancellationKind
  notes: string[]
}

export type RecipeMeasureInput = {
  definition: EffectiveMeasurementDefinition
  recipe: BenchmarkRecipe
  limits: ExecutionLimits
  clock?: BenchClock
  signal?: AbortSignal
  onProgress?: (event: BenchProgressEvent) => void
  onRecipeComplete?: (partial: RecipeMeasureResult) => void
  measureOperation: (ctx: OperationMeasureContext, operation: BenchmarkOperationId) => OperationMeasureResult | null
}

export type RecipeCounts = {
  blocks: number
  segments: number
  ports: number
  nets: number
  serializedDocBytes: number
  serializedProjectBytes: number
  documentHash: string
}

export type RecipeMeasureResult = {
  recipeKey: string
  recipe: BenchmarkRecipe
  fingerprint: DefinitionFingerprint
  counts: RecipeCounts
  operations: OperationMeasureResult[]
  status: BenchmarkRunStatus
  cancellation: CancellationKind
  errors: string[]
  omitted: string[]
}

export function makeSignal(parent?: AbortSignal): AbortSignal {
  if (parent) return parent
  return new AbortController().signal
}

export function timeBatch(
  ctx: OperationMeasureContext,
  runOnce: (index: number) => void,
): TimedSampleBatch {
  const { definition, clock, signal, limits } = ctx
  const warmup = definition.warmup
  const samples = definition.measuredSamples
  let cancelled: CancellationKind = 'none'
  for (let index = 0; index < warmup; index += 1) {
    const gate = ctx.checkBoundary(`warmup ${index + 1}/${warmup}`)
    if (gate !== 'none') {
      cancelled = gate
      return { warmup, samples, timings: [], cancelled }
    }
    if (signal.aborted) {
      cancelled = 'cooperative'
      return { warmup, samples, timings: [], cancelled }
    }
    runOnce(index)
  }
  const timings: number[] = []
  for (let index = 0; index < samples; index += 1) {
    const gate = ctx.checkBoundary(`sample ${index + 1}/${samples}`)
    if (gate !== 'none') {
      cancelled = gate
      break
    }
    if (signal.aborted) {
      cancelled = 'cooperative'
      break
    }
    const t0 = clock.now()
    runOnce(warmup + index)
    timings.push(clock.now() - t0)
  }
  return { warmup, samples, timings, cancelled }
}

export function statsFromBatch(batch: TimedSampleBatch): DurationStatsMs {
  return durationStatsMs(batch.timings)
}

export function runRecipeMeasure(input: RecipeMeasureInput): RecipeMeasureResult {
  const clock = input.clock ?? defaultClock
  const signal = makeSignal(input.signal)
  const limits = input.limits
  const recipeStarted = clock.now()
  const errors: string[] = []
  const omitted: string[] = []
  const operations: OperationMeasureResult[] = []
  let cancellation: CancellationKind = 'none'

  const checkRecipeBoundary = (): CancellationKind => {
    if (signal.aborted) return 'cooperative'
    if (clock.now() - recipeStarted > limits.recipeTimeoutMs) return 'recipe_timeout'
    return 'none'
  }

  const fingerprint = fingerprintFromEffective(input.definition)
  const ctxBase: OperationMeasureContext = {
    definition: input.definition,
    recipe: input.recipe,
    limits,
    clock,
    signal,
    onProgress: () => {},
    checkBoundary: checkRecipeBoundary,
  }

  const opList = input.definition.operations
  for (let opIndex = 0; opIndex < opList.length; opIndex += 1) {
    const operation = opList[opIndex]!
    const gate = checkRecipeBoundary()
    if (gate !== 'none') {
      cancellation = gate
      omitted.push(...opList.slice(opIndex))
      break
    }
    const ctx: OperationMeasureContext = {
      ...ctxBase,
      onProgress(phase, recipePercent) {
        input.onProgress?.({
          recipeIndex: 0,
          recipeTotal: 1,
          recipeKey: recipeKey(input.recipe),
          phase,
          recipePercent,
        })
      },
    }
    const measured = input.measureOperation(ctx, operation)
    if (!measured) {
      omitted.push(operation)
      continue
    }
    operations.push(measured)
    if (measured.cancellation !== 'none') cancellation = measured.cancellation
  }

  const correctness: CorrectnessStatus = operations.every((op) => op.correctness === 'pass' || op.correctness === 'skipped')
    ? operations.some((op) => op.correctness === 'fail')
      ? 'fail'
      : 'pass'
    : 'fail'
  const execution: ExecutionStatus =
    cancellation === 'cooperative'
      ? 'cancelled'
      : cancellation === 'recipe_timeout' || cancellation === 'total_timeout'
        ? 'timeout'
        : errors.length
          ? 'execution_fail'
          : operations.length < opList.length
            ? 'incomplete'
            : 'success'

  const status: BenchmarkRunStatus = { execution, correctness }
  const result: RecipeMeasureResult = {
    recipeKey: recipeKey(input.recipe),
    recipe: input.recipe,
    fingerprint,
    counts: {
      blocks: 0,
      segments: 0,
      ports: 0,
      nets: 0,
      serializedDocBytes: 0,
      serializedProjectBytes: 0,
      documentHash: '',
    },
    operations,
    status,
    cancellation,
    errors,
    omitted,
  }
  input.onRecipeComplete?.(result)
  return result
}

export function mergeRecipeCounts(result: RecipeMeasureResult, counts: RecipeCounts): RecipeMeasureResult {
  return { ...result, counts }
}

export function baselineAccepted(result: RecipeMeasureResult): boolean {
  return acceptedForBaselineCompare(result.status) && result.operations.every((op) => op.correctness === 'pass')
}