/**
 * D5d.0-C2d.2 — render-pipeline attribution (diagnostic counters + C2d.1 timings).
 * Trigger: `?benchmark&c2d2=auto`.
 */

import {
  C2D2_RENDER_PIPELINE_ATTRIBUTION_ID,
  RENDER_PIPELINE_INSTRUMENTATION_ID,
  VIEWPORT_EXECUTION_PATH_ID,
  VIEWPORT_TIMING_ATTRIBUTION_ID,
} from './definitions'
import { c2d2RenderMatrixDefinitions } from './profiles'
import type { BenchmarkStageContext } from './browserAdapter'
import { runBrowserBenchmarkSession, type C2cBrowserSessionReport } from './browserRunner'

export type C2d2RenderPipelineReport = {
  benchmarkDefinitionId: typeof C2D2_RENDER_PIPELINE_ATTRIBUTION_ID
  viewportTimingAttributionId: typeof VIEWPORT_TIMING_ATTRIBUTION_ID
  viewportExecutionPathId: typeof VIEWPORT_EXECUTION_PATH_ID
  renderPipelineInstrumentationId: typeof RENDER_PIPELINE_INSTRUMENTATION_ID
  buildMode: string
  capturedAt: string
  primary: C2cBrowserSessionReport
  diagnostic: C2cBrowserSessionReport
  limitations: string[]
}

export async function runC2d2RenderPipelineAttribution(ctx: BenchmarkStageContext): Promise<C2d2RenderPipelineReport> {
  const limitations = [
    'Render counters measure Vue eval/update counts — not paint duration.',
    'BlockNode onUpdated counts component updates, not individual DOM nodes.',
    'Computed eval counters fire when dependencies invalidate; absence does not prove zero downstream work.',
    'Long-task observer may be unsupported in headless Chromium — zero counts are inconclusive.',
    'Automated DevTools layout/paint trace not collected; see docs §9 manual procedure.',
    'Recipe pairs (C/25 vs C/50, C/75 vs C/100) are not single-variable experiments.',
  ]

  const primary = await runBrowserBenchmarkSession({
    ctx,
    definitions: c2d2RenderMatrixDefinitions(false),
    profileId: 'c2d2-render-primary',
    recipeTimeoutMs: 360_000,
  })

  const diagnostic = await runBrowserBenchmarkSession({
    ctx,
    definitions: c2d2RenderMatrixDefinitions(true),
    profileId: 'c2d2-render-diagnostic',
    recipeTimeoutMs: 360_000,
  })

  return {
    benchmarkDefinitionId: C2D2_RENDER_PIPELINE_ATTRIBUTION_ID,
    viewportTimingAttributionId: VIEWPORT_TIMING_ATTRIBUTION_ID,
    viewportExecutionPathId: VIEWPORT_EXECUTION_PATH_ID,
    renderPipelineInstrumentationId: RENDER_PIPELINE_INSTRUMENTATION_ID,
    buildMode: import.meta.env.MODE,
    capturedAt: new Date().toISOString(),
    primary,
    diagnostic,
    limitations,
  }
}