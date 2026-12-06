import type { DiagramDocument, GraphicPath, GraphicPathStyle } from '../document'
import { setGraphicPathStyle } from '../edit'
import { DEFAULT_GRAPHIC_PATH_FILL_COLOUR, normalizeGraphicPathStyle } from '../graphicPathDefaults'
import { type AppearanceScalar, scalarUniformValue, uniformScalar } from './appearanceScalar'

export type GraphicPathFillAppearanceView = {
  fillColour: AppearanceScalar<string>
  fillOpacity: AppearanceScalar<number>
  /** `true` when fill is disabled (no fill) for that path. */
  noFill: AppearanceScalar<boolean>
}

export function graphicPathFillDisabled(style: GraphicPathStyle | undefined): boolean {
  return normalizeGraphicPathStyle(style).fillTransparent !== false
}

export function effectiveGraphicPathFillColour(style: GraphicPathStyle | undefined): string {
  const normalized = normalizeGraphicPathStyle(style)
  return typeof normalized.fill === 'string' && normalized.fill.length > 0
    ? normalized.fill
    : DEFAULT_GRAPHIC_PATH_FILL_COLOUR
}

export function effectiveGraphicPathFillOpacity(style: GraphicPathStyle | undefined): number {
  const normalized = normalizeGraphicPathStyle(style)
  return typeof normalized.fillOpacity === 'number' && normalized.fillOpacity >= 0 ? normalized.fillOpacity : 1
}

export function buildGraphicPathFillAppearanceView(paths: readonly GraphicPath[]): GraphicPathFillAppearanceView {
  const styles = paths.map((path) => path.style)
  return {
    fillColour: uniformScalar(
      styles.map((s) => effectiveGraphicPathFillColour(s)),
      (a, b) => a.toLowerCase() === b.toLowerCase(),
    ),
    fillOpacity: uniformScalar(
      styles.map((s) => effectiveGraphicPathFillOpacity(s)),
      (a, b) => Math.abs(a - b) < 0.0005,
    ),
    noFill: uniformScalar(
      styles.map((s) => graphicPathFillDisabled(s)),
      (a, b) => a === b,
    ),
  }
}

export { scalarUniformValue }

export function applyGraphicPathFillColour(
  doc: DiagramDocument,
  pathIds: readonly string[],
  colour: string,
): void {
  for (const id of pathIds) setGraphicPathStyle(doc, id, { fill: colour })
}

export function applyGraphicPathFillOpacity(
  doc: DiagramDocument,
  pathIds: readonly string[],
  opacity: number,
): void {
  for (const id of pathIds) setGraphicPathStyle(doc, id, { fillOpacity: opacity })
}

/** `noFill: true` disables visible fill; stored colour/opacity are untouched. */
export function applyGraphicPathFillNoFill(
  doc: DiagramDocument,
  pathIds: readonly string[],
  noFill: boolean,
): void {
  for (const id of pathIds) setGraphicPathStyle(doc, id, { fillTransparent: noFill })
}