/**
 * D5d.0-C2a — correctness assertions (core operations only, no timing).
 */

import type { DiagramDocument, Point } from '../core/document'
import { parseDocument, serialize } from '../core/document'
import { endpointPoint, portAnchor } from '../core/geometry'
import type { EditSession } from '../core/session'
import type { TransactionManager } from '../core/transaction'

export const CORRECTNESS_EPSILON = 0.5

export type CorrectnessVerdict = {
  id: string
  ok: boolean
  message: string
}

export type TopologySnapshot = {
  blockIds: string[]
  netIds: string[]
  segmentIds: string[]
  portIds: string[]
}

export function near(a: Point, b: Point, tol = CORRECTNESS_EPSILON): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= tol
}

export function captureTopology(doc: DiagramDocument): TopologySnapshot {
  return {
    blockIds: doc.blocks.map((item) => item.id).sort(),
    netIds: doc.nets.map((item) => item.id).sort(),
    segmentIds: doc.segments.map((item) => item.id).sort(),
    portIds: doc.ports.map((item) => item.id).sort(),
  }
}

export function captureBlockRect(doc: DiagramDocument, blockId: string): { x: number; y: number; width: number; height: number } | null {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return null
  return { x: block.x, y: block.y, width: block.width, height: block.height }
}

export function assertBlockPosition(
  doc: DiagramDocument,
  blockId: string,
  expectedX: number,
  expectedY: number,
  id = 'block.position',
): CorrectnessVerdict {
  const rect = captureBlockRect(doc, blockId)
  if (!rect) return { id, ok: false, message: `block ${blockId} missing` }
  const ok = near(rect, { x: expectedX, y: expectedY })
  return {
    id,
    ok,
    message: ok
      ? `block ${blockId} at (${expectedX}, ${expectedY})`
      : `block ${blockId} expected (${expectedX}, ${expectedY}) got (${rect.x}, ${rect.y})`,
  }
}

export function assertBlockDimensions(
  doc: DiagramDocument,
  blockId: string,
  expectedW: number,
  expectedH: number,
  id = 'block.dimensions',
): CorrectnessVerdict {
  const rect = captureBlockRect(doc, blockId)
  if (!rect) return { id, ok: false, message: `block ${blockId} missing` }
  const ok = Math.abs(rect.width - expectedW) <= CORRECTNESS_EPSILON && Math.abs(rect.height - expectedH) <= CORRECTNESS_EPSILON
  return {
    id,
    ok,
    message: ok
      ? `block ${blockId} size ${expectedW}×${expectedH}`
      : `block ${blockId} expected ${expectedW}×${expectedH} got ${rect.width}×${rect.height}`,
  }
}

export function assertPortAnchor(
  doc: DiagramDocument,
  portId: string,
  expected: Point,
  id = 'port.anchor',
): CorrectnessVerdict {
  const at = portAnchor(doc, portId)
  if (!at) return { id, ok: false, message: `port ${portId} anchor missing` }
  const ok = near(at, expected)
  return {
    id,
    ok,
    message: ok
      ? `port ${portId} anchor at (${expected.x}, ${expected.y})`
      : `port ${portId} expected (${expected.x}, ${expected.y}) got (${at.x}, ${at.y})`,
  }
}

export function assertFreeEndpoint(
  doc: DiagramDocument,
  segmentId: string,
  expected: Point,
  id = 'wire.free-end',
): CorrectnessVerdict {
  const segment = doc.segments.find((item) => item.id === segmentId)
  if (!segment) return { id, ok: false, message: `segment ${segmentId} missing` }
  const freeKind = segment.start.kind === 'free' ? 'start' : segment.end.kind === 'free' ? 'end' : null
  if (!freeKind) return { id, ok: false, message: `segment ${segmentId} has no free end` }
  const end = freeKind === 'start' ? segment.start : segment.end
  const at = endpointPoint(doc, end)
  if (!at) return { id, ok: false, message: `segment ${segmentId} free endpoint unresolved` }
  const ok = near(at, expected)
  return {
    id,
    ok,
    message: ok
      ? `free end of ${segmentId} at (${expected.x}, ${expected.y})`
      : `free end of ${segmentId} expected (${expected.x}, ${expected.y}) got (${at.x}, ${at.y})`,
  }
}

