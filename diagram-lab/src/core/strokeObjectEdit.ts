/**
 * UA1b.4 — whole-stroke translate/resize snapshots (pure functions).
 */
import type { Point, Stroke } from './document'
import { scaleWorldVerticesFromInteractionBox } from './graphicPathEdit'
import {
  resizeBox,
  resizeBoxProportional,
  resizeHandleCenter,
  RESIZE_HANDLES,
  snapValue,
  type ResizeHandle,
} from './edit'

const GEOM_EPS = 1e-3

export type StrokeSnapshot = {
  points: Array<Point & { pressure: number }>
  color: string
  size: number
  opacity?: number
}

export function snapshotStroke(stroke: Stroke): StrokeSnapshot {
  return {
    points: stroke.points.map((p) => ({ ...p })),
    color: stroke.color,
    size: stroke.size,
    opacity: stroke.opacity,
  }
}

export function translateStrokeSnapshot(snap: StrokeSnapshot, dx: number, dy: number): StrokeSnapshot {
  return {
    ...snap,
    points: snap.points.map((p) => ({ x: p.x + dx, y: p.y + dy, pressure: p.pressure })),
  }
}

export function strokeGeometryBounds(stroke: Stroke): { x: number; y: number; width: number; height: number } {
  const pts = stroke.points
  if (pts.length === 0) return { x: 0, y: 0, width: 0, height: 0 }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of pts) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 0, height: 0 }
  const pad = Math.max(stroke.size / 2, 0)
  const w = maxX - minX
  const h = maxY - minY
  return { x: minX - pad, y: minY - pad, width: w + 2 * pad, height: h + 2 * pad }
}

export function strokeInteractionBounds(
  stroke: Stroke,
  minWorld: number,
): { x: number; y: number; width: number; height: number } {
  const g = strokeGeometryBounds(stroke)
  const w = Math.max(g.width, minWorld)
  const h = Math.max(g.height, minWorld)
  return {
    x: w > g.width ? g.x - (w - g.width) / 2 : g.x,
    y: h > g.height ? g.y - (h - g.height) / 2 : g.y,
    width: w,
    height: h,
  }
}

export function resizeHandlesForStroke(stroke: Stroke): ResizeHandle[] {
  const g = strokeGeometryBounds(stroke)
  const hasW = g.width > GEOM_EPS
  const hasH = g.height > GEOM_EPS
  if (hasW && hasH) return [...RESIZE_HANDLES]
  if (hasW && !hasH) return ['w', 'e']
  if (!hasW && hasH) return ['n', 's']
  return ['e', 'w', 'n', 's']
}

function baselineWorldFromSnap(snap: StrokeSnapshot): Point[] {
  return snap.points.map((p) => ({ x: p.x, y: p.y }))
}

function mergeScaledPressure(
  snap: StrokeSnapshot,
  scaledWorld: Point[],
): StrokeSnapshot['points'] {
  return snap.points.map((p, i) => ({
    x: scaledWorld[i]!.x,
    y: scaledWorld[i]!.y,
    pressure: p.pressure,
  }))
}

export function resizeStrokeFromPointer(
  snap: StrokeSnapshot,
  baselineWorld: Point[],
  originInteraction: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  pointer: Point,
  snapOn: boolean,
  spacing: number,
  uniform: boolean,
  minWorld: number,
): StrokeSnapshot | { ok: false; reason: string } {
  const originGeom = strokeGeometryBounds({
    id: 'tmp',
    points: snap.points,
    color: snap.color,
    size: snap.size,
  })
  const newBox = uniform
    ? resizeBoxProportional(originInteraction, handle, pointer, snapOn, spacing)
    : resizeBox(originInteraction, handle, pointer, snapOn, spacing)
  if (newBox.width < minWorld * 0.25 || newBox.height < minWorld * 0.25) {
    return { ok: false, reason: 'Resize too small.' }
  }
  const scaled = scaleWorldVerticesFromInteractionBox(
    baselineWorld,
    originInteraction,
    newBox,
    handle,
    originGeom,
  )
  if (scaled.length !== snap.points.length) return { ok: false, reason: 'Resize failed.' }
  return {
    color: snap.color,
    size: snap.size,
    opacity: snap.opacity,
    points: mergeScaledPressure(snap, scaled),
  }
}

export function resizeHandlesCentersForStroke(
  stroke: Stroke,
  ibox: { x: number; y: number; width: number; height: number },
  handles: ResizeHandle[],
): Array<{ handle: ResizeHandle; x: number; y: number }> {
  return handles.map((handle) => {
    const c = resizeHandleCenter(ibox, handle)
    return { handle, x: c.x, y: c.y }
  })
}

export function strokeDragOrigins(strokes: Stroke[]): Map<string, StrokeSnapshot> {
  const out = new Map<string, StrokeSnapshot>()
  for (const stroke of strokes) {
    if (stroke.locked) continue
    out.set(stroke.id, snapshotStroke(stroke))
  }
  return out
}

export function collectiveTranslateStrokeSnapshots(
  origins: Map<string, StrokeSnapshot>,
  dx: number,
  dy: number,
): Map<string, StrokeSnapshot> {
  const out = new Map<string, StrokeSnapshot>()
  for (const [id, snap] of origins) {
    out.set(id, translateStrokeSnapshot(snap, dx, dy))
  }
  return out
}

/**
 * Keyboard nudge / rigid move with grid snap on the object, not on individual samples.
 * One reference point (first sample of lexicographically first stroke id) defines snap;
 * the same translation vector applies to every sample in every stroke in `origins`.
 */
export function nudgeStrokeSnapshotsWithObjectSnap(
  origins: Map<string, StrokeSnapshot>,
  dx: number,
  dy: number,
  snapOn: boolean,
  spacing: number,
): Map<string, StrokeSnapshot> {
  if (origins.size === 0) return new Map()
  const sortedIds = [...origins.keys()].sort()
  const refStroke = origins.get(sortedIds[0]!)!
  const ref = refStroke.points[0]
  if (!ref) return collectiveTranslateStrokeSnapshots(origins, dx, dy)

  const deltaX =
    dx !== 0 && snapOn ? snapValue(ref.x + dx, true, spacing) - ref.x : dx
  const deltaY =
    dy !== 0 && snapOn ? snapValue(ref.y + dy, true, spacing) - ref.y : dy
  return collectiveTranslateStrokeSnapshots(origins, deltaX, deltaY)
}

/** True when every sample moved by the same (dx, dy) as the first sample of `before`. */
export function strokeSnapshotRigidTranslation(
  before: StrokeSnapshot,
  after: StrokeSnapshot,
  tolerance = 1e-6,
): boolean {
  if (before.points.length !== after.points.length) return false
  if (before.points.length === 0) return true
  const dx = after.points[0]!.x - before.points[0]!.x
  const dy = after.points[0]!.y - before.points[0]!.y
  for (let i = 0; i < before.points.length; i += 1) {
    const p0 = before.points[i]!
    const p1 = after.points[i]!
    if (Math.abs(p1.x - p0.x - dx) > tolerance) return false
    if (Math.abs(p1.y - p0.y - dy) > tolerance) return false
    if (p1.pressure !== p0.pressure) return false
  }
  return before.size === after.size && before.color === after.color
}