/**
 * UA1b.4 — collective move/resize for multiple strokes (pure functions).
 */
import type { Point, Stroke } from './document'
import { scaleWorldVerticesFromInteractionBox } from './graphicPathEdit'
import {
  resizeBox,
  resizeBoxProportional,
  resizeHandleCenter,
  RESIZE_HANDLES,
  type ResizeHandle,
} from './edit'
import {
  type StrokeSnapshot,
  snapshotStroke,
  strokeGeometryBounds,
  translateStrokeSnapshot,
} from './strokeObjectEdit'

const GEOM_EPS = 1e-3

export function collectiveStrokeGeometryBounds(strokes: Stroke[]): {
  x: number
  y: number
  width: number
  height: number
} {
  if (strokes.length === 0) return { x: 0, y: 0, width: 0, height: 0 }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const stroke of strokes) {
    const g = strokeGeometryBounds(stroke)
    minX = Math.min(minX, g.x)
    minY = Math.min(minY, g.y)
    maxX = Math.max(maxX, g.x + g.width)
    maxY = Math.max(maxY, g.y + g.height)
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 0, height: 0 }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

export function collectiveStrokeInteractionBounds(
  strokes: Stroke[],
  minWorld: number,
): { x: number; y: number; width: number; height: number } {
  const g = collectiveStrokeGeometryBounds(strokes)
  const w = Math.max(g.width, minWorld)
  const h = Math.max(g.height, minWorld)
  return {
    x: w > g.width ? g.x - (w - g.width) / 2 : g.x,
    y: h > g.height ? g.y - (h - g.height) / 2 : g.y,
    width: w,
    height: h,
  }
}

export function collectiveResizeHandlesForStrokes(strokes: Stroke[]): ResizeHandle[] {
  if (strokes.length === 0) return [...RESIZE_HANDLES]
  if (strokes.length === 1) return resizeHandlesForStroke(strokes[0]!)
  const g = collectiveStrokeGeometryBounds(strokes)
  const hasW = g.width > GEOM_EPS
  const hasH = g.height > GEOM_EPS
  if (hasW && hasH) return [...RESIZE_HANDLES]
  if (hasW && !hasH) return ['w', 'e']
  if (!hasW && hasH) return ['n', 's']
  return ['e', 'w', 'n', 's']
}

function resizeHandlesForStroke(stroke: Stroke): ResizeHandle[] {
  const g = strokeGeometryBounds(stroke)
  const hasW = g.width > GEOM_EPS
  const hasH = g.height > GEOM_EPS
  if (hasW && hasH) return [...RESIZE_HANDLES]
  if (hasW && !hasH) return ['w', 'e']
  if (!hasW && hasH) return ['n', 's']
  return ['e', 'w', 'n', 's']
}

export type StrokeCollectiveMember = {
  strokeId: string
  snap: StrokeSnapshot
  baselineWorld: Point[]
  originGeom: { width: number; height: number }
}

export function collectiveMembersFromStrokes(strokes: Stroke[]): StrokeCollectiveMember[] {
  return strokes.map((stroke) => {
    const snap = snapshotStroke(stroke)
    return {
      strokeId: stroke.id,
      snap,
      baselineWorld: stroke.points.map((p) => ({ x: p.x, y: p.y })),
      originGeom: strokeGeometryBounds(stroke),
    }
  })
}

export function collectiveResizeStrokesFromPointer(
  members: StrokeCollectiveMember[],
  originInteraction: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  pointer: Point,
  snapOn: boolean,
  spacing: number,
  uniform: boolean,
  minWorld: number,
): Map<string, StrokeSnapshot> | { ok: false; reason: string } {
  if (members.length === 0) return new Map()
  const newBox = uniform
    ? resizeBoxProportional(originInteraction, handle, pointer, snapOn, spacing)
    : resizeBox(originInteraction, handle, pointer, snapOn, spacing)
  if (newBox.width < minWorld * 0.25 || newBox.height < minWorld * 0.25) {
    return { ok: false, reason: 'Resize too small.' }
  }
  const out = new Map<string, StrokeSnapshot>()
  for (const member of members) {
    const scaled = scaleWorldVerticesFromInteractionBox(
      member.baselineWorld,
      originInteraction,
      newBox,
      handle,
      member.originGeom,
    )
    if (scaled.length !== member.snap.points.length) return { ok: false, reason: 'Resize failed.' }
    const points = member.snap.points.map((p, i) => ({
      x: scaled[i]!.x,
      y: scaled[i]!.y,
      pressure: p.pressure,
    }))
    out.set(member.strokeId, {
      color: member.snap.color,
      size: member.snap.size,
      opacity: member.snap.opacity,
      points,
    })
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

export function resizeHandlesCentersForStrokes(
  bounds: { x: number; y: number; width: number; height: number },
  handles: ResizeHandle[],
): Array<{ handle: ResizeHandle; x: number; y: number }> {
  return handles.map((handle) => {
    const c = resizeHandleCenter(bounds, handle)
    return { handle, x: c.x, y: c.y }
  })
}