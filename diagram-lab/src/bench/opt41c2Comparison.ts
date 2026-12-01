/**
 * OPT-4.1c.2 — matched checkpoint comparison (S1/S2/S3 + gesture model).
 */

import { nextTick } from 'vue'
import type { BenchmarkRecipe } from './definitions'
import type { BenchmarkStageContext } from './browserAdapter'
import { moveBlocksGroup } from '../core/geometry'
import { setBlockPlacementPreviewMovedIds } from '../core/gestureGeometryContext'
import { setBenchInstrumentation } from '../core/benchInstrumentation'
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
import { durationStatsMs } from '../core/d5d0bStats'
import {
  applyScopedPreview,
  beginBenchGesture,
  recipeFingerprint,
  snapshotCounters,
} from './opt41c1Attribution'

const STEPS = 10
const WARMUP = 1
const RUNS = 3

function scopedActive(): boolean {
  return typeof document !== 'undefined' && document.body.dataset.scopedPresentation === '1'
}

function phaseMedianSteady(timing: ReturnType<typeof snapshotPreviewAttributionTiming>, phase: string): number | null {
  const samples = timing.rawSamples.filter((s) => s.phase === phase && s.previewIndex >= 1).map((s) => s.ms)
  if (samples.length === 0) return null
  return durationStatsMs(samples).median
}

function phaseMedianInit(timing: ReturnType<typeof snapshotPreviewAttributionTiming>, phase: string): number | null {
  const samples = timing.rawSamples.filter((s) => s.phase === phase && s.previewIndex === 0).map((s) => s.ms)
  if (samples.length === 0) return null
  return samples[0] ?? null
}

export type Opt41c2StepPaced = {
  step: number
  syncMs: number
  waitToRafMs: number
  settleTotalMs: number
}

export type Opt41c2RecipeMetrics = {
  recipe: BenchmarkRecipe
  fingerprint: ReturnType<typeof recipeFingerprint>
  path: {
    scopedPresentationDuringSteady: boolean | null
    rebindAfterProjectDuringPreview: number | null
    scopedPublicationCalls: number | null
  }
  init: {
    step1SyncMs: number
    presentationCaptureMs: number | null
    netArrowStep1Ms: number | null
  }
  steadyS1: {
    syncPerStepMedianMs: number
    netArrowPerStepMedianMs: number | null
    runs: number
  }
  steadyS2: {
    syncPerStepMedianMs: number
    waitToRafPerStepMedianMs: number
    wallPerStepMedianMs: number
    samples: Opt41c2StepPaced[]
  }
  commit: { medianMs: number; samples: number }
  countersSteady: ReturnType<typeof snapshotCounters>
}

export type Opt41c2CheckpointResult = {
  checkpoint: string
  recipes: Opt41c2RecipeMetrics[]
  controlC75: { medianPerStepMs: number; medianRunMs: number }
}

async function runOneS1Run(
  ctx: BenchmarkStageContext,
  blockId: string,
  baseX: number,
  baseY: number,
): Promise<{ stepSync: number[]; counters: ReturnType<typeof snapshotCounters> }> {
  resetPreviewAttributionTiming()
  beginBenchGesture(ctx)
  const stepSync: number[] = []
  for (let step = 1; step <= STEPS; step += 1) {
    const t0 = performance.now()
    applyScopedPreview(ctx, blockId, baseX, baseY, step)
    stepSync.push(performance.now() - t0)
  }
  const counters = snapshotCounters()
  ctx.edits().cancel()
  return { stepSync, counters }
}

