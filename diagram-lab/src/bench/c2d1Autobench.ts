/**
 * D5d.0-C2d.1 — production pan/zoom attribution (primary + diagnostic passes).
 * Triggered from Benchmark Center via `?benchmark&c2d1=auto`.
 */

import {
  C2D1_VIEWPORT_ATTRIBUTION_ID,
  VIEWPORT_EXECUTION_PATH_ID,
  VIEWPORT_TIMING_ATTRIBUTION_ID,
} from './definitions'
import { c2d1ViewportMatrixDefinitions } from './profiles'
import type { BenchmarkStageContext } from './browserAdapter'
import { runBrowserBenchmarkSession, type C2cBrowserSessionReport } from './browserRunner'

export type C2d1ViewportAttributionReport = {
  benchmarkDefinitionId: typeof C2D1_VIEWPORT_ATTRIBUTION_ID
  viewportTimingAttributionId: typeof VIEWPORT_TIMING_ATTRIBUTION_ID
  viewportExecutionPathId: typeof VIEWPORT_EXECUTION_PATH_ID
  buildMode: string
  capturedAt: string
  primary: C2cBrowserSessionReport
  diagnostic: C2cBrowserSessionReport
  limitations: string[]
}

export async function runC2d1ViewportAttribution(ctx: BenchmarkStageContext): Promise<C2d1ViewportAttributionReport> {
  const limitations = [
    'Attribution separates sync setViewport JavaScript from explicit rAF waits; rAF interval is not paint duration.',
    'Browser style/layout/paint requires DevTools Performance trace — not automated in this package.',
    'Diagnostic pass enables refreshAll/refreshSegment counters only; no per-frame logging inside the measured loop.',
    'Pan uses 40 steps/sample; zoom uses 20 — canonical step counts unchanged.',
    'setViewport syncs stage viewport ref and Vue Flow bridge (matches user pan path).',
  ]

  const primary = await runBrowserBenchmarkSession({
    ctx,
    definitions: c2d1ViewportMatrixDefinitions(false),
    profileId: 'c2d1-viewport-primary',
    recipeTimeoutMs: 360_000,
  })

  const diagnostic = await runBrowserBenchmarkSession({
    ctx,
    definitions: c2d1ViewportMatrixDefinitions(true),
    profileId: 'c2d1-viewport-diagnostic',
    recipeTimeoutMs: 360_000,
  })

  return {
    benchmarkDefinitionId: C2D1_VIEWPORT_ATTRIBUTION_ID,
    viewportTimingAttributionId: VIEWPORT_TIMING_ATTRIBUTION_ID,
    viewportExecutionPathId: VIEWPORT_EXECUTION_PATH_ID,
    buildMode: import.meta.env.MODE,
    capturedAt: new Date().toISOString(),
    primary,
    diagnostic,
    limitations,
  }
}