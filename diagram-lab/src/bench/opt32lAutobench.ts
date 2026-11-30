/**
 * OPT-3.2-L-Fix checkpoint: paced P4 timing + structural counters.
 */

import { nextTick } from 'vue'
import { BENCHGEN_RECIPE_VERSION } from '../core/benchgen'
import { moveBlock } from '../core/geometry'
import { resetBenchInstrumentation, setBenchInstrumentation, snapshotBenchInstrumentation } from '../core/benchInstrumentation'
import { resetGeometryPlacementInstrumentation, snapshotGeometryPlacementInstrumentation } from '../core/geometryPlacementInstrumentation'
import { snapshotC2eGestureCounters } from '../core/c2eInstrumentation'
import { snapshotRenderPipelineInstrumentation } from '../core/renderPipelineInstrumentation'
import { durationStatsMs } from '../core/d5d0bStats'
import type { BenchmarkStageContext } from './browserAdapter'
import type { BenchmarkRecipe } from './definitions'

function stubsC(blocks: 50 | 75) {
  return {
    topology: 'C' as const,
    blocks,
    seed: 1,
    geometry: 'simple' as const,
    wiring: 'stubs' as const,
  }
}

function beginSheetLocalGesture(ctx: BenchmarkStageContext): void {
  const session = ctx.edits() as { begin: (opts?: { activeDocumentId: string; previewRestore: 'sheet-local' }) => void }
  session.begin({ activeDocumentId: ctx.getDoc().id, previewRestore: 'sheet-local' })
}

export type Opt32lCheckpointReport = {
  kind: 'd5d0-opt32l-label-fix-checkpoint'
  capturedAt: string
  protocol: { warmup: number; measuredSamples: number; previewSteps: number; pacing: 'nextTick+rAF' }
  recipes: Array<{
    recipe: string
    primary: { perStepMs: ReturnType<typeof durationStatsMs> }
    structural: {
      previewSteps: number
      bench: ReturnType<typeof snapshotBenchInstrumentation>
      geometryPlacement: ReturnType<typeof snapshotGeometryPlacementInstrumentation>
      c2e: ReturnType<typeof snapshotC2eGestureCounters>
      renderPipeline: ReturnType<typeof snapshotRenderPipelineInstrumentation>
    }
  }>
  referenceBefore: string
}

export async function runOpt32lCheckpoint(ctx: BenchmarkStageContext): Promise<Opt32lCheckpointReport> {
  const warmup = 1
  const measuredSamples = 3
  const previewSteps = 60
  const recipes: Opt32lCheckpointReport['recipes'] = []

  for (const blocks of [50, 75] as const) {
    const { generateBenchDocument, normalizeBenchGenConfig, validateBenchDocument } = await import('../core/benchgen')
    const { createProject } = await import('../core/component')
    const config = normalizeBenchGenConfig(stubsC(blocks))
    const result = generateBenchDocument(config)
    if (!validateBenchDocument(result.doc).ok) throw new Error('validate failed')
    ctx.openInstalled(createProject(`OPT-3.2-L ${blocks}`, result.doc), 'loaded')
    await nextTick()
    ctx.fitViewport()
    await nextTick()
    for (let i = 0; i < 3; i += 1) {
      await new Promise<void>((r) => requestAnimationFrame(() => r()))
      await nextTick()
    }

    const block0 = ctx.getDoc().blocks[0]!
    const home = { x: block0.x, y: block0.y }
    const perStepSamples: number[] = []

    setBenchInstrumentation(false)
    for (let sample = 0; sample < warmup + measuredSamples; sample += 1) {
      beginSheetLocalGesture(ctx)
      const t0 = performance.now()
      for (let step = 0; step < previewSteps; step += 1) {
        ctx.edits().preview((draft) => moveBlock(draft, block0.id, home.x + step, home.y))
        await nextTick()
        await new Promise<void>((r) => requestAnimationFrame(() => r()))
        await nextTick()
      }
      ctx.edits().cancel()
      perStepSamples.push((performance.now() - t0) / previewSteps)
    }

    const primary = { perStepMs: durationStatsMs(perStepSamples.slice(warmup)) }

    setBenchInstrumentation(true)
    resetBenchInstrumentation()
    resetGeometryPlacementInstrumentation()
    beginSheetLocalGesture(ctx)
    for (let step = 0; step < previewSteps; step += 1) {
      ctx.edits().preview((draft) => moveBlock(draft, block0.id, home.x + step, home.y))
      await nextTick()
      await new Promise<void>((r) => requestAnimationFrame(() => r()))
      await nextTick()
    }
    ctx.edits().cancel()
    const structural = {
      previewSteps,
      bench: snapshotBenchInstrumentation(),
      geometryPlacement: snapshotGeometryPlacementInstrumentation(),
      c2e: snapshotC2eGestureCounters(),
      renderPipeline: snapshotRenderPipelineInstrumentation(),
    }
    setBenchInstrumentation(false)

    recipes.push({
      recipe: `C/${blocks}`,
      primary,
      structural,
    })
  }

  return {
    kind: 'd5d0-opt32l-label-fix-checkpoint',
    capturedAt: new Date().toISOString(),
    protocol: { warmup, measuredSamples, previewSteps, pacing: 'nextTick+rAF' },
    recipes,
    referenceBefore: 'benchmark-results/d5d0opt32t-pointer-p4-triage-2026-11-30.json (paced P4 before L-Fix)',
  }
}