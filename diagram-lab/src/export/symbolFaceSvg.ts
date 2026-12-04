/**
 * D5e — symbol face as pure SVG (shared semantics with SymbolFace.vue).
 */
import { assetDataUrl } from '../core/assets'
import { closedBodyPaintFromStyle, cssColorWithAlpha, type ClosedBodyPaint } from '../core/blockStylePaint'
import type { BlockStyle, ImageAsset, Point, PortSide, SymbolLabel, SymbolShape } from '../core/document'
import { fitSymbolShapes } from '../core/geometry'
import { PRESENTATION_THEME } from './presentationTheme'

export type SymbolFacePin = {
  id: string
  name: string
  side: PortSide
  x: number
  y: number
  missing?: boolean
  guided?: boolean
  labelX?: number
  labelY?: number
}

export type SymbolFaceLead = { x1: number; y1: number; x2: number; y2: number }

export type SymbolFaceSvgOptions = {
  width: number
  height: number
  symbolWidth?: number
  symbolHeight?: number
  shapes: SymbolShape[]
  labels: SymbolLabel[]
  assets: ImageAsset[]
  pins: SymbolFacePin[]
  leads?: SymbolFaceLead[]
  flushBody?: boolean
  appearance?: BlockStyle | null
  showPortNames?: boolean
  /** undefined = all pins; [] = none */
  visiblePinMarks?: string[]
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

function pointsAttr(points: Point[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ')
}

function cornerRadius(shape: { width: number; height: number; rx?: number }): number {
  if (!shape.rx || shape.rx <= 0) return 0
  const limit = Math.min(Math.abs(shape.width), Math.abs(shape.height)) / 2
  return Math.min(shape.rx, limit)
}

function paintAttrs(
  appearance: BlockStyle | null | undefined,
  bodyFill?: string | null,
  bodyStroke?: string,
): string {
  const paint: ClosedBodyPaint = closedBodyPaintFromStyle(appearance ?? null)
  const attrs: string[] = []
  if (bodyFill === null) attrs.push('fill="none"')
  else if (typeof bodyFill === 'string') attrs.push(`fill="${escapeAttr(bodyFill)}"`)
  else if (paint.fill === null) attrs.push('fill="none"')
  else if (typeof paint.fill === 'string') attrs.push(`fill="${escapeAttr(paint.fill)}"`)
  else attrs.push('fill="none"')

  if (paint.fillOpacity !== undefined && !attrs.some((a) => a.startsWith('fill="none"')))
    attrs.push(`fill-opacity="${paint.fillOpacity}"`)

  if (paint.hideStroke) attrs.push('stroke="none"')
  else {
    const stroke =
      (typeof bodyStroke === 'string' && bodyStroke) ||
      (typeof paint.stroke === 'string' && paint.stroke) ||
      PRESENTATION_THEME.plainBlockStroke
    attrs.push(`stroke="${escapeAttr(stroke)}"`)
    if (paint.strokeOpacity !== undefined) attrs.push(`stroke-opacity="${paint.strokeOpacity}"`)
    attrs.push(`stroke-width="${paint.strokeWidth ?? PRESENTATION_THEME.plainBlockStrokeWidth}"`)
    if (paint.strokeDasharray) attrs.push(`stroke-dasharray="${escapeAttr(paint.strokeDasharray)}"`)
    if (paint.strokeLinecap) attrs.push(`stroke-linecap="${paint.strokeLinecap}"`)
  }
  return attrs.join(' ')
}

function pinNameAt(
  pin: SymbolFacePin,
  flushBody: boolean,
): { x: number; y: number; anchor: 'start' | 'middle' | 'end' } {
  if (pin.guided && typeof pin.labelX === 'number' && typeof pin.labelY === 'number') {
    return { x: pin.labelX, y: pin.labelY + 3, anchor: 'middle' }
  }
  if (pin.guided) return { x: pin.x, y: pin.y - 8, anchor: 'middle' }
  if (flushBody) {
    if (pin.side === 'left') return { x: pin.x + 8, y: pin.y + 3, anchor: 'start' }
    if (pin.side === 'right') return { x: pin.x - 8, y: pin.y + 3, anchor: 'end' }
    if (pin.side === 'top') return { x: pin.x, y: pin.y + 14, anchor: 'middle' }
    return { x: pin.x, y: pin.y - 6, anchor: 'middle' }
  }
  if (pin.side === 'left') return { x: pin.x - 6, y: pin.y + 3, anchor: 'end' }
  if (pin.side === 'right') return { x: pin.x + 6, y: pin.y + 3, anchor: 'start' }
  if (pin.side === 'top') return { x: pin.x, y: pin.y - 8, anchor: 'middle' }
  return { x: pin.x, y: pin.y + 14, anchor: 'middle' }
}

function pinMarkVisible(pinId: string, visible?: string[]): boolean {
  if (visible === undefined) return true
  return visible.includes(pinId)
}

function resolveDrawn(options: SymbolFaceSvgOptions): { shapes: SymbolShape[]; labels: SymbolLabel[] } {
  const { shapes, labels, width, height, symbolWidth, symbolHeight, flushBody } = options
  const body = flushBody && shapes.length === 1 && shapes[0].kind === 'rect' ? shapes[0] : null
  if (body) {
    return {
      shapes: [{ ...body, x: 0, y: 0, width, height }],
      labels: labels.map((label) => ({
        ...label,
        x: body.width > 0 ? ((label.x - body.x) / body.width) * width : label.x,
        y: body.height > 0 ? ((label.y - body.y) / body.height) * height : label.y,
      })),
    }
  }
  if (!symbolWidth || !symbolHeight) return { shapes, labels }
  return fitSymbolShapes(shapes, labels, symbolWidth, symbolHeight, width, height)
}

export function emitSymbolFaceSvg(options: SymbolFaceSvgOptions): string {
  const {
    width,
    height,
    assets,
    pins,
    leads = [],
    appearance,
    showPortNames = true,
    visiblePinMarks,
    flushBody = false,
  } = options
  const bodyFill =
    appearance?.fillTransparent === true
      ? null
      : typeof appearance?.fill === 'string' && appearance.fill.length > 0
        ? appearance.fill
        : undefined
  const bodyStroke = typeof appearance?.stroke === 'string' && appearance.stroke.length > 0 ? appearance.stroke : undefined
  const paintStr = paintAttrs(appearance, bodyFill, bodyStroke)
  const drawn = resolveDrawn(options)
  const parts: string[] = ['<g class="symbol-face">']

  for (const shape of drawn.shapes) {
    if (shape.kind === 'rect') {
      const rx = cornerRadius(shape)
      parts.push(
        `<rect class="sym-shape" x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}" rx="${rx}" ry="${rx}" ${paintStr}/>`,
      )
    } else if (shape.kind === 'ellipse') {
      parts.push(
        `<ellipse class="sym-shape" cx="${shape.x + shape.width / 2}" cy="${shape.y + shape.height / 2}" rx="${Math.abs(shape.width) / 2}" ry="${Math.abs(shape.height) / 2}" ${paintStr}/>`,
      )
    } else if (shape.kind === 'line') {
      parts.push(
        `<line class="sym-shape" x1="${shape.x1}" y1="${shape.y1}" x2="${shape.x2}" y2="${shape.y2}" ${paintStr}/>`,
      )
    } else if (shape.kind === 'polygon') {
      parts.push(`<polygon class="sym-shape" points="${pointsAttr(shape.points)}" ${paintStr}/>`)
    } else if (shape.kind === 'image') {
      const asset = shape.assetId ? assets.find((a) => a.id === shape.assetId) : undefined
      const href = asset ? assetDataUrl(asset) : null
      if (href) {
        const par = shape.lockAspect === false ? 'none' : 'xMidYMid meet'
        parts.push(
          `<image class="sym-image" href="${escapeAttr(href)}" x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}" preserveAspectRatio="${par}"/>`,
        )
      } else {
        parts.push(`<rect class="sym-missing" x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}" fill="#f0f0f0" stroke="#c0392b"/>`)
      }
    } else if (shape.kind === 'text' && shape.text) {
      parts.push(
        `<text class="sym-label" x="${shape.x}" y="${shape.y}" font-family="${escapeAttr(PRESENTATION_THEME.fontFamily)}" font-size="${PRESENTATION_THEME.symLabelFontSize}" fill="${PRESENTATION_THEME.textSecondary}">${escapeAttr(shape.text)}</text>`,
      )
    }
  }

  for (const lead of leads) {
    parts.push(
      `<line class="sym-lead" x1="${lead.x1}" y1="${lead.y1}" x2="${lead.x2}" y2="${lead.y2}" ${paintStr}/>`,
    )
  }

  for (const label of drawn.labels) {
    if (!label.text) continue
    parts.push(
      `<text class="sym-label" x="${label.x}" y="${label.y}" font-family="${escapeAttr(PRESENTATION_THEME.fontFamily)}" font-size="${PRESENTATION_THEME.symLabelFontSize}" fill="${PRESENTATION_THEME.textSecondary}">${escapeAttr(label.text)}</text>`,
    )
  }

  const markR = PRESENTATION_THEME.portMarkRadius
  for (const pin of pins) {
    const showMark = pinMarkVisible(pin.id, visiblePinMarks) && !pin.missing
    const markFill = pin.missing ? 'none' : PRESENTATION_THEME.textPrimary
    parts.push('<g class="sym-pin">')
    if (showMark) {
      parts.push(`<circle class="sym-pin-mark" cx="${pin.x}" cy="${pin.y}" r="${markR}" fill="${markFill}"/>`)
    }
    if (showPortNames && pin.name) {
      const at = pinNameAt(pin, flushBody)
      parts.push(
        `<text x="${at.x}" y="${at.y}" font-family="${escapeAttr(PRESENTATION_THEME.fontFamily)}" font-size="${PRESENTATION_THEME.portNameFontSize}" fill="${PRESENTATION_THEME.textPrimary}" text-anchor="${at.anchor}">${escapeAttr(pin.name)}</text>`,
      )
    }
    parts.push('</g>')
  }

  parts.push('</g>')
  return parts.join('')
}

export function emitPlainBlockRect(width: number, height: number, appearance?: BlockStyle | null): string {
  const paint = closedBodyPaintFromStyle(appearance ?? null)
  const fill =
    paint.fill === null
      ? 'none'
      : typeof paint.fill === 'string'
        ? paint.fillOpacity !== undefined
          ? cssColorWithAlpha(paint.fill, paint.fillOpacity)
          : paint.fill
        : appearance?.fillTransparent
          ? 'none'
          : PRESENTATION_THEME.plainBlockFill
  const stroke = paint.hideStroke ? 'none' : paint.stroke ?? PRESENTATION_THEME.plainBlockStroke
  const sw = paint.strokeWidth ?? PRESENTATION_THEME.plainBlockStrokeWidth
  const dash = paint.strokeDasharray ? ` stroke-dasharray="${escapeAttr(paint.strokeDasharray)}"` : ''
  const dashPattern =
    appearance?.strokePattern === 'dashed'
      ? ` stroke-dasharray="${4 * sw} ${2 * sw}"`
      : appearance?.strokePattern === 'dotted'
        ? ` stroke-dasharray="${sw} ${sw}"`
        : dash
  return `<rect x="0" y="0" width="${width}" height="${height}" rx="${PRESENTATION_THEME.plainBlockRadius}" fill="${escapeAttr(fill)}" stroke="${escapeAttr(stroke)}" stroke-width="${sw}"${dashPattern}/>`
}