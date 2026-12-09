/**
 * UA1e.1e P4 — headless mixed shift+drag duplicate (composition) checks.
 */

import { documentById } from '../../src/core/component'
import { DUPLICATE_OFFSET } from '../../src/core/edit'
import { parseProject } from '../../src/core/project'
import { TransactionManager } from '../../src/core/transaction'
import { normalizeRefs } from '../../src/core/universalSelection'
import { movableUnionTopLeft } from '../../src/core/universalGeometryOperations'
import {
  applyMixedShiftDragDuplicateCommit,
  applyMixedShiftDragDuplicatePreview,
  captureSelectionFragment,
  type MixedShiftDragDuplicatePreviewState,
} from '../../src/core/universalObjectOperations'
import { wiredGeometryDigest } from './ua1e1dConnectivityDigest'
import { buildUa1e1dConnectivityFoundation } from './ua1e1dConnectivityFoundation'

function mixedRefs(f: ReturnType<typeof buildUa1e1dConnectivityFoundation>) {
  return normalizeRefs([
    { kind: 'block', id: f.w1BlockId },
    { kind: 'graphicPath', id: f.graphicPathId },
    { kind: 'stroke', id: f.strokeId },
  ])
}

export function runUa1e1eP4MixedDuplicatePack(issues: string[]): void {
  const foundation = buildUa1e1dConnectivityFoundation()
  const project = parseProject(foundation.json)
  const root = documentById(project, project.rootDocumentId)!
  const refs = mixedRefs(foundation)
  const w1Geom0 = root.blocks.find((b) => b.id === foundation.w1BlockId)!
  const pathGeom0 = root.graphicPaths.find((p) => p.id === foundation.graphicPathId)!
  const fragment = captureSelectionFragment(root, refs)
  if (!fragment) {
    issues.push('P4: captureSelectionFragment failed on mixed foundation')
    return
  }

  const previewState = (): MixedShiftDragDuplicatePreviewState => ({
    fragment,
    pasteIdentity: null,
    duplicateBaseDx: 0,
    duplicateBaseDy: 0,
    createdMovable: [],
    baselines: { blocks: new Map(), paths: new Map(), strokes: new Map() },
  })

  // P4-a4 / P4-a12 — pointer offset only (not keyboard DUPLICATE_OFFSET)
  const sheetA = parseProject(foundation.json)
  const docA = documentById(sheetA, sheetA.rootDocumentId)!
  const stateA = previewState()
  const ptrDx = 37
  const ptrDy = 19
  applyMixedShiftDragDuplicatePreview(docA, stateA, ptrDx, ptrDy)
  const blk = docA.blocks.find((b) => b.id === foundation.w1BlockId)
  const src = root.blocks.find((b) => b.id === foundation.w1BlockId)!
  const copyBlock = docA.blocks.find((b) => b.id !== foundation.w1BlockId && b.name === src.name)
  if (!copyBlock) issues.push('P4-a4: duplicate block missing after pointer-offset paste')
  else if (Math.abs(copyBlock.x - src.x - ptrDx) > 0.01 || Math.abs(copyBlock.y - src.y - ptrDy) > 0.01) {
    issues.push(`P4-a4: copy must sit at pointer delta (not +${DUPLICATE_OFFSET} duplicate offset)`)
  }
  if (Math.abs(copyBlock!.x - src.x - DUPLICATE_OFFSET) < 0.01 && ptrDx !== DUPLICATE_OFFSET) {
    issues.push('P4-a4: must not apply DUPLICATE_OFFSET during shift-drag composition')
  }

  // P4-a11 — stable preview identities across pointer updates
  const id1 = stateA.createdMovable.map((r) => r.id).sort().join(',')
  applyMixedShiftDragDuplicatePreview(docA, stateA, ptrDx + 8, ptrDy + 5)
  const id2 = stateA.createdMovable.map((r) => r.id).sort().join(',')
  applyMixedShiftDragDuplicatePreview(docA, stateA, ptrDx + 20, ptrDy + 3)
  const id3 = stateA.createdMovable.map((r) => r.id).sort().join(',')
  if (id1 !== id2 || id2 !== id3) issues.push('P4-a11: preview object ids must stay stable across pointer updates')

  // P4-a1 / P4-e — originals untouched while copies preview
  const w1After = docA.blocks.find((b) => b.id === foundation.w1BlockId)!
  const pathAfter = docA.graphicPaths.find((p) => p.id === foundation.graphicPathId)!
  if (w1After.x !== w1Geom0.x || w1After.y !== w1Geom0.y) {
    issues.push('P4-a1: original block geometry must remain unchanged during duplicate preview')
  }
  if (pathAfter.x !== pathGeom0.x || pathAfter.y !== pathGeom0.y) {
    issues.push('P4-e: original path geometry must remain unchanged during duplicate preview')
  }

  // P4-a17 — locked source duplicated; new instance unlocked
  const lockedProj = parseProject(foundation.json)
  const lockedDoc = documentById(lockedProj, lockedProj.rootDocumentId)!
  lockedDoc.blocks.find((b) => b.id === foundation.w2BlockId)!.locked = true
  const lockedRefs = normalizeRefs([
    { kind: 'block', id: foundation.w2BlockId },
    { kind: 'graphicPath', id: foundation.graphicPathId },
  ])
  const lockedFrag = captureSelectionFragment(lockedDoc, lockedRefs)
  if (!lockedFrag) issues.push('P4-a17: locked-source fragment capture failed')
  else {
    const lockedState: MixedShiftDragDuplicatePreviewState = {
      fragment: lockedFrag,
      pasteIdentity: null,
      duplicateBaseDx: 0,
      duplicateBaseDy: 0,
      createdMovable: [],
      baselines: { blocks: new Map(), paths: new Map(), strokes: new Map() },
    }
    applyMixedShiftDragDuplicatePreview(lockedDoc, lockedState, 10, 10)
    const lockedCopy = lockedDoc.blocks.find((b) => b.id === lockedState.createdMovable.find((r) => r.kind === 'block')?.id)
    if (!lockedCopy) issues.push('P4-a17: locked source must duplicate')
    else if (lockedCopy.locked === true) issues.push('P4-a17: duplicate instance must be unlocked')
    if (lockedDoc.blocks.find((b) => b.id === foundation.w2BlockId)!.locked !== true) {
      issues.push('P4-a17: locked original must stay locked')
    }
  }

  // P4-a15 / D7 — single undo removes copies
  const mgr = TransactionManager.holding(parseProject(foundation.json))
  const sheetId = mgr.project.rootDocumentId
  const begin = mgr.begin('Duplicate selection', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  if (!begin.ok) issues.push('P4-a15: gesture begin failed')
  else {
    const tmDoc = documentById(mgr.project, sheetId)!
    const tmState = previewState()
    const count0 = tmDoc.blocks.length + tmDoc.graphicPaths.length + tmDoc.strokes.length
    const geo0 = wiredGeometryDigest(tmDoc)
    mgr.preview((proj) => {
      applyMixedShiftDragDuplicatePreview(documentById(proj, sheetId)!, tmState, 30, 12)
    })
    mgr.preview((proj) => {
      applyMixedShiftDragDuplicatePreview(documentById(proj, sheetId)!, tmState, 42, 18)
    })
    const commitOk = mgr.commit()
    const live = documentById(mgr.project, sheetId)!
    const count1 = live.blocks.length + live.graphicPaths.length + live.strokes.length
    if (!commitOk || count1 <= count0) issues.push('P4-a15: commit must add instances')
    const undo = mgr.undo()
    if (!undo.ok) issues.push('P4-a15: undo failed')
    else {
      const afterUndo = documentById(mgr.project, sheetId)!
      const count2 = afterUndo.blocks.length + afterUndo.graphicPaths.length + afterUndo.strokes.length
      if (count2 !== count0) issues.push('P4-a15: undo must remove all duplicate instances')
      if (wiredGeometryDigest(afterUndo) !== geo0) issues.push('P4-a15: undo must restore wired geometry')
    }
    const redo = mgr.redo()
    if (!redo.ok) issues.push('P4-a15: redo failed')
  }

  // Commit path uses baselines + snap translation without re-duplicating identities
  const commitProj = parseProject(foundation.json)
  const commitDoc = documentById(commitProj, commitProj.rootDocumentId)!
  const commitState = previewState()
  const thresholdDx = 11
  const thresholdDy = 8
  const finalDx = 120
  const finalDy = 74
  applyMixedShiftDragDuplicatePreview(commitDoc, commitState, thresholdDx, thresholdDy)
  applyMixedShiftDragDuplicatePreview(commitDoc, commitState, finalDx, finalDy)
  const stableId = commitState.createdMovable.map((r) => r.id).join(',')
  const anchor = movableUnionTopLeft(commitDoc, commitState.createdMovable)
  if (!anchor) issues.push('P4: commit anchor missing')
  else applyMixedShiftDragDuplicateCommit(commitDoc, commitState, finalDx, finalDy, anchor, false, 20)
  const afterId = commitState.createdMovable.map((r) => r.id).join(',')
  if (stableId !== afterId) issues.push('P4-a11: commit apply must keep stable identities')
}