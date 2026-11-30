/**
 * D5d.0-C2a — shared benchmark definitions (canonical ids, ops, metrics).
 * Historical artifacts keep their definition id; new runs use EFFECTIVE_DEFINITION when profile-bound.
 */

import type { BenchTopology, BenchWiring, BenchGeometry } from '../core/benchgen'
import { BENCHGEN_RECIPE_VERSION } from '../core/benchgen'
import type { RenderPipelineInstrumentationSnapshot } from '../core/renderPipelineInstrumentation'

/** Frozen Package 1 / 2 runners — do not reassign meaning. */
export const LEGACY_DEFINITION_IDS = {
  nodePkg1: 'd5d0b-pkg1-node-v1',
  browserPkg2: 'd5d0c-pkg2-browser-v1',
} as const

/** C2 center engine (correctness + future unified engine). */
export const C2_CENTER_DEFINITION_ID = 'd5d0c2-center-v1' as const

/** C2d.1 report schema — session payloads only; ops still run on C2 engine. */
export const C2D1_VIEWPORT_ATTRIBUTION_ID = 'd5d0c2d1-viewport-v1' as const

/** Pan/zoom wall vs sync vs rAF wait breakdown (v1). */
export const VIEWPORT_TIMING_ATTRIBUTION_ID = 'viewport-timing-v1' as const

/**
 * Benchmark viewport application path (comparability).
 * v1: stage ref only (legacy C2c exploratory pan/zoom — not comparable to v2).
 * v2: stage ref + FlowBridge.setViewport (user pan path).
 */
export const VIEWPORT_EXECUTION_PATH_ID = 'viewport-exec-flowbridge-v2' as const

/** C2d.2 render-pipeline attribution report schema. */
export const C2D2_RENDER_PIPELINE_ATTRIBUTION_ID = 'd5d0c2d2-render-pipeline-v1' as const

export const RENDER_PIPELINE_INSTRUMENTATION_ID = 'render-pipeline-counters-v1' as const

/** C2d.3 editing-operation attribution report schema. */
export const C2D3_EDITING_ATTRIBUTION_ID = 'd5d0c2d3-editing-v1' as const

/** C2e pointer-gesture benchmark report schema. */
export const C2E_POINTER_GESTURE_ID = 'd5d0c2e-pointer-v1' as const

export const EDITING_INSTRUMENTATION_ID = 'editing-counters-v1' as const

export type EditingOperationDiagnostics = {
  editingInstrumentationId: typeof EDITING_INSTRUMENTATION_ID
  previewSteps: number
  refreshAllCallsMax: number
  refreshSegmentCallsMax: number
  refreshSegmentsProcessedMax: number
  editPreviewBaselineRestoresMax: number
  projectPreviewBaselineRestoresMax: number
  editCommitSerializeCallsMax: number
  projectCommitSerializeCallsMax: number
  renderPipelineInstrumentationId?: typeof RENDER_PIPELINE_INSTRUMENTATION_ID
  renderPipelinePeak?: RenderPipelineInstrumentationSnapshot
}

export type BenchmarkDefinitionId =
  | (typeof LEGACY_DEFINITION_IDS)[keyof typeof LEGACY_DEFINITION_IDS]
  | typeof C2_CENTER_DEFINITION_ID
  | typeof C2D1_VIEWPORT_ATTRIBUTION_ID

export type BenchmarkOperationId =
  | 'generate'
  | 'parseLoad'
  | 'serialize'
  | 'installMount'
  | 'refreshAll'
  | 'refreshSegment'
  | 'moveBlock'
  | 'resizeBlock'
  | 'placePort'
  | 'blockDragPreview'
  | 'blockDragCommit'
  | 'pan'
  | 'zoom'
  | 'historyTransact'
  | 'historyTransactProject'
  | 'undo'
  | 'redo'
  | 'pointerDrag'

/** Unit metadata for reporting — not every op emits every metric. */
export const BENCHMARK_METRIC_UNITS = {
  durationMs: 'milliseconds',
  previewSteps: 'count',
  samples: 'count',
  bytes: 'bytes',
  refreshAllCalls: 'count',
  refreshSegmentCalls: 'count',
} as const

export type BenchmarkRecipe = {
  topology: BenchTopology
  blocks: number
  seed: number
  geometry: BenchGeometry
  wiring: BenchWiring
}

export type ViewportBenchMode = 'fit' | 'zoom1'

export type EffectiveMeasurementDefinition = {
  /** Engine schema + correctness schema version. */
  definitionId: typeof C2_CENTER_DEFINITION_ID
  /** Profile label for humans only — comparability uses this whole struct. */
  profileId: string
  recipe: BenchmarkRecipe
  operations: BenchmarkOperationId[]
  warmup: number
  measuredSamples: number
  previewSteps: number
  viewportMode: ViewportBenchMode
  instrumentation: boolean
  generatorVersion: typeof BENCHGEN_RECIPE_VERSION
}

export function recipeKey(recipe: BenchmarkRecipe): string {
  return `${recipe.topology}/${recipe.blocks}/s${recipe.seed}/${recipe.geometry}/${recipe.wiring}`
}