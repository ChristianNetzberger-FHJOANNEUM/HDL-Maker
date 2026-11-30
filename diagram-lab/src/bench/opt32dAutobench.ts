/**
 * OPT-3.2-D bounded browser checkpoint and attribution (diagnostic only).
 */

import { BENCHGEN_RECIPE_VERSION } from '../core/benchgen'
import { moveBlock } from '../core/geometry'
import type { DiagramDocument } from '../core/document'
import {
  resetGeometryPlacementInstrumentation,
  snapshotGeometryPlacementInstrumentation,
  type GeometryPlacementSnapshot,
} from '../core/geometryPlacementInstrumentation'
import { snapshotC2eGestureCounters } from '../core/c2eInstrumentation'
import { C2_CENTER_DEFINITION_ID, type BenchmarkOperationId, type BenchmarkRecipe } from './definitions'
import type { BenchmarkStageContext } from './browserAdapter'
import { createBrowserBenchBridge } from './browserAdapter'
import { runBrowserBenchmarkSession, type C2cBrowserSessionReport } from './browserRunner'
import type { EffectiveMeasurementDefinition } from './definitions'

const stubsC = (blocks: number): BenchmarkRecipe => ({
  topology: 'C',
  blocks,
  seed: 1,
  geometry: 'simple',
  wiring: 'stubs',
})

function blockDragDefinitions(instrumentation: boolean): EffectiveMeasurementDefinition[] {
  return [50, 75].map((blocks) => ({
    definitionId: C2_CENTER_DEFINITION_ID,
    profileId: instrumentation ? 'opt32d-diagnostic' : 'opt32d-primary',
    recipe: stubsC(blocks),
    operations: ['blockDragPreview'] as BenchmarkOperationId[],
    warmup: 1,
    measuredSamples: 3,
    previewSteps: 60,
    viewportMode: 'fit' as const,
    instrumentation,
    generatorVersion: BENCHGEN_RECIPE_VERSION,
  }))
}

function beginBenchGesture(ctx: BenchmarkStageContext): void {
  const session = ctx.edits() as { begin: (opts?: { activeDocumentId: string; previewRestore: 'sheet-local' }) => void }
  session.begin({ activeDocumentId: ctx.getDoc().id, previewRestore: 'sheet-local' })
}

export type Opt32dIdentitySample = {
  afterPreview: number
  blocksRefEqual: number
  portsRefEqual: number
  segmentsRefEqual: number
  movedBlockRefEqual: boolean
  totals: { blocks: number; ports: number; segments: number }
}

export async function probeActiveSheetIdentity(
  ctx: BenchmarkStageContext,
  previews = 5,
): Promise<{ samples: Opt32dIdentitySample[]; sheetLocalClonePerPreview: number }> {
  const bridge = createBrowserBenchBridge(ctx, {
    warmup: 0,
    measuredSamples: 1,
    previewSteps: 0,
    instrumentation: true,
    viewportMode: 'fit',
  })
  await bridge.loadRecipe(stubsC(75))
  const block0 = ctx.getDoc().blocks[0]!
  const home = { x: block0.x, y: block0.y }
  resetGeometryPlacementInstrumentation()
  const samples: Opt32dIdentitySample[] = []
  let prevBlocks: DiagramDocument['blocks'] | null = null
  let prevPorts: DiagramDocument['ports'] | null = null
  let prevSegments: DiagramDocument['segments'] | null = null
  beginBenchGesture(ctx)
  for (let step = 0; step < previews; step += 1) {
    ctx.edits().preview((draft) => moveBlock(draft, block0.id, home.x + step, home.y))
    const sheet = ctx.getDoc()
    if (prevBlocks) {
      let blocksRefEqual = 0
      let portsRefEqual = 0
      let segmentsRefEqual = 0
      for (let i = 0; i < sheet.blocks.length; i += 1) {
        if (sheet.blocks[i] === prevBlocks[i]) blocksRefEqual += 1
      }
      for (let i = 0; i < sheet.ports.length; i += 1) {
        if (sheet.ports[i] === prevPorts![i]) portsRefEqual += 1
      }
      for (let i = 0; i < sheet.segments.length; i += 1) {
        if (sheet.segments[i] === prevSegments![i]) segmentsRefEqual += 1
      }
      samples.push({
        afterPreview: step,
        blocksRefEqual,
        portsRefEqual,
        segmentsRefEqual,
        movedBlockRefEqual: sheet.blocks[0] === prevBlocks[0],
        totals: { blocks: sheet.blocks.length, ports: sheet.ports.length, segments: sheet.segments.length },
      })
    }
    prevBlocks = sheet.blocks
    prevPorts = sheet.ports
    prevSegments = sheet.segments
  }
  ctx.edits().cancel()
  const editSnap = snapshotGeometryPlacementInstrumentation()
  return { samples, sheetLocalClonePerPreview: editSnap.workingLookupBuilds }
}

