import type { GraphicPath } from '../document'
import type { Point } from '../document'
import { worldVertices } from '../graphicPathGeometry'
import { normalizeGraphicPathStyle } from '../graphicPathDefaults'
import type { LinePaint } from '../graphicPathPaint'
import { normalizePathMarkerInstance } from './normalize'
import { PATH_MARKER_CATALOG } from './catalog'

function unitTangent(vertices: Point[], atStart: boolean): { x: number; y: number } | null {
  if (vertices.length < 2) return null
  if (atStart) {
    for (let i = 0; i < vertices.length - 1; i += 1) {
      const a = vertices[i]!
      const b = vertices[i + 1]!
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy)
      if (len > 1e-6) return { x: dx / len, y: dy / len }
    }
    return null
  }
  for (let i = vertices.length - 1; i > 0; i -= 1) {
    const a = vertices[i - 1]!
    const b = vertices[i]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    if (len > 1e-6) return { x: dx / len, y: dy / len }
  }
  return null
}

function markerWorldRadius(
  shape: keyof typeof PATH_MARKER_CATALOG,
  size: number,
  sizeMode: 'strokeRelative' | 'absolute',
  strokeWidth: number,
): number {
  const entry = PATH_MARKER_CATALOG[shape]
  const base = entry.boundsRadius
  if (sizeMode === 'absolute') {
    const scale = size / entry.baseAbsoluteSize
    return base * scale
  }
  const scale = size / entry.baseStrokeRelativeSize
  return base * scale * strokeWidth
}

/** Extra padding around geometry bounds for endpoint markers (open paths). */
export function graphicPathMarkerOverflow(path: GraphicPath, paint?: LinePaint): number {
  if (path.closed) return 0
  const style = normalizeGraphicPathStyle(path.style)
  const strokeWidth = paint?.strokeWidth ?? style.strokeWidth
  const verts = worldVertices(path)
  if (verts.length < 2) return 0
  let pad = 0
  const start = normalizePathMarkerInstance(path.style?.markerStart)
  const end = normalizePathMarkerInstance(path.style?.markerEnd)
  if (start) pad = Math.max(pad, markerWorldRadius(start.shape, start.size, start.sizeMode, strokeWidth))
  if (end) pad = Math.max(pad, markerWorldRadius(end.shape, end.size, end.sizeMode, strokeWidth))
  return pad
}

export { unitTangent }