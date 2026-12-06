/**
 * D5e.1 — native headless sheet SVG export.
 */
import type { DiagramProject } from '../core/component'
import type { DiagramDocument, ImageAsset, SymbolShape } from '../core/document'
import { blockTextFormat } from '../core/edit'
import { symbolInstanceFlushBody } from '../core/symbolInstanceDefaults'
import { diagramPortMarkerVisibility } from '../core/portMarkerVisibility'
import {
  buildAllFlowNodes,
  buildAllLabels,
  buildAllWires,
  type DiagramPresentationContext,
} from '../view/diagramPresentationBuild'
import { buildExportPresentationCaches, type ExportPresentationCaches } from './exportPresentationCache'
import { collectSheetExportDiagnostics, type ExportDiagnostic } from './exportDiagnostics'
import { linePaintFromGraphicPath, linePaintPresentation, type LinePaint } from '../core/graphicPathPaint'
import { worldVertices } from '../core/graphicPathGeometry'
import {
  buildGraphicPathMarkerPlan,
  emitPathMarkerDefSvg,
} from '../core/pathMarkers/presentation'
import { inkPaintFromStroke } from '../core/strokeInkPaint'
import { computeSheetExportBounds, pointsAttr } from './exportBounds'
import { blockHostCenterTranslateY, embedAnchoredHostFragment, embedCenteredHostFragment } from './embedHostSvg'
import { PRESENTATION_THEME, type ExportBackground } from './presentationTheme'
import {
  emitPlainBlockRect,
  emitSymbolFaceSvg,
  type SymbolFaceLead,
  type SymbolFacePin,
} from './symbolFaceSvg'

export type SheetSvgExportOptions = {
  padding?: number
  background?: ExportBackground
  idPrefix?: string
}

export type SheetSvgExportResult = {
  svg: string
  width: number
  height: number
  viewBox: { x: number; y: number; width: number; height: number }
  diagnostics: ExportDiagnostic[]
}

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
}

