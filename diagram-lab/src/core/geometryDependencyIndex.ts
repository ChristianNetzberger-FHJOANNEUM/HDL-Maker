/**
 * OPT-3.1b — Derived geometry dependency index (non-persistent, topology-only).
 */

import type { DiagramDocument, Segment } from './document'

export type GeometryTopologyIndex = {
  readonly fingerprint: string
  readonly portsByBlockId: ReadonlyMap<string, readonly string[]>
  readonly segmentsByPortId: ReadonlyMap<string, readonly string[]>
  readonly segmentsByJunctionId: ReadonlyMap<string, readonly string[]>
  readonly labelsBySegmentId: ReadonlyMap<string, readonly string[]>
}

export type GeometryWorkingLookup = {
  readonly blockById: ReadonlyMap<string, DiagramDocument['blocks'][number]>
  readonly portById: ReadonlyMap<string, DiagramDocument['ports'][number]>
  readonly segmentById: ReadonlyMap<string, Segment>
}

function endpointPortId(end: Segment['start']): string | null {
  return end.kind === 'port' ? end.portId : null
}

function endpointJunctionId(end: Segment['start']): string | null {
  return end.kind === 'junction' ? end.junctionId : null
}

/** Topology-only fingerprint (ids + endpoint refs, not coordinates). */
export function topologyFingerprint(doc: DiagramDocument): string {
  const parts: string[] = []
  for (const block of doc.blocks) parts.push(`b:${block.id}`)
  for (const port of doc.ports) parts.push(`p:${port.id}:${port.blockId}`)
  for (const segment of doc.segments) {
    const s = endpointPortId(segment.start)
    const e = endpointPortId(segment.end)
    const sj = endpointJunctionId(segment.start)
    const ej = endpointJunctionId(segment.end)
    parts.push(`s:${segment.id}:${segment.routed}:${s ?? ''}:${e ?? ''}:${sj ?? ''}:${ej ?? ''}:${segment.points.length}`)
  }
  for (const label of doc.labels) {
    if (label.anchor.kind === 'segment') parts.push(`l:${label.id}:${label.anchor.segmentId}`)
  }
  return parts.join('|')
}

export function buildGeometryTopologyIndex(doc: DiagramDocument): GeometryTopologyIndex {
  const portsByBlockId = new Map<string, string[]>()
  for (const port of doc.ports) {
    const list = portsByBlockId.get(port.blockId) ?? []
    list.push(port.id)
    portsByBlockId.set(port.blockId, list)
  }
  const segmentsByPortId = new Map<string, string[]>()
  const segmentsByJunctionId = new Map<string, string[]>()
  const attach = (map: Map<string, string[]>, key: string, segId: string) => {
    const list = map.get(key) ?? []
    if (!list.includes(segId)) list.push(segId)
    map.set(key, list)
  }
  for (const segment of doc.segments) {
    const startPort = endpointPortId(segment.start)
    const endPort = endpointPortId(segment.end)
    const startJ = endpointJunctionId(segment.start)
    const endJ = endpointJunctionId(segment.end)
    if (startPort) attach(segmentsByPortId, startPort, segment.id)
    if (endPort) attach(segmentsByPortId, endPort, segment.id)
    if (startJ) attach(segmentsByJunctionId, startJ, segment.id)
    if (endJ) attach(segmentsByJunctionId, endJ, segment.id)
  }
  const labelsBySegmentId = new Map<string, string[]>()
  for (const label of doc.labels) {
    if (label.anchor.kind !== 'segment') continue
    const list = labelsBySegmentId.get(label.anchor.segmentId) ?? []
    list.push(label.id)
    labelsBySegmentId.set(label.anchor.segmentId, list)
  }
  return {
    fingerprint: topologyFingerprint(doc),
    portsByBlockId,
    segmentsByPortId,
    segmentsByJunctionId,
    labelsBySegmentId,
  }
}

/** Objects visited when building the topology index (full sheet traversal). */
export function topologyIndexBuildStats(doc: DiagramDocument): { ports: number; segments: number; labels: number } {
  return {
    ports: doc.ports.length,
    segments: doc.segments.length,
    labels: doc.labels.filter((l) => l.anchor.kind === 'segment').length,
  }
}

