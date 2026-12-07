/**
 * UI-facing selection adapter for block appearance (UA1c.3b.5).
 */

import type { Block } from '../../../core/document'

export {
  applyBlockAppearanceReset,
  applyBlockFillColour,
  applyBlockFillOpacity,
  applyBlockFillTransparent,
  applyBlockStrokeColour,
  applyBlockStrokeOpacity,
  applyBlockStrokePattern,
  applyBlockStrokeWidth,
  applyBlockTextColour,
  BLOCK_FILL_PRESETS,
  buildBlockAppearanceView,
  DEFAULT_BLOCK_FILL_PICKER,
  DEFAULT_BLOCK_STROKE_PICKER,
  DEFAULT_BLOCK_STROKE_WIDTH,
  DEFAULT_BLOCK_TEXT_PICKER,
  overlayBlockLiveOpacityPreview,
  scalarUniformValue,
  type BlockAppearanceView,
} from '../../../core/appearance/blockAppearance'

export function blockSelectionIds(blocks: readonly Block[]): string[] {
  return blocks.map((block) => block.id)
}