export function assertTopologyEqual(
  doc: DiagramDocument,
  baseline: TopologySnapshot,
  id = 'topology.unchanged',
): CorrectnessVerdict {
  const current = captureTopology(doc)
  const ok =
    JSON.stringify(current.blockIds) === JSON.stringify(baseline.blockIds) &&
    JSON.stringify(current.netIds) === JSON.stringify(baseline.netIds) &&
    JSON.stringify(current.segmentIds) === JSON.stringify(baseline.segmentIds) &&
    JSON.stringify(current.portIds) === JSON.stringify(baseline.portIds)
  return {
    id,
    ok,
    message: ok ? 'topology ids unchanged' : 'topology ids drifted vs baseline',
  }
}

export function assertBlockUnchanged(
  doc: DiagramDocument,
  blockId: string,
  baseline: { x: number; y: number; width: number; height: number },
  id = 'block.unchanged',
): CorrectnessVerdict {
  const rect = captureBlockRect(doc, blockId)
  if (!rect) return { id, ok: false, message: `block ${blockId} missing` }
  const ok =
    near(rect, baseline) &&
    Math.abs(rect.width - baseline.width) <= CORRECTNESS_EPSILON &&
    Math.abs(rect.height - baseline.height) <= CORRECTNESS_EPSILON
  return {
    id,
    ok,
    message: ok ? `block ${blockId} untouched` : `block ${blockId} changed unintentionally`,
  }
}

export function fixedWaypointCentroid(doc: DiagramDocument, segmentId: string): Point | null {
  const segment = doc.segments.find((item) => item.id === segmentId)
  if (!segment) return null
  const fixed = segment.points.filter((point) => point.fixed)
  if (!fixed.length) return null
  const sum = fixed.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), { x: 0, y: 0 })
  return { x: sum.x / fixed.length, y: sum.y / fixed.length }
}

export function assertCentroidTranslated(
  before: Point,
  after: Point,
  delta: Point,
  id = 'fixed.centroid-translate',
): CorrectnessVerdict {
  const ok = near(after, { x: before.x + delta.x, y: before.y + delta.y }, 1)
  return {
    id,
    ok,
    message: ok
      ? `fixed centroid translated by (${delta.x}, ${delta.y})`
      : `fixed centroid expected (${before.x + delta.x}, ${before.y + delta.y}) got (${after.x}, ${after.y})`,
  }
}

export function assertWaypointNear(
  doc: DiagramDocument,
  segmentId: string,
  expected: Point,
  id = 'wire.waypoint-near',
): CorrectnessVerdict {
  const segment = doc.segments.find((item) => item.id === segmentId)
  if (!segment) return { id, ok: false, message: `segment ${segmentId} missing` }
  const ok = segment.points.some((point) => near(point, expected))
  return {
    id,
    ok,
    message: ok
      ? `waypoint near (${expected.x}, ${expected.y}) on ${segmentId}`
      : `no waypoint near (${expected.x}, ${expected.y}) on ${segmentId}`,
  }
}

export function assertFixedWaypointNear(
  doc: DiagramDocument,
  segmentId: string,
  expected: Point,
  id = 'wire.fixed-near',
): CorrectnessVerdict {
  const segment = doc.segments.find((item) => item.id === segmentId)
  if (!segment) return { id, ok: false, message: `segment ${segmentId} missing` }
  const fixed = segment.points.filter((point) => point.fixed)
  const match = fixed.find((point) => near(point, expected))
  const ok = Boolean(match)
  return {
    id,
    ok,
    message: ok
      ? `fixed waypoint near (${expected.x}, ${expected.y}) on ${segmentId}`
      : `no fixed waypoint near (${expected.x}, ${expected.y}) on ${segmentId} (fixed count ${fixed.length})`,
  }
}

export function assertFixedWaypointMinCount(
  doc: DiagramDocument,
  segmentId: string,
  minCount: number,
  id = 'wire.fixed-min',
): CorrectnessVerdict {
  const segment = doc.segments.find((item) => item.id === segmentId)
  if (!segment) return { id, ok: false, message: `segment ${segmentId} missing` }
  const count = segment.points.filter((point) => point.fixed).length
  const ok = count >= minCount
  return {
    id,
    ok,
    message: ok ? `≥${minCount} fixed on ${segmentId}` : `fixed count ${count} below min ${minCount}`,
  }
}

