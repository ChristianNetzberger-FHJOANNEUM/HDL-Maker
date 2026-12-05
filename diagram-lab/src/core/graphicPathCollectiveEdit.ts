/**
 * UA1b.3 — collective move/resize for multiple graphic paths (pure functions).
 */
import type { GraphicPath, Point } from './document'
import { geometryBounds, worldVertices } from './graphicPathGeometry'
import {
  type GraphicPathSnapshot,
  resizeHandlesForPath,
  scaleWorldVerticesFromInteractionBox,
} from './graphicPathEdit'
import { canonicalizeGraphicPathFromWorld, removeConsecutiveDuplicates } from './graphicPathValidation'
import {
  resizeBox,
  resizeBoxProportional,
  resizeHandleCenter,
  RESIZE_HANDLES,
  type ResizeHandle,
} from './edit'

const GEOM_EPS = 1e-3

export function collectiveGeometryBounds(paths: GraphicPath[]): {
  x: number
  y: number
  width: number
  height: number
} {
  if (paths.length === 0) return { x: 0, y: 0, width: 0, height: 0 }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const path of paths) {
    const g = geometryBounds(path)
    minX = Math.min(minX, g.x)
    minY = Math.min(minY, g.y)
    maxX = Math.max(maxX, g.x + g.width)
    maxY = Math.max(maxY, g.y + g.height)
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 0, height: 0 }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

export function collectiveInteractionBounds(
  paths: GraphicPath[],
  minWorld: number,
): { x: number; y: number; width: number; height: number } {
  const g = collectiveGeometryBounds(paths)
  const w = Math.max(g.width, minWorld)
  const h = Math.max(g.height, minWorld)
  return {
    x: w > g.width ? g.x - (w - g.width) / 2 : g.x,
    y: h > g.height ? g.y - (h - g.height) / 2 : g.y,
    width: w,
    height: h,
  }
}

export function collectiveResizeHandles(paths: GraphicPath[]): ResizeHandle[] {
  if (paths.length === 0) return [...RESIZE_HANDLES]
  if (paths.length === 1) return resizeHandlesForPath(paths[0]!)
  const g = collectiveGeometryBounds(paths)
  const hasW = g.width > GEOM_EPS
  const hasH = g.height > GEOM_EPS
  if (hasW && hasH) return [...RESIZE_HANDLES]
  if (hasW && !hasH) return ['w', 'e']
  if (!hasW && hasH) return ['n', 's']
  return ['e', 'w', 'n', 's']
}

export type CollectiveMember = {
  pathId: string
  snap: GraphicPathSnapshot
  baselineWorld: Point[]
  originGeom: { width: number; height: number }
}

export function collectiveMembersFromPaths(paths: GraphicPath[]): CollectiveMember[] {
  return paths.map((path) => {
    const snap: GraphicPathSnapshot = {
      x: path.x,
      y: path.y,
      points: path.points.map((p) => ({ ...p })),
      closed: path.closed,
    }
    return {
      pathId: path.id,
      snap,
      baselineWorld: worldVertices(path).map((p) => ({ ...p })),
      originGeom: geometryBounds(path),
    }
  })
}

export function collectiveTranslateSnapshots(
  origins: Map<string, GraphicPathSnapshot>,
  dx: number,
  dy: number,
): Map<string, GraphicPathSnapshot> {
  const out = new Map<string, GraphicPathSnapshot>()
  for (const [id, snap] of origins) {
    out.set(id, { ...snap, x: snap.x + dx, y: snap.y + dy })
  }
  return out
}

export function collectiveResizeFromPointer(
  members: CollectiveMember[],
  originInteraction: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  pointer: Point,
  snapOn: boolean,
  spacing: number,
  uniform: boolean,
  minWorld: number,
): Map<string, GraphicPathSnapshot> | { ok: false; reason: string } {
  if (members.length === 0) return new Map()
  const newBox = uniform
    ? resizeBoxProportional(originInteraction, handle, pointer, snapOn, spacing)
    : resizeBox(originInteraction, handle, pointer, snapOn, spacing)
  if (newBox.width < minWorld * 0.25 || newBox.height < minWorld * 0.25) {
    return { ok: false, reason: 'Resize too small.' }
  }
  const out = new Map<string, GraphicPathSnapshot>()
  for (const member of members) {
    const scaled = scaleWorldVerticesFromInteractionBox(
      member.baselineWorld,
      originInteraction,
      newBox,
      handle,
      member.originGeom,
    )
    const result = canonicalizeGraphicPathFromWorld(
      removeConsecutiveDuplicates(scaled),
      member.snap.closed ? 'polygon' : 'polyline',
      member.snap.closed,
    )
    if (!result.ok) return { ok: false, reason: result.reason }
    out.set(member.pathId, {
      x: result.placement.x,
      y: result.placement.y,
      points: result.localPoints.map((p) => ({ ...p })),
      closed: result.closed,
    })
  }
  return out
}

export function resizeHandlesCenters(
  bounds: { x: number; y: number; width: number; height: number },
  handles: ResizeHandle[],
): Array<{ handle: ResizeHandle; x: number; y: number }> {
  return handles.map((handle) => {
    const c = resizeHandleCenter(bounds, handle)
    return { handle, x: c.x, y: c.y }
  })
}