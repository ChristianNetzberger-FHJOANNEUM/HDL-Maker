import type { DiagramDocument, GraphicPath, StrokePattern } from '../document'
import { setGraphicPathStyle } from '../edit'
import { normalizeGraphicPathStyle } from '../graphicPathDefaults'

/** Scalar aggregated across a homogeneous path selection (D9 — display only until user commits). */
export type AppearanceScalar<T> = { kind: 'uniform'; value: T } | { kind: 'mixed' }

export type GraphicPathLineCapabilities = {
  line: true
  /** Fill controls only when every selected path is closed. */
  fill: boolean
  /** Marker controls only when every selected path is open. */
  markers: boolean
}

export type GraphicPathLineAppearanceView = {
  capabilities: GraphicPathLineCapabilities
  strokeColour: AppearanceScalar<string>
  strokeWidth: AppearanceScalar<number>
  strokeOpacity: AppearanceScalar<number>
  strokePattern: AppearanceScalar<StrokePattern>
}

function strokePatternOf(path: GraphicPath): StrokePattern {
  return normalizeGraphicPathStyle(path.style).strokePattern ?? 'solid'
}

function uniform<T>(values: T[], equals: (a: T, b: T) => boolean): AppearanceScalar<T> {
  if (values.length === 0) return { kind: 'uniform', value: values[0] as T }
  const first = values[0]!
  for (let i = 1; i < values.length; i += 1) {
    if (!equals(first, values[i]!)) return { kind: 'mixed' }
  }
  return { kind: 'uniform', value: first }
}

export function graphicPathLineCapabilities(paths: readonly GraphicPath[]): GraphicPathLineCapabilities {
  const allClosed = paths.length > 0 && paths.every((path) => path.closed)
  const allOpen = paths.length > 0 && paths.every((path) => !path.closed)
  return {
    line: true,
    fill: allClosed,
    markers: allOpen,
  }
}

export function buildGraphicPathLineAppearanceView(paths: readonly GraphicPath[]): GraphicPathLineAppearanceView {
  const styles = paths.map((path) => normalizeGraphicPathStyle(path.style))
  return {
    capabilities: graphicPathLineCapabilities(paths),
    strokeColour: uniform(
      styles.map((s) => s.stroke),
      (a, b) => a.toLowerCase() === b.toLowerCase(),
    ),
    strokeWidth: uniform(
      styles.map((s) => s.strokeWidth),
      (a, b) => Math.abs(a - b) < 0.0005,
    ),
    strokeOpacity: uniform(
      styles.map((s) => s.strokeOpacity),
      (a, b) => Math.abs(a - b) < 0.0005,
    ),
    strokePattern: uniform(
      paths.map((path) => strokePatternOf(path)),
      (a, b) => a === b,
    ),
  }
}

export function applyGraphicPathLineStrokeColour(
  doc: DiagramDocument,
  pathIds: readonly string[],
  colour: string,
): void {
  for (const id of pathIds) setGraphicPathStyle(doc, id, { stroke: colour })
}

export function applyGraphicPathLineStrokeWidth(
  doc: DiagramDocument,
  pathIds: readonly string[],
  width: number,
): void {
  for (const id of pathIds) setGraphicPathStyle(doc, id, { strokeWidth: width })
}

export function applyGraphicPathLineStrokeOpacity(
  doc: DiagramDocument,
  pathIds: readonly string[],
  opacity: number,
): void {
  for (const id of pathIds) setGraphicPathStyle(doc, id, { strokeOpacity: opacity })
}

export function applyGraphicPathLineStrokePattern(
  doc: DiagramDocument,
  pathIds: readonly string[],
  pattern: StrokePattern,
): void {
  for (const id of pathIds) setGraphicPathStyle(doc, id, { strokePattern: pattern })
}

export function scalarUniformValue<T>(field: AppearanceScalar<T>, fallback: T): T {
  return field.kind === 'uniform' ? field.value : fallback
}