export function assertFixedWaypointCount(
  doc: DiagramDocument,
  segmentId: string,
  expectedCount: number,
  id = 'wire.fixed-count',
): CorrectnessVerdict {
  const segment = doc.segments.find((item) => item.id === segmentId)
  if (!segment) return { id, ok: false, message: `segment ${segmentId} missing` }
  const count = segment.points.filter((point) => point.fixed).length
  const ok = count === expectedCount
  return {
    id,
    ok,
    message: ok ? `${expectedCount} fixed waypoint(s) on ${segmentId}` : `fixed count ${count} expected ${expectedCount} on ${segmentId}`,
  }
}

export function assertSegmentPolyline(
  doc: DiagramDocument,
  segmentId: string,
  expected: readonly { x: number; y: number; fixed?: boolean }[],
  id = 'wire.polyline',
): CorrectnessVerdict {
  const segment = doc.segments.find((item) => item.id === segmentId)
  if (!segment) return { id, ok: false, message: `segment ${segmentId} missing` }
  if (segment.points.length !== expected.length) {
    return {
      id,
      ok: false,
      message: `segment ${segmentId} point count ${segment.points.length} expected ${expected.length}`,
    }
  }
  const ok = segment.points.every((point, index) => {
    const exp = expected[index]!
    const fixedOk = (point.fixed === true) === (exp.fixed === true)
    return fixedOk && near(point, exp)
  })
  return {
    id,
    ok,
    message: ok ? `polyline ${segmentId} matches` : `polyline ${segmentId} drifted from expected`,
  }
}

export function assertFixedWaypointCoords(
  doc: DiagramDocument,
  segmentId: string,
  expectedFixed: readonly Point[],
  id = 'wire.fixed-waypoints',
): CorrectnessVerdict {
  const segment = doc.segments.find((item) => item.id === segmentId)
  if (!segment) return { id, ok: false, message: `segment ${segmentId} missing` }
  const fixed = segment.points.filter((point) => point.fixed)
  if (fixed.length !== expectedFixed.length) {
    return { id, ok: false, message: `segment ${segmentId} fixed count ${fixed.length} expected ${expectedFixed.length}` }
  }
  const ok = fixed.every((point, index) => near(point, expectedFixed[index]!))
  return {
    id,
    ok,
    message: ok ? `fixed waypoints on ${segmentId} preserved` : `fixed waypoints on ${segmentId} drifted`,
  }
}

export function assertDocumentSerializedEquals(
  doc: DiagramDocument,
  expectedCanonical: string,
  id = 'doc.canonical',
): CorrectnessVerdict {
  const ok = serialize(doc) === expectedCanonical
  return { id, ok, message: ok ? 'document matches canonical snapshot' : 'document differs from canonical snapshot' }
}

export function assertEditSessionUndoUnchanged(session: EditSession, beforeCanUndo: boolean, id = 'history.preview-no-entry'): CorrectnessVerdict {
  const ok = session.canUndo === beforeCanUndo
  return {
    id,
    ok,
    message: ok ? 'preview cycle did not change undo availability' : 'preview cycle altered undo depth unexpectedly',
  }
}

export function assertTransactionHistoryDepth(
  tm: TransactionManager,
  expectedDepth: number,
  id = 'history.depth',
): CorrectnessVerdict {
  const ok = tm.undoDepth === expectedDepth
  return {
    id,
    ok,
    message: ok ? `undo depth ${expectedDepth}` : `undo depth expected ${expectedDepth} got ${tm.undoDepth}`,
  }
}

export function assertIndependentlyReplayable(
  baselineCanonical: string,
  mutatedCanonical: string,
  replay: (doc: DiagramDocument) => void,
  id = 'repeatability.identical',
): CorrectnessVerdict {
  const a = parseDocument(baselineCanonical)
  const b = parseDocument(baselineCanonical)
  replay(a)
  replay(b)
  const ok = serialize(a) === serialize(b) && serialize(a) === mutatedCanonical
  return {
    id,
    ok,
    message: ok ? 'repeated run matches reference outcome' : 'repeated run diverged from reference',
  }
}

export function allPassed(verdicts: CorrectnessVerdict[]): boolean {
  return verdicts.every((item) => item.ok)
}