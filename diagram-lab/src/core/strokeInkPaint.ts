/**
 * UA1c.1 — effective filled-ink paint for freehand strokes (stage + export).
 */
import { clampOpacity, cssColorWithAlpha } from './blockStylePaint'
import type { Stroke } from './document'
import { inkStrokePath } from './inkOutline'

export const DEFAULT_STROKE_COLOR = '#2c3a4a'
export const DEFAULT_STROKE_SIZE = 8
export const DEFAULT_STROKE_OPACITY = 1

export function effectiveStrokeOpacity(stroke: Stroke): number {
  const raw = stroke.opacity
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return DEFAULT_STROKE_OPACITY
  return clampOpacity(raw)
}

export function effectiveStrokeColor(stroke: Stroke): string {
  const color = typeof stroke.color === 'string' && stroke.color.length > 0 ? stroke.color : DEFAULT_STROKE_COLOR
  return cssColorWithAlpha(color, effectiveStrokeOpacity(stroke))
}

export type InkPaint = {
  d: string
  fill: string
  /** When set, applied as SVG fill-opacity (colour in `fill` stays opaque hex/rgb). */
  fillOpacity: number | undefined
}

export function inkPaintFromStroke(stroke: Stroke): InkPaint | null {
  const d = inkStrokePath(stroke.points, stroke.size)
  if (!d) return null
  const opacity = effectiveStrokeOpacity(stroke)
  const baseColor =
    typeof stroke.color === 'string' && stroke.color.length > 0 ? stroke.color : DEFAULT_STROKE_COLOR
  if (opacity < 1) {
    return { d, fill: baseColor, fillOpacity: opacity }
  }
  return { d, fill: effectiveStrokeColor(stroke), fillOpacity: undefined }
}