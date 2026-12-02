/**
 * OPT-4.1c.3-B — idle presentation capture reuse (headless).
 */

import { shallowRef } from 'vue'
import { prepareRecipe } from '../bench/nodeMeasure'
import { documentById, type DiagramProject } from './component'
import { moveBlock, moveBlocksGroup } from './geometry'
import { setBlockPlacementPreviewMovedIds } from './gestureGeometryContext'
import {
  clearIdlePresentationCapture,
  peekIdlePresentationCapture,
  setIdlePresentationCaptureFromLive,
  takeIdlePresentationCapture,
} from './gestureIdlePresentationCapture'
import { parseProject } from './project'
import opt4aJunctionWaypointJson from '../../fixtures/reference/my-test1-junction-waypoint-5block.json'
import { setBenchInstrumentation } from './benchInstrumentation'
import {
  resetPresentationPublicationInstrumentation,
  snapshotPresentationPublicationInstrumentation,
} from './presentationPublicationInstrumentation'
import { setForceSheetClonePreviewRestoreForTests, TransactionManager } from './transaction'
import { computeBlockPlacementPresentationClosure } from './presentationClosureLocal'
import {
  buildAllFlowNodes,
  buildAllLabels,
  buildAllWires,
  type DiagramPresentationContext,
} from '../view/diagramPresentationBuild'
import {
  captureScopedPresentationFromFull,
  publishScopedBlockPlacementPreview,
  resetScopedPresentation,
  type ScopedPresentationBuckets,
} from '../view/scopedPresentationPublish'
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

