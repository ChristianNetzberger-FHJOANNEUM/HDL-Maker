/**
 * OPT-4.1a — closure-local baseline restoration for block-placement previews.
 */

import type { DiagramDocument, Block, Junction, Segment } from './document'
import {
  blockPlacementRefreshClosure,
  buildGeometryTopologyIndex,
  buildGeometryWorkingLookup,
} from './geometryDependencyIndex'
import {
  recordProjectPreviewClosureLocalRestore,
  recordProjectPreviewClosureFieldsRestored,
} from './editingInstrumentation'
import type { GestureBaselineHandle } from './gestureBaseline'
import { documentById, type DiagramProject } from './component'

export type BlockPlacementMutationHull = {
  readonly blockIds: readonly string[]
  readonly junctionIds: readonly string[]
  readonly segmentIds: readonly string[]
}

export function computeBlockPlacementMutationHull(
  doc: DiagramDocument,
  movedBlockIds: ReadonlySet<string>,
): BlockPlacementMutationHull {
  const topology = buildGeometryTopologyIndex(doc)
  const lookup = buildGeometryWorkingLookup(doc)
  const segmentIdSet = new Set(blockPlacementRefreshClosure(topology, lookup, movedBlockIds))
  const junctionIds = new Set<string>()
  for (const segId of segmentIdSet) {
    const segment = lookup.segmentById.get(segId)
    if (!segment) continue
    if (segment.start.kind === 'junction') junctionIds.add(segment.start.junctionId)
    if (segment.end.kind === 'junction') junctionIds.add(segment.end.junctionId)
  }
  if (movedBlockIds.size > 1) {
    for (const junction of doc.junctions) junctionIds.add(junction.id)
  }
  return {
    blockIds: [...movedBlockIds],
    junctionIds: [...junctionIds],
    segmentIds: [...segmentIdSet].sort(),
  }
}

function baselineBlockMap(doc: DiagramDocument): Map<string, Block> {
  return new Map(doc.blocks.map((block) => [block.id, block]))
}

function baselineJunctionMap(doc: DiagramDocument): Map<string, Junction> {
  return new Map(doc.junctions.map((junction) => [junction.id, junction]))
}

function baselineSegmentMap(doc: DiagramDocument): Map<string, Segment> {
  return new Map(doc.segments.map((segment) => [segment.id, segment]))
}

export function restoreBlockPlacementMutationHull(
  liveDoc: DiagramDocument,
  baselineDoc: DiagramDocument,
  hull: BlockPlacementMutationHull,
): number {
  let restored = 0
  const blocks = baselineBlockMap(baselineDoc)
  const junctions = baselineJunctionMap(baselineDoc)
  const segments = baselineSegmentMap(baselineDoc)

  for (const blockId of hull.blockIds) {
    const live = liveDoc.blocks.find((item) => item.id === blockId)
    const base = blocks.get(blockId)
    if (!live || !base) continue
    Object.assign(live, structuredClone(base))
    restored += 1
  }
  for (const junctionId of hull.junctionIds) {
    const live = liveDoc.junctions.find((item) => item.id === junctionId)
    const base = junctions.get(junctionId)
    if (!live || !base) continue
    live.x = base.x
    live.y = base.y
    restored += 1
  }
  for (const segId of hull.segmentIds) {
    const index = liveDoc.segments.findIndex((item) => item.id === segId)
    const base = segments.get(segId)
    if (index < 0 || !base) continue
    liveDoc.segments[index] = structuredClone(base)
    restored += 1
  }
  return restored
}

/** Replace active sheet content in place — same DiagramDocument identity (cancel / fault). */
export function restoreActiveSheetInPlaceFromBaseline(liveDoc: DiagramDocument, baselineDoc: DiagramDocument): void {
  liveDoc.blocks = structuredClone(baselineDoc.blocks)
  liveDoc.ports = structuredClone(baselineDoc.ports)
  liveDoc.segments = structuredClone(baselineDoc.segments)
  liveDoc.junctions = structuredClone(baselineDoc.junctions)
  liveDoc.nets = structuredClone(baselineDoc.nets)
  liveDoc.labels = structuredClone(baselineDoc.labels)
  liveDoc.symbols = structuredClone(baselineDoc.symbols)
  liveDoc.assets = structuredClone(baselineDoc.assets)
  liveDoc.strokes = structuredClone(baselineDoc.strokes)
  liveDoc.graphicPaths = structuredClone(baselineDoc.graphicPaths)
  liveDoc.groups = structuredClone(baselineDoc.groups)
  liveDoc.presentation = baselineDoc.presentation ? structuredClone(baselineDoc.presentation) : undefined
  liveDoc.extensions = structuredClone(baselineDoc.extensions)
  liveDoc.extra = structuredClone(baselineDoc.extra)
}

export function restoreClosureLocalBlockPlacementPreview(
  handle: GestureBaselineHandle,
  activeDocumentId: string,
  liveProject: DiagramProject,
  movedBlockIds: ReadonlySet<string>,
): void {
  const liveDoc = documentById(liveProject, activeDocumentId)
  const baselineDoc = handle.documentsById.get(activeDocumentId)
  if (!liveDoc || !baselineDoc) throw new Error('The active sheet is not in the gesture baseline.')
  const hull = computeBlockPlacementMutationHull(baselineDoc as DiagramDocument, movedBlockIds)
  const restored = restoreBlockPlacementMutationHull(liveDoc, baselineDoc as DiagramDocument, hull)
  recordProjectPreviewClosureLocalRestore()
  recordProjectPreviewClosureFieldsRestored(restored)
}