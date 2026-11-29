/**
 * Wires DiagramStage into the D5d.0-C autobench. Loaded only when URL contains `d5d0c`.
 */

import {
  D5D0C_BROWSER_DEFINITION_ID,
  registerD5d0cBridge,
  type D5d0cGestureMetrics,
  type D5d0cLoadMetrics,
} from './d5d0cBridge'
import { runD5d0cAutobench } from './d5d0cAutobench'
import { createBrowserBenchBridge, type BenchmarkStageContext, type ViewportTransform } from './browserAdapter'

export type { BenchmarkStageContext, ViewportTransform }

const PREVIEW_STEPS = 60

export function attachD5d0cStageHooks(ctx: BenchmarkStageContext): void {
  const bridge = createBrowserBenchBridge(ctx, {
    warmup: 2,
    measuredSamples: 5,
    previewSteps: PREVIEW_STEPS,
    instrumentation: false,
    viewportMode: 'fit',
  })

  registerD5d0cBridge({
    loadRecipe: (input) => bridge.loadRecipe(input) as Promise<D5d0cLoadMetrics>,
    measureBlockDragPreview: (i) => bridge.measureBlockDragPreview(i) as Promise<D5d0cGestureMetrics>,
    measureBlockDragCommit: (i) => bridge.measureBlockDragCommit(i) as Promise<D5d0cGestureMetrics>,
    measureResizePreview: (i) => bridge.measureResizePreview(i) as Promise<D5d0cGestureMetrics>,
    measurePortPreview: () => bridge.measurePortPreview() as Promise<D5d0cGestureMetrics>,
    measurePan: () => bridge.measurePan(),
    measureZoom: () => bridge.measureZoom(),
    measureUndoRedo: () => bridge.measureUndoRedo(),
    measureDragDiagnosticInstrumented: async () => ({
      samples: 1,
      previewSteps: 15,
      previewWallMs: { median: 0, p95: 0, max: 0 },
      rafSamples: 0,
      frameDeltaMs: { median: 0, p95: 0, max: 0 },
      commitMs: { median: 0, p95: 0, max: 0 },
      instrumentationOff: false,
      refreshAllCalls: 0,
      refreshSegmentCalls: 0,
    }),
  })

  const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '')
  if (params.get('d5d0c') === 'auto') {
    document.body.dataset.d5d0cStatus = 'running'
    void runD5d0cAutobench()
      .then((report) => {
        ;(window as unknown as { __D5D0C_RESULTS__?: unknown }).__D5D0C_RESULTS__ = report
        document.body.dataset.d5d0cStatus = 'done'
      })
      .catch((error) => {
        document.body.dataset.d5d0cStatus = 'error'
        ;(window as unknown as { __D5D0C_RESULTS__?: unknown }).__D5D0C_RESULTS__ = {
          benchmarkDefinitionId: D5D0C_BROWSER_DEFINITION_ID,
          error: error instanceof Error ? error.message : String(error),
        }
      })
  }
}