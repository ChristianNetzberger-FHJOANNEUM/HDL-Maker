import type { Stroke } from '../core/document'
import {
  applyFreehandStrokeBrushSize,
  applyFreehandStrokeColour,
  applyFreehandStrokeOpacity,
  buildFreehandStrokeAppearanceView,
} from '../core/appearance/freehandStrokeAppearance'
import { addStroke } from '../core/commands'
import { emptyDocument, setStrokeAppearance } from '../core/edit'

function strokeStub(id: string, color: string, size: number, opacity?: number): Stroke {
  return {
    id,
    points: [
      { x: 0, y: 0, pressure: 1 },
      { x: 40, y: 5, pressure: 1 },
    ],
    color,
    size,
    opacity,
  }
}

export function runUa1c3b4FreehandStrokeAppearanceSelfcheck(check: (ok: boolean, message: string) => void): void {
  const mixed = [strokeStub('a', '#ff0000', 8), strokeStub('b', '#00ff00', 12), strokeStub('c', '#0000ff', 6, 0.5)]
  const view = buildFreehandStrokeAppearanceView(mixed)
  check(view.colour.kind === 'mixed', 'mixed colours')
  check(view.brushSize.kind === 'mixed', 'mixed brush sizes')
  check(view.opacity.kind === 'mixed', 'mixed opacity')

  const doc = emptyDocument()
  const s1 = addStroke(doc, [
    { x: 0, y: 0, pressure: 1 },
    { x: 30, y: 0, pressure: 1 },
  ])!
  const s2 = addStroke(doc, [
    { x: 0, y: 0, pressure: 1 },
    { x: 20, y: 0, pressure: 1 },
  ])!
  setStrokeAppearance(doc, s1.id, { color: '#111111', size: 6 })
  setStrokeAppearance(doc, s2.id, { color: '#222222', size: 10 })
  const ptsBefore = JSON.stringify(doc.strokes.find((s) => s.id === s1.id)!.points)
  applyFreehandStrokeBrushSize(doc, [s1.id, s2.id], 14)
  check(doc.strokes.find((s) => s.id === s1.id)!.size === 14, 'batch brush size')
  check(JSON.stringify(doc.strokes.find((s) => s.id === s1.id)!.points) === ptsBefore, 'brush size preserves points')

  applyFreehandStrokeColour(doc, [s1.id, s2.id], '#abcdef')
  check(doc.strokes.every((s) => s.color === '#abcdef'), 'batch colour')

  applyFreehandStrokeOpacity(doc, [s1.id, s2.id], 0.4)
  check(doc.strokes.every((s) => Math.abs((s.opacity ?? 1) - 0.4) < 0.001), 'batch opacity')
}