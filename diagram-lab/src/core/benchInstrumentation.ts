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
  /** OPT-3.2-T: segment refresh invocations grouped by callsite label. */
  refreshSegmentByCallsite: Record<string, number>
  applyBlockPlacementsCalls: number
  labelPlacementCalls: number
}

let enabled = false
let refreshAllCalls = 0
let refreshSegmentCalls = 0
let segmentsProcessedOnRefreshAll = 0
let refreshSegmentByCallsite: Record<string, number> = {}
let applyBlockPlacementsCalls = 0
let labelPlacementCalls = 0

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
  refreshSegmentByCallsite = {}
  applyBlockPlacementsCalls = 0
  labelPlacementCalls = 0
  resetEditingInstrumentation()
  resetRenderPipelineInstrumentation()
}

export function snapshotBenchInstrumentation(): BenchInstrumentationSnapshot {
  return {
    enabled,
    refreshAllCalls,
    refreshSegmentCalls,
    segmentsProcessedOnRefreshAll,
    refreshSegmentByCallsite: { ...refreshSegmentByCallsite },
    applyBlockPlacementsCalls,
    labelPlacementCalls,
  }
}

export function recordRefreshAll(segmentCount: number): void {
  if (!enabled) return
  refreshAllCalls += 1
  segmentsProcessedOnRefreshAll += segmentCount
}

let refreshSegmentCallsite = 'geom:direct'

/** Attribute nested refreshSegment calls (OPT-3.2-T diagnostic). */
export function withRefreshSegmentCallsite<T>(site: string, fn: () => T): T {
  const prev = refreshSegmentCallsite
  refreshSegmentCallsite = site
  try {
    return fn()
  } finally {
    refreshSegmentCallsite = prev
  }
}

export function recordRefreshSegment(): void {
  if (!enabled) return
  refreshSegmentCalls += 1
  const site = refreshSegmentCallsite
  refreshSegmentByCallsite[site] = (refreshSegmentByCallsite[site] ?? 0) + 1
}

export function recordApplyBlockPlacementsCall(): void {
  if (!enabled) return
  applyBlockPlacementsCalls += 1
}

export function recordLabelPlacementCall(): void {
  if (!enabled) return
  labelPlacementCalls += 1
}