export type Opt32dCheckpointReport = {
  kind: 'd5d0-opt32d-browser-bottleneck'
  capturedAt: string
  geometryMode: 'incremental' | 'full' | 'unknown'
  gitRevision?: string
  protocol: {
    warmup: number
    measuredSamples: number
    previewSteps: number
    instrumentationOffPrimary: true
    recipes: ['C/50', 'C/75']
    operation: 'blockDragPreview'
  }
  primary: C2cBrowserSessionReport
  diagnosticAttribution: {
    recipe: 'C/75'
    editingDiagnostics: C2cBrowserSessionReport['recipes'][0]['operations'][0]['diagnostics']
    geometryPlacement: GeometryPlacementSnapshot
    c2eCounters: ReturnType<typeof snapshotC2eGestureCounters>
    perPreviewRebindCalls: number
  }
  objectIdentity: { samples: Opt32dIdentitySample[]; sheetLocalClonePerPreview: number }
  informationalReferences: string[]
  limitations: string[]
  manualObservation: { id: 'R10'; summary: string }
}

export async function runOpt32dCheckpoint(
  ctx: BenchmarkStageContext,
  options?: { geometryMode?: 'incremental' | 'full' | 'unknown' },
): Promise<Opt32dCheckpointReport> {
  const primary = await runBrowserBenchmarkSession({
    ctx,
    definitions: blockDragDefinitions(false),
    profileId: 'opt32d-primary',
    recipeTimeoutMs: 600_000,
  })

  const bridge = createBrowserBenchBridge(ctx, {
    warmup: 0,
    measuredSamples: 1,
    previewSteps: 60,
    instrumentation: true,
    viewportMode: 'fit',
  })
  await bridge.loadRecipe(stubsC(75))
  resetGeometryPlacementInstrumentation()
  const { editingDiagnostics } = await bridge.measureBlockDragPreview(0)
  const geometryPlacement = snapshotGeometryPlacementInstrumentation()
  const c2eCounters = snapshotC2eGestureCounters()
  await bridge.loadRecipe(stubsC(75))
  const objectIdentity = await probeActiveSheetIdentity(ctx, 5)

  return {
    kind: 'd5d0-opt32d-browser-bottleneck',
    capturedAt: new Date().toISOString(),
    geometryMode: options?.geometryMode ?? 'unknown',
    protocol: {
      warmup: 1,
      measuredSamples: 3,
      previewSteps: 60,
      instrumentationOffPrimary: true,
      recipes: ['C/50', 'C/75'],
      operation: 'blockDragPreview',
    },
    primary,
    diagnosticAttribution: {
      recipe: 'C/75',
      editingDiagnostics,
      geometryPlacement,
      c2eCounters,
      perPreviewRebindCalls: c2eCounters.rebindAfterProjectCalls / Math.max(1, geometryPlacement.placementCalls),
    },
    objectIdentity,
    informationalReferences: [
      'benchmark-results/d5d0opt22-p4-spotcheck-2026-11-30.json',
      'benchmark-results/d5d0c2d3-editing-2026-11-29.json',
    ],
    limitations: [
      'Compare OPT-3.1 vs OPT-3.2 in browser via separate builds (see driver script); not a production toggle.',
      'Do not subtract Node geometry time from browser wall time to infer rendering.',
      'Render pipeline counters measure recomputation triggers, not paint cost alone.',
    ],
    manualObservation: {
      id: 'R10',
      summary: 'User reports sticky unpleasant block drag on C/75 despite OPT-3.2 structural geometry reduction.',
    },
  }
}