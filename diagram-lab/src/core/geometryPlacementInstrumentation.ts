/**
 * OPT-3.1 structural counters (Node selfcheck / bench).
 */

import { isBenchInstrumentationEnabled } from './benchInstrumentation'

export type GeometryPlacementSnapshot = {
  topologyIndexBuilds: number
  topologyIndexReuses: number
  topologyIndexInvalidations: number
  workingLookupBuilds: number
  placementCalls: number
  portsInspected: number
  portsCaptured: number
  segmentsScanned: number
  refreshAllCalls: number
  refreshSegmentCalls: number
  affectedClosureSegments: number
  movedBlocksMax: number
  workingLookupBlocks: number
  workingLookupPorts: number
  workingLookupSegments: number
}

let topologyIndexBuilds = 0
let topologyIndexReuses = 0
let topologyIndexInvalidations = 0
let workingLookupBuilds = 0
let placementCalls = 0
let portsInspected = 0
let portsCaptured = 0
let segmentsScanned = 0
let refreshAllCalls = 0
let refreshSegmentCalls = 0
let affectedClosureSegments = 0
let movedBlocksMax = 0
let workingLookupBlocks = 0
let workingLookupPorts = 0
let workingLookupSegments = 0

export function resetGeometryPlacementInstrumentation(): void {
  topologyIndexBuilds = 0
  topologyIndexReuses = 0
  topologyIndexInvalidations = 0
  workingLookupBuilds = 0
  placementCalls = 0
  portsInspected = 0
  portsCaptured = 0
  segmentsScanned = 0
  refreshAllCalls = 0
  refreshSegmentCalls = 0
  affectedClosureSegments = 0
  movedBlocksMax = 0
  workingLookupBlocks = 0
  workingLookupPorts = 0
  workingLookupSegments = 0
}

export function snapshotGeometryPlacementInstrumentation(): GeometryPlacementSnapshot {
  return {
    topologyIndexBuilds,
    topologyIndexReuses,
    topologyIndexInvalidations,
    workingLookupBuilds,
    placementCalls,
    portsInspected,
    portsCaptured,
    segmentsScanned,
    refreshAllCalls,
    refreshSegmentCalls,
    affectedClosureSegments,
    movedBlocksMax,
    workingLookupBlocks,
    workingLookupPorts,
    workingLookupSegments,
  }
}

export function recordGeometryTopologyIndexBuild(): void {
  if (!isBenchInstrumentationEnabled()) return
  topologyIndexBuilds += 1
}

export function recordGeometryTopologyIndexReuse(): void {
  if (!isBenchInstrumentationEnabled()) return
  topologyIndexReuses += 1
}

export function recordGeometryTopologyIndexInvalidate(): void {
  if (!isBenchInstrumentationEnabled()) return
  topologyIndexInvalidations += 1
}

export function recordGeometryWorkingLookupBuild(stats?: { blocks: number; ports: number; segments: number }): void {
  if (!isBenchInstrumentationEnabled()) return
  workingLookupBuilds += 1
  if (stats) {
    workingLookupBlocks += stats.blocks
    workingLookupPorts += stats.ports
    workingLookupSegments += stats.segments
  }
}

export function recordGeometryPlacementStats(stats: {
  movedBlockCount: number
  portsCaptured: number
  portsInspected: number
  segmentsScanned: number
  refreshAllCalls: number
  refreshSegmentCalls?: number
  affectedClosureSegments?: number
}): void {
  if (!isBenchInstrumentationEnabled()) return
  placementCalls += 1
  portsInspected += stats.portsInspected
  portsCaptured += stats.portsCaptured
  segmentsScanned += stats.segmentsScanned
  refreshAllCalls += stats.refreshAllCalls
  if (stats.refreshSegmentCalls) refreshSegmentCalls += stats.refreshSegmentCalls
  if (stats.affectedClosureSegments) affectedClosureSegments += stats.affectedClosureSegments
  movedBlocksMax = Math.max(movedBlocksMax, stats.movedBlockCount)
}