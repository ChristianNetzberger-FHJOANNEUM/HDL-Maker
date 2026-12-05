import { parseDocument, serialize, type DiagramDocument } from '../core/document'
import { linePaintFromGraphicPath } from '../core/graphicPathPaint'
import {
  captureGraphicPathFragment,
  captureStrokeFragment,
  duplicateGraphicPaths,
  duplicateStrokes,
  pasteFragment,
  setGraphicPathStyle,
  setStrokeAppearance,
  resetStrokeAppearance,
} from '../core/edit'
import { inkPaintFromStroke, DEFAULT_STROKE_COLOR } from '../core/strokeInkPaint'
import { inkStrokePath } from '../core/inkOutline'
import { snapshotStroke, translateStrokeSnapshot } from '../core/strokeObjectEdit'
import { applyStrokeSnapshot } from '../core/commands'
import { emptyDocument } from '../core/edit'
import { addGraphicPath } from '../core/commands'
import { exportSheetSvg } from './sheetSvgExport'
import { parseFragmentJson, serializeFragmentForClipboard } from '../core/clipboardFragment'

export type Check = (ok: boolean, label: string) => void

export async function runUa1c1AppearanceSelfcheck(check: Check): Promise<void> {
  let doc: DiagramDocument = emptyDocument()
  const open = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 60, y: 80 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 180, y: 0 },
    ],
    closed: false,
  })
  setGraphicPathStyle(doc, open.id, { stroke: '#c0392b', strokeWidth: 3, strokeOpacity: 0.75 })
  const closed = addGraphicPath(doc, {
    mode: 'polygon',
    placement: { x: 320, y: 60 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 80, y: 0 },
      { x: 40, y: 70 },
    ],
    closed: true,
  })
  setGraphicPathStyle(doc, closed.id, { stroke: '#16a085', strokeWidth: 2.2 })
  doc.strokes.push({
    id: 'stk_purple',
    points: [
      { x: 80, y: 200, pressure: 0.5 },
      { x: 200, y: 240, pressure: 0.6 },
      { x: 280, y: 200, pressure: 0.5 },
    ],
    color: '#8e44ad',
    size: 12,
    opacity: 0.55,
  })

  const paint = linePaintFromGraphicPath(open)
  check(paint.stroke === '#c0392b' && paint.strokeWidth === 3 && paint.strokeOpacity === 0.75, 'line paint from persisted path style')
  check(paint.fill === 'none', 'closed/open path UA1c.1 fill remains none')

  check(linePaintFromGraphicPath(closed).stroke === '#16a085', 'closed path stroke paint')

  const purple = doc.strokes[0]!
  const ink = inkPaintFromStroke(purple)!
  check(ink.fill === '#8e44ad' && ink.fillOpacity === 0.55, 'ink paint opacity field')
  check(inkStrokePath(purple.points, purple.size) === ink.d, 'ink path d matches shared outline')

  const exported = await exportSheetSvg(doc, null)
  check(exported.svg.includes('stroke="#c0392b"'), 'export svg path stroke colour')
  check(exported.svg.includes('stroke-opacity="0.75"'), 'export svg path stroke opacity')
  check(exported.svg.includes('fill="#8e44ad"'), 'export svg stroke fill colour')
  check(exported.svg.includes('fill-opacity="0.55"'), 'export svg stroke fill opacity')

  setGraphicPathStyle(doc, open.id, { stroke: '#111111', strokeWidth: 4 })
  check(linePaintFromGraphicPath(open).strokeWidth === 4, 'setGraphicPathStyle merge')

  setStrokeAppearance(doc, purple.id, { color: '#ff00ff', opacity: 0.25 })
  const samplesBefore = purple.points.map((p) => ({ ...p }))
  check(purple.color === '#ff00ff' && purple.opacity === 0.25, 'setStrokeAppearance')
  const snapBefore = snapshotStroke(purple)
  const moved = translateStrokeSnapshot(snapBefore, 10, 5)
  applyStrokeSnapshot(doc, purple.id, moved)
  check(
    purple.points.every((p, i) => Math.abs(p.x - samplesBefore[i]!.x - 10) < 1e-6),
    'geometry gesture preserves appearance fields on snapshot apply',
  )

  const frag = captureStrokeFragment(doc, [purple.id])
  const fragPath = captureGraphicPathFragment(doc, [open.id])
  const pasteTargets = pasteFragment(doc, frag, 0, 0)
  pasteFragment(doc, fragPath, 30, 0)
  const pastedStroke = doc.strokes.find((s) => s.id === pasteTargets[0])
  check(pastedStroke?.color === '#ff00ff' && pastedStroke.opacity === 0.25, 'paste preserves stroke appearance')
  const dupPaths = duplicateGraphicPaths(doc, [closed.id], 15, 15)
  const dupStrokes = duplicateStrokes(doc, [purple.id], 15, 15)
  const dupPath = doc.graphicPaths.find((p) => p.id === dupPaths[0])
  const dupStroke = doc.strokes.find((s) => s.id === dupStrokes[0])
  check(dupPath?.style?.stroke === '#16a085', 'duplicate path style')
  check(dupStroke?.color === '#ff00ff', 'duplicate stroke colour')

  resetStrokeAppearance(doc, dupStroke!.id)
  check(dupStroke!.color === DEFAULT_STROKE_COLOR && dupStroke!.opacity === undefined, 'reset stroke appearance')

  const roundTrip = parseDocument(serialize(doc))
  const rtPath = roundTrip.graphicPaths.find((p) => p.id === open.id)!
  check(linePaintFromGraphicPath(rtPath).stroke === '#111111', 'serialize graphic path style')
  const rtStroke = roundTrip.strokes.find((s) => s.id === purple.id)!
  check(rtStroke.opacity === 0.25, 'serialize stroke opacity')

  const clipJson = serializeFragmentForClipboard(captureStrokeFragment(doc, [purple.id]))
  const parsed = parseFragmentJson(clipJson)
  check(parsed?.strokes?.[0]?.opacity === 0.25, 'clipboard JSON retains stroke opacity')

  setStrokeAppearance(doc, purple.id, { opacity: 0 })
  check(inkPaintFromStroke(purple)!.fillOpacity === 0, 'stroke opacity zero in ink paint')
  const zeroDup = duplicateStrokes(doc, [purple.id], 5, 5)
  check(doc.strokes.find((s) => s.id === zeroDup[0])?.opacity === 0, 'duplicate preserves opacity zero')
}