/**
 * UA1e.1e Gate 33 — universal geometry coordinator (P1 nudge + P2 mixed move node probes).
 */

import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../src/core/component'
import { parseProject } from '../src/core/project'
import { TransactionManager } from '../src/core/transaction'
import { selectionSupportsOperation } from '../src/core/selectionCapabilities'
import { normalizeRefs } from '../src/core/universalSelection'
import {
  NUDGE_STEP_WORLD,
  applyMixedMoveFromBaselines,
  captureMixedMoveBaselines,
  effectiveNudgeDelta,
  effectivePointerMoveDelta,
  movableUnionTopLeft,
  planMixedNudge,
} from '../src/core/universalGeometryOperations'
import { setBlockPlacementPreviewMovedIds } from '../src/core/gestureGeometryContext'
import { buildFlowNodeForBlock, type DiagramPresentationContext } from '../src/view/diagramPresentationBuild'
import { buildUa1e1dConnectivityFoundation } from './lib/ua1e1dConnectivityFoundation'
import {
  connectivityTopologyDigest,
  noCrossPortWires,
  structuralConnectivityDigest,
  wiredGeometryDigest,
} from './lib/ua1e1dConnectivityDigest'

function runNodeProbes(issues: string[]): void {
  const foundation = buildUa1e1dConnectivityFoundation()
  const project = parseProject(foundation.json)
  const root = documentById(project, project.rootDocumentId)!
  const refs = normalizeRefs([
    { kind: 'block', id: foundation.w1BlockId },
    { kind: 'graphicPath', id: foundation.graphicPathId },
    { kind: 'stroke', id: foundation.strokeId },
  ])

  if (!selectionSupportsOperation(refs, 'nudge')) {
    issues.push('G33-2: mixed selection must support nudge')
  }
  if (selectionSupportsOperation(refs, 'resize')) {
    issues.push('G33-21: mixed resize must stay blocked at capability level')
  }
  if (selectionSupportsOperation(refs, 'appearance')) {
    issues.push('G33-22: mixed appearance must stay blocked')
  }

  const topoBefore = connectivityTopologyDigest(root)
  const connBefore = structuralConnectivityDigest(root)
  const plan = planMixedNudge(root, refs, NUDGE_STEP_WORLD, 0, false, 20)
  if (plan.kind !== 'mutate') {
    issues.push('G33-2: mixed nudge plan missing')
    return
  }

  const mgr = TransactionManager.holding(project)
  const tx = mgr.transact(plan.label, (proj) => {
    const sheet = documentById(proj, proj.rootDocumentId)!
    plan.apply(sheet)
    return proj
  })
  if (!tx.ok) issues.push('G33-2: transact failed')
  const after = documentById(mgr.project, mgr.project.rootDocumentId)!
  const topoAfter = connectivityTopologyDigest(after)
  if (topoBefore !== topoAfter) issues.push('G33-14: topology changed after mixed nudge')
  const w1 = after.blocks.find((b) => b.id === foundation.w1BlockId)!
  const w1Root = root.blocks.find((b) => b.id === foundation.w1BlockId)!
  const dx1 = w1.x - w1Root.x
  const pathAfter = after.graphicPaths.find((p) => p.id === foundation.graphicPathId)!
  const pathRoot = root.graphicPaths.find((p) => p.id === foundation.graphicPathId)!
  const pathDx = pathAfter.x - pathRoot.x
  if (Math.abs(dx1 - NUDGE_STEP_WORLD) > 0.01) {
    issues.push(`G33-2: selected wired block Δ wrong (${dx1})`)
  }
  if (Math.abs(pathDx - NUDGE_STEP_WORLD) > 0.01) {
    issues.push(`G33-2: mixed path must share Δ (${pathDx})`)
  }
  const { portIds } = (() => {
    const chosen = new Set(foundation.wiredBlockIds)
    const portIds = new Set(after.ports.filter((p) => chosen.has(p.blockId)).map((p) => p.id))
    return { portIds }
  })()
  if (!noCrossPortWires(after, portIds, new Set())) issues.push('G33-14: unexpected cross-port wiring')
  const geoBefore = wiredGeometryDigest(root)
  const geoAfter = wiredGeometryDigest(after)
  if (geoBefore === geoAfter) issues.push('G33-14: wired geometry must change after rigid nudge')
  if (connectivityTopologyDigest(after) !== topoBefore) issues.push('G33-14: topology digest drift')

  for (const [label, dx, dy] of [
    ['ArrowLeft', -NUDGE_STEP_WORLD, 0],
    ['ArrowUp', 0, -NUDGE_STEP_WORLD],
    ['ArrowDown', 0, NUDGE_STEP_WORLD],
  ] as const) {
    const clone = parseProject(foundation.json)
    const sheet = documentById(clone, clone.rootDocumentId)!
    const p = planMixedNudge(sheet, refs, dx, dy, false, 20)
    if (p.kind !== 'mutate') issues.push(`G33-P1 ${label}: plan failed`)
    else p.apply(sheet)
  }

  const stroke0 = root.strokes.find((s) => s.id === foundation.strokeId)!
  const pressureKey = stroke0.points.map((p) => p.pressure ?? 0).join(',')
  const mgrS = TransactionManager.holding(parseProject(foundation.json))
  const rootS = documentById(mgrS.project, mgrS.project.rootDocumentId)!
  const planS = planMixedNudge(rootS, refs, NUDGE_STEP_WORLD, 0, false, 20)
  if (planS.kind === 'mutate') {
    planS.apply(rootS)
    const stroke1 = rootS.strokes.find((s) => s.id === foundation.strokeId)!
    const pressureAfter = stroke1.points.map((p) => p.pressure ?? 0).join(',')
    if (pressureKey !== pressureAfter) issues.push('G33-P1 stroke pressure must be preserved')
    const path0 = root.graphicPaths.find((p) => p.id === foundation.graphicPathId)!
    const path1After = rootS.graphicPaths.find((p) => p.id === foundation.graphicPathId)!
    const pathStyleBefore = JSON.stringify(path0.style ?? {})
    const pathStyleAfter = JSON.stringify(path1After.style ?? {})
    if (pathStyleBefore !== pathStyleAfter) {
      issues.push('G33-P1 path line/marker appearance must be preserved on nudge')
    }
    const strokeOpacityBefore = stroke0.opacity
    const strokeOpacityAfter = stroke1.opacity
    if (strokeOpacityBefore !== strokeOpacityAfter) {
      issues.push('G33-P1 stroke opacity must be preserved')
    }
  }

  const mgrUndo = TransactionManager.holding(parseProject(foundation.json))
  const sheetUndoRoot = documentById(mgrUndo.project, mgrUndo.project.rootDocumentId)!
  const planUndo = planMixedNudge(sheetUndoRoot, refs, NUDGE_STEP_WORLD, 0, false, 20)
  if (planUndo.kind === 'mutate') {
    const geo0 = wiredGeometryDigest(sheetUndoRoot)
    const conn0 = structuralConnectivityDigest(sheetUndoRoot)
    const tx = mgrUndo.transact(planUndo.label, (proj) => {
      const sheet = documentById(proj, proj.rootDocumentId)!
      planUndo.apply(sheet)
      return proj
    })
    if (!tx.ok) issues.push('G33-P1 undo/redo transact failed')
    const sheetNudged = documentById(mgrUndo.project, mgrUndo.project.rootDocumentId)!
    const geo1 = wiredGeometryDigest(sheetNudged)
    const undoRes = mgrUndo.undo()
    if (!undoRes.ok) issues.push('G33-P1 undo failed')
    else {
      const afterUndo = documentById(mgrUndo.project, mgrUndo.project.rootDocumentId)!
      if (wiredGeometryDigest(afterUndo) !== geo0) issues.push('G33-P1 undo must restore wired geometry digest')
      if (structuralConnectivityDigest(afterUndo) !== conn0) issues.push('G33-P1 undo must restore connectivity digest')
    }
    const redoRes = mgrUndo.redo()
    if (!redoRes.ok) issues.push('G33-P1 redo failed')
    else {
      const afterRedo = documentById(mgrUndo.project, mgrUndo.project.rootDocumentId)!
      if (wiredGeometryDigest(afterRedo) !== geo1) issues.push('G33-P1 redo must restore post-nudge wired geometry digest')
    }
  }

  const emptyMaps = new Map<string, unknown>()
  const presentationCtx = {
    doc: root,
    project,
    selected: new Set([foundation.w1BlockId]),
    tool: 'select' as const,
    resizing: false,
    uniformAspectResizeAnchorId: null,
    formalGroupSelectionId: null,
    portDragActive: false,
    mathByBlock: emptyMaps,
    formattedByBlock: emptyMaps,
    plainByBlock: emptyMaps,
    mathByLabel: emptyMaps,
    formattedByLabel: emptyMaps,
    plainByLabel: emptyMaps,
    selectedPort: null,
    visiblePortMarksForBlock: () => undefined,
    mixedKindSelectionActive: true,
  }
  const flowNodeMixed = buildFlowNodeForBlock(presentationCtx as never, foundation.w1BlockId)
  if (flowNodeMixed?.draggable !== false) {
    issues.push('G33-FixB: per-node draggable must be false while mixed-kind selection is active')
  }

  const planVert = planMixedNudge(root, refs, 0, NUDGE_STEP_WORLD, true, 20)
  if (planVert.kind === 'mutate') {
    const anchor = movableUnionTopLeft(root, refs)!
    const eff = effectiveNudgeDelta(anchor, 0, NUDGE_STEP_WORLD, true, 20)
    if (eff.dx !== 0) issues.push('G33-P1 vertical snap must not correct X')
  }

  const mgr2 = TransactionManager.holding(parseProject(foundation.json))
  const root2 = documentById(mgr2.project, mgr2.project.rootDocumentId)!
  root2.blocks.find((b) => b.id === foundation.w1BlockId)!.locked = true
  root2.graphicPaths.find((p) => p.id === foundation.graphicPathId)!.locked = true
  root2.strokes.find((s) => s.id === foundation.strokeId)!.locked = true
  const lockedPlan = planMixedNudge(root2, refs, NUDGE_STEP_WORLD, 0, false, 20)
  if (lockedPlan.kind !== 'noop') issues.push('G33-7: all-locked mixed nudge must noop')

  const mgr3 = TransactionManager.holding(parseProject(foundation.json))
  const root3 = documentById(mgr3.project, mgr3.project.rootDocumentId)!
  root3.blocks.find((b) => b.id === foundation.w1BlockId)!.locked = true
  const partialRefs = normalizeRefs(refs)
  const partialPlan = planMixedNudge(root3, partialRefs, NUDGE_STEP_WORLD, 0, false, 20)
  if (partialPlan.kind !== 'mutate') {
    issues.push('G33-5: partial locked mixed nudge must move unlocked')
  } else {
    const w1X0 = root3.blocks.find((b) => b.id === foundation.w1BlockId)!.x
    const beforePath = root3.graphicPaths.find((p) => p.id === foundation.graphicPathId)!.x
    partialPlan.apply(root3)
    const w1Locked = root3.blocks.find((b) => b.id === foundation.w1BlockId)!
    const pathX = root3.graphicPaths.find((p) => p.id === foundation.graphicPathId)!.x
    if (Math.abs(w1Locked.x - w1X0) > 0.01) {
      issues.push('G33-5: locked block must not move')
    }
    if (Math.abs(pathX - beforePath - NUDGE_STEP_WORLD) > 0.01) {
      issues.push('G33-5: unlocked path must nudge with common Δ')
    }
  }

  const permRefsA = [...refs]
  const permRefsB = [...refs].reverse()
  const snapSpacing = 20
  const deltaA = planMixedNudge(root, permRefsA, NUDGE_STEP_WORLD, 0, true, snapSpacing)
  const deltaB = planMixedNudge(root, permRefsB, NUDGE_STEP_WORLD, 0, true, snapSpacing)
  if (deltaA.kind !== 'mutate' || deltaB.kind !== 'mutate') {
    issues.push('G33-4: snap nudge plan failed')
  } else {
    const cloneA = parseProject(foundation.json)
    const sheetA = documentById(cloneA, cloneA.rootDocumentId)!
    deltaA.apply(sheetA)
    const cloneB = parseProject(foundation.json)
    const sheetB = documentById(cloneB, cloneB.rootDocumentId)!
    deltaB.apply(sheetB)
    if (structuralConnectivityDigest(sheetA) !== structuralConnectivityDigest(sheetB)) {
      issues.push('G33-4: permutation must yield identical placement')
    }
  }

  const movable = normalizeRefs(refs).filter((r) => permissionUnlocked(root, r))
  const anchor = movableUnionTopLeft(root, movable)
  if (!anchor) {
    issues.push('G33-3: anchor missing')
  } else {
    const eff = effectiveNudgeDelta(anchor, NUDGE_STEP_WORLD, 0, true, 20)
    if (eff.dy !== 0) issues.push('G33-3: horizontal nudge must not snap-correct Y')
  }

  const zeroPlan = planMixedNudge(root, refs, 0, 0, false, 20)
  if (zeroPlan.kind !== 'noop') issues.push('G33-11: zero Δ must noop')

  if (NUDGE_STEP_WORLD !== 20) issues.push('G33-3: nudge step must be 20 world units')

  void connBefore
}

