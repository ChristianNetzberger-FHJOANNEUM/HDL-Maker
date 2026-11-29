/**
 * D5d.0-C2a — shared benchmark definitions (canonical ids, ops, metrics).
 * Historical artifacts keep their definition id; new runs use EFFECTIVE_DEFINITION when profile-bound.
 */

import type { BenchTopology, BenchWiring, BenchGeometry } from '../core/benchgen'
import { BENCHGEN_RECIPE_VERSION } from '../core/benchgen'

/** Frozen Package 1 / 2 runners — do not reassign meaning. */
export const LEGACY_DEFINITION_IDS = {
  nodePkg1: 'd5d0b-pkg1-node-v1',
  browserPkg2: 'd5d0c-pkg2-browser-v1',
} as const

/** C2 center engine (correctness + future unified engine). */
export const C2_CENTER_DEFINITION_ID = 'd5d0c2-center-v1' as const

export type BenchmarkDefinitionId =
  | (typeof LEGACY_DEFINITION_IDS)[keyof typeof LEGACY_DEFINITION_IDS]
  | typeof C2_CENTER_DEFINITION_ID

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