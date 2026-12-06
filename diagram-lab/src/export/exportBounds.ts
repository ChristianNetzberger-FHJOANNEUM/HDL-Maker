/**
 * D5e — export viewBox from visual content (diagram coordinates, editor-independent).
 */
import type { DiagramDocument, Point } from '../core/document'
import { paintBounds as graphicPathPaintBounds } from '../core/graphicPathGeometry'
import { linePaintFromGraphicPath } from '../core/graphicPathPaint'
import { contentBounds } from '../core/navigate'
import type { LabelPresentation } from '../view/diagramPresentationBuild'
import type { WirePresentation } from '../view/diagramPresentationBuild'
import { PRESENTATION_THEME } from './presentationTheme'

export type Bounds = { x: number; y: number; width: number; height: number }

function includePoint(box: Bounds, x: number, y: number, pad: number): void {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return
  const minX = box.x
  const minY = box.y
  const maxX = box.x + box.width
  const maxY = box.y + box.height
  if (box.width <= 0) {
    box.x = x - pad
    box.y = y - pad
    box.width = pad * 2
    box.height = pad * 2
    return
  }
  box.x = Math.min(minX, x - pad)
  box.y = Math.min(minY, y - pad)
  box.width = Math.max(maxX, x + pad) - box.x
  box.height = Math.max(maxY, y + pad) - box.y
}

function includeRect(box: Bounds, x: number, y: number, w: number, h: number, pad: number): void {
  includePoint(box, x, y, pad)
  includePoint(box, x + w, y + h, pad)
}

export function computeSheetExportBounds(
  doc: DiagramDocument,
  wires: WirePresentation[],
  labels: LabelPresentation[],
  extraExtents: Array<{ x: number; y: number; w: number; h: number }>,
  padding: number,
): Bounds {
  const base = contentBounds(doc)
  let box: Bounds = { ...base }
  const pad = Math.max(0, padding)

  for (const block of doc.blocks) {
    includeRect(box, block.x, block.y, block.width, block.height, pad + 2)
    if (block.showName !== false) {
      const ox = block.nameOffset?.x ?? 0
      const oy = block.nameOffset?.y ?? 0
      includeRect(
        box,
        block.x + ox,
        block.y + oy - 16,
        block.width,
        16,
        pad,
      )
    }
  }

  for (const wire of wires) {
    for (const p of wire.points) includePoint(box, p.x, p.y, pad + 2)
    if (wire.start.kind === 'free') includePoint(box, wire.start.x, wire.start.y, pad + 4)
    if (wire.end.kind === 'free') includePoint(box, wire.end.x, wire.end.y, pad + 4)
  }

  for (const j of doc.junctions) includePoint(box, j.x, j.y, pad + PRESENTATION_THEME.junctionRadius)

  for (const label of labels) {
    if (!label.at || label.visible === false) continue
    const w =
      label.math?.ok ? label.math.width : label.formatted?.ok ? label.formatted.width : label.plain?.ok ? label.plain.width : label.text.length * 6
    const h =
      label.math?.ok ? label.math.height : label.formatted?.ok ? label.formatted.height : label.plain?.ok ? label.plain.height : 14
    const x = label.at.x + label.anchorDx
    const y = label.at.y - (label.math?.ok ? label.math.ascent : label.formatted?.ok ? label.formatted.ascent : 12)
    includeRect(box, x, y, w, h, pad)
  }

  for (const extent of extraExtents) includeRect(box, extent.x, extent.y, extent.w, extent.h, pad)

  for (const stroke of doc.strokes) {
    const inkPad = pad + Math.max(2, stroke.size * 0.6)
    for (const p of stroke.points) includePoint(box, p.x, p.y, inkPad)
  }

  for (const path of doc.graphicPaths ?? []) {
    const pb = graphicPathPaintBounds(path, linePaintFromGraphicPath(path))
    includeRect(box, pb.x, pb.y, pb.width, pb.height, pad)
  }

  if (box.width <= 0 || box.height <= 0) return { x: 0, y: 0, width: 200, height: 120 }
  return box
}

export function pointsAttr(points: Point[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ')
}