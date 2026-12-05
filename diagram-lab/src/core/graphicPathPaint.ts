/**
 * UA1c.1 — effective centreline paint for graphic paths (stage + export).
 */
import type { GraphicPath } from './document'
import { normalizeGraphicPathStyle } from './graphicPathDefaults'

export type LinePaint = {
  stroke: string
  strokeWidth: number
  strokeOpacity: number
  /** UA1c.1: closed paths remain unfilled for backward compatibility. */
  fill: 'none'
}

export function linePaintFromGraphicPath(path: GraphicPath): LinePaint {
  const style = normalizeGraphicPathStyle(path.style)
  return {
    stroke: style.stroke,
    strokeWidth: style.strokeWidth,
    strokeOpacity: style.strokeOpacity,
    fill: 'none',
  }
}

/** SVG presentation attributes for a visible centreline (non-scaling stroke). */
export function linePaintPresentation(paint: LinePaint): {
  stroke: string
  strokeWidth: number
  strokeOpacity: number | undefined
  fill: string
} {
  return {
    stroke: paint.stroke,
    strokeWidth: paint.strokeWidth,
    strokeOpacity: paint.strokeOpacity < 1 ? paint.strokeOpacity : undefined,
    fill: paint.fill,
  }
}