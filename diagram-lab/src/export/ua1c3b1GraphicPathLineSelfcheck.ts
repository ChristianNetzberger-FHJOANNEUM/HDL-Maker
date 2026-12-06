import type { GraphicPath } from '../core/document'
import {
  applyGraphicPathLineStrokeOpacity,
  buildGraphicPathLineAppearanceView,
} from '../core/appearance/graphicPathLineAppearance'
import { emptyDocument } from '../core/edit'
import { addGraphicPath } from '../core/commands'
import { setGraphicPathStyle } from '../core/edit'

function pathStub(id: string, closed: boolean, stroke: string, opacity: number, width: number): GraphicPath {
  return {
    id,
    x: 0,
    y: 0,
    closed,
    points: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ],
    style: { stroke, strokeOpacity: opacity, strokeWidth: width },
  }
}

export function runUa1c3b1GraphicPathLineSelfcheck(check: (ok: boolean, message: string) => void): void {
  const mixed = buildGraphicPathLineAppearanceView([
    pathStub('a', false, '#111111', 0.3, 2),
    pathStub('b', false, '#222222', 0.7, 2),
  ])
  check(mixed.strokeOpacity.kind === 'mixed', 'mixed opacity detected')
  check(mixed.capabilities.markers === true, 'all-open markers capability')
  check(!mixed.capabilities.fill, 'open paths no fill capability')

  const intersection = buildGraphicPathLineAppearanceView([
    pathStub('c', false, '#111111', 1, 2),
    pathStub('d', true, '#111111', 1, 2),
  ])
  check(intersection.capabilities.fill === false, 'mixed open/closed hides fill')
  check(intersection.capabilities.markers === false, 'mixed open/closed hides markers')
  check(intersection.strokeColour.kind === 'uniform', 'line colour still uniform')

  const doc = emptyDocument()
  const p1 = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 0, y: 0 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
    closed: false,
  })
  const p2 = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 0, y: 0 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    closed: false,
  })
  setGraphicPathStyle(doc, p1.id, { strokeOpacity: 0.2 })
  setGraphicPathStyle(doc, p2.id, { strokeOpacity: 0.8 })
  applyGraphicPathLineStrokeOpacity(doc, [p1.id, p2.id], 0.55)
  const o1 = doc.graphicPaths.find((p) => p.id === p1.id)!.style!.strokeOpacity!
  const o2 = doc.graphicPaths.find((p) => p.id === p2.id)!.style!.strokeOpacity!
  check(Math.abs(o1 - 0.55) < 0.001 && Math.abs(o2 - 0.55) < 0.001, 'batch opacity apply')
}