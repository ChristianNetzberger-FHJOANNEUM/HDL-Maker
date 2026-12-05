/**
 * UA1b.2 — graphic path geometry editing (pure functions).
 */
import type { GraphicPath, Point } from './document'
import { geometryBounds, worldVertices } from './graphicPathGeometry'
import {
  areCollinear,
  canonicalizeGraphicPathFromWorld,
  pointsDistinct,
  removeConsecutiveDuplicates,
  type GraphicPathMode,
  type PathValidationResult,
} from './graphicPathValidation'

const MIN_VERTEX_DIST = 0.5
import {
  resizeBox,
  resizeBoxProportional,
  resizeHandleCenter,
  type ResizeHandle,
  RESIZE_HANDLES,
} from './edit'

export type GraphicPathSnapshot = {
  x: number
  y: number
  points: Point[]
  closed: boolean
}

export function snapshotGraphicPath(path: GraphicPath): GraphicPathSnapshot {
  return {
    x: path.x,
    y: path.y,
    points: path.points.map((p) => ({ ...p })),
    closed: path.closed,
  }
}

export function snapshotWorld(snap: GraphicPathSnapshot): Point[] {
  return snap.points.map((p) => ({ x: snap.x + p.x, y: snap.y + p.y }))
}

export function inferGraphicPathMode(path: Pick<GraphicPath, 'points' | 'closed'>): GraphicPathMode {
  if (path.closed) return 'polygon'
  return 'polyline'
}

export function validateGraphicPath(path: Pick<GraphicPath, 'x' | 'y' | 'points' | 'closed'>): PathValidationResult {
  const world = snapshotWorld(path as GraphicPathSnapshot)
  return canonicalizeGraphicPathFromWorld(world, inferGraphicPathMode(path), path.closed)
}

export function applyValidatedSnapshot(path: GraphicPath, snap: GraphicPathSnapshot): boolean {
  const result = validateGraphicPath(snap)
  if (!result.ok) return false
  path.x = result.placement.x
  path.y = result.placement.y
  path.points = result.localPoints.map((p) => ({ ...p }))
  path.closed = result.closed
  return true
}

export function translateSnapshot(snap: GraphicPathSnapshot, dx: number, dy: number): GraphicPathSnapshot {
  return { ...snap, x: snap.x + dx, y: snap.y + dy }
}

/** Vertex move validation without silent consecutive deduplication (UA1b.2-Fix1 B06). */
export function validateVertexMove(
  snap: GraphicPathSnapshot,
  index: number,
  local: Point,
): { ok: true; snap: GraphicPathSnapshot } | { ok: false; reason: string } {
  if (index < 0 || index >= snap.points.length) return { ok: false, reason: 'Invalid vertex.' }
  if (!Number.isFinite(local.x) || !Number.isFinite(local.y)) {
    return { ok: false, reason: 'Non-finite coordinates.' }
  }
  const points = snap.points.map((p, i) => (i === index ? { ...local } : { ...p }))
  if (points.length !== snap.points.length) return { ok: false, reason: 'Vertex count changed.' }
  if (!pointsDistinct(points, MIN_VERTEX_DIST)) {
    return { ok: false, reason: 'Vertices must remain distinct.' }
  }
  const world = points.map((p) => ({ x: snap.x + p.x, y: snap.y + p.y }))
  if (removeConsecutiveDuplicates(world, MIN_VERTEX_DIST).length !== world.length) {
    return { ok: false, reason: 'Vertices must remain distinct.' }
  }
  if (!snap.closed) {
    if (points.length < 2) return { ok: false, reason: 'An open polyline needs at least two vertices.' }
    if (points.length === 2 && Math.hypot(points[1]!.x - points[0]!.x, points[1]!.y - points[0]!.y) < MIN_VERTEX_DIST) {
      return { ok: false, reason: 'Line vertices must be distinct.' }
    }
  } else {
    if (points.length < 3) return { ok: false, reason: 'A polygon needs at least three vertices.' }
    if (areCollinear(points)) return { ok: false, reason: 'Polygon vertices must not be collinear.' }
  }
  return { ok: true, snap: { x: snap.x, y: snap.y, points, closed: snap.closed } }
}

export function moveVertexWorld(
  snap: GraphicPathSnapshot,
  index: number,
  world: Point,
): GraphicPathSnapshot | { ok: false; reason: string } {
  const local = { x: world.x - snap.x, y: world.y - snap.y }
  const result = validateVertexMove(snap, index, local)
  if (!result.ok) return result
  return result.snap
}