function escapeAttr(text: string): string {
  return escapeText(text).replace(/"/g, '&quot;')
}

function paintForGraphicPathExport(path: DiagramDocument['graphicPaths'][number]): LinePaint {
  return linePaintFromGraphicPath(path)
}

function emitGraphicPathMarkerDefs(doc: DiagramDocument, idPrefix: string): string {
  const plan = buildGraphicPathMarkerPlan(doc.graphicPaths ?? [], paintForGraphicPathExport, idPrefix)
  if (plan.defs.length === 0) return ''
  return plan.defs.map((def) => emitPathMarkerDefSvg(def)).join('')
}

function emitGraphicPaths(doc: DiagramDocument, idPrefix: string): string {
  const paths = doc.graphicPaths ?? []
  if (paths.length === 0) return ''
  const plan = buildGraphicPathMarkerPlan(paths, paintForGraphicPathExport, idPrefix)
  const parts: string[] = []
  for (const path of paths) {
    const verts = worldVertices(path)
    const pres = linePaintPresentation(linePaintFromGraphicPath(path))
    const pts = pointsAttr(verts)
    const stroke = escapeAttr(pres.stroke)
    const sw = pres.strokeWidth
    const strokeOpacity = pres.strokeOpacity !== undefined ? ` stroke-opacity="${pres.strokeOpacity}"` : ''
    const dash = pres.strokeDasharray ? ` stroke-dasharray="${escapeAttr(pres.strokeDasharray)}"` : ''
    const fill = escapeAttr(pres.fill)
    const fillOpacity = pres.fillOpacity !== undefined ? ` fill-opacity="${pres.fillOpacity}"` : ''
    const markers = plan.urlsByPathId.get(path.id)
    const ms = markers?.markerStart ? ` marker-start="${escapeAttr(markers.markerStart)}"` : ''
    const me = markers?.markerEnd ? ` marker-end="${escapeAttr(markers.markerEnd)}"` : ''
    const attrs = `points="${pts}" fill="${fill}"${fillOpacity} stroke="${stroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke"${strokeOpacity}${dash}${ms}${me}`
    if (path.closed) {
      parts.push(
        `<polygon class="graphic-path" data-graphic-path-id="${escapeAttr(path.id)}" ${attrs}/>`,
      )
    } else {
      parts.push(
        `<polyline class="graphic-path" data-graphic-path-id="${escapeAttr(path.id)}" ${attrs}/>`,
      )
    }
  }
  return `<g data-layer="graphic">${parts.join('')}</g>`
}

function emitInkStrokes(doc: DiagramDocument): string {
  if (doc.strokes.length === 0) return ''
  const paths: string[] = []
  for (const stroke of doc.strokes) {
    const paint = inkPaintFromStroke(stroke)
    if (!paint) continue
    const opacity =
      typeof paint.fillOpacity === 'number' && paint.fillOpacity < 1
        ? ` fill-opacity="${paint.fillOpacity}"`
        : ''
    paths.push(
      `<path class="ink-stroke" data-stroke-id="${escapeAttr(stroke.id)}" d="${paint.d}" fill="${escapeAttr(paint.fill)}"${opacity}/>`,
    )
  }
  if (paths.length === 0) return ''
  return `<g data-layer="ink">${paths.join('')}</g>`
}

function exportVisiblePortMarks(doc: DiagramDocument, _blockId: string): string[] | undefined {
  const mode = diagramPortMarkerVisibility(doc)
  if (mode === 'always') return undefined
  return []
}

function buildExportContext(
  doc: DiagramDocument,
  project: DiagramProject | null,
  caches: ExportPresentationCaches,
): DiagramPresentationContext {
  return {
    doc,
    project,
    selected: new Set(),
    tool: 'select',
    resizing: false,
    uniformAspectResizeAnchorId: null,
    formalGroupSelectionId: null,
    portDragActive: false,
    mathByBlock: caches.mathByBlock,
    formattedByBlock: caches.formattedByBlock,
    plainByBlock: caches.plainByBlock,
    mathByLabel: caches.mathByLabel,
    formattedByLabel: caches.formattedByLabel,
    plainByLabel: caches.plainByLabel,
    selectedPort: null,
    visiblePortMarksForBlock: (blockId) => exportVisiblePortMarks(doc, blockId),
  }
}

const fontAttr = 'font-family="Segoe UI, sans-serif"'

function emitDisplayContent(
  format: 'plain' | 'latex' | 'markdown',
  blockId: string,
  width: number,
  height: number,
  ox: number,
  oy: number,
  caches: ExportPresentationCaches,
): string {
  const cx = width / 2 + ox
  const cy = height / 2 + oy
  if (format === 'latex') {
    const math = caches.mathByBlock.get(blockId)
    if (math?.ok) return embedCenteredHostFragment(math.svg, cx, cy, math.width, math.height, math.ascent)
    return `<text x="${cx}" y="${cy}" text-anchor="middle" ${fontAttr} fill="${PRESENTATION_THEME.mathFallback}" font-style="italic">${escapeText(math?.source ?? '')}</text>`
  }
  if (format === 'markdown') {
    const fmt = caches.formattedByBlock.get(blockId)
    if (fmt?.ok) return embedCenteredHostFragment(fmt.svg, cx, cy, fmt.width, fmt.height, fmt.ascent)
  }
  const plain = caches.plainByBlock.get(blockId)
  if (plain?.ok) return embedCenteredHostFragment(plain.svg, cx, cy, plain.width, plain.height, plain.ascent)
  return ''
}

function emitLabelContent(label: ReturnType<typeof buildAllLabels>[number], caches: ExportPresentationCaches): string {
  if (!label.at || !label.visible) return ''
  const x = label.at.x
  const y = label.at.y
  const color = PRESENTATION_THEME.textPrimary
  if (label.format === 'latex') {
    const math = caches.mathByLabel.get(label.id)
    if (math?.ok) return embedAnchoredHostFragment(math.svg, x, y, label.anchorDx)
    return `<text x="${x + label.anchorDx}" y="${y}" ${fontAttr} fill="${PRESENTATION_THEME.mathFallback}" font-style="italic">${escapeText(label.text)}</text>`
  }
  if (label.format === 'markdown') {
    const fmt = caches.formattedByLabel.get(label.id)
    if (fmt?.ok) return embedAnchoredHostFragment(fmt.svg, x, y, label.anchorDx)
  }
  const plain = caches.plainByLabel.get(label.id)
  if (plain?.ok) return embedAnchoredHostFragment(plain.svg, x, y, label.anchorDx)
  const anchor = label.textAlign === 'center' ? 'middle' : label.textAlign === 'right' ? 'end' : 'start'
  const fs = label.fontSize && label.fontSize > 0 ? label.fontSize : 12
  return `<text x="${x + label.anchorDx}" y="${y}" text-anchor="${anchor}" font-size="${fs}" ${fontAttr} fill="${color}">${escapeText(label.text)}</text>`
}

function blockDisplayLayoutExtents(
  block: DiagramDocument['blocks'][number],
  caches: ExportPresentationCaches,
): { x: number; y: number; w: number; h: number } | null {
  if (block.showDisplayText === false) return null
  const text = typeof block.displayText === 'string' ? block.displayText.trim() : ''
  if (!text) return null
  const ox = block.displayTextOffset?.x ?? 0
  const oy = block.displayTextOffset?.y ?? 0
  const cx = block.x + block.width / 2 + ox
  const cy = block.y + block.height / 2 + oy
  const format = blockTextFormat(block)
  if (format === 'latex') {
    const math = caches.mathByBlock.get(block.id)
    if (!math?.ok) return null
    const ty = blockHostCenterTranslateY(cy, math.height, math.ascent)
    return { x: cx - math.width / 2, y: ty - math.ascent, w: math.width, h: math.height }
  }
  if (format === 'markdown') {
    const fmt = caches.formattedByBlock.get(block.id)
    if (!fmt?.ok) return null
    const ty = blockHostCenterTranslateY(cy, fmt.height, fmt.ascent)
    return { x: cx - fmt.width / 2, y: ty - fmt.ascent, w: fmt.width, h: fmt.height }
  }
  const plain = caches.plainByBlock.get(block.id)
  if (!plain?.ok) return null
  const ty = blockHostCenterTranslateY(cy, plain.height, plain.ascent)
  return { x: cx - plain.width / 2, y: ty - plain.ascent, w: plain.width, h: plain.height }
}

export async function exportSheetSvg(
  doc: DiagramDocument,
  project: DiagramProject | null,
  options: SheetSvgExportOptions = {},
): Promise<SheetSvgExportResult> {
  const padding = options.padding ?? 20
  const idPrefix = options.idPrefix ?? 'dlEx'
  const bg = options.background ?? 'white'
  const caches = await buildExportPresentationCaches(doc)
  const ctx = buildExportContext(doc, project, caches)
  const nodes = buildAllFlowNodes(ctx)
  const wires = buildAllWires(doc)
  const labels = buildAllLabels(ctx)
  const displayExtents = doc.blocks
    .map((block) => blockDisplayLayoutExtents(block, caches))
    .filter((e): e is NonNullable<typeof e> => e !== null)
  const diagnostics = collectSheetExportDiagnostics(doc, project)
  const bounds = computeSheetExportBounds(doc, wires, labels, displayExtents, padding)

  const arrowEndId = `${idPrefix}-arrow-end`
  const arrowStartId = `${idPrefix}-arrow-start`
  const parts: string[] = []
  parts.push('<?xml version="1.0" encoding="UTF-8"?>')
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}" width="${Math.round(bounds.width)}" height="${Math.round(bounds.height)}" ${fontAttr}>`,
  )
  parts.push('<defs>')
  parts.push(
    `<marker id="${arrowEndId}" markerUnits="strokeWidth" orient="auto" overflow="visible" refX="4" refY="2.5" markerWidth="5" markerHeight="5" viewBox="0 0 6 6"><path d="M0,0 L6,3 L0,6 Z" fill="${PRESENTATION_THEME.arrowFill}"/></marker>`,
  )
  parts.push(
    `<marker id="${arrowStartId}" markerUnits="strokeWidth" orient="auto-start-reverse" overflow="visible" refX="4" refY="2.5" markerWidth="5" markerHeight="5" viewBox="0 0 6 6"><path d="M0,0 L6,3 L0,6 Z" fill="${PRESENTATION_THEME.arrowFill}"/></marker>`,
  )
  parts.push(emitGraphicPathMarkerDefs(doc, idPrefix))
  parts.push('</defs>')

  if (bg !== 'transparent') {
    const fill = bg === 'white' ? PRESENTATION_THEME.defaultBackground : bg
    parts.push(
      `<rect x="${bounds.x}" y="${bounds.y}" width="${bounds.width}" height="${bounds.height}" fill="${fill}"/>`,
    )
  }

  parts.push('<g data-layer="blocks">')
  for (const node of nodes) {
    const d = node.data as Record<string, unknown>
    const x = node.position.x
    const y = node.position.y
    const width = Number(d.width)
    const height = Number(d.height)
    const shapes = d.shapes as SymbolShape[] | null
    const blockId = node.id
    const block = doc.blocks.find((b) => b.id === blockId)
    if (!block) continue
    parts.push(`<g transform="translate(${x},${y})" data-block-id="${blockId}">`)
    const showName = d.showName !== false
    const name = String(d.name ?? '')
    const ox = Number(d.nameOffsetX ?? 0)
    const oy = Number(d.nameOffsetY ?? 0)
    if (showName && name) {
      const isSymbol = shapes !== null
      const nx = isSymbol ? ox : width / 2 + ox
      const ny = isSymbol ? oy - 16 : -8 + oy
      const anchor = isSymbol ? 'start' : 'middle'
      parts.push(
        `<text x="${nx}" y="${ny}" font-size="${PRESENTATION_THEME.instanceNameFontSize}" ${fontAttr} fill="${PRESENTATION_THEME.textPrimary}" text-anchor="${anchor}">${escapeText(name)}</text>`,
      )
    }

    const ports = d.ports as Array<
      SymbolFacePin & { top?: number; left?: number; labelLeft?: number; labelTop?: number }
    >
    const leads = (d.leads ?? []) as SymbolFaceLead[]
    const assets = (d.assets ?? doc.assets) as ImageAsset[]
    const symW = (d.symbolWidth as number | undefined) ?? width
    const symH = (d.symbolHeight as number | undefined) ?? height
    const flushBody = symbolInstanceFlushBody(shapes, ports.length, symW, symH)
    if (shapes) {
      parts.push(
        emitSymbolFaceSvg({
          width,
          height,
          symbolWidth: d.symbolWidth as number | undefined,
          symbolHeight: d.symbolHeight as number | undefined,
          shapes,
          labels: (d.labels ?? []) as [],
          assets,
          pins: ports.map((p) => ({
            id: p.id,
            name: p.name,
            side: p.side,
            x: typeof p.left === 'number' ? p.left : p.side === 'left' ? 0 : p.side === 'right' ? width : width / 2,
            y: typeof p.top === 'number' ? p.top : height / 2,
            missing: p.missing,
            guided: p.guided,
            labelX: p.labelLeft,
            labelY: p.labelTop,
          })),
          leads,
          flushBody,
          appearance: (d.appearance ?? null) as DiagramDocument['blocks'][number]['style'],
          showPortNames: d.showPortNames !== false,
          visiblePinMarks: d.visiblePortMarks as string[] | undefined,
        }),
      )
    } else if (ports.length > 0) {
      parts.push(emitPlainBlockRect(width, height, block.style))
    } else {
      parts.push(emitPlainBlockRect(width, height, block.style))
    }

    const format = blockTextFormat(block)
    if (d.showDisplayText !== false) {
      const body = emitDisplayContent(
        format,
        blockId,
        width,
        height,
        Number(d.displayTextOffsetX ?? 0),
        Number(d.displayTextOffsetY ?? 0),
        caches,
      )
      if (body) parts.push(body)
    }

    parts.push('</g>')
  }
  parts.push('</g>')

  parts.push('<g data-layer="wires">')
  for (const wire of wires) {
    const pts = pointsAttr(wire.points)
    let ms = ''
    let me = ''
    if (wire.markerStart) ms = ` marker-start="url(#${arrowStartId})"`
    if (wire.markerEnd) me = ` marker-end="url(#${arrowEndId})"`
    parts.push(
      `<polyline points="${pts}" fill="none" stroke="${PRESENTATION_THEME.wireStroke}" stroke-width="${PRESENTATION_THEME.wireStrokeWidth}"${ms}${me}/>`,
    )
    if (wire.end.kind === 'free') {
      parts.push(
        `<circle cx="${wire.end.x}" cy="${wire.end.y}" r="${PRESENTATION_THEME.freeEndTipRadius}" fill="${PRESENTATION_THEME.wireStroke}"/>`,
      )
    }
    if (wire.start.kind === 'free') {
      parts.push(
        `<circle cx="${wire.start.x}" cy="${wire.start.y}" r="${PRESENTATION_THEME.freeEndTipRadius}" fill="${PRESENTATION_THEME.wireStroke}"/>`,
      )
    }
  }
  for (const junction of doc.junctions) {
    parts.push(
      `<circle cx="${junction.x}" cy="${junction.y}" r="${PRESENTATION_THEME.junctionRadius}" fill="${PRESENTATION_THEME.junctionFill}" stroke="${PRESENTATION_THEME.junctionStroke}" stroke-width="${PRESENTATION_THEME.junctionStrokeWidth}"/>`,
    )
  }
  for (const label of labels) {
    const body = emitLabelContent(label, caches)
    if (body) parts.push(body)
  }
  parts.push(emitGraphicPaths(doc, idPrefix))
  parts.push(emitInkStrokes(doc))
  parts.push('</g>')
  parts.push('</svg>')
  const svg = parts.join('')
  return {
    svg,
    width: bounds.width,
    height: bounds.height,
    viewBox: bounds,
    diagnostics,
  }
}