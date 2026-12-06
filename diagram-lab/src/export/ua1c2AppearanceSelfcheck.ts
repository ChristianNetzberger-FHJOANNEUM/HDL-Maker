import type { DiagramDocument } from '../core/document'
import { linePaintFromGraphicPath, linePaintPresentation } from '../core/graphicPathPaint'
import {
  captureGraphicPathFragment,
  captureStrokeFragment,
  duplicateGraphicPaths,
  duplicateStrokes,
  emptyDocument,
  pasteFragment,
  resetGraphicPathStyle,
  setGraphicPathStyle,
  setStrokeAppearance,
} from '../core/edit'
import { addGraphicPath, addStroke, applyGraphicPathSnapshot, applyStrokeSnapshot } from '../core/commands'
import { snapshotGraphicPath } from '../core/graphicPathEdit'
import { snapshotStroke, translateStrokeSnapshot } from '../core/strokeObjectEdit'
import { exportSheetSvg } from './sheetSvgExport'
import { serializeFragmentForClipboard, parseFragmentJson } from '../core/clipboardFragment'
import { parseDocument, serialize } from '../core/document'

export type Check = (ok: boolean, label: string) => void

export async function runUa1c2AppearanceSelfcheck(check: Check): Promise<void> {
  let doc: DiagramDocument = emptyDocument()
  const closed = addGraphicPath(doc, {
    mode: 'polygon',
    placement: { x: 10, y: 10 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 50, y: 80 },
    ],
    closed: true,
  })
  check(closed.style?.fillTransparent === true, 'UA1c.2: new closed path defaults to no fill')

  setGraphicPathStyle(doc, closed.id, {
    stroke: '#112233',
    strokeWidth: 2.5,
    strokeOpacity: 0.4,
    strokePattern: 'dashed',
    fill: '#aabbcc',
    fillTransparent: false,
    fillOpacity: 0.35,
  })
  const paint = linePaintPresentation(linePaintFromGraphicPath(closed))
  check(paint.stroke === '#112233' && paint.strokeOpacity === 0.4, 'UA1c.2: line opacity paint')
  check(typeof paint.strokeDasharray === 'string' && paint.strokeDasharray.length > 0, 'UA1c.2: dashed export paint')
  check(paint.fill === '#aabbcc' && paint.fillOpacity === 0.35, 'UA1c.2: fill paint')

  const exported = await exportSheetSvg(doc, null)
  check(
    exported.svg.includes('stroke-dasharray') && exported.svg.includes('fill-opacity="0.35"'),
    'UA1c.2: export SVG appearance attrs',
  )

  setGraphicPathStyle(doc, closed.id, { fillTransparent: true })
  const noFill = linePaintPresentation(linePaintFromGraphicPath(closed))
  check(noFill.fill === 'none' && closed.style?.fill === '#aabbcc', 'UA1c.2: fill colour retained when fill disabled')

  setGraphicPathStyle(doc, closed.id, { fillTransparent: false })
  const enabledDefault = linePaintPresentation(linePaintFromGraphicPath(closed))
  check(enabledDefault.fill === '#aabbcc', 'UA1c.2: fillTransparent false shows retained colour')

  const snap = snapshotGraphicPath(closed)
  applyGraphicPathSnapshot(doc, closed.id, { ...snap, x: snap.x + 5 })
  check(doc.graphicPaths[0]!.style?.strokePattern === 'dashed', 'UA1c.2: geometry snapshot keeps strokePattern')

  const frag = serializeFragmentForClipboard(captureGraphicPathFragment(doc, [closed.id]))
  const doc2 = emptyDocument()
  const parsedPath = parseFragmentJson(frag)
  check(parsedPath !== null, 'UA1c.2: clipboard parse path fragment')
  pasteFragment(doc2, parsedPath!, 0, 0)
  const pasted = doc2.graphicPaths[0]!
  check(pasted.style?.strokePattern === 'dashed' && pasted.style?.fill === '#aabbcc', 'UA1c.2: clipboard path style')

  duplicateGraphicPaths(doc, [closed.id], 50, 0)
  const dup = doc.graphicPaths.find((p) => p.id !== closed.id)!
  check(dup.style?.fillOpacity === 0.35, 'UA1c.2: duplicate keeps fillOpacity')

  resetGraphicPathStyle(doc, closed.id)
  check(closed.style?.fillTransparent === true && closed.style?.strokePattern === undefined, 'UA1c.2: reset appearance')

  const added = addStroke(doc, [
    { x: 0, y: 0, pressure: 0.5 },
    { x: 40, y: 10, pressure: 0.5 },
  ])
  check(added !== null, 'UA1c.2: stroke fixture')
  const sid = added!.id
  setStrokeAppearance(doc, sid, { opacity: 0.5, size: 4, color: '#101010' })
  const strokeRef = doc.strokes.find((s) => s.id === sid)!
  const samplesBefore = strokeRef.points.map((p) => ({ ...p }))
  setStrokeAppearance(doc, sid, { size: 9, color: '#ff00aa', opacity: 0.2 })
  const snapS = snapshotStroke(strokeRef)
  applyStrokeSnapshot(doc, sid, translateStrokeSnapshot(snapS, 10, 0))
  check(
    doc.strokes[0]!.points.length === samplesBefore.length &&
      doc.strokes[0]!.points[0]!.pressure === samplesBefore[0]!.pressure,
    'UA1c.2: stroke resize keeps samples/pressure',
  )
  const after = doc.strokes.find((s) => s.id === sid)!
  check(after.size === 9 && after.opacity === 0.2, 'UA1c.2: stroke appearance after resize')

  const sfrag = serializeFragmentForClipboard(captureStrokeFragment(doc, [sid]))
  const doc3 = emptyDocument()
  const parsedStroke = parseFragmentJson(sfrag)
  check(parsedStroke !== null, 'UA1c.2: clipboard parse stroke fragment')
  pasteFragment(doc3, parsedStroke!, 0, 0)
  check(doc3.strokes[0]?.opacity === 0.2, 'UA1c.2: stroke clipboard opacity')

  duplicateStrokes(doc, [sid], 0, 30)
  const sdup = doc.strokes.find((s) => s.id !== sid)!
  check(sdup.opacity === 0.2 && sdup.size === 9, 'UA1c.2: stroke duplicate appearance')

  const round = parseDocument(serialize(doc))
  const rc = round.graphicPaths.find((p) => p.id === closed.id)!
  check(rc.style?.stroke === '#243140', 'UA1c.2: save/load after reset')
}