function segmentCount(snap: GraphicPathSnapshot): number {
  const n = snap.points.length
  if (n < 2) return 0
  return snap.closed ? n : n - 1
}

export function segmentWorldEndpoints(snap: GraphicPathSnapshot, segIndex: number): [Point, Point] | null {
  const world = snapshotWorld(snap)
  const n = world.length
  const count = segmentCount(snap)
  if (segIndex < 0 || segIndex >= count) return null
  if (segIndex < n - 1) return [world[segIndex]!, world[segIndex + 1]!]
  return [world[n - 1]!, world[0]!]
}

export function closestPointOnSegment(a: Point, b: Point, p: Point): { point: Point; t: number; dist: number } {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq < 1e-12) {
    const dist = Math.hypot(p.x - a.x, p.y - a.y)
    return { point: { ...a }, t: 0, dist }
  }
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq
  t = Math.max(0, Math.min(1, t))
  const point = { x: a.x + t * dx, y: a.y + t * dy }
  return { point, t, dist: Math.hypot(p.x - point.x, p.y - point.y) }
}

export function findClosestSegment(
  snap: GraphicPathSnapshot,
  world: Point,
): { segIndex: number; point: Point; dist: number } | null {
  const count = segmentCount(snap)
  let best: { segIndex: number; point: Point; dist: number } | null = null
  for (let i = 0; i < count; i += 1) {
    const ends = segmentWorldEndpoints(snap, i)
    if (!ends) continue
    const hit = closestPointOnSegment(ends[0], ends[1], world)
    if (!best || hit.dist < best.dist) best = { segIndex: i, point: hit.point, dist: hit.dist }
  }
  return best
}

export function insertVertexOnSegment(
  snap: GraphicPathSnapshot,
  segIndex: number,
  worldPoint: Point,
): GraphicPathSnapshot | { ok: false; reason: string } {
  const ends = segmentWorldEndpoints(snap, segIndex)
  if (!ends) return { ok: false, reason: 'Invalid segment.' }
  const insertAt = segIndex + 1
  const local = { x: worldPoint.x - snap.x, y: worldPoint.y - snap.y }
  const points = [...snap.points.slice(0, insertAt), local, ...snap.points.slice(insertAt)]
  const next = { ...snap, points }
  const result = validateGraphicPath(next)
  if (!result.ok) return { ok: false, reason: result.reason }
  return {
    x: result.placement.x,
    y: result.placement.y,
    points: result.localPoints.map((p) => ({ ...p })),
    closed: result.closed,
  }
}

export function deleteVertexAt(
  snap: GraphicPathSnapshot,
  index: number,
): GraphicPathSnapshot | { ok: false; reason: string } {
  if (index < 0 || index >= snap.points.length) return { ok: false, reason: 'Invalid vertex.' }
  const points = snap.points.filter((_, i) => i !== index)
  const next = { ...snap, points }
  const result = validateGraphicPath(next)
  if (!result.ok) return { ok: false, reason: result.reason }
  return {
    x: result.placement.x,
    y: result.placement.y,
    points: result.localPoints.map((p) => ({ ...p })),
    closed: result.closed,
  }
}

const GEOM_EPS = 1e-3

/** Interaction-only bounds; not used for canonical geometry. */
export function interactionBoundsBox(path: GraphicPath, minWorld: number): {
  x: number
  y: number
  width: number
  height: number
} {
  const g = geometryBounds(path)
  const w = Math.max(g.width, minWorld)
  const h = Math.max(g.height, minWorld)
  return {
    x: w > g.width ? g.x - (w - g.width) / 2 : g.x,
    y: h > g.height ? g.y - (h - g.height) / 2 : g.y,
    width: w,
    height: h,
  }
}

export function resizeHandlesForPath(path: GraphicPath): ResizeHandle[] {
  const g = geometryBounds(path)
  const hasW = g.width > GEOM_EPS
  const hasH = g.height > GEOM_EPS
  if (hasW && hasH) return [...RESIZE_HANDLES]
  if (hasW && !hasH) return ['w', 'e']
  if (!hasW && hasH) return ['n', 's']
  return ['e', 'w', 'n', 's']
}

