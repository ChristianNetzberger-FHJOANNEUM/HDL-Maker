/**
 * OPT-4.1c.3-A — semantic net arrow reuse vs fresh analysis (headless).
 */

import { prepareRecipe } from '../bench/nodeMeasure'
import { documentById } from './component'
import { moveBlock, moveBlocksGroup } from './geometry'
import { clearGestureGeometryContext, setBlockPlacementPreviewMovedIds } from './gestureGeometryContext'
import {
  freshNetArrowAnalysesForComparison,
  netArrowAnalysesEquivalent,
  netArrowAnalysesForOrdinaryBlockPlacementPreview,
  resetSemanticNetArrowInstrumentation,
  snapshotSemanticNetArrowInstrumentation,
  semanticNetArrowFingerprint,
} from './gestureSemanticNetArrow'
import { parseProject } from './project'
import { setBenchInstrumentation } from './benchInstrumentation'
import { setForceSheetClonePreviewRestoreForTests, TransactionManager } from './transaction'
import { buildWireForSegment, type DiagramPresentationContext } from '../view/diagramPresentationBuild'
import {
  captureScopedPresentationFromFull,
  publishScopedBlockPlacementPreview,
  resetScopedPresentation,
  type ScopedPresentationBuckets,
} from '../view/scopedPresentationPublish'
import { buildAllFlowNodes, buildAllLabels, buildAllWires } from '../view/diagramPresentationBuild'
import { shallowRef } from 'vue'
import { resetNetArrowAnalysisInstrumentation, snapshotNetArrowAnalysisInstrumentation } from './wireArrowheads'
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

function previewMove(tm: TransactionManager, sheetId: string, blockId: string, x: number, y: number): void {
  setBlockPlacementPreviewMovedIds(new Set([blockId]))
  tm.preview((proj) => {
    const sheet = documentById(proj, sheetId)
    if (sheet) moveBlock(sheet, blockId, x, y)
  })
}

export function runOpt41c3aSelfcheck(check: Check): void {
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
  setForceSheetClonePreviewRestoreForTests(true)
  resetNetArrowAnalysisInstrumentation()
  resetSemanticNetArrowInstrumentation()

  const begun = tm.begin('block-drag', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  check(begun.ok, 'OPT-4.1c.3-A begin gesture')
  resetNetArrowAnalysisInstrumentation()
  resetSemanticNetArrowInstrumentation()

  const displacements = [
    { dx: 7, dy: 4 },
    { dx: 14, dy: 8 },
    { dx: -7, dy: -4 },
    { dx: 0, dy: 0 },
    { dx: 21, dy: 12 },
  ]

  for (const { dx, dy } of displacements) {
    previewMove(tm, sheetId, block0, home.x + dx, home.y + dy)
    const sheet = documentById(project, sheetId)!
    const reused = netArrowAnalysesForOrdinaryBlockPlacementPreview(sheet, { ordinaryBlockPlacementPreview: true })
    check(reused.size > 0, `OPT-4.1c.3-A analyses non-empty dx=${dx} dy=${dy}`)
  }

  const snapArrow = snapshotNetArrowAnalysisInstrumentation()
  const snapSemantic = snapshotSemanticNetArrowInstrumentation()
  check(snapArrow.buildNetArrowAnalysesCalls === 0, 'OPT-4.1c.3-A zero steady full-sheet builds')
  check(snapSemantic.reuseCalls === displacements.length, 'OPT-4.1c.3-A steady reuse count')

  const sheetFinal = documentById(project, sheetId)!
  const reusedFinal = netArrowAnalysesForOrdinaryBlockPlacementPreview(sheetFinal, { ordinaryBlockPlacementPreview: true })
  const freshFinal = freshNetArrowAnalysesForComparison(sheetFinal)
  check(netArrowAnalysesEquivalent(reusedFinal, freshFinal), 'OPT-4.1c.3-A oracle parity after translations')
  const wire = buildWireForSegment(sheetFinal, sheetFinal.segments[0]!.id, reusedFinal)
  const wireFresh = buildWireForSegment(sheetFinal, sheetFinal.segments[0]!.id, freshFinal)
  check(
    wire?.markerStart === wireFresh?.markerStart && wire?.markerEnd === wireFresh?.markerEnd,
    'OPT-4.1c.3-A marker parity sample segment',
  )

  previewMove(tm, sheetId, block1, home.x + 30, home.y)
  const sheetMulti = documentById(project, sheetId)!
  setBlockPlacementPreviewMovedIds(new Set([block0, block1]))
  tm.preview((proj) => {
    const sheet = documentById(proj, sheetId)
    if (sheet) {
      moveBlocksGroup(sheet, new Map([
        [block0, { x: home.x + 40, y: home.y + 10 }],
        [block1, { x: home.x + 30, y: home.y + 5 }],
      ]))
    }
  })
  const reusedMulti = netArrowAnalysesForOrdinaryBlockPlacementPreview(sheetMulti, { ordinaryBlockPlacementPreview: true })
  const freshMulti = freshNetArrowAnalysesForComparison(sheetMulti)
  check(netArrowAnalysesEquivalent(reusedMulti, freshMulti), 'OPT-4.1c.3-A partial group parity')

  const smokeSheet = documentById(project, sheetId)!
  const smokeCtx = minimalPresentationContext(smokeSheet)
  const buckets: ScopedPresentationBuckets = {
    active: shallowRef(false),
    flowNodes: shallowRef([]),
    wires: shallowRef([]),
    labels: shallowRef([]),
  }
  const fullNodes = buildAllFlowNodes(smokeCtx)
  const fullWires = buildAllWires(smokeCtx.doc)
  const fullLabels = buildAllLabels(smokeCtx)
  captureScopedPresentationFromFull(buckets, fullNodes, fullWires, fullLabels)
  setBlockPlacementPreviewMovedIds(new Set([block0]))
  try {
    publishScopedBlockPlacementPreview(buckets, smokeCtx, new Set([block0]))
    check(true, 'OPT-4.1c.3-A scopedPresentationPublish smoke (no ReferenceError)')
  } catch (error) {
    check(false, `OPT-4.1c.3-A scopedPresentationPublish smoke: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    resetScopedPresentation(buckets)
  }

  tm.cancel()
  clearGestureGeometryContext()
  const fpBefore = semanticNetArrowFingerprint(documentById(project, sheetId)!)
  check(fpBefore.length > 0, 'OPT-4.1c.3-A fingerprint after cancel')
  check(snapshotSemanticNetArrowInstrumentation().invalidationCalls === 0, 'OPT-4.1c.3-A no invalidations during translation')

  setForceSheetClonePreviewRestoreForTests(false)
  setBenchInstrumentation(false)
}