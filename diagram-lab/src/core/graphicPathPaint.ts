/**
 * UA1c — effective centreline paint for graphic paths (stage + export).
 */
import type { GraphicPath } from './document'
import { clampOpacity, strokeDasharray } from './blockStylePaint'
import { graphicPathFillState, normalizeGraphicPathStyle } from './graphicPathDefaults'

export type LinePaint = {
  stroke: string
  strokeWidth: number
  strokeOpacity: number
  strokeDasharray?: string
  hideStroke?: boolean
  fill: string
  fillOpacity?: number
}

export function linePaintFromGraphicPath(path: GraphicPath): LinePaint {
  const style = normalizeGraphicPathStyle(path.style)
  const fillState = graphicPathFillState(path.style, path.closed)
  const pattern = style.strokePattern
  const strokeAlpha =
    typeof style.strokeOpacity === 'number' ? clampOpacity(style.strokeOpacity) : 1

  let hideStroke = false
  let stroke = style.stroke
  let strokeOpacity = strokeAlpha
  let dashAttr: string | undefined

  if (pattern === 'none' || strokeAlpha <= 0) {
    hideStroke = true
    strokeOpacity = strokeAlpha
  } else {
    const dash = strokeDasharray(pattern, style.strokeWidth)
    if (dash) dashAttr = dash
  }

  const out: LinePaint = {
    stroke,
    strokeWidth: style.strokeWidth,
    strokeOpacity,
    strokeDasharray: dashAttr,
    hideStroke,
    fill: fillState.fill,
  }
  if (typeof fillState.fillOpacity === 'number' && fillState.fillOpacity < 1) {
    out.fillOpacity = fillState.fillOpacity
  }
  return out
}

/** SVG presentation attributes for a visible centreline (non-scaling stroke). */
export function linePaintPresentation(paint: LinePaint): {
  stroke: string
  strokeWidth: number
  strokeOpacity: number | undefined
  strokeDasharray: string | undefined
  fill: string
  fillOpacity: number | undefined
} {
  const stroke = paint.hideStroke ? 'none' : paint.stroke
  const strokeWidth = paint.hideStroke ? paint.strokeWidth : paint.strokeWidth
  return {
    stroke,
    strokeWidth,
    strokeOpacity: !paint.hideStroke && paint.strokeOpacity < 1 ? paint.strokeOpacity : undefined,
    strokeDasharray: paint.hideStroke ? undefined : paint.strokeDasharray,
    fill: paint.fill,
    fillOpacity:
      paint.fill !== 'none' && typeof paint.fillOpacity === 'number' && paint.fillOpacity < 1
        ? paint.fillOpacity
        : undefined,
  }
}