/**
 * Opt-in D5d Node benchmark counters. Zero overhead when disabled (single branch).
 * Does not alter document data, history, or geometry semantics.
 */

import { resetEditingInstrumentation } from './editingInstrumentation'
import { resetRenderPipelineInstrumentation } from './renderPipelineInstrumentation'

export type BenchInstrumentationSnapshot = {
  enabled: boolean
  refreshAllCalls: number
  refreshSegmentCalls: number
  segmentsProcessedOnRefreshAll: number
}

let enabled = false
let refreshAllCalls = 0
let refreshSegmentCalls = 0
let segmentsProcessedOnRefreshAll = 0

export function setBenchInstrumentation(on: boolean): void {
  enabled = on
  resetBenchInstrumentation()
}

export function isBenchInstrumentationEnabled(): boolean {
  return enabled
}

export function resetBenchInstrumentation(): void {
  refreshAllCalls = 0
  refreshSegmentCalls = 0
  segmentsProcessedOnRefreshAll = 0
  resetEditingInstrumentation()
  resetRenderPipelineInstrumentation()
}

export function snapshotBenchInstrumentation(): BenchInstrumentationSnapshot {
  return { enabled, refreshAllCalls, refreshSegmentCalls, segmentsProcessedOnRefreshAll }
}

export function recordRefreshAll(segmentCount: number): void {
  if (!enabled) return
  refreshAllCalls += 1
  segmentsProcessedOnRefreshAll += segmentCount
}

export function recordRefreshSegment(): void {
  if (!enabled) return
  refreshSegmentCalls += 1
}