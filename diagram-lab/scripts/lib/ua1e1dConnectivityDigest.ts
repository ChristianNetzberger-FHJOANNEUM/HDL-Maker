/**
 * Structural connectivity digest for UA1e.1d Gate 32e (ID-agnostic topology).
 */

import type { DiagramDocument, Endpoint } from '../../src/core/document'

function blockName(doc: DiagramDocument, blockId: string): string {
  return doc.blocks.find((b) => b.id === blockId)?.name ?? blockId
}

function portKey(doc: DiagramDocument, portId: string): string {
  const port = doc.ports.find((p) => p.id === portId)
  if (!port) return `missing:${portId}`
  const sym = port.symbolPortId ?? port.name ?? '?'
  return `${blockName(doc, port.blockId)}:${sym}:${port.side ?? '?'}:${port.t ?? '?'}`
}

function netName(doc: DiagramDocument, netId: string): string {
  return doc.nets.find((n) => n.id === netId)?.name ?? netId
}

function junctionNetName(doc: DiagramDocument, junctionId: string): string {
  const junction = doc.junctions.find((j) => j.id === junctionId)
  if (!junction) return `missing-jnc:${junctionId}`
  return netName(doc, junction.netId)
}

function endpointKey(doc: DiagramDocument, end: Endpoint): string {
  if (end.kind === 'port') return `port:${portKey(doc, end.portId)}`
  if (end.kind === 'junction') return `jnc-net:${junctionNetName(doc, end.junctionId)}`
  if (end.kind === 'free') return `free:${end.x.toFixed(2)},${end.y.toFixed(2)}`
  return `unknown`
}

/** Serialize connectivity for equality checks (stable across non-topological edits). */
export function structuralConnectivityDigest(doc: DiagramDocument): string {
  const segments = doc.segments
    .map((s) => ({
      net: netName(doc, s.netId),
      start: endpointKey(doc, s.start),
      end: endpointKey(doc, s.end),
      points: s.points.length,
    }))
    .sort((a, b) => `${a.net}:${a.start}:${a.end}`.localeCompare(`${b.net}:${b.start}:${b.end}`))

  const groups = doc.groups
    .map((g) => ({
      name: g.name,
      members: g.blockIds.map((id) => blockName(doc, id)).sort(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return JSON.stringify({
    blocks: doc.blocks.map((b) => ({ name: b.name, x: Math.round(b.x), y: Math.round(b.y) })).sort((a, b) => a.name.localeCompare(b.name)),
    segments,
    nets: doc.nets.map((n) => n.name).sort(),
    junctions: doc.junctions.length,
    labels: doc.labels.length,
    groups,
    graphicPaths: doc.graphicPaths.length,
    strokes: doc.strokes.length,
  })
}

export function docPortIdSets(doc: DiagramDocument, blockIds: readonly string[]): { portIds: Set<string> } {
  const chosen = new Set(blockIds)
  const portIds = new Set(doc.ports.filter((p) => chosen.has(p.blockId)).map((p) => p.id))
  return { portIds }
}

/** True when no segment joins a port from set A to a port from set B. */
export function noCrossPortWires(
  doc: DiagramDocument,
  setA: Set<string>,
  setB: Set<string>,
): boolean {
  for (const seg of doc.segments) {
    if (seg.start.kind !== 'port' || seg.end.kind !== 'port') continue
    const a = setA.has(seg.start.portId) && setB.has(seg.end.portId)
    const b = setB.has(seg.start.portId) && setA.has(seg.end.portId)
    if (a || b) return false
  }
  return true
}