import type { DiagramDocument, PathMarkerShapeId } from '../core/document'
import { duplicateGraphicPaths, emptyDocument, resetGraphicPathStyle, setGraphicPathStyle } from '../core/edit'
import { addGraphicPath } from '../core/commands'
import { paintBounds } from '../core/graphicPathGeometry'
import { linePaintFromGraphicPath } from '../core/graphicPathPaint'
import { buildGraphicPathMarkerPlan } from '../core/pathMarkers/presentation'
import { PATH_MARKER_SHAPE_IDS } from '../core/pathMarkers/catalog'
import { serialize, parseDocument } from '../core/document'
import { exportSheetSvg } from './sheetSvgExport'
import { captureGraphicPathFragment, pasteFragment } from '../core/edit'
import { parseFragmentJson, serializeFragmentForClipboard } from '../core/clipboardFragment'

export type Check = (ok: boolean, label: string) => void

export async function runUa1c3aPathMarkerSelfcheck(check: Check): Promise<void> {
  let doc: DiagramDocument = emptyDocument()
  const open = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 20, y: 30 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 120, y: 0 },
    ],
    closed: false,
  })

  setGraphicPathStyle(doc, open.id, {
    markerStart: { shape: 'circle', size: 6, sizeMode: 'strokeRelative' },
    markerEnd: { shape: 'arrowFilled', size: 10, sizeMode: 'absolute' },
    stroke: '#445566',
    strokeOpacity: 0.5,
    strokeWidth: 2,
  })

  const plan = buildGraphicPathMarkerPlan(doc.graphicPaths, linePaintFromGraphicPath, 't1')
  check(plan.defs.length === 2, 'UA1c.3a: two marker defs for mixed modes')
  check(plan.urlsByPathId.get(open.id)?.markerStart?.includes('t1-pm-') === true, 'UA1c.3a: start marker url')
  check(plan.urlsByPathId.get(open.id)?.markerEnd?.includes('t1-pm-') === true, 'UA1c.3a: end marker url')

  const withMarker = paintBounds(open, linePaintFromGraphicPath(open))
  setGraphicPathStyle(doc, open.id, { markerStart: null, markerEnd: null })
  const withoutMarker = paintBounds(open, linePaintFromGraphicPath(open))
  setGraphicPathStyle(doc, open.id, {
    markerStart: { shape: 'circle', size: 6, sizeMode: 'strokeRelative' },
    markerEnd: { shape: 'arrowFilled', size: 10, sizeMode: 'absolute' },
  })
  check(withMarker.width > withoutMarker.width, 'UA1c.3a: paint bounds include markers')

  const ex = await exportSheetSvg(doc, null, { idPrefix: 'embA' })
  check(ex.svg.includes('marker-start="url(#embA-pm-'), 'UA1c.3a: export marker-start')
  check(ex.svg.includes('marker-end="url(#embA-pm-'), 'UA1c.3a: export marker-end')
  const markerDefs = ex.svg.slice(ex.svg.indexOf('<marker id="embA-pm'), ex.svg.indexOf('</g>', ex.svg.indexOf('data-layer="graphic"')))
  check(
    markerDefs.includes('fill="#445566"') || markerDefs.includes('stroke="#445566"'),
    'UA1c.3a: export marker paint matches path stroke',
  )
  check(
    markerDefs.includes('fill-opacity="0.5"') || markerDefs.includes('stroke-opacity="0.5"'),
    'UA1c.3a: export marker opacity matches path',
  )
  check(!markerDefs.includes('currentColor'), 'UA1c.3a: export marker defs not currentColor')
  check(ex.svg.includes('stroke="#445566"'), 'UA1c.3a: export path stroke')
  check(ex.svg.includes('stroke-opacity="0.5"'), 'UA1c.3a: export path opacity')

  const exB = await exportSheetSvg(doc, null, { idPrefix: 'embB' })
  check(exB.svg.includes('url(#embB-pm-') && !exB.svg.includes('url(#embA-pm-'), 'UA1c.3a: idPrefix isolation')

  for (const shape of PATH_MARKER_SHAPE_IDS as PathMarkerShapeId[]) {
    setGraphicPathStyle(doc, open.id, { markerEnd: { shape, size: 5, sizeMode: 'strokeRelative' } })
    const p = buildGraphicPathMarkerPlan(doc.graphicPaths, linePaintFromGraphicPath, 'sh')
    check(p.defs.length >= 1, `UA1c.3a: shape catalog ${shape}`)
  }

  const frag = serializeFragmentForClipboard(captureGraphicPathFragment(doc, [open.id]))
  const doc2 = emptyDocument()
  const parsed = parseFragmentJson(frag)
  pasteFragment(doc2, parsed!, 10, 0)
  check(doc2.graphicPaths[0]?.style?.markerEnd?.shape === open.style?.markerEnd?.shape, 'UA1c.3a: clipboard markers')

  duplicateGraphicPaths(doc, [open.id], 40, 0)
  const dup = doc.graphicPaths.find((p) => p.id !== open.id)!
  check(dup.style?.markerEnd?.shape === open.style?.markerEnd?.shape, 'UA1c.3a: duplicate markers')

  resetGraphicPathStyle(doc, open.id)
  check(open.style?.markerStart === undefined && open.style?.markerEnd === undefined, 'UA1c.3a: reset clears markers')

  const round = parseDocument(serialize(doc))
  check(round.graphicPaths.length >= 1, 'UA1c.3a: serialize roundtrip')

  const closed = addGraphicPath(doc, {
    mode: 'polygon',
    placement: { x: 0, y: 0 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 5, y: 10 },
    ],
    closed: true,
  })
  setGraphicPathStyle(doc, closed.id, { markerStart: { shape: 'bar', size: 4 } })
  const closedPlan = buildGraphicPathMarkerPlan(doc.graphicPaths, linePaintFromGraphicPath, 'c')
  check(!closedPlan.urlsByPathId.has(closed.id), 'UA1c.3a: closed path ignores markers')
}