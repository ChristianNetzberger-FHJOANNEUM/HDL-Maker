import { BLOCK_TEMPLATES, emptyDocument, placeTemplate } from '../core/edit'
import {
  applyBlockFillColour,
  applyBlockFillOpacity,
  applyBlockStrokeWidth,
  buildBlockAppearanceView,
} from '../core/appearance/blockAppearance'
import { resetBenchInstrumentation, setBenchInstrumentation, snapshotBenchInstrumentation } from '../core/benchInstrumentation'

export function ua1c3b6BlockAppearanceSelfcheck(check: (ok: boolean, message: string) => void): void {
  const doc = emptyDocument()
  const a = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const b = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  const c = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  setBenchInstrumentation(true)
  resetBenchInstrumentation()
  applyBlockFillColour(doc, [a, b, c], '#ffeedd')
  const afterFill = snapshotBenchInstrumentation()
  check(afterFill.refreshAllCalls === 1, 'batch fill colour: one refreshAll for N=3')
  resetBenchInstrumentation()
  applyBlockFillOpacity(doc, [a, b, c], 0.42)
  const afterOp = snapshotBenchInstrumentation()
  check(afterOp.refreshAllCalls === 0, 'batch fill opacity: zero refreshAll')
  resetBenchInstrumentation()
  applyBlockStrokeWidth(doc, [a, b], 2.5)
  const afterWidth = snapshotBenchInstrumentation()
  check(afterWidth.refreshAllCalls === 0, 'batch stroke width: zero refreshAll')
  setBenchInstrumentation(false)
  resetBenchInstrumentation()
  const viewMixed = buildBlockAppearanceView([
    doc.blocks.find((x) => x.id === a)!,
    doc.blocks.find((x) => x.id === b)!,
  ])
  check(viewMixed.fillColour.kind === 'uniform', 'batch fill yields uniform view')
}