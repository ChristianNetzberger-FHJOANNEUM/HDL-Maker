/**
 * OPT-3.2-T — Pointer vs P4 execution-path triage (diagnostic only).
 */

import { nextTick } from 'vue'
import { BENCHGEN_RECIPE_VERSION } from '../core/benchgen'
import { moveBlock, moveBlocksGroup } from '../core/geometry'
import {
  resetBenchInstrumentation,
  setBenchInstrumentation,
  snapshotBenchInstrumentation,
  type BenchInstrumentationSnapshot,
} from '../core/benchInstrumentation'
import {
  resetGeometryPlacementInstrumentation,
  snapshotGeometryPlacementInstrumentation,
  type GeometryPlacementSnapshot,
} from '../core/geometryPlacementInstrumentation'
import { snapshotC2eGestureCounters } from '../core/c2eInstrumentation'
import { snapshotEditingInstrumentation } from '../core/editingInstrumentation'
import type { BenchmarkStageContext } from './browserAdapter'
import type { BenchmarkRecipe } from './definitions'

const recipeC75 = {
  topology: 'C' as const,
  blocks: 75 as const,
  seed: 1,
  geometry: 'simple' as const,
  wiring: 'stubs' as const,
}

function beginSheetLocalGesture(ctx: BenchmarkStageContext): void {
  const session = ctx.edits() as { begin: (opts?: { activeDocumentId: string; previewRestore: 'sheet-local' }) => void }
  session.begin({ activeDocumentId: ctx.getDoc().id, previewRestore: 'sheet-local' })
}

export type Opt32tPhaseCounters = {
  bench: BenchInstrumentationSnapshot
  geometryPlacement: GeometryPlacementSnapshot
  c2e: ReturnType<typeof snapshotC2eGestureCounters>
  editing: ReturnType<typeof snapshotEditingInstrumentation>
}

type PhaseResult = {
  phase: string
  path: string
  previewSteps: number
  counters: Opt32tPhaseCounters
}

async function loadC75(ctx: BenchmarkStageContext): Promise<void> {
  const { generateBenchDocument, normalizeBenchGenConfig, validateBenchDocument } = await import('../core/benchgen')
  const { createProject } = await import('../core/component')
  const config = normalizeBenchGenConfig(recipeC75)
  const result = generateBenchDocument(config)
  const valid = validateBenchDocument(result.doc)
  if (!valid.ok) throw new Error(valid.errors[0] ?? 'validate failed')
  ctx.openInstalled(createProject('OPT-3.2-T C/75', result.doc), 'OPT-3.2-T recipe loaded.')
  await nextTick()
  ctx.fitViewport()
  await nextTick()
  for (let i = 0; i < 3; i += 1) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    await nextTick()
  }
}

function snapCounters(): Opt32tPhaseCounters {
  return {
    bench: snapshotBenchInstrumentation(),
    geometryPlacement: snapshotGeometryPlacementInstrumentation(),
    c2e: snapshotC2eGestureCounters(),
    editing: snapshotEditingInstrumentation(),
  }
}

async function runP4Path(
  ctx: BenchmarkStageContext,
  steps: number,
  paced: boolean,
): Promise<PhaseResult> {
  setBenchInstrumentation(true)
  resetBenchInstrumentation()
  resetGeometryPlacementInstrumentation()
  const block0 = ctx.getDoc().blocks[0]!
  const home = { x: block0.x, y: block0.y }
  beginSheetLocalGesture(ctx)
  for (let step = 0; step < steps; step += 1) {
    ctx.edits().preview((draft) => moveBlock(draft, block0.id, home.x + step + 1, home.y))
    if (paced) {
      await nextTick()
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      await nextTick()
    }
  }
  ctx.edits().cancel()
  const counters = snapCounters()
  setBenchInstrumentation(false)
  return {
    phase: paced ? 'preview-loop-paced' : 'preview-loop-sync',
    path: 'p4-moveBlock',
    previewSteps: steps,
    counters,
  }
}