async function measureRecipe(ctx: BenchmarkStageContext, recipe: BenchmarkRecipe): Promise<Opt41c2RecipeMetrics> {
  const block = ctx.getDoc().blocks[0]!
  const baseX = block.x
  const baseY = block.y
  const steadySyncSamples: number[] = []

  for (let run = 0; run < WARMUP + RUNS; run += 1) {
    resetPreviewAttributionTiming()
    const { stepSync } = await runOneS1Run(ctx, block.id, baseX, baseY)
    if (run >= WARMUP) {
      for (let i = 1; i < stepSync.length; i += 1) steadySyncSamples.push(stepSync[i]!)
    }
  }

  // S2 single instrumented run for paced split
  resetPreviewAttributionTiming()
  resetBlockNodeAttribution()
  beginBenchGesture(ctx)
  const pacedSamples: Opt41c2StepPaced[] = []
  let step1Sync = 0
  for (let step = 1; step <= STEPS; step += 1) {
    const t0 = performance.now()
    applyScopedPreview(ctx, block.id, baseX, baseY, step)
    const syncMs = performance.now() - t0
    if (step === 1) step1Sync = syncMs
    const wait0 = performance.now()
    let rafAt = wait0
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => {
        rafAt = performance.now()
        resolve()
      }),
    )
    await nextTick()
    const settleTotalMs = performance.now() - wait0
    if (step > 1) {
      pacedSamples.push({ step, syncMs, waitToRafMs: rafAt - wait0, settleTotalMs })
    }
  }
  const timing = snapshotPreviewAttributionTiming()
  const countersSteady = snapshotCounters()
  ctx.edits().cancel()

  const commitSamples: number[] = []
  for (let i = 0; i < 3; i += 1) {
    beginBenchGesture(ctx)
    applyScopedPreview(ctx, block.id, baseX, baseY, 5)
    const tC = performance.now()
    ctx.edits().commit()
    commitSamples.push(performance.now() - tC)
    await nextTick()
  }

  const presentation = countersSteady.presentation
  return {
    recipe,
    fingerprint: recipeFingerprint(ctx, 0),
    path: {
      scopedPresentationDuringSteady: scopedActive(),
      rebindAfterProjectDuringPreview: countersSteady.c2e.rebindAfterProjectCalls,
      scopedPublicationCalls: presentation?.scopedPublicationCalls ?? null,
    },
    init: {
      step1SyncMs: step1Sync,
      presentationCaptureMs: phaseMedianInit(timing, 'presentation.capture'),
      netArrowStep1Ms: phaseMedianInit(timing, 'presentation.netArrow'),
    },
    steadyS1: {
      syncPerStepMedianMs: durationStatsMs(steadySyncSamples).median,
      netArrowPerStepMedianMs: phaseMedianSteady(timing, 'presentation.netArrow'),
      runs: RUNS,
    },
    steadyS2: {
      syncPerStepMedianMs: durationStatsMs(pacedSamples.map((s) => s.syncMs)).median,
      waitToRafPerStepMedianMs: durationStatsMs(pacedSamples.map((s) => s.waitToRafMs)).median,
      wallPerStepMedianMs: durationStatsMs(pacedSamples.map((s) => s.syncMs + s.settleTotalMs)).median,
      samples: pacedSamples,
    },
    commit: { medianMs: durationStatsMs(commitSamples).median, samples: commitSamples.length },
    countersSteady,
  }
}

export async function runOpt41c2CheckpointSuite(
  ctx: BenchmarkStageContext,
  checkpointId: string,
  recipes: BenchmarkRecipe[],
): Promise<Opt41c2CheckpointResult> {
  setBenchInstrumentation(true)
  setPreviewAttributionTiming(true)
  setBlockNodeAttributionEnabled(true)

  const metrics: Opt41c2RecipeMetrics[] = []
  for (const recipe of recipes) {
    const { generateBenchDocument, normalizeBenchGenConfig } = await import('../core/benchgen')
    const { createProject } = await import('../core/component')
    const config = normalizeBenchGenConfig(recipe as Parameters<typeof normalizeBenchGenConfig>[0])
    const result = generateBenchDocument(config)
    ctx.openInstalled(createProject(`opt41c2 ${config.topology}/${config.blocks}`, result.doc), 'Recipe loaded')
    await nextTick()
    ctx.fitViewport()
    await nextTick()
    for (let i = 0; i < 3; i += 1) {
      await new Promise<void>((r) => requestAnimationFrame(() => r()))
      await nextTick()
    }
    metrics.push(await measureRecipe(ctx, recipe))
  }

  const { runOpt41c1ControlWallOnly } = await import('./opt41c1Attribution')
  const controlC75 = await runOpt41c1ControlWallOnly(ctx)

  setBenchInstrumentation(false)
  setPreviewAttributionTiming(false)
  setBlockNodeAttributionEnabled(false)

  return { checkpoint: checkpointId, recipes: metrics, controlC75 }
}