function runP2MoveProbes(issues: string[]): void {
  const foundation = buildUa1e1dConnectivityFoundation()
  const project = parseProject(foundation.json)
  const root = documentById(project, project.rootDocumentId)!
  const refs = normalizeRefs([
    { kind: 'block', id: foundation.w1BlockId },
    { kind: 'graphicPath', id: foundation.graphicPathId },
    { kind: 'stroke', id: foundation.strokeId },
  ])

  if (!selectionSupportsOperation(refs, 'move')) {
    issues.push('P2-a1: mixed selection must support move')
  }

  const movable = normalizeRefs(refs).filter((r) => permissionUnlocked(root, r))
  const anchor = movableUnionTopLeft(root, movable)
  if (!anchor) {
    issues.push('P2-a2: movable union anchor missing')
    return
  }

  const rawDx = 37
  const rawDy = 11
  const off = effectivePointerMoveDelta(anchor, rawDx, rawDy, false, 20)
  if (off.dx !== rawDx || off.dy !== rawDy) issues.push('P2-a2: snap off must pass raw pointer Δ')

  const nudgeOrth = effectiveNudgeDelta(anchor, 0, NUDGE_STEP_WORLD, true, 20)
  if (nudgeOrth.dx !== 0) issues.push('P2-B4: keyboard nudge must not correct orthogonal axis')

  const topoBefore = connectivityTopologyDigest(root)
  const baselines = captureMixedMoveBaselines(root, movable)
  const moved = parseProject(foundation.json)
  const sheetMoved = documentById(moved, moved.rootDocumentId)!
  applyMixedMoveFromBaselines(sheetMoved, movable, baselines, rawDx, rawDy)
  if (connectivityTopologyDigest(sheetMoved) !== topoBefore) {
    issues.push('P2-a5: topology changed after mixed move apply')
  }
  const w1 = sheetMoved.blocks.find((b) => b.id === foundation.w1BlockId)!
  const w1Root = root.blocks.find((b) => b.id === foundation.w1BlockId)!
  if (Math.abs(w1.x - w1Root.x - rawDx) > 0.01 || Math.abs(w1.y - w1Root.y - rawDy) > 0.01) {
    issues.push('P2-a5: block Δ mismatch after mixed move')
  }
  const geoBefore = wiredGeometryDigest(root)
  const geoAfter = wiredGeometryDigest(sheetMoved)
  if (geoBefore === geoAfter) issues.push('P2-a5: wired geometry must change after move')

  const mgr = TransactionManager.holding(parseProject(foundation.json))
  const sheet = documentById(mgr.project, mgr.project.rootDocumentId)!
  const snapAnchor = movableUnionTopLeft(sheet, movable)!
  const { dx, dy } = effectivePointerMoveDelta(snapAnchor, rawDx, rawDy, true, 20)
  const snapBaselines = captureMixedMoveBaselines(sheet, movable)
  const tx = mgr.transact('Move selection', (proj) => {
    const draft = documentById(proj, proj.rootDocumentId)!
    applyMixedMoveFromBaselines(draft, movable, snapBaselines, dx, dy)
    return proj
  })
  if (!tx.ok) issues.push('P2-a4: mixed move transact failed')

  const zeroEff = effectivePointerMoveDelta(snapAnchor, 0, 0, true, 20)
  if (zeroEff.dx !== 0 || zeroEff.dy !== 0) issues.push('P2-a3: zero pointer Δ must stay zero after snap')
}

