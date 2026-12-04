/**
 * OPT-4.1b — scoped presentation publication (headless differential).
 */

import { prepareRecipe } from '../bench/nodeMeasure'
import { documentById } from './component'
import { moveBlock } from './geometry'
import { getBlockPlacementPreviewMovedIds, setBlockPlacementPreviewMovedIds } from './gestureGeometryContext'
import { parseProject } from './project'
import { setBenchInstrumentation } from './benchInstrumentation'
import { setForceSheetClonePreviewRestoreForTests, TransactionManager } from './transaction'
import {
  resetPresentationPublicationInstrumentation,
  snapshotPresentationPublicationInstrumentation,
} from './presentationPublicationInstrumentation'
import { computeBlockPlacementPresentationClosure } from './presentationClosureLocal'
import {
  buildAllFlowNodes,
  buildAllLabels,
  buildAllWires,
  buildFlowNodeForBlock,
  buildLabelForId,
  buildWireForSegment,
  cloneFlowNodes,
  cloneLabelList,
  cloneWireList,
  patchFlowNodeInPlace,
  patchLabelInPlace,
  patchWireInPlace,
  type DiagramPresentationContext,
} from '../view/diagramPresentationBuild'
import { buildNetArrowAnalyses } from './wireArrowheads'
import type { EditorTool } from '../view/interactionPolicy'

type Check = (ok: boolean, message: string) => void

function minimalPresentationContext(doc: import('./document').DiagramDocument): DiagramPresentationContext {
  const emptyMap = new Map()
  return {
    doc,
    project: null,
    selected: new Set<string>(),
    tool: 'select' as EditorTool,
    resizing: false,
    uniformAspectResizeAnchorId: null,
    formalGroupSelectionId: null,
    portDragActive: false,
    mathByBlock: emptyMap,
    formattedByBlock: emptyMap,
    plainByBlock: emptyMap,
    mathByLabel: emptyMap,
    formattedByLabel: emptyMap,
    plainByLabel: emptyMap,
    selectedPort: null,
    visiblePortMarksForBlock: () => undefined,
  }
}

function beginBlockDrag(tm: TransactionManager, sheetId: string): void {
  const begun = tm.begin('block-drag', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  if (!begun.ok) throw new Error(begun.message)
}

export function runOpt41bSelfcheck(check: Check): void {
  setBenchInstrumentation(true)
  const prepared = prepareRecipe({ topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' })
  const sheetId = parseProject(prepared.projectSerialized).rootDocumentId
  const block0 = prepared.recipeContext.block0Id
  const block1 = parseProject(prepared.projectSerialized).documents[0]!.blocks[1]!.id
  const home = prepared.recipeContext.block0Home

  let project = parseProject(prepared.projectSerialized)
  const tm = new TransactionManager({
    get: () => project,
    set: (next) => {
      project = next
    },
  })
  beginBlockDrag(tm, sheetId)
  const sheet0 = documentById(project, sheetId)!
  const closure0 = computeBlockPlacementPresentationClosure(sheet0, new Set([block0]))
  check(closure0.blockIds.length === 1, 'OPT-4.1b presentation closure blocks=1')
  check(closure0.segmentIds.length >= 1, 'OPT-4.1b presentation closure has segments')

  const ctx = minimalPresentationContext(sheet0)
  const fullNodes = buildAllFlowNodes(ctx)
  const fullWires = buildAllWires(sheet0)
  const fullLabels = buildAllLabels(ctx)
  const unaffectedNode = fullNodes.find((n) => n.id === block1)
  const unaffectedWire = fullWires.find((w) => !closure0.segmentIds.includes(w.id))
  check(Boolean(unaffectedNode && unaffectedWire), 'OPT-4.1b fixture has unaffected presentation samples')

  const scopedNodes = cloneFlowNodes(fullNodes)
  const scopedWires = cloneWireList(fullWires)
  const scopedLabels = cloneLabelList(fullLabels)
  const nodeBefore = scopedNodes.find((n) => n.id === block1)
  const wireBefore = unaffectedWire ? scopedWires.find((w) => w.id === unaffectedWire.id) : undefined

  resetPresentationPublicationInstrumentation()
  setBlockPlacementPreviewMovedIds(new Set([block0]))
  tm.preview((proj) => moveBlock(documentById(proj, sheetId)!, block0, home.x + 12, home.y + 5))
  const sheetN = documentById(project, sheetId)!
  const ctxN = minimalPresentationContext(sheetN)
  const closure = computeBlockPlacementPresentationClosure(sheetN, new Set([block0]))
  const analyses = buildNetArrowAnalyses(sheetN)

  for (const blockId of closure.blockIds) {
    const next = buildFlowNodeForBlock(ctxN, blockId)
    const existing = scopedNodes.find((n) => n.id === blockId)
    if (next && existing) patchFlowNodeInPlace(existing, next)
  }
  for (const segmentId of closure.segmentIds) {
    const next = buildWireForSegment(sheetN, segmentId, analyses)
    const existing = scopedWires.find((w) => w.id === segmentId)
    if (next && existing) patchWireInPlace(existing, next)
  }
  for (const labelId of closure.labelIds) {
    const next = buildLabelForId(ctxN, labelId)
    const existing = scopedLabels.find((l) => l.id === labelId)
    if (next && existing) patchLabelInPlace(existing, next)
  }

  const freshNodes = buildAllFlowNodes(ctxN)
  const freshWires = buildAllWires(sheetN)
  for (const blockId of closure.blockIds) {
    const a = scopedNodes.find((n) => n.id === blockId)
    const b = freshNodes.find((n) => n.id === blockId)
    check(Boolean(a && b && a.position.x === b!.position.x && a.position.y === b!.position.y), 'OPT-4.1b moved block node matches full build')
  }
  for (const segmentId of closure.segmentIds) {
    const a = scopedWires.find((w) => w.id === segmentId)
    const b = freshWires.find((w) => w.id === segmentId)
    check(Boolean(a && b && a.points.length === b!.points.length), 'OPT-4.1b moved wire matches full build')
  }

  const nodeAfter = scopedNodes.find((n) => n.id === block1)
  const wireAfter = wireBefore ? scopedWires.find((w) => w.id === wireBefore.id) : undefined
  check(nodeBefore === nodeAfter, 'OPT-4.1b unaffected flow node object stable')
  check(wireBefore === wireAfter, 'OPT-4.1b unaffected wire object stable')

  check(getBlockPlacementPreviewMovedIds()?.has(block0) === true, 'OPT-4.1b moved id context active in preview')
  tm.cancel()
  setBlockPlacementPreviewMovedIds(null)
  setForceSheetClonePreviewRestoreForTests(false)
}