async function runProductSimPath(ctx: BenchmarkStageContext, steps: number, paced: boolean): Promise<PhaseResult> {
  setBenchInstrumentation(true)
  resetBenchInstrumentation()
  resetGeometryPlacementInstrumentation()
  const block0 = ctx.getDoc().blocks[0]!
  const origin = new Map([[block0.id, { x: block0.x, y: block0.y }]])
  beginSheetLocalGesture(ctx)
  for (let step = 0; step < steps; step += 1) {
    const dx = step + 1
    ctx.edits().preview((draft) => {
      const placements = new Map<string, { x: number; y: number }>()
      for (const [blockId, start] of origin) placements.set(blockId, { x: start.x + dx, y: start.y })
      moveBlocksGroup(draft, placements)
    })
    if (paced) {
      await nextTick()
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      await nextTick()
    }
  }
  ctx.edits().cancel()
  const counters = snapCounters()
  setBenchInstrumentation(false)
  return {
    phase: paced ? 'preview-loop-paced' : 'preview-loop-sync',
    path: 'product-sim-moveBlocksGroup',
    previewSteps: steps,
    counters,
  }
}

export type Opt32tTriageReport = {
  kind: 'd5d0-opt32t-pointer-p4-triage'
  capturedAt: string
  fixture: {
    recipe: BenchmarkRecipe
    generatorVersion: string
    blocks: number
    segments: number
    ports: number
  }
  phases: PhaseResult[]
  conclusions: string[]
}

export async function runOpt32tTriage(ctx: BenchmarkStageContext): Promise<Opt32tTriageReport> {
  await loadC75(ctx)
  const doc = ctx.getDoc()
  const phases: PhaseResult[] = []
  for (const steps of [1, 5] as const) {
    await loadC75(ctx)
    phases.push(await runP4Path(ctx, steps, false))
    await loadC75(ctx)
    phases.push(await runProductSimPath(ctx, steps, false))
    await loadC75(ctx)
    phases.push(await runP4Path(ctx, steps, true))
  }

  const conclusions: string[] = []
  const p4five = phases.find((p) => p.path === 'p4-moveBlock' && p.previewSteps === 5 && p.phase === 'preview-loop-sync')
  if (p4five) {
    const bench = p4five.counters.bench
    const geo = p4five.counters.geometryPlacement
    const perPreviewSeg =
      bench.refreshSegmentCalls / Math.max(1, p4five.counters.c2e.gesturePreviewCalls)
    const perPreviewPlacement = geo.placementCalls / Math.max(1, p4five.counters.c2e.gesturePreviewCalls)
    conclusions.push(
      `P4 sync 5-step: refreshSegment=${bench.refreshSegmentCalls} (${perPreviewSeg.toFixed(1)}/preview), placementCalls=${geo.placementCalls} (${perPreviewPlacement.toFixed(1)}/preview), closure segments recorded=${geo.affectedClosureSegments}, refreshAllCalls=${bench.refreshAllCalls}, callsites=${JSON.stringify(bench.refreshSegmentByCallsite)}`,
    )
  }
  const prodFive = phases.find(
    (p) => p.path === 'product-sim-moveBlocksGroup' && p.previewSteps === 5 && p.phase === 'preview-loop-sync',
  )
  if (prodFive && p4five) {
    const same =
      prodFive.counters.bench.refreshSegmentCalls === p4five.counters.bench.refreshSegmentCalls &&
      prodFive.counters.bench.applyBlockPlacementsCalls === p4five.counters.bench.applyBlockPlacementsCalls
    conclusions.push(
      same
        ? 'Product-sim moveBlocksGroup matches P4 moveBlock refresh counts on sync loop (canonical placement path).'
        : 'Product-sim moveBlocksGroup differs from P4 moveBlock — investigate placement invocation parity.',
    )
  }

  return {
    kind: 'd5d0-opt32t-pointer-p4-triage',
    capturedAt: new Date().toISOString(),
    fixture: {
      recipe: recipeC75,
      generatorVersion: BENCHGEN_RECIPE_VERSION,
      blocks: doc.blocks.length,
      segments: doc.segments.length,
      ports: doc.ports.length,
    },
    phases,
    conclusions,
  }
}