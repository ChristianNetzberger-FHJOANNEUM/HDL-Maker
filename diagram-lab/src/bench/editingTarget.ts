/**
 * D5d.0-C2d.3 — deterministic edit-target metadata (connectivity, stubs).
 */

import type { DiagramDocument } from '../core/document'
import { isBlockAttachedStub } from '../core/geometry'

export type BlockEditTargetProfile = {
  blockIndex: number
  blockId: string
  portCount: number
  attachedStubSegmentCount: number
  segmentsTouchingBlock: number
  totalSegmentsInDocument: number
}

function portOnBlock(doc: DiagramDocument, portId: string, blockId: string): boolean {
  return doc.ports.some((port) => port.id === portId && port.blockId === blockId)
}

function segmentTouchesBlock(doc: DiagramDocument, blockId: string, segment: DiagramDocument['segments'][number]): boolean {
  const startPort = segment.start.kind === 'port' && portOnBlock(doc, segment.start.portId, blockId)
  const endPort = segment.end.kind === 'port' && portOnBlock(doc, segment.end.portId, blockId)
  return startPort || endPort || isBlockAttachedStub(doc, segment, blockId)
}

export function analyzeBlockEditTarget(doc: DiagramDocument, blockIndex: number): BlockEditTargetProfile {
  const block = doc.blocks[blockIndex]
  if (!block) {
    return {
      blockIndex,
      blockId: '',
      portCount: 0,
      attachedStubSegmentCount: 0,
      segmentsTouchingBlock: 0,
      totalSegmentsInDocument: doc.segments.length,
    }
  }
  const portCount = doc.ports.filter((port) => port.blockId === block.id).length
  let attachedStubSegmentCount = 0
  let segmentsTouchingBlock = 0
  for (const segment of doc.segments) {
    if (isBlockAttachedStub(doc, segment, block.id)) attachedStubSegmentCount += 1
    if (segmentTouchesBlock(doc, block.id, segment)) segmentsTouchingBlock += 1
  }
  return {
    blockIndex,
    blockId: block.id,
    portCount,
    attachedStubSegmentCount,
    segmentsTouchingBlock,
    totalSegmentsInDocument: doc.segments.length,
  }
}

/** Block index with the largest `segmentsTouchingBlock` count (ties: lowest index). */
export function findMaxConnectivityBlockIndex(doc: DiagramDocument): number {
  let bestIndex = 0
  let bestCount = -1
  for (let index = 0; index < doc.blocks.length; index += 1) {
    const profile = analyzeBlockEditTarget(doc, index)
    if (profile.segmentsTouchingBlock > bestCount) {
      bestCount = profile.segmentsTouchingBlock
      bestIndex = index
    }
  }
  return bestIndex
}