import type { GraphicPath, Point } from './document'
import { normalizeGraphicPathStyle } from './graphicPathDefaults'
import { graphicPathMarkerOverflow } from './pathMarkers/bounds'
import type { LinePaint } from './graphicPathPaint'

export const GRAPHIC_PATH_HIT_SCREEN_PX = 16

export function worldVertices(path: GraphicPath): Point[] {
  return path.points.map((p) => ({ x: path.x + p.x, y: path.y + p.y }))
}

/** Exact axis-aligned geometry bounds (may have zero width or height). */
export function geometryBounds(path: GraphicPath): { x: number; y: number; width: number; height: number } {
  const verts = worldVertices(path)
  if (verts.length === 0) return { x: path.x, y: path.y, width: 0, height: 0 }
  let minX = verts[0]!.x
  let minY = verts[0]!.y
  let maxX = verts[0]!.x
  let maxY = verts[0]!.y
  for (const p of verts) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

export function paintBounds(path: GraphicPath, paint?: LinePaint): { x: number; y: number; width: number; height: number } {
  const box = geometryBounds(path)
  const half = normalizeGraphicPathStyle(path.style).strokeWidth / 2
  const markerPad = graphicPathMarkerOverflow(path, paint)
  const pad = half + markerPad
  return {
    x: box.x - pad,
    y: box.y - pad,
    width: box.width + pad * 2,
    height: box.height + pad * 2,
  }
}

export function distanceToSegment(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq < 1e-12) return Math.hypot(point.x - a.x, point.y - a.y)
  let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lenSq
  t = Math.max(0, Math.min(1, t))
  const px = a.x + t * dx
  const py = a.y + t * dy
  return Math.hypot(point.x - px, point.y - py)
}

export function distanceToPolyline(point: Point, vertices: Point[], closed: boolean): number {
  if (vertices.length < 2) {
    if (vertices.length === 1) return Math.hypot(point.x - vertices[0]!.x, point.y - vertices[0]!.y)
    return Infinity
  }
  let best = Infinity
  for (let i = 0; i < vertices.length - 1; i += 1) {
    best = Math.min(best, distanceToSegment(point, vertices[i]!, vertices[i + 1]!))
  }
  if (closed && vertices.length >= 3) {
    best = Math.min(best, distanceToSegment(point, vertices[vertices.length - 1]!, vertices[0]!))
  }
  return best
}

export function distanceToGraphicPath(point: Point, path: GraphicPath): number {
  return distanceToPolyline(point, worldVertices(path), path.closed)
}

/** Pick tolerance in world units from screen-space corridor. */
export function hitToleranceWorld(zoom: number, screenPx = GRAPHIC_PATH_HIT_SCREEN_PX, strokeWidth?: number): number {
  const z = zoom > 0 ? zoom : 1
  const screen = screenPx / z
  const halfStroke = (strokeWidth ?? 0) / 2
  return screen + halfStroke
}

export function graphicPathAtPoint(
  doc: { graphicPaths: GraphicPath[] },
  point: Point,
  zoom: number,
): GraphicPath | null {
  let best: { path: GraphicPath; dist: number } | null = null
  for (const path of doc.graphicPaths) {
    if (path.locked) continue
    const style = normalizeGraphicPathStyle(path.style)
    const tol = hitToleranceWorld(zoom, GRAPHIC_PATH_HIT_SCREEN_PX, style.strokeWidth)
    const dist = distanceToGraphicPath(point, path)
    if (dist <= tol && (!best || dist < best.dist)) best = { path, dist }
  }
  return best?.path ?? null
}

export function pointsAttr(points: Point[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ')
}