function presentationCtx(
  doc: import('../src/core/document').DiagramDocument,
  mixed: boolean,
  selectedIds: readonly string[],
): DiagramPresentationContext {
  const selected = new Set(selectedIds)
  return {
    doc,
    project: null,
    selected,
    tool: 'select',
    resizing: false,
    uniformAspectResizeAnchorId: null,
    formalGroupSelectionId: null,
    portDragActive: false,
    mathByBlock: new Map(),
    formattedByBlock: new Map(),
    plainByBlock: new Map(),
    mathByLabel: new Map(),
    formattedByLabel: new Map(),
    plainByLabel: new Map(),
    selectedPort: null,
    visiblePortMarksForBlock: () => undefined,
    mixedKindSelectionActive: mixed,
  }
}

function runP2Fix1Probes(issues: string[]): void {
  const foundation = buildUa1e1dConnectivityFoundation()
  const project = parseProject(foundation.json)
  const root = documentById(project, project.rootDocumentId)!
  const selectedIds = [foundation.w1BlockId, foundation.w2BlockId]

  const hom = buildFlowNodeForBlock(presentationCtx(root, false, [foundation.w1BlockId]), foundation.w1BlockId)
  if (!hom?.draggable) issues.push('G33-F1-A5: homogeneous block must stay Vue-Flow draggable')
  if (hom?.selectable) issues.push('G33-F1-A5: homogeneous block must not set mixed-only selectable')

  const mixed = buildFlowNodeForBlock(presentationCtx(root, true, selectedIds), foundation.w1BlockId)
  if (mixed?.draggable) issues.push('G33-F1-A1: mixed block must not be Vue-Flow draggable')
  if (!mixed?.selectable) issues.push('G33-F1-A1: mixed selected block must be selectable (pointer events)')
  if (mixed?.class !== 'mixed-body-move') issues.push('G33-F1-A1: mixed block missing mixed-body-move class')

  const movable = normalizeRefs([
    { kind: 'block', id: foundation.w1BlockId },
    { kind: 'graphicPath', id: foundation.graphicPathId },
    { kind: 'stroke', id: foundation.strokeId },
  ])
  const digestBefore = JSON.stringify({
    blocks: root.blocks.map((b) => ({ id: b.id, x: b.x, y: b.y })),
    paths: root.graphicPaths.map((p) => ({ id: p.id, x: p.x, y: p.y, points: p.points })),
    strokes: root.strokes.map((s) => ({ id: s.id, points: s.points, pressures: s.pressures })),
    wired: wiredGeometryDigest(root),
  })
  const mgr = TransactionManager.holding(parseProject(foundation.json))
  const sheetId = mgr.project.rootDocumentId
  const begin = mgr.begin('Move selection', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  if (!begin.ok) {
    issues.push('G33-F1-B1: sheet-local gesture begin failed')
    return
  }
  const baselines = captureMixedMoveBaselines(documentById(mgr.project, sheetId)!, movable)
  setBlockPlacementPreviewMovedIds(new Set([foundation.w1BlockId]))
  const preview = mgr.preview((proj) => {
    const draft = documentById(proj, sheetId)!
    applyMixedMoveFromBaselines(draft, movable, baselines, 44, 18)
  })
  if (!preview.ok) issues.push('G33-F1-B1: mixed move preview failed')
  const afterPreview = documentById(mgr.project, sheetId)!
  const digestMid = JSON.stringify({
    blocks: afterPreview.blocks.map((b) => ({ id: b.id, x: b.x, y: b.y })),
    paths: afterPreview.graphicPaths.map((p) => ({ id: p.id, x: p.x, y: p.y, points: p.points })),
    strokes: afterPreview.strokes.map((s) => ({ id: s.id, points: s.points, pressures: s.pressures })),
    wired: wiredGeometryDigest(afterPreview),
  })
  if (digestMid === digestBefore) issues.push('G33-F1-B1: preview must move mixed geometry')
  mgr.cancel()
  const afterCancel = documentById(mgr.project, sheetId)!
  const digestAfter = JSON.stringify({
    blocks: afterCancel.blocks.map((b) => ({ id: b.id, x: b.x, y: b.y })),
    paths: afterCancel.graphicPaths.map((p) => ({ id: p.id, x: p.x, y: p.y, points: p.points })),
    strokes: afterCancel.strokes.map((s) => ({ id: s.id, points: s.points, pressures: s.pressures })),
    wired: wiredGeometryDigest(afterCancel),
  })
  if (digestAfter !== digestBefore) issues.push('G33-F1-B1: cancel must restore full mixed gesture baseline')
}

function permissionUnlocked(
  doc: import('../src/core/document').DiagramDocument,
  ref: import('../src/core/universalSelection').ObjectRef,
): boolean {
  if (ref.kind === 'block') return !doc.blocks.find((b) => b.id === ref.id)?.locked
  if (ref.kind === 'graphicPath') return !doc.graphicPaths.find((p) => p.id === ref.id)?.locked
  return !doc.strokes.find((s) => s.id === ref.id)?.locked
}

async function main(): Promise<void> {
  const issues: string[] = []
  runNodeProbes(issues)
  runP2MoveProbes(issues)
  runP2Fix1Probes(issues)
  if (issues.length > 0) {
    console.error(issues.join('\n'))
    process.exit(1)
  }
  console.log('Gate 33 P1+P2+P3 partial bench PASS')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})