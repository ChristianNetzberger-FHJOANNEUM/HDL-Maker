import { BENCHGEN_RECIPE_VERSION, BENCHGEN_SIZES, type BenchGenSize } from '../core/benchgen'
import type { BenchmarkOperationId, BenchmarkRecipe, EffectiveMeasurementDefinition, ViewportBenchMode } from './definitions'
import { C2_CENTER_DEFINITION_ID } from './definitions'

export type BenchmarkProfileId = 'quick' | 'standard' | 'full' | 'custom' | 'c2a-correctness' | 'c2b-node-matrix'

export type BenchmarkProfilePreset = {
  profileId: BenchmarkProfileId
  label: string
  sizes: readonly number[]
  warmup: number
  measuredSamples: number
  previewSteps: number
  viewportMode: ViewportBenchMode
  /** Default op set for performance runs (correctness harness may use a subset). */
  operations: BenchmarkOperationId[]
}

const STUBS_C = (blocks: number): BenchmarkRecipe => ({
  topology: 'C',
  blocks,
  seed: 1,
  geometry: 'simple',
  wiring: 'stubs',
})

export const BENCHMARK_PROFILES: Record<Exclude<BenchmarkProfileId, 'custom'>, BenchmarkProfilePreset> = {
  quick: {
    profileId: 'quick',
    label: 'Quick regression',
    sizes: [25, 50],
    warmup: 1,
    measuredSamples: 2,
    previewSteps: 20,
    viewportMode: 'fit',
    operations: ['installMount', 'blockDragPreview', 'blockDragCommit', 'undo', 'redo'],
  },
  standard: {
    profileId: 'standard',
    label: 'Standard (Pkg2 comparable)',
    sizes: [10, 25, 50, 75, 100],
    warmup: 2,
    measuredSamples: 5,
    previewSteps: 60,
    viewportMode: 'fit',
    operations: [
      'installMount',
      'blockDragPreview',
      'blockDragCommit',
      'resizeBlock',
      'placePort',
      'pan',
      'zoom',
      'undo',
      'redo',
    ],
  },
  full: {
    profileId: 'full',
    label: 'Full ladder',
    sizes: [...BENCHGEN_SIZES],
    warmup: 2,
    measuredSamples: 5,
    previewSteps: 120,
    viewportMode: 'fit',
    operations: [
      'installMount',
      'blockDragPreview',
      'blockDragCommit',
      'resizeBlock',
      'placePort',
      'pan',
      'zoom',
      'undo',
      'redo',
    ],
  },
  'c2a-correctness': {
    profileId: 'c2a-correctness',
    label: 'C2a correctness fixtures only',
    sizes: [],
    warmup: 0,
    measuredSamples: 0,
    previewSteps: 8,
    viewportMode: 'fit',
    operations: ['blockDragPreview', 'blockDragCommit', 'resizeBlock', 'placePort', 'undo', 'redo'],
  },
  'c2b-node-matrix': {
    profileId: 'c2b-node-matrix',
    label: 'C2b bounded Node matrix (P1 vs P3)',
    sizes: [10, 25, 50, 100, 50],
    warmup: 2,
    measuredSamples: 5,
    previewSteps: 60,
    viewportMode: 'fit',
    operations: ['moveBlock', 'blockDragPreview'],
  },
}

export function effectiveDefinitionFromProfile(
  profileId: Exclude<BenchmarkProfileId, 'custom'>,
  recipe: BenchmarkRecipe,
  overrides?: Partial<Pick<EffectiveMeasurementDefinition, 'previewSteps' | 'warmup' | 'measuredSamples' | 'instrumentation'>>,
): EffectiveMeasurementDefinition {
  const preset = BENCHMARK_PROFILES[profileId]
  return {
    definitionId: C2_CENTER_DEFINITION_ID,
    profileId,
    recipe,
    operations: preset.operations,
    warmup: overrides?.warmup ?? preset.warmup,
    measuredSamples: overrides?.measuredSamples ?? preset.measuredSamples,
    previewSteps: overrides?.previewSteps ?? preset.previewSteps,
    viewportMode: preset.viewportMode,
    instrumentation: overrides?.instrumentation ?? false,
    generatorVersion: BENCHGEN_RECIPE_VERSION,
  }
}

