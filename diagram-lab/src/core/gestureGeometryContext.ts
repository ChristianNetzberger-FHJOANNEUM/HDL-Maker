/**
 * Gesture-scoped geometry topology index (OPT-3.1b). ID maps only — no stale object refs.
 */

import { documentById, type DiagramProject } from './component'
import {
  buildGeometryTopologyIndex,
  buildGeometryWorkingLookup,
  workingLookupBuildStats,
  stableTopologyEqual,
  type GeometryTopologyIndex,
  type GeometryWorkingLookup,
} from './geometryDependencyIndex'
import {
  recordGeometryPlacementStats,
  recordGeometryTopologyIndexBuild,
  recordGeometryTopologyIndexInvalidate,
  recordGeometryTopologyIndexReuse,
  recordGeometryWorkingLookupBuild,
} from './geometryPlacementInstrumentation'
import { beginGestureSemanticNetArrow, clearGestureSemanticNetArrow } from './gestureSemanticNetArrow'

export type GestureGeometryContext = {
  topology: GeometryTopologyIndex
  working: GeometryWorkingLookup | null
}

let active: GestureGeometryContext | null = null

/** When set before preview, TransactionManager uses closure-local restore (OPT-4.1a). */
let blockPlacementPreviewMovedIds: ReadonlySet<string> | null = null

export function setBlockPlacementPreviewMovedIds(movedBlockIds: ReadonlySet<string> | null): void {
  blockPlacementPreviewMovedIds = movedBlockIds
}

export function getBlockPlacementPreviewMovedIds(): ReadonlySet<string> | null {
  return blockPlacementPreviewMovedIds
}

export function beginGestureGeometryContext(project: DiagramProject, activeDocumentId: string): void {
  const doc = documentById(project, activeDocumentId)
  if (!doc) {
    active = null
    return
  }
  const topology = buildGeometryTopologyIndex(doc)
  recordGeometryTopologyIndexBuild()
  active = { topology, working: null }
  beginGestureSemanticNetArrow(doc)
}

export function clearGestureGeometryContext(): void {
  active = null
  blockPlacementPreviewMovedIds = null
  clearGestureSemanticNetArrow()
}

export function getGestureGeometryContext(): GestureGeometryContext | null {
  return active
}

/** Resolve O(1) lookups on the current working copy; reuse topology when fingerprint matches. */
export function workingLookupForDocument(doc: import('./document').DiagramDocument): {
  topology: GeometryTopologyIndex
  lookup: GeometryWorkingLookup
} {
  if (active) {
    if (stableTopologyEqual(doc, active.topology)) {
      recordGeometryTopologyIndexReuse()
    } else {
      recordGeometryTopologyIndexInvalidate()
      active.topology = buildGeometryTopologyIndex(doc)
      recordGeometryTopologyIndexBuild()
    }
    active.working = buildGeometryWorkingLookup(doc)
    recordGeometryWorkingLookupBuild(workingLookupBuildStats(doc))
    return { topology: active.topology, lookup: active.working }
  }
  const topology = buildGeometryTopologyIndex(doc)
  recordGeometryTopologyIndexBuild()
  const lookup = buildGeometryWorkingLookup(doc)
  recordGeometryWorkingLookupBuild(workingLookupBuildStats(doc))
  return { topology, lookup }
}

export function placementStatsForApply(
  movedBlockCount: number,
  portsCaptured: number,
  portsInspected: number,
  segmentsScanned: number,
  refreshAllCalls: number,
  refreshSegmentCalls?: number,
  affectedClosureSegments?: number,
): void {
  recordGeometryPlacementStats({
    movedBlockCount,
    portsCaptured,
    portsInspected,
    segmentsScanned,
    refreshAllCalls,
    refreshSegmentCalls,
    affectedClosureSegments,
  })
}