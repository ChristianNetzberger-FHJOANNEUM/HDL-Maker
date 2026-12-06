import type { GraphicPathStyle, StrokePattern } from './document'

/** UA1b.1 persisted defaults — deterministic, not theme-only. */
export const DEFAULT_GRAPHIC_PATH_STYLE: Required<
  Pick<GraphicPathStyle, 'stroke' | 'strokeWidth' | 'strokeOpacity'>
> = {
  stroke: '#243140',
  strokeWidth: 1.4,
  strokeOpacity: 1,
}

export const DEFAULT_GRAPHIC_PATH_FILL_COLOUR = '#c8d4e0'

export function normalizeGraphicPathStyle(style?: GraphicPathStyle): Required<
  Pick<GraphicPathStyle, 'stroke' | 'strokeWidth' | 'strokeOpacity'>
> & {
  fillTransparent?: boolean
  fill?: string
  fillOpacity?: number
  strokePattern?: StrokePattern
} {
  return {
    stroke: style?.stroke ?? DEFAULT_GRAPHIC_PATH_STYLE.stroke,
    strokeWidth:
      typeof style?.strokeWidth === 'number' && style.strokeWidth > 0
        ? style.strokeWidth
        : DEFAULT_GRAPHIC_PATH_STYLE.strokeWidth,
    strokeOpacity:
      typeof style?.strokeOpacity === 'number' && style.strokeOpacity >= 0
        ? style.strokeOpacity
        : DEFAULT_GRAPHIC_PATH_STYLE.strokeOpacity,
    fillTransparent: style?.fillTransparent,
    fill: style?.fill,
    fillOpacity: style?.fillOpacity,
    strokePattern: style?.strokePattern,
  }
}

/** Effective SVG fill for closed paths (open paths always unfilled). */
export function graphicPathFillState(
  style: GraphicPathStyle | undefined,
  closed: boolean,
): { fill: string; fillOpacity?: number } {
  if (!closed) return { fill: 'none' }
  const normalized = normalizeGraphicPathStyle(style)
  if (normalized.fillTransparent !== false) return { fill: 'none' }
  const colour =
    typeof normalized.fill === 'string' && normalized.fill.length > 0
      ? normalized.fill
      : DEFAULT_GRAPHIC_PATH_FILL_COLOUR
  const out: { fill: string; fillOpacity?: number } = { fill: colour }
  if (typeof normalized.fillOpacity === 'number' && normalized.fillOpacity < 1) {
    out.fillOpacity = normalized.fillOpacity
  }
  return out
}

/** Style baseline for a new or reset path (closed paths default to no fill). */
export function defaultGraphicPathStyleForPath(closed: boolean): GraphicPathStyle {
  const base: GraphicPathStyle = { ...DEFAULT_GRAPHIC_PATH_STYLE }
  if (closed) base.fillTransparent = true
  return base
}