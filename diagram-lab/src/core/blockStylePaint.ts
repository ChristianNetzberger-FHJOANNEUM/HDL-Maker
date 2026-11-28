import type { BlockStyle, StrokePattern } from './document'

export function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.min(1, Math.max(0, value))
}

function expandHex(hex: string): [number, number, number] | null {
  const h = hex.slice(1)
  if (h.length === 3) {
    const r = parseInt(h[0]! + h[0]!, 16)
    const g = parseInt(h[1]! + h[1]!, 16)
    const b = parseInt(h[2]! + h[2]!, 16)
    return [r, g, b]
  }
  if (h.length === 6) {
    const r = parseInt(h.slice(0, 2), 16)
    const g = parseInt(h.slice(2, 4), 16)
    const b = parseInt(h.slice(4, 6), 16)
    return [r, g, b]
  }
  return null
}

/** Apply alpha to a CSS colour (plain-block background / border). */
export function cssColorWithAlpha(colour: string, alpha: number): string {
  const a = clampOpacity(alpha)
  if (a >= 1) return colour
  const match = colour.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (match) {
    const rgb = expandHex(colour.trim())
    if (rgb) return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`
  }
  return colour
}

export function strokeDasharray(pattern: StrokePattern | undefined, width: number | undefined): string | undefined {
  if (!pattern || pattern === 'solid' || pattern === 'none') return undefined
  const w = typeof width === 'number' && width > 0 ? width : 1.5
  if (pattern === 'dashed') return `${4 * w} ${2 * w}`
  return `${w} ${w}`
}

export type ClosedBodyPaint = {
  fill?: string | null
  fillOpacity?: number
  stroke?: string
  strokeOpacity?: number
  strokeWidth?: number
  strokeDasharray?: string
  strokeLinecap?: 'round'
  borderStyle?: 'solid' | 'dashed' | 'dotted'
  hideStroke?: boolean
}

/** Map persisted `BlockStyle` to closed-body paint (symbol rects / plain CSS box). */
export function closedBodyPaintFromStyle(style: BlockStyle | null | undefined): ClosedBodyPaint {
  if (!style) return {}
  const out: ClosedBodyPaint = {}
  if (style.fillTransparent) out.fill = null
  else if (typeof style.fill === 'string' && style.fill.length > 0) out.fill = style.fill
  if (!style.fillTransparent && typeof style.fillOpacity === 'number' && style.fillOpacity < 1) {
    out.fillOpacity = clampOpacity(style.fillOpacity)
  }

  const pattern = style.strokePattern
  if (pattern === 'none') {
    out.hideStroke = true
  } else {
    if (pattern === 'dashed') out.borderStyle = 'dashed'
    else if (pattern === 'dotted') out.borderStyle = 'dotted'
    const strokeColour = typeof style.stroke === 'string' && style.stroke.length > 0 ? style.stroke : undefined
    if (strokeColour) {
      const strokeAlpha = typeof style.strokeOpacity === 'number' ? clampOpacity(style.strokeOpacity) : 1
      if (strokeAlpha < 1) out.stroke = cssColorWithAlpha(strokeColour, strokeAlpha)
      else out.stroke = strokeColour
    } else if (typeof style.strokeOpacity === 'number' && style.strokeOpacity < 1) {
      out.strokeOpacity = clampOpacity(style.strokeOpacity)
    }
  }

  if (typeof style.strokeWidth === 'number' && style.strokeWidth > 0) out.strokeWidth = style.strokeWidth
  const dash = strokeDasharray(pattern, style.strokeWidth)
  if (dash) {
    out.strokeDasharray = dash
    if (pattern === 'dotted') out.strokeLinecap = 'round'
  }
  return out
}