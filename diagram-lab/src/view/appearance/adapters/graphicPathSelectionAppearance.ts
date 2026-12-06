/**
 * UI-facing selection adapter for graphic-path appearance (UA1c.3b.x).
 * Batch operations live under `core/appearance/`.
 */

import type { GraphicPath } from '../../../core/document'
import {
  buildGraphicPathLineAppearanceView,
  type GraphicPathLineAppearanceView,
} from '../../../core/appearance/graphicPathLineAppearance'
import {
  buildGraphicPathFillAppearanceView,
  type GraphicPathFillAppearanceView,
} from '../../../core/appearance/graphicPathFillAppearance'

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

export {
  applyGraphicPathFillColour,
  applyGraphicPathFillNoFill,
  applyGraphicPathFillOpacity,
  buildGraphicPathFillAppearanceView,
  effectiveGraphicPathFillColour,
  effectiveGraphicPathFillOpacity,
  graphicPathFillDisabled,
  type GraphicPathFillAppearanceView,
} from '../../../core/appearance/graphicPathFillAppearance'

export function graphicPathSelectionIds(paths: readonly GraphicPath[]): string[] {
  return paths.map((path) => path.id)
}

export function lineAppearanceViewForSelection(paths: readonly GraphicPath[]): GraphicPathLineAppearanceView {
  return buildGraphicPathLineAppearanceView(paths)
}

export function fillAppearanceViewForSelection(paths: readonly GraphicPath[]): GraphicPathFillAppearanceView {
  return buildGraphicPathFillAppearanceView(paths)
}

export {
  applyGraphicPathMarkerEndpoint,
  applyGraphicPathMarkerShape,
  applyGraphicPathMarkerSize,
  applyGraphicPathMarkerSizeMode,
  buildGraphicPathMarkerEndpointView,
  graphicPathMarkerEndpointActive,
  type GraphicPathMarkerEndpointView,
  type PathMarkerEndpoint,
} from '../../../core/appearance/graphicPathMarkerAppearance'