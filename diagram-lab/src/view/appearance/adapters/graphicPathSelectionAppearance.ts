/**
 * UI-facing selection adapter for graphic-path line appearance (UA1c.3b.1).
 * Fachliche Batch-Operationen leben in `core/appearance/graphicPathLineAppearance.ts`.
 */

import type { GraphicPath } from '../../../core/document'
import {
  applyGraphicPathLineStrokeColour,
  applyGraphicPathLineStrokeOpacity,
  applyGraphicPathLineStrokePattern,
  applyGraphicPathLineStrokeWidth,
  buildGraphicPathLineAppearanceView,
  type GraphicPathLineAppearanceView,
} from '../../../core/appearance/graphicPathLineAppearance'

export {
  applyGraphicPathLineStrokeColour,
  applyGraphicPathLineStrokeOpacity,
  applyGraphicPathLineStrokePattern,
  applyGraphicPathLineStrokeWidth,
  buildGraphicPathLineAppearanceView,
  scalarUniformValue,
  type AppearanceScalar,
  type GraphicPathLineAppearanceView,
} from '../../../core/appearance/graphicPathLineAppearance'

export function graphicPathSelectionIds(paths: readonly GraphicPath[]): string[] {
  return paths.map((path) => path.id)
}

export function lineAppearanceViewForSelection(paths: readonly GraphicPath[]): GraphicPathLineAppearanceView {
  return buildGraphicPathLineAppearanceView(paths)
}