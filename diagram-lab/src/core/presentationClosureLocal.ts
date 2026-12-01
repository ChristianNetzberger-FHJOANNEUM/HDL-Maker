/**
 * OPT-4.1b — presentation dependency closure for block-placement previews.
 */

import type { DiagramDocument } from './document'
import { computeBlockPlacementMutationHull } from './gestureClosureLocal'

export type BlockPlacementPresentationClosure = {
  readonly blockIds: readonly string[]
  readonly segmentIds: readonly string[]
  readonly junctionIds: readonly string[]
  readonly labelIds: readonly string[]
}

/** Presentation outputs that may change when hull geometry changes (≥ mutation hull). */
export function computeBlockPlacementPresentationClosure(
  doc: DiagramDocument,
  movedBlockIds: ReadonlySet<string>,
): BlockPlacementPresentationClosure {
  const hull = computeBlockPlacementMutationHull(doc, movedBlockIds)
  const segmentSet = new Set(hull.segmentIds)
  const labelIds: string[] = []
  for (const label of doc.labels) {
    if (label.anchor.kind === 'segment' && segmentSet.has(label.anchor.segmentId)) labelIds.push(label.id)
  }
  return {
    blockIds: hull.blockIds,
    segmentIds: hull.segmentIds,
    junctionIds: hull.junctionIds,
    labelIds,
  }
}