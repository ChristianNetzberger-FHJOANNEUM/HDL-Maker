import type { GraphicPath } from '../core/document'
import {
  applyGraphicPathFillColour,
  applyGraphicPathFillNoFill,
  applyGraphicPathFillOpacity,
  buildGraphicPathFillAppearanceView,
  graphicPathFillDisabled,
} from '../core/appearance/graphicPathFillAppearance'
import { emptyDocument, setGraphicPathStyle } from '../core/edit'
import { addGraphicPath } from '../core/commands'

function closedStub(
  id: string,
  fill: string,
  opacity: number,
  noFill: boolean,
): GraphicPath {
  return {
    id,
    x: 0,
    y: 0,
    closed: true,
    points: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 5, y: 8 },
    ],
    style: {
      stroke: '#111111',
      strokeOpacity: 1,
      strokeWidth: 1,
      fill,
      fillOpacity: opacity,
      fillTransparent: noFill,
    },
  }
}

export function runUa1c3b2GraphicPathFillSelfcheck(check: (ok: boolean, message: string) => void): void {
  const mixed = buildGraphicPathFillAppearanceView([
    closedStub('a', '#1111aa', 1, false),
    closedStub('b', '#2222bb', 0.5, false),
    closedStub('c', '#ff8800', 0.8, true),
  ])
  check(mixed.fillColour.kind === 'mixed', 'mixed fill colour')
  check(mixed.fillOpacity.kind === 'mixed', 'mixed fill opacity')
  check(mixed.noFill.kind === 'mixed', 'mixed no fill')

  const doc = emptyDocument()
  const p1 = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 0, y: 0 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 5, y: 5 },
    ],
    closed: true,
  })
  const p2 = addGraphicPath(doc, {
    mode: 'line',
    placement: { x: 0, y: 0 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 4, y: 4 },
    ],
    closed: true,
  })
  setGraphicPathStyle(doc, p1.id, { fill: '#aabbcc', fillTransparent: false, fillOpacity: 0.3 })
  setGraphicPathStyle(doc, p2.id, { fill: '#ddeeff', fillTransparent: false, fillOpacity: 0.7 })
  setGraphicPathStyle(doc, p2.id, { fillTransparent: true })

  const noFillId = p2.id
  check(graphicPathFillDisabled(doc.graphicPaths.find((p) => p.id === noFillId)!.style), 'no-fill flag')

  applyGraphicPathFillColour(doc, [p1.id, p2.id], '#00ff00')
  const c1 = doc.graphicPaths.find((p) => p.id === p1.id)!.style!.fill!
  const c2 = doc.graphicPaths.find((p) => p.id === p2.id)!.style!.fill!
  check(c1.toLowerCase() === '#00ff00' && c2.toLowerCase() === '#00ff00', 'batch colour')
  check(
    graphicPathFillDisabled(doc.graphicPaths.find((p) => p.id === p2.id)!.style),
    'colour batch preserves no fill',
  )

  applyGraphicPathFillOpacity(doc, [p1.id, p2.id], 0.42)
  const o1 = doc.graphicPaths.find((p) => p.id === p1.id)!.style!.fillOpacity!
  check(Math.abs(o1 - 0.42) < 0.001, 'batch opacity on filled path')
  check(
    doc.graphicPaths.find((p) => p.id === p2.id)!.style?.fillOpacity === undefined ||
      Math.abs(doc.graphicPaths.find((p) => p.id === p2.id)!.style!.fillOpacity! - 0.42) < 0.001,
    'opacity stored on no-fill path without enabling fill',
  )

  applyGraphicPathFillNoFill(doc, [p1.id], false)
  check(!graphicPathFillDisabled(doc.graphicPaths.find((p) => p.id === p1.id)!.style), 'enable fill toggle')
}