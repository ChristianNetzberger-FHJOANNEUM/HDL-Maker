import type { DiagramDocument, Stroke } from '../document'
import { setStrokeAppearance } from '../edit'
import { DEFAULT_STROKE_COLOR, DEFAULT_STROKE_SIZE, effectiveStrokeOpacity } from '../strokeInkPaint'
import { type AppearanceScalar, scalarUniformValue, uniformScalar } from './appearanceScalar'

export type FreehandStrokeAppearanceView = {
  colour: AppearanceScalar<string>
  brushSize: AppearanceScalar<number>
  opacity: AppearanceScalar<number>
}

function strokeColour(stroke: Stroke): string {
  return typeof stroke.color === 'string' && stroke.color.length > 0 ? stroke.color : DEFAULT_STROKE_COLOR
}

function strokeBrushSize(stroke: Stroke): number {
  return typeof stroke.size === 'number' && stroke.size > 0 ? stroke.size : DEFAULT_STROKE_SIZE
}

export function buildFreehandStrokeAppearanceView(strokes: readonly Stroke[]): FreehandStrokeAppearanceView {
  return {
    colour: uniformScalar(
      strokes.map((s) => strokeColour(s)),
      (a, b) => a.toLowerCase() === b.toLowerCase(),
    ),
    brushSize: uniformScalar(
      strokes.map((s) => strokeBrushSize(s)),
      (a, b) => Math.abs(a - b) < 0.0005,
    ),
    opacity: uniformScalar(
      strokes.map((s) => effectiveStrokeOpacity(s)),
      (a, b) => Math.abs(a - b) < 0.0005,
    ),
  }
}

export { scalarUniformValue }

export function applyFreehandStrokeColour(
  doc: DiagramDocument,
  strokeIds: readonly string[],
  colour: string,
): void {
  for (const id of strokeIds) setStrokeAppearance(doc, id, { color: colour })
}

export function applyFreehandStrokeBrushSize(
  doc: DiagramDocument,
  strokeIds: readonly string[],
  size: number,
): void {
  for (const id of strokeIds) setStrokeAppearance(doc, id, { size })
}

export function applyFreehandStrokeOpacity(
  doc: DiagramDocument,
  strokeIds: readonly string[],
  opacity: number,
): void {
  for (const id of strokeIds) setStrokeAppearance(doc, id, { opacity })
}