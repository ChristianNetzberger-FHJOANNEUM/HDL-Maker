import { BLOCK_TEMPLATES, emptyDocument, placeTemplate, setBlockStyle } from '../core/edit'
import {
  applyBlockFillColour,
  applyBlockStrokeWidth,
  buildBlockAppearanceView,
} from '../core/appearance/blockAppearance'

export function ua1c3b5BlockAppearanceSelfcheck(check: (ok: boolean, message: string) => void): void {
  const doc = emptyDocument()
  const a = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const b = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  setBlockStyle(doc, a, { fill: '#cfe8ff', strokeWidth: 2 })
  const viewOne = buildBlockAppearanceView([doc.blocks.find((x) => x.id === a)!])
  check(viewOne.fillColour.kind === 'uniform' && viewOne.fillColour.value === '#cfe8ff', 'view: fill uniform')
  check(viewOne.strokeWidth.kind === 'uniform' && viewOne.strokeWidth.value === 2, 'view: stroke width')
  const viewMixed = buildBlockAppearanceView([
    doc.blocks.find((x) => x.id === a)!,
    doc.blocks.find((x) => x.id === b)!,
  ])
  check(viewMixed.fillColour.kind === 'mixed', 'view: mixed fill when blocks differ')
  applyBlockFillColour(doc, [a, b], '#ff0000')
  check(doc.blocks.find((x) => x.id === a)?.style?.fill === '#ff0000', 'batch fill apply A')
  check(doc.blocks.find((x) => x.id === b)?.style?.fill === '#ff0000', 'batch fill apply B')
  applyBlockStrokeWidth(doc, [b], 3)
  check(doc.blocks.find((x) => x.id === b)?.style?.strokeWidth === 3, 'batch stroke width')
}