function resizeAnchor(handle: ResizeHandle, bounds: { x: number; y: number; width: number; height: number }): Point {
  const right = bounds.x + bounds.width
  const bottom = bounds.y + bounds.height
  const cx = bounds.x + bounds.width / 2
  const cy = bounds.y + bounds.height / 2
  switch (handle) {
    case 'nw':
      return { x: right, y: bottom }
    case 'n':
      return { x: cx, y: bottom }
    case 'ne':
      return { x: bounds.x, y: bottom }
    case 'w':
      return { x: right, y: cy }
    case 'e':
      return { x: bounds.x, y: cy }
    case 'sw':
      return { x: right, y: bounds.y }
    case 's':
      return { x: cx, y: bounds.y }
    case 'se':
      return { x: bounds.x, y: bounds.y }
    default:
      return { x: cx, y: cy }
  }
}

function handleAffectsX(handle: ResizeHandle): boolean {
  return handle === 'nw' || handle === 'w' || handle === 'sw' || handle === 'ne' || handle === 'e' || handle === 'se'
}

function handleAffectsY(handle: ResizeHandle): boolean {
  return handle === 'nw' || handle === 'n' || handle === 'ne' || handle === 'sw' || handle === 's' || handle === 'se'
}

export function scaleWorldVerticesFromInteractionBox(
  baselineWorld: Point[],
  originInteraction: { x: number; y: number; width: number; height: number },
  newBox: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  originGeom: { width: number; height: number },
): Point[] {
  const anchor = resizeAnchor(handle, originInteraction)
  let sx = 1
  let sy = 1
  if (originInteraction.width > GEOM_EPS && handleAffectsX(handle)) {
    sx = newBox.width / originInteraction.width
  } else if (originGeom.width <= GEOM_EPS && handleAffectsX(handle)) {
    sx = newBox.width / Math.max(originInteraction.width, GEOM_EPS)
  }
  if (originInteraction.height > GEOM_EPS && handleAffectsY(handle)) {
    sy = newBox.height / originInteraction.height
  } else if (originGeom.height <= GEOM_EPS && handleAffectsY(handle)) {
    sy = newBox.height / Math.max(originInteraction.height, GEOM_EPS)
  }
  if (originGeom.width <= GEOM_EPS) sx = handleAffectsX(handle) ? sx : 1
  if (originGeom.height <= GEOM_EPS) sy = handleAffectsY(handle) ? sy : 1
  sx = Math.max(sx, 1e-6)
  sy = Math.max(sy, 1e-6)
  return baselineWorld.map((p) => ({
    x: anchor.x + (p.x - anchor.x) * sx,
    y: anchor.y + (p.y - anchor.y) * sy,
  }))
}

export function resizeGraphicPathFromPointer(
  snap: GraphicPathSnapshot,
  baselineWorld: Point[],
  originInteraction: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  pointer: Point,
  snapOn: boolean,
  spacing: number,
  uniform: boolean,
  minWorld: number,
): GraphicPathSnapshot | { ok: false; reason: string } {
  const pathLike: GraphicPath = {
    id: 'tmp',
    x: snap.x,
    y: snap.y,
    points: snap.points.map((p) => ({ ...p })),
    closed: snap.closed,
  }
  const originGeom = geometryBounds(pathLike)
  const newBox = uniform
    ? resizeBoxProportional(originInteraction, handle, pointer, snapOn, spacing)
    : resizeBox(originInteraction, handle, pointer, snapOn, spacing)
  if (newBox.width < minWorld * 0.25 || newBox.height < minWorld * 0.25) {
    return { ok: false, reason: 'Resize too small.' }
  }
  const scaled = scaleWorldVerticesFromInteractionBox(baselineWorld, originInteraction, newBox, handle, originGeom)
  const result = canonicalizeGraphicPathFromWorld(
    removeConsecutiveDuplicates(scaled),
    snap.closed ? 'polygon' : 'polyline',
    snap.closed,
  )
  if (!result.ok) return { ok: false, reason: result.reason }
  return {
    x: result.placement.x,
    y: result.placement.y,
    points: result.localPoints.map((p) => ({ ...p })),
    closed: result.closed,
  }
}

export function worldVerticesFromSnapshot(snap: GraphicPathSnapshot): Point[] {
  return snapshotWorld(snap)
}

export function vertexIndexNear(path: GraphicPath, world: Point, toleranceWorld: number): number | null {
  const verts = worldVertices(path)
  let bestIndex: number | null = null
  let bestDist = Infinity
  for (let index = 0; index < verts.length; index += 1) {
    const p = verts[index]!
    const dist = Math.hypot(p.x - world.x, p.y - world.y)
    if (dist <= toleranceWorld && dist < bestDist) {
      bestDist = dist
      bestIndex = index
    }
  }
  return bestIndex
}

export { resizeHandleCenter }