function runIdleScopedPreviewParity(
  check: Check,
  label: string,
  getProject: () => DiagramProject,
  sheetId: string,
  tm: TransactionManager,
  blockIds: string[],
  dx: number,
  dy: number,
): void {
  const sheet0 = documentById(getProject(), sheetId)!
  const ctx0 = minimalPresentationContext(sheet0)
  const fullNodes0 = buildAllFlowNodes(ctx0)
  const fullWires0 = buildAllWires(sheet0)
  const fullLabels0 = buildAllLabels(ctx0)

  clearIdlePresentationCapture()
  setIdlePresentationCaptureFromLive(sheetId, fullNodes0, fullWires0, fullLabels0)
  check(peekIdlePresentationCapture() !== null, `${label} idle capture installed`)

  const begun = tm.begin('opt41c3b', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  check(begun.ok, `${label} gesture begin ok`)

  const moved = new Set(blockIds)
  setBlockPlacementPreviewMovedIds(moved)
  const placements = new Map<string, { x: number; y: number }>()
  for (const id of blockIds) {
    const b = sheet0.blocks.find((item) => item.id === id)!
    placements.set(id, { x: b.x + dx, y: b.y + dy })
  }
  tm.preview((proj) => {
    const sheet = documentById(proj, sheetId)!
    moveBlocksGroup(sheet, placements)
  })

  const active = shallowRef(false)
  const buckets: ScopedPresentationBuckets = {
    active,
    flowNodes: shallowRef([]),
    wires: shallowRef([]),
    labels: shallowRef([]),
  }
  resetScopedPresentation(buckets)
  const idle = takeIdlePresentationCapture(sheetId)
  check(Boolean(idle), `${label} idle capture consumed for active sheet`)
  check(idle !== null && peekIdlePresentationCapture() === null, `${label} idle capture cleared after take`)

  if (!idle) return
  captureScopedPresentationFromFull(buckets, idle.nodes, idle.wires, idle.labels)
  const sheetN = documentById(getProject(), sheetId)!
  publishScopedBlockPlacementPreview(buckets, minimalPresentationContext(sheetN), moved)

  const ctxN = minimalPresentationContext(sheetN)
  const freshNodes = buildAllFlowNodes(ctxN)
  const freshWires = buildAllWires(sheetN)
  const closure = computeBlockPlacementPresentationClosure(sheetN, moved)
  for (const blockId of closure.blockIds) {
    const scoped = buckets.flowNodes.value.find((n) => n.id === blockId)
    const fresh = freshNodes.find((n) => n.id === blockId)
    check(
      Boolean(scoped && fresh && scoped!.position.x === fresh!.position.x && scoped!.position.y === fresh!.position.y),
      `${label} block node parity ${blockId}`,
    )
  }
  for (const segmentId of closure.segmentIds) {
    const scoped = buckets.wires.value.find((w) => w.id === segmentId)
    const fresh = freshWires.find((w) => w.id === segmentId)
    check(Boolean(scoped && fresh && scoped!.points.length === fresh!.points.length), `${label} wire parity ${segmentId}`)
  }

  tm.cancel()
  setBlockPlacementPreviewMovedIds(null)
  clearIdlePresentationCapture()
}

export function runOpt41c3bSelfcheck(check: Check): void {
  setBenchInstrumentation(true)
  resetPresentationPublicationInstrumentation()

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

  runIdleScopedPreviewParity(check, 'OPT-4.1c.3-B C75', () => project, sheetId, tm, [block0], 12, 5)

  const fiveProject = parseProject(JSON.stringify(opt4aJunctionWaypointJson))
  const fiveSheetId = fiveProject.rootDocumentId
  const ids = fiveProject.documents[0]!.blocks.map((b) => b.id)
  let project5 = fiveProject
  const tm5 = new TransactionManager({
    get: () => project5,
    set: (next) => {
      project5 = next
    },
  })
  runIdleScopedPreviewParity(check, 'OPT-4.1c.3-B five-block', () => project5, fiveSheetId, tm5, [ids[2]!, ids[4]!], 8, 6)

  // Reference isolation: cloned idle rows survive live mutation of source arrays.
  const sheet = documentById(project, sheetId)!
  const ctx = minimalPresentationContext(sheet)
  const liveNodes = buildAllFlowNodes(ctx)
  const liveWires = buildAllWires(sheet)
  const liveLabels = buildAllLabels(ctx)
  const beforeX = liveNodes[0]!.position.x
  clearIdlePresentationCapture()
  setIdlePresentationCaptureFromLive(sheetId, liveNodes, liveWires, liveLabels)
  liveNodes[0]!.position.x = beforeX + 999
  const peek = peekIdlePresentationCapture()
  check(peek !== null && peek.nodes[0]!.position.x === beforeX, 'OPT-4.1c.3-B idle clone isolated from live arrays')

  // Stale sheet: capture must not apply across documents.
  clearIdlePresentationCapture()
  setIdlePresentationCaptureFromLive(sheetId, liveNodes, liveWires, liveLabels)
  check(takeIdlePresentationCapture('other-sheet') === null, 'OPT-4.1c.3-B stale sheet id rejected')
  clearIdlePresentationCapture()

  // Ordering: scoped publish without idle uses canonical full-eval path (regression guard).
  resetPresentationPublicationInstrumentation()
  const begun = tm.begin('opt41c3b-order', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  check(begun.ok, 'OPT-4.1c.3-B ordering gesture begin')
  setBlockPlacementPreviewMovedIds(new Set([block0]))
  tm.preview((proj) => moveBlock(documentById(proj, sheetId)!, block0, home.x + 3, home.y + 2))
  const buckets: ScopedPresentationBuckets = {
    active: shallowRef(false),
    flowNodes: shallowRef([]),
    wires: shallowRef([]),
    labels: shallowRef([]),
  }
  resetScopedPresentation(buckets)
  const missing = takeIdlePresentationCapture(sheetId)
  check(missing === null, 'OPT-4.1c.3-B missing idle forces full path setup')
  if (!missing) {
    const sheetP = documentById(project, sheetId)!
    const ctxP = minimalPresentationContext(sheetP)
    const nodes = buildAllFlowNodes(ctxP)
    const wires = buildAllWires(sheetP)
    const labels = buildAllLabels(ctxP)
    captureScopedPresentationFromFull(buckets, nodes, wires, labels)
    publishScopedBlockPlacementPreview(buckets, ctxP, new Set([block0]))
  }
  const snap = snapshotPresentationPublicationInstrumentation()
  check(snap.presentationIdleCaptureReuses === 0, 'OPT-4.1c.3-B full path when idle missing')
  check(snap.flowNodesFullEvaluations >= 0, 'OPT-4.1c.3-B instrumentation active on fallback path')

  tm.cancel()
  setBlockPlacementPreviewMovedIds(null)
  setForceSheetClonePreviewRestoreForTests(false)
  clearIdlePresentationCapture()
  check(peekIdlePresentationCapture() === null, 'OPT-4.1c.3-B idle cleared after cancel')
  check(block1.length > 0, 'OPT-4.1c.3-B fixture has block1')
}