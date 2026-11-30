/**
 * OPT-2.2 bounded browser P4 spot-check (C/50, C/75 only).
 */

import { C2_CENTER_DEFINITION_ID, type BenchmarkOperationId, type BenchmarkRecipe } from './definitions'
import { BENCHGEN_RECIPE_VERSION } from '../core/benchgen'
import type { BenchmarkStageContext } from './browserAdapter'
import { runBrowserBenchmarkSession } from './browserRunner'
import type { EffectiveMeasurementDefinition } from './definitions'

const stubsC = (blocks: number): BenchmarkRecipe => ({
  topology: 'C',
  blocks,
  seed: 1,
  geometry: 'simple',
  wiring: 'stubs',
})

function spotDefinitions(): EffectiveMeasurementDefinition[] {
  return [50, 75].map((blocks) => ({
    definitionId: C2_CENTER_DEFINITION_ID,
    profileId: 'opt22-p4-spotcheck',
    recipe: stubsC(blocks),
    operations: ['blockDragPreview', 'resizeBlock', 'placePort'] as BenchmarkOperationId[],
    warmup: 1,
    measuredSamples: 3,
    previewSteps: 60,
    viewportMode: 'fit' as const,
    instrumentation: false,
    generatorVersion: BENCHGEN_RECIPE_VERSION,
  }))
}

export async function runOpt22P4SpotCheck(ctx: BenchmarkStageContext) {
  const session = await runBrowserBenchmarkSession({
    ctx,
    definitions: spotDefinitions(),
    profileId: 'opt22-p4-spotcheck',
    recipeTimeoutMs: 600_000,
  })
  return {
    kind: 'd5d0opt22-p4-spotcheck',
    capturedAt: new Date().toISOString(),
    protocol: { warmup: 1, measuredSamples: 3, previewSteps: 60, resizePreviewSteps: 40, portPreviewSteps: 30 },
    historicalCompare: 'd5d0c2d3-editing-2026-11-29.json',
    limitations: ['n=3 samples — p95 not robust', 'programmatic preview not pointer C2e'],
    session,
  }
}