export function buildGeometryWorkingLookup(doc: DiagramDocument): GeometryWorkingLookup {
  const blockById = new Map<string, DiagramDocument['blocks'][number]>()
  for (const block of doc.blocks) blockById.set(block.id, block)
  const portById = new Map<string, DiagramDocument['ports'][number]>()
  for (const port of doc.ports) portById.set(port.id, port)
  const segmentById = new Map<string, Segment>()
  for (const segment of doc.segments) segmentById.set(segment.id, segment)
  return { blockById, portById, segmentById }
}

export type WorkingLookupStats = {
  readonly blocks: number
  readonly ports: number
  readonly segments: number
}

export function workingLookupBuildStats(doc: DiagramDocument): WorkingLookupStats {
  return { blocks: doc.blocks.length, ports: doc.ports.length, segments: doc.segments.length }
}

/**
 * Complete segment refresh closure for block placement: ports on moved blocks,
 * plus junction-connected peers (deterministic sorted ids).
 */
/** Block ids owning a port endpoint on any segment in the placement refresh closure. */
export function blockIdsIncidentOnPlacementClosure(
  topology: GeometryTopologyIndex,
  lookup: GeometryWorkingLookup,
  movedBlockIds: ReadonlySet<string>,
): ReadonlySet<string> {
  const out = new Set<string>()
  for (const segId of blockPlacementRefreshClosure(topology, lookup, movedBlockIds)) {
    const segment = lookup.segmentById.get(segId)
    if (!segment) continue
    if (segment.start.kind === 'port') {
      const blockId = lookup.portById.get(segment.start.portId)?.blockId
      if (blockId) out.add(blockId)
    }
    if (segment.end.kind === 'port') {
      const blockId = lookup.portById.get(segment.end.portId)?.blockId
      if (blockId) out.add(blockId)
    }
  }
  return out
}

/** True when every block anchoring the refresh closure lies in the moved placement set. */
export function placementClosureFullyOnMovedBlocks(
  topology: GeometryTopologyIndex,
  lookup: GeometryWorkingLookup,
  movedBlockIds: ReadonlySet<string>,
): boolean {
  const incident = blockIdsIncidentOnPlacementClosure(topology, lookup, movedBlockIds)
  if (incident.size === 0) return false
  for (const blockId of incident) {
    if (!movedBlockIds.has(blockId)) return false
  }
  return true
}

export function blockPlacementRefreshClosure(
  topology: GeometryTopologyIndex,
  lookup: GeometryWorkingLookup,
  movedBlockIds: ReadonlySet<string>,
): readonly string[] {
  const closed = new Set(segmentIdsIncidentOnBlocks(topology, movedBlockIds))
  const queue = [...closed]
  while (queue.length > 0) {
    const segId = queue.pop()!
    const segment = lookup.segmentById.get(segId)
    if (!segment) continue
    const junctionIds: string[] = []
    if (segment.start.kind === 'junction') junctionIds.push(segment.start.junctionId)
    if (segment.end.kind === 'junction') junctionIds.push(segment.end.junctionId)
    for (const jId of junctionIds) {
      for (const peerId of topology.segmentsByJunctionId.get(jId) ?? []) {
        if (!closed.has(peerId)) {
          closed.add(peerId)
          queue.push(peerId)
        }
      }
    }
  }
  return [...closed].sort()
}

/** Incident manual Port↔Port segment ids touching any port on the given blocks. */
export function segmentIdsIncidentOnBlocks(index: GeometryTopologyIndex, blockIds: ReadonlySet<string>): Set<string> {
  const out = new Set<string>()
  for (const blockId of blockIds) {
    const ports = index.portsByBlockId.get(blockId) ?? []
    for (const portId of ports) {
      for (const segId of index.segmentsByPortId.get(portId) ?? []) out.add(segId)
    }
  }
  return out
}

export function stableTopologyEqual(a: DiagramDocument, index: GeometryTopologyIndex): boolean {
  return topologyFingerprint(a) === index.fingerprint
}

/** Topology-only digest for tests (coordinates excluded). */
export function topologyStructuralDigest(doc: DiagramDocument): string {
  return topologyFingerprint(doc)
}