export function standardRecipes(): EffectiveMeasurementDefinition[] {
  return BENCHMARK_PROFILES.standard.sizes
    .filter((n): n is BenchGenSize => (BENCHGEN_SIZES as readonly number[]).includes(n))
    .map((blocks) => effectiveDefinitionFromProfile('standard', STUBS_C(blocks)))
}

const C2B_MATRIX: BenchmarkRecipe[] = [
  STUBS_C(10),
  STUBS_C(25),
  STUBS_C(50),
  STUBS_C(100),
  { topology: 'A', blocks: 50, seed: 1, geometry: 'simple', wiring: 'stubs' },
]

export function c2bNodeMatrixDefinitions(): EffectiveMeasurementDefinition[] {
  return C2B_MATRIX.map((recipe) =>
    effectiveDefinitionFromProfile('c2b-node-matrix', recipe, { instrumentation: false }),
  )
}

const C2D1_SIZES = [10, 25, 50, 75, 100] as const
const C2D1_VIEWPORTS: ViewportBenchMode[] = ['fit', 'zoom1']

/** C2d.1 matrix: topology C, simple, stubs, seed 1 — fit and zoom 1.0 viewports. */
export function c2d1ViewportMatrixDefinitions(instrumentation: boolean): EffectiveMeasurementDefinition[] {
  const profileId = instrumentation ? 'c2d1-viewport-diagnostic' : 'c2d1-viewport-primary'
  const rows: EffectiveMeasurementDefinition[] = []
  for (const viewportMode of C2D1_VIEWPORTS) {
    for (const blocks of C2D1_SIZES) {
      rows.push({
        definitionId: C2_CENTER_DEFINITION_ID,
        profileId,
        recipe: STUBS_C(blocks),
        operations: ['installMount', 'pan', 'zoom'],
        warmup: 2,
        measuredSamples: 5,
        previewSteps: 60,
        viewportMode,
        instrumentation,
        generatorVersion: BENCHGEN_RECIPE_VERSION,
      })
    }
  }
  return rows
}

/** C2d.2 — same matrix as C2d.1; diagnostic pass carries render-pipeline counters. */
export function c2d2RenderMatrixDefinitions(instrumentation: boolean): EffectiveMeasurementDefinition[] {
  const profileId = instrumentation ? 'c2d2-render-diagnostic' : 'c2d2-render-primary'
  return c2d1ViewportMatrixDefinitions(instrumentation).map((row) => ({ ...row, profileId }))
}

const C2D3_SIZES = [25, 50, 75] as const

/** C2d.3 Node matrix — P1 moveBlock + P3 preview (topology C, stubs, seed 1). */
export function c2d3NodeMatrixDefinitions(instrumentation: boolean): EffectiveMeasurementDefinition[] {
  const profileId = instrumentation ? 'c2d3-editing-node-diagnostic' : 'c2d3-editing-node-primary'
  return C2D3_SIZES.map((blocks) => ({
    definitionId: C2_CENTER_DEFINITION_ID,
    profileId,
    recipe: STUBS_C(blocks),
    operations: ['moveBlock', 'blockDragPreview'] as BenchmarkOperationId[],
    warmup: 2,
    measuredSamples: 5,
    previewSteps: 60,
    viewportMode: 'fit' as const,
    instrumentation,
    generatorVersion: BENCHGEN_RECIPE_VERSION,
  }))
}

/** C2d.3 browser matrix — block drag, resize, port drag (production preview steps). */
export function c2d3BrowserMatrixDefinitions(instrumentation: boolean): EffectiveMeasurementDefinition[] {
  const profileId = instrumentation ? 'c2d3-editing-browser-diagnostic' : 'c2d3-editing-browser-primary'
  return C2D3_SIZES.map((blocks) => ({
    definitionId: C2_CENTER_DEFINITION_ID,
    profileId,
    recipe: STUBS_C(blocks),
    operations: [
      'installMount',
      'blockDragPreview',
      'blockDragCommit',
      'resizeBlock',
      'placePort',
    ] as BenchmarkOperationId[],
    warmup: 2,
    measuredSamples: 5,
    previewSteps: 60,
    viewportMode: 'fit' as const,
    instrumentation,
    generatorVersion: BENCHGEN_RECIPE_VERSION,
  }))
}