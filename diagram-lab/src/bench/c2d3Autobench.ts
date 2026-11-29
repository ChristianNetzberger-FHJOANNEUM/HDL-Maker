/**
 * D5d.0-C2d.3 — editing-operation attribution (browser + optional connectivity contrast).
 * Trigger: `?benchmark&c2d3=auto`.
 */

import {
  C2D3_EDITING_ATTRIBUTION_ID,
  EDITING_INSTRUMENTATION_ID,
  RENDER_PIPELINE_INSTRUMENTATION_ID,
} from './definitions'
import { c2d3BrowserMatrixDefinitions } from './profiles'
import type { BenchmarkStageContext } from './browserAdapter'
import { createBrowserBenchBridge } from './browserAdapter'
import { analyzeBlockEditTarget, findMaxConnectivityBlockIndex } from './editingTarget'
import { normalizeBenchGenConfig } from '../core/benchgen'
import { prepareRecipe } from './nodeMeasure'
import { runBrowserBenchmarkSession, type C2cBrowserSessionReport } from './browserRunner'

export type C2d3ConnectivityContrast = {
  recipeKey: string
  primaryBlockIndex: number
  highConnectivityBlockIndex: number
  primaryProfile: ReturnType<typeof analyzeBlockEditTarget>
  highConnectivityProfile: ReturnType<typeof analyzeBlockEditTarget>
  primaryPreviewMedianMs: number
  highConnectivityPreviewMedianMs: number
  primaryPerStepMs: number
  highConnectivityPerStepMs: number
}

export type C2d3EditingAttributionReport = {
  benchmarkDefinitionId: typeof C2D3_EDITING_ATTRIBUTION_ID
  editingInstrumentationId: typeof EDITING_INSTRUMENTATION_ID
  renderPipelineInstrumentationId: typeof RENDER_PIPELINE_INSTRUMENTATION_ID
  buildMode: string
  capturedAt: string
  primary: C2cBrowserSessionReport
  diagnostic: C2cBrowserSessionReport
  connectivityContrast?: C2d3ConnectivityContrast
  executionPathSummary: string[]
  limitations: string[]
}

export async function runC2d3EditingAttribution(ctx: BenchmarkStageContext): Promise<C2d3EditingAttributionReport> {
  const executionPathSummary = [
    'Gesture: EditSession.begin → preview(parseDocument baseline) → apply(moveBlock|setBlockFields|placePort) → commit|cancel.',
    'moveBlock / resize / port drag call refreshAll(doc) after geometry edits (stub segments may translate without full net routing).',
    'Preview: each step re-parses baseline document string (E1-class restore).',
    'Commit: serialize(current) compared to gesture baseline; one history entry when changed.',
    'P4 additionally rebinds sheet through project adapter + Vue Flow (not present on Node P3).',
  ]

  const limitations = [
    'Primary browser timings exclude instrumentation; diagnostic pass enables geometry + edit + render counters.',
    'Preview loops are synchronous (no rAF pacing) — frame-paced pointer drag reserved for C2e.',
    'resizeBlock / placePort use reduced step counts (40 / 30) per Benchmark Center standard profile.',
    'Do not subtract Node P3 wall time from browser preview to estimate rendering.',
    'Connectivity contrast runs once on C/75 with diagnostic instrumentation (block index 0 vs max-touch block).',
  ]

  const primary = await runBrowserBenchmarkSession({
    ctx,
    definitions: c2d3BrowserMatrixDefinitions(false),
    profileId: 'c2d3-editing-browser-primary',
    recipeTimeoutMs: 420_000,
  })

  const diagnostic = await runBrowserBenchmarkSession({
    ctx,
    definitions: c2d3BrowserMatrixDefinitions(true),
    profileId: 'c2d3-editing-browser-diagnostic',
    recipeTimeoutMs: 420_000,
  })

  let connectivityContrast: C2d3ConnectivityContrast | undefined
  const c75 = prepareRecipe(normalizeBenchGenConfig({ topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' }))
  const highIndex = findMaxConnectivityBlockIndex(c75.doc)
  if (highIndex !== 0) {
    const bridge = createBrowserBenchBridge(ctx, {
      warmup: 2,
      measuredSamples: 3,
      previewSteps: 60,
      instrumentation: true,
      viewportMode: 'fit',
    })
    await bridge.loadRecipe({ topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' })
    const primaryMetrics = await bridge.measureBlockDragPreview(0)
    const highMetrics = await bridge.measureBlockDragPreview(highIndex)
    connectivityContrast = {
      recipeKey: 'C/75',
      primaryBlockIndex: 0,
      highConnectivityBlockIndex: highIndex,
      primaryProfile: analyzeBlockEditTarget(c75.doc, 0),
      highConnectivityProfile: analyzeBlockEditTarget(c75.doc, highIndex),
      primaryPreviewMedianMs: primaryMetrics.previewWallMs.median,
      highConnectivityPreviewMedianMs: highMetrics.previewWallMs.median,
      primaryPerStepMs: primaryMetrics.previewWallMs.median / Math.max(1, primaryMetrics.previewSteps),
      highConnectivityPerStepMs: highMetrics.previewWallMs.median / Math.max(1, highMetrics.previewSteps),
    }
  }

  return {
    benchmarkDefinitionId: C2D3_EDITING_ATTRIBUTION_ID,
    editingInstrumentationId: EDITING_INSTRUMENTATION_ID,
    renderPipelineInstrumentationId: RENDER_PIPELINE_INSTRUMENTATION_ID,
    buildMode: import.meta.env.MODE,
    capturedAt: new Date().toISOString(),
    primary,
    diagnostic,
    connectivityContrast,
    executionPathSummary,
    limitations,
  }
}