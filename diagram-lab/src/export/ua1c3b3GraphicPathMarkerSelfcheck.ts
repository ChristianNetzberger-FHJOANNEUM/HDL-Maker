import type { GraphicPath, PathMarkerInstance } from '../core/document'
import {
  applyGraphicPathMarkerShape,
  applyGraphicPathMarkerSize,
  applyGraphicPathMarkerSizeMode,
  buildGraphicPathMarkerEndpointView,
  graphicPathMarkerEndpointActive,
} from '../core/appearance/graphicPathMarkerAppearance'
import { emptyDocument, setGraphicPathStyle } from '../core/edit'
import { addGraphicPath } from '../core/commands'

function openStub(
  id: string,
  markerStart: PathMarkerInstance | null,
  markerEnd: PathMarkerInstance | null,
): GraphicPath {
  return {
    id,
    x: 0,
    y: 0,
    closed: false,
    points: [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
    ],
    style: {
      stroke: '#243140',
      strokeOpacity: 1,
      strokeWidth: 2,
      markerStart: markerStart ?? undefined,
      markerEnd: markerEnd ?? undefined,
    },
  }
}

export function runUa1c3b3GraphicPathMarkerSelfcheck(check: (ok: boolean, message: string) => void): void {
  const paths = [
    openStub('a', { shape: 'circle', size: 8, sizeMode: 'absolute' }, null),
    openStub('b', { shape: 'diamond', size: 12, sizeMode: 'strokeRelative' }, { shape: 'bar', size: 4, sizeMode: 'absolute' }),
    openStub('c', null, { shape: 'arrowFilled', size: 6, sizeMode: 'strokeRelative' }),
  ]
  const startView = buildGraphicPathMarkerEndpointView(paths, 'start')
  check(startView.shape.kind === 'mixed', 'mixed start shapes')
  check(!graphicPathMarkerEndpointActive(paths, 'start'), 'partial start presence')
  check(graphicPathMarkerEndpointActive([paths[0]!, paths[1]!], 'start'), 'full start presence on two')

  const doc = emptyDocument()
  const p1 = addGraphicPath(doc, { mode: 'line', placement: { x: 0, y: 0 }, localPoints: [{ x: 0, y: 0 }, { x: 30, y: 0 }], closed: false })
  const p2 = addGraphicPath(doc, { mode: 'line', placement: { x: 0, y: 0 }, localPoints: [{ x: 0, y: 0 }, { x: 20, y: 0 }], closed: false })
  setGraphicPathStyle(doc, p1.id, {
    markerStart: { shape: 'circle', size: 5, sizeMode: 'absolute' },
  })
  setGraphicPathStyle(doc, p2.id, {
    markerStart: { shape: 'square', size: 10, sizeMode: 'strokeRelative' },
  })

  applyGraphicPathMarkerShape(doc, [p1.id, p2.id], 'start', 'diamond')
  const s1 = doc.graphicPaths.find((p) => p.id === p1.id)!.style!.markerStart!
  const s2 = doc.graphicPaths.find((p) => p.id === p2.id)!.style!.markerStart!
  check(s1.shape === 'diamond' && s2.shape === 'diamond', 'batch start shape')
  check(s1.size === 5 && s2.size === 10, 'shape change preserved sizes')
  check(s1.sizeMode === 'absolute' && s2.sizeMode === 'strokeRelative', 'shape change preserved modes')

  applyGraphicPathMarkerSize(doc, [p1.id, p2.id], 'start', 7)
  check(doc.graphicPaths.find((p) => p.id === p1.id)!.style!.markerStart!.size === 7, 'batch size p1')
  check(doc.graphicPaths.find((p) => p.id === p2.id)!.style!.markerStart!.size === 7, 'batch size p2')

  applyGraphicPathMarkerSizeMode(doc, [p1.id, p2.id], 'start', 'strokeRelative')
  check(doc.graphicPaths.find((p) => p.id === p1.id)!.style!.markerStart!.sizeMode === 'strokeRelative', 'batch mode p1')
  check(doc.graphicPaths.find((p) => p.id === p2.id)!.style!.markerStart!.size === 7, 'mode change preserved size values')
}