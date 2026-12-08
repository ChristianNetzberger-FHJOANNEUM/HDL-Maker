/**
 * UA1e.1e P3 — headless connectivity hardening mapped to P3-c1…P3-c10.
 */

import { documentById } from '../../src/core/component'
import { labelPlacement } from '../../src/core/geometry'
import { moveJunction } from '../../src/core/nets'
import { parseProject } from '../../src/core/project'
import { TransactionManager } from '../../src/core/transaction'
import { normalizeRefs } from '../../src/core/universalSelection'
import {
  NUDGE_STEP_WORLD,
  applyMixedMoveFromBaselines,
  captureMixedMoveBaselines,
  effectivePointerMoveDelta,
  movableUnionTopLeft,
  planMixedNudge,
} from '../../src/core/universalGeometryOperations'
import { setBlockPlacementPreviewMovedIds } from '../../src/core/gestureGeometryContext'
import { buildUa1e1dConnectivityFoundation } from './ua1e1dConnectivityFoundation'
import {
  connectivityTopologyDigest,
  freeEndpointCoordsDigest,
  junctionCoordsDigest,
  segmentPointsDigest,
  structuralConnectivityDigest,
  wireLabelAnchorDigest,
  wiredGeometryDigest,
} from './ua1e1dConnectivityDigest'

function permissionUnlocked(
  doc: import('../../src/core/document').DiagramDocument,
  ref: import('../../src/core/universalSelection').ObjectRef,
): boolean {
  if (ref.kind === 'block') return !doc.blocks.find((b) => b.id === ref.id)?.locked
  if (ref.kind === 'graphicPath') return !doc.graphicPaths.find((p) => p.id === ref.id)?.locked
  return !doc.strokes.find((s) => s.id === ref.id)?.locked
}

function mixedRefs(f: ReturnType<typeof buildUa1e1dConnectivityFoundation>) {
  return normalizeRefs([
    { kind: 'block', id: f.w1BlockId },
    { kind: 'graphicPath', id: f.graphicPathId },
    { kind: 'stroke', id: f.strokeId },
  ])
}

function dualBlockRefs(f: ReturnType<typeof buildUa1e1dConnectivityFoundation>) {
  return normalizeRefs([
    { kind: 'block', id: f.w1BlockId },
    { kind: 'block', id: f.w2BlockId },
    { kind: 'graphicPath', id: f.graphicPathId },
    { kind: 'stroke', id: f.strokeId },
  ])
}

function graphicOnlyRefs(f: ReturnType<typeof buildUa1e1dConnectivityFoundation>) {
  return normalizeRefs([
    { kind: 'graphicPath', id: f.graphicPathId },
    { kind: 'stroke', id: f.strokeId },
  ])
}

function rigidSegmentDelta(
  beforeJson: string,
  afterPts: Array<{ x: number; y: number }>,
  dx: number,
  dy: number,
): boolean {
  const before = JSON.parse(beforeJson) as Array<{ x: number; y: number }>
  if (before.length !== afterPts.length) return false
  for (let i = 0; i < before.length; i += 1) {
    const b = before[i]!
    const a = afterPts[i]!
    if (Math.abs(a.x - b.x - dx) > 0.05 || Math.abs(a.y - b.y - dy) > 0.05) return false
  }
  return true
}

