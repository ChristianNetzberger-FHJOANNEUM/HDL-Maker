import type { GraphicPathStyle } from './document'

/** UA1b.1 persisted defaults — deterministic, not theme-only. */
export const DEFAULT_GRAPHIC_PATH_STYLE: Required<
  Pick<GraphicPathStyle, 'stroke' | 'strokeWidth' | 'strokeOpacity'>
> = {
  stroke: '#243140',
  strokeWidth: 1.4,
  strokeOpacity: 1,
}

export function normalizeGraphicPathStyle(style?: GraphicPathStyle): Required<
  Pick<GraphicPathStyle, 'stroke' | 'strokeWidth' | 'strokeOpacity'>
> & { fill?: string; fillOpacity?: number } {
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
    fill: style?.fill,
    fillOpacity: style?.fillOpacity,
  }
}