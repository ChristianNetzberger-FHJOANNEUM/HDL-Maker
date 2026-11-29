/** D5d.0-C browser harness bridge (staging only — not Benchmark Center). */

import type { BenchGenConfig } from '../core/benchgen'

export const D5D0C_BROWSER_DEFINITION_ID = 'd5d0c-pkg2-browser-v1'

export type D5d0cBrowserReport = {
  benchmarkDefinitionId: typeof D5D0C_BROWSER_DEFINITION_ID
  package1NodeDefinitionId: 'd5d0b-pkg1-node-v1'
  recipes: unknown[]
  environment: Record<string, unknown>
  preliminaryObservations: string[]
  limitations: string[]
}

export type D5d0cLoadMetrics = {
  generateMs: number
  installMs: number
  mountSettleMs: number
  segmentCount: number
  blockCount: number
  hash: string
}

import type { EditingOperationDiagnostics } from './definitions'

export type D5d0cGestureMetrics = {
  samples: number
  previewSteps: number
  previewWallMs: { median: number; p95: number; max: number }
  rafSamples: number
  frameDeltaMs: { median: number; p95: number; max: number }
  commitMs: { median: number; p95: number; max: number }
  instrumentationOff: boolean
  editingDiagnostics?: EditingOperationDiagnostics
}

export type D5d0cRecipeBridge = {
  loadRecipe(config: Required<BenchGenConfig>): Promise<D5d0cLoadMetrics>
  measureBlockDragPreview(blockIndex?: number): Promise<D5d0cGestureMetrics>
  measureBlockDragCommit(blockIndex?: number): Promise<D5d0cGestureMetrics>
  measureResizePreview(blockIndex?: number): Promise<D5d0cGestureMetrics>
  measurePortPreview(): Promise<D5d0cGestureMetrics>
  measurePan(): Promise<{ steps: number; medianMs: number; p95: number; max: number }>
  measureZoom(): Promise<{ steps: number; medianMs: number; p95: number; max: number }>
  measureUndoRedo(): Promise<{ undoMs: { median: number; p95: number; max: number; samples: number; min: number }; redoMs: { median: number; p95: number; max: number; samples: number; min: number } }>
  /** Single diagnostic sample with core instrumentation on during preview. */
  measureDragDiagnosticInstrumented(): Promise<D5d0cGestureMetrics & { refreshAllCalls: number; refreshSegmentCalls: number }>
}

let bridge: D5d0cRecipeBridge | null = null

export function registerD5d0cBridge(next: D5d0cRecipeBridge | null): void {
  bridge = next
}

export function d5d0cBridgeReady(): boolean {
  return bridge !== null
}

export function getD5d0cBridge(): D5d0cRecipeBridge {
  if (!bridge) throw new Error('D5d0c bridge not registered')
  return bridge
}