export function runUa1e1eP3ConnectivityPack(issues: string[]): void {
  const foundation = buildUa1e1dConnectivityFoundation()
  const project = parseProject(foundation.json)
  const root = documentById(project, project.rootDocumentId)!
  const refs = mixedRefs(foundation)
  const dualRefs = dualBlockRefs(foundation)
  const topo0 = connectivityTopologyDigest(root)
  const geo0 = wiredGeometryDigest(root)
  const labelAnchor0 = wireLabelAnchorDigest(root)

  const dogleg0 = segmentPointsDigest(root, foundation.doglegSegmentId)
  if (!dogleg0.includes('[') || JSON.parse(dogleg0).length < 4) {
    issues.push('P3-fixture: dogleg segment must have ≥4 vertices')
  }

  // P3-c1 / P3-c2 — topology + wired geometry on mixed nudge/move
  const nudgePlan = planMixedNudge(root, refs, NUDGE_STEP_WORLD, 0, false, 20)
  if (nudgePlan.kind === 'mutate') {
    const clone = parseProject(foundation.json)
    const sheet = documentById(clone, clone.rootDocumentId)!
    nudgePlan.apply(sheet)
    if (connectivityTopologyDigest(sheet) !== topo0) issues.push('P3-c1: topology drift after mixed nudge')
    const geoNudge = wiredGeometryDigest(sheet)
    if (geoNudge === geo0) issues.push('P3-c2: wired geometry must change after nudge')
    if (wireLabelAnchorDigest(sheet) !== labelAnchor0) issues.push('P3-c9: label anchor offsets must be stable on nudge')
    const label = root.labels[0]
    if (label) {
      const at0 = labelPlacement(root, label.id)
      const at1 = labelPlacement(sheet, label.id)
      if (at0 && at1 && at0.x === at1.x && at0.y === at1.y) {
        issues.push('P3-c9: label placement must follow rigid mixed nudge')
      }
    }
  } else issues.push('P3-c1: mixed nudge plan failed')

  const movable = refs.filter((r) => permissionUnlocked(root, r))
  const moved = parseProject(foundation.json)
  const sheetMoved = documentById(moved, moved.rootDocumentId)!
  const moveDx = 33
  const moveDy = 17
  applyMixedMoveFromBaselines(
    sheetMoved,
    movable,
    captureMixedMoveBaselines(root, movable),
    moveDx,
    moveDy,
  )
  if (connectivityTopologyDigest(sheetMoved) !== topo0) issues.push('P3-c1: topology drift after mixed pointer move')
  if (wiredGeometryDigest(sheetMoved) === geo0) issues.push('P3-c2: wired geometry must change after pointer move')

  // P3-c5 / P3-c6 — fan-out + free end need both wired blocks in the moving set
  const wiredMoveProj = parseProject(foundation.json)
  const sheetWired = documentById(wiredMoveProj, wiredMoveProj.rootDocumentId)!
  const wiredMov = dualRefs.filter((r) => permissionUnlocked(sheetWired, r))
  const wiredDx = 25
  const wiredDy = 11
  const free0 = freeEndpointCoordsDigest(sheetWired)
  const jnc0 = junctionCoordsDigest(sheetWired)
  applyMixedMoveFromBaselines(
    sheetWired,
    wiredMov,
    captureMixedMoveBaselines(sheetWired, wiredMov),
    wiredDx,
    wiredDy,
  )
  if (sheetWired.junctions.length < 1) issues.push('P3-c5: junction missing after move')
  if (sheetWired.labels.length < 1) issues.push('P3-c5: wire labels missing')
  const fanSegs = sheetWired.segments.filter((s) =>
    sheetWired.nets.some((n) => n.name === 'bus' && n.id === s.netId),
  )
  if (fanSegs.length < 3) issues.push('P3-c5: bus fan-out must retain ≥3 segments')
  if (connectivityTopologyDigest(sheetWired) !== topo0) issues.push('P3-c5: fan-out topology drift')
  const free1 = freeEndpointCoordsDigest(sheetWired)
  if (free0 === free1) issues.push('P3-c6: free endpoint coords must change after dual mixed move')
  if (junctionCoordsDigest(sheetWired) === jnc0) issues.push('P3-c6: junction must move with dual wired mixed move')
  const segDog = sheetWired.segments.find((s) => s.id === foundation.doglegSegmentId)!
  if (!rigidSegmentDelta(dogleg0, segDog.points, wiredDx, wiredDy)) {
    issues.push('P3-readiness: dogleg segment must rigid-translate with dual wired mixed move')
  }

  // P3-c7 — dual-block single group translate (indirect moveBlocksGroup reuse)
  const dualProj = parseProject(foundation.json)
  const sheetDual = documentById(dualProj, dualProj.rootDocumentId)!
  const movDual = dualRefs.filter((r) => permissionUnlocked(sheetDual, r))
  const w1x0 = sheetDual.blocks.find((b) => b.id === foundation.w1BlockId)!.x
  const w2x0 = sheetDual.blocks.find((b) => b.id === foundation.w2BlockId)!.x
  const ddx = 22
  const ddy = 8
  applyMixedMoveFromBaselines(sheetDual, movDual, captureMixedMoveBaselines(sheetDual, movDual), ddx, ddy)
  const w1dx = sheetDual.blocks.find((b) => b.id === foundation.w1BlockId)!.x - w1x0
  const w2dx = sheetDual.blocks.find((b) => b.id === foundation.w2BlockId)!.x - w2x0
  if (Math.abs(w1dx - ddx) > 0.01 || Math.abs(w2dx - ddx) > 0.01) {
    issues.push('P3-c7: dual wired blocks must share one rigid Δ per apply')
  }

  const gfxProj = parseProject(foundation.json)
  const sheetGfx = documentById(gfxProj, gfxProj.rootDocumentId)!
  const geoGfx0 = wiredGeometryDigest(sheetGfx)
  applyMixedMoveFromBaselines(
    sheetGfx,
    graphicOnlyRefs(foundation),
    captureMixedMoveBaselines(sheetGfx, graphicOnlyRefs(foundation)),
    15,
    10,
  )
  if (wiredGeometryDigest(sheetGfx) !== geoGfx0) issues.push('P3-c7: graphic-only move must not refresh wired geometry')

  // P3-c8 — locked block in partial selection
  const lockedProj = parseProject(foundation.json)
  const sheetLocked = documentById(lockedProj, lockedProj.rootDocumentId)!
  sheetLocked.blocks.find((b) => b.id === foundation.w2BlockId)!.locked = true
  const movLocked = dualRefs.filter((r) => permissionUnlocked(sheetLocked, r))
  const w2xLocked0 = sheetLocked.blocks.find((b) => b.id === foundation.w2BlockId)!.x
  applyMixedMoveFromBaselines(sheetLocked, movLocked, captureMixedMoveBaselines(sheetLocked, movLocked), 12, 0)
  if (Math.abs(sheetLocked.blocks.find((b) => b.id === foundation.w2BlockId)!.x - w2xLocked0) > 0.01) {
    issues.push('P3-c8: locked W2 must not move')
  }

  // P3-c3 — cancel restores wires + artwork (snap off + snap on preview)
  const mgr = TransactionManager.holding(parseProject(foundation.json))
  const sheetId = mgr.project.rootDocumentId
  const begin = mgr.begin('Move selection', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  if (!begin.ok) issues.push('P3-c3: gesture begin failed')
  else {
    const sheet = documentById(mgr.project, sheetId)!
    const mov = refs.filter((r) => permissionUnlocked(sheet, r))
    const geoStart = wiredGeometryDigest(sheet)
    const structStart = structuralConnectivityDigest(sheet)
    const pathsStart = JSON.stringify(sheet.graphicPaths.map((p) => ({ x: p.x, y: p.y })))
    setBlockPlacementPreviewMovedIds(new Set([foundation.w1BlockId]))
    const preview = mgr.preview((proj) => {
      const draft = documentById(proj, sheetId)!
      applyMixedMoveFromBaselines(draft, mov, captureMixedMoveBaselines(sheet, mov), 41, 19)
    })
    if (!preview.ok) issues.push('P3-c3: preview failed')
    if (wiredGeometryDigest(documentById(mgr.project, sheetId)!) === geoStart) {
      issues.push('P3-c3: preview must change wired geometry')
    }
    mgr.cancel()
    const afterCancel = documentById(mgr.project, sheetId)!
    if (wiredGeometryDigest(afterCancel) !== geoStart) issues.push('P3-c3: cancel must restore wired geometry')
    if (structuralConnectivityDigest(afterCancel) !== structStart) issues.push('P3-c3: cancel must restore connectivity')
    if (JSON.stringify(afterCancel.graphicPaths.map((p) => ({ x: p.x, y: p.y }))) !== pathsStart) {
      issues.push('P3-c3: cancel must restore mixed artwork positions')
    }
  }

  const mgrSnap = TransactionManager.holding(parseProject(foundation.json))
  const snapSheetId = mgrSnap.project.rootDocumentId
  const snapBegin = mgrSnap.begin('Move selection', { activeDocumentId: snapSheetId, previewRestore: 'sheet-local' })
  if (!snapBegin.ok) issues.push('P3-c3: snap-off-grid gesture begin failed')
  else {
    const sheet = documentById(mgrSnap.project, snapSheetId)!
    const mov = refs.filter((r) => permissionUnlocked(sheet, r))
    const anchor = movableUnionTopLeft(sheet, mov)
    if (!anchor) issues.push('P3-c3: snap anchor missing')
    else {
      const geoSnapStart = wiredGeometryDigest(sheet)
      const rawDx = 7
      const rawDy = 9
      void effectivePointerMoveDelta(anchor, rawDx, rawDy, true, 20)
      const snapPreview = mgrSnap.preview((proj) => {
        const draft = documentById(proj, snapSheetId)!
        applyMixedMoveFromBaselines(draft, mov, captureMixedMoveBaselines(sheet, mov), rawDx, rawDy)
      })
      if (!snapPreview.ok) issues.push('P3-c3: snap preview failed')
      mgrSnap.cancel()
      if (wiredGeometryDigest(documentById(mgrSnap.project, snapSheetId)!) !== geoSnapStart) {
        issues.push('P3-c3: snap off-grid cancel must restore wired geometry')
      }
    }
  }

  // P3-c4 — undo/redo (+ partial locked selection)
  const mgrHist = TransactionManager.holding(parseProject(foundation.json))
  const histSheet = documentById(mgrHist.project, mgrHist.project.rootDocumentId)!
  const histPlan = planMixedNudge(histSheet, dualRefs, NUDGE_STEP_WORLD, 0, false, 20)
  if (histPlan.kind !== 'mutate') issues.push('P3-c4: dual nudge plan failed')
  else {
    const geoHist0 = wiredGeometryDigest(histSheet)
    const topoHist0 = connectivityTopologyDigest(histSheet)
    const tx = mgrHist.transact(histPlan.label, (proj) => {
      histPlan.apply(documentById(proj, proj.rootDocumentId)!)
      return proj
    })
    if (!tx.ok) issues.push('P3-c4: transact failed')
    const geoHist1 = wiredGeometryDigest(documentById(mgrHist.project, mgrHist.project.rootDocumentId)!)
    const undo = mgrHist.undo()
    if (!undo.ok) issues.push('P3-c4: undo failed')
    else if (wiredGeometryDigest(documentById(mgrHist.project, mgrHist.project.rootDocumentId)!) !== geoHist0) {
      issues.push('P3-c4: undo must restore wired geometry')
    }
    if (connectivityTopologyDigest(documentById(mgrHist.project, mgrHist.project.rootDocumentId)!) !== topoHist0) {
      issues.push('P3-c4: undo must preserve topology')
    }
    const redo = mgrHist.redo()
    if (!redo.ok) issues.push('P3-c4: redo failed')
    else if (wiredGeometryDigest(documentById(mgrHist.project, mgrHist.project.rootDocumentId)!) !== geoHist1) {
      issues.push('P3-c4: redo must restore committed geometry')
    }
  }

  const mgrPartial = TransactionManager.holding(parseProject(foundation.json))
  const partialSheet = documentById(mgrPartial.project, mgrPartial.project.rootDocumentId)!
  partialSheet.blocks.find((b) => b.id === foundation.w2BlockId)!.locked = true
  const partialPlan = planMixedNudge(partialSheet, dualRefs, NUDGE_STEP_WORLD, 0, false, 20)
  if (partialPlan.kind !== 'mutate') issues.push('P3-c4: partial-locked nudge plan failed')
  else {
    const geoP0 = wiredGeometryDigest(partialSheet)
    mgrPartial.transact(partialPlan.label, (proj) => {
      partialPlan.apply(documentById(proj, proj.rootDocumentId)!)
      return proj
    })
    const geoP1 = wiredGeometryDigest(documentById(mgrPartial.project, mgrPartial.project.rootDocumentId)!)
    mgrPartial.undo()
    if (wiredGeometryDigest(documentById(mgrPartial.project, mgrPartial.project.rootDocumentId)!) !== geoP0) {
      issues.push('P3-c4: undo after partial-locked mixed nudge must restore geometry')
    }
    mgrPartial.redo()
    if (wiredGeometryDigest(documentById(mgrPartial.project, mgrPartial.project.rootDocumentId)!) !== geoP1) {
      issues.push('P3-c4: redo after partial-locked mixed nudge must restore geometry')
    }
  }

  // Readiness §2 — junction drag after mixed move
  const jProj = parseProject(foundation.json)
  const jSheet = documentById(jProj, jProj.rootDocumentId)!
  const jMov = dualRefs.filter((r) => permissionUnlocked(jSheet, r))
  applyMixedMoveFromBaselines(jSheet, jMov, captureMixedMoveBaselines(jSheet, jMov), 18, 6)
  const topoJ = connectivityTopologyDigest(jSheet)
  const jnc = jSheet.junctions.find((j) => j.id === foundation.junctionId)!
  const jBefore = junctionCoordsDigest(jSheet)
  moveJunction(jSheet, foundation.junctionId, jnc.x + 12, jnc.y + 4)
  if (connectivityTopologyDigest(jSheet) !== topoJ) {
    issues.push('P3-readiness: junction drag after mixed move must preserve topology')
  }
  if (junctionCoordsDigest(jSheet) === jBefore) issues.push('P3-readiness: junction drag must change junction coords')

  // P3-c10 documented — multi-sheet cancel covered by P2 hierarchy path; no new test here
}