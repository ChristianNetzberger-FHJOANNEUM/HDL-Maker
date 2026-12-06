import type { GraphicPath } from '../document'
import type { LinePaint } from '../graphicPathPaint'
import { PATH_MARKER_CATALOG } from './catalog'
import { paintMarkerCatalogContent } from './markerPaint'
import { normalizePathMarkerInstance, type NormalizedPathMarkerInstance } from './normalize'

export type PathMarkerOrient = 'auto' | 'auto-start-reverse'

export type PathMarkerDefDescriptor = {
  id: string
  orient: PathMarkerOrient
  markerUnits: 'strokeWidth' | 'userSpaceOnUse'
  markerWidth: number
  markerHeight: number
  viewBox: string
  refX: number
  refY: number
  content: string
}

export type GraphicPathMarkerUrls = {
  markerStart?: string
  markerEnd?: string
}

function resolvedMarkerDimensions(inst: NormalizedPathMarkerInstance): {
  markerUnits: 'strokeWidth' | 'userSpaceOnUse'
  markerWidth: number
  markerHeight: number
} {
  const entry = PATH_MARKER_CATALOG[inst.shape]
  const base = inst.sizeMode === 'absolute' ? entry.baseAbsoluteSize : entry.baseStrokeRelativeSize
  const scale = inst.size / base
  const w = entry.baseStrokeRelativeSize * scale
  const h = entry.baseStrokeRelativeSize * scale
  if (inst.sizeMode === 'absolute') {
    return {
      markerUnits: 'userSpaceOnUse',
      markerWidth: entry.baseAbsoluteSize * scale,
      markerHeight: entry.baseAbsoluteSize * scale,
    }
  }
  return { markerUnits: 'strokeWidth', markerWidth: w, markerHeight: h }
}

function defKey(
  inst: NormalizedPathMarkerInstance,
  orient: PathMarkerOrient,
  stroke: string,
  strokeOpacity: number,
): string {
  const dims = resolvedMarkerDimensions(inst)
  const sizeQ = inst.size.toFixed(3)
  return `${inst.shape}|${inst.sizeMode}|${sizeQ}|${dims.markerUnits}|${dims.markerWidth.toFixed(3)}|${orient}|${stroke}|${strokeOpacity.toFixed(4)}`
}

function sanitizeIdPart(text: string): string {
  return text.replace(/[^a-zA-Z0-9_-]/g, '_')
}

export function buildGraphicPathMarkerPlan(
  paths: GraphicPath[],
  paintForPath: (path: GraphicPath) => LinePaint,
  idPrefix: string,
): {
  defs: PathMarkerDefDescriptor[]
  urlsByPathId: Map<string, GraphicPathMarkerUrls>
} {
  const defsByKey = new Map<string, PathMarkerDefDescriptor>()
  const urlsByPathId = new Map<string, GraphicPathMarkerUrls>()

  for (const path of paths) {
    if (path.closed) continue
    const paint = paintForPath(path)
    if (paint.hideStroke) continue
    const stroke = paint.stroke
    const strokeOpacity = paint.strokeOpacity
    const urls: GraphicPathMarkerUrls = {}
    const start = normalizePathMarkerInstance(path.style?.markerStart)
    const end = normalizePathMarkerInstance(path.style?.markerEnd)

    const register = (inst: NormalizedPathMarkerInstance, orient: PathMarkerOrient, slot: 'markerStart' | 'markerEnd') => {
      const key = defKey(inst, orient, stroke, strokeOpacity)
      let def = defsByKey.get(key)
      if (!def) {
        const entry = PATH_MARKER_CATALOG[inst.shape]
        const dims = resolvedMarkerDimensions(inst)
        const id = `${idPrefix}-pm-${sanitizeIdPart(key).slice(0, 80)}-${defsByKey.size}`
        def = {
          id,
          orient,
          markerUnits: dims.markerUnits,
          markerWidth: dims.markerWidth,
          markerHeight: dims.markerHeight,
          viewBox: entry.viewBox,
          refX: entry.refX,
          refY: entry.refY,
          content: paintMarkerCatalogContent(entry.content, stroke, strokeOpacity),
        }
        defsByKey.set(key, def)
      }
      urls[slot] = `url(#${def.id})`
    }

    if (start) register(start, 'auto-start-reverse', 'markerStart')
    if (end) register(end, 'auto', 'markerEnd')
    if (urls.markerStart || urls.markerEnd) urlsByPathId.set(path.id, urls)
  }

  return { defs: [...defsByKey.values()], urlsByPathId }
}

export function emitPathMarkerDefSvg(def: PathMarkerDefDescriptor): string {
  return (
    `<marker id="${escapeAttr(def.id)}" markerUnits="${def.markerUnits}" orient="${def.orient}" ` +
    `overflow="visible" refX="${def.refX}" refY="${def.refY}" ` +
    `markerWidth="${def.markerWidth}" markerHeight="${def.markerHeight}" viewBox="${def.viewBox}">${def.content}</marker>`
  )
}

function escapeAttr(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}