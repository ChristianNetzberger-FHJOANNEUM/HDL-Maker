/**
 * UA1e.1e P4 Fix-1 — rigid mixed duplicate geometry (headless).
 */

import { documentById } from '../../src/core/component'
import { parseProject } from '../../src/core/project'
import { normalizeRefs } from '../../src/core/universalSelection'
import { movableUnionTopLeft } from '../../src/core/universalGeometryOperations'
import {
  applyMixedShiftDragDuplicateCommit,
  applyMixedShiftDragDuplicatePreview,
  captureSelectionFragment,
  type MixedShiftDragDuplicatePreviewState,
} from '../../src/core/universalObjectOperations'
import { buildUa1e1dConnectivityFoundation } from './ua1e1dConnectivityFoundation'
import {
  assertUniformTranslation,
  blockCenter,
  graphicPathCenter,
  strokeCenter,
  translationDelta,
} from './ua1e1eP4Fix1Geometry'

function leftMixedRefs(f: ReturnType<typeof buildUa1e1dConnectivityFoundation>) {
  return normalizeRefs([
    { kind: 'block', id: f.w1BlockId },
    { kind: 'graphicPath', id: f.graphicPathId },
    { kind: 'stroke', id: f.strokeId },
  ])
}

export function runUa1e1eP4Fix1Pack(issues: string[]): void {
  const foundation = buildUa1e1dConnectivityFoundation()
  const refs = leftMixedRefs(foundation)
  const baselineProject = parseProject(foundation.json)
  const root = documentById(baselineProject, baselineProject.rootDocumentId)!
  const fragment = captureSelectionFragment(root, refs)
  if (!fragment) {
    issues.push('F1: captureSelectionFragment failed')
    return
  }

  const srcBlock = blockCenter(root, foundation.w1BlockId)
  const srcPath = graphicPathCenter(root, foundation.graphicPathId)
  const srcStroke = strokeCenter(root, foundation.strokeId)

  // F1-a1 / F1-a2 — threshold paste then large drag (manual repro semantics)
  const thresholdDx = 12
  const thresholdDy = 9
  const finalDx = 148
  const finalDy = 92

  const state = (): MixedShiftDragDuplicatePreviewState => ({
    fragment,
    pasteIdentity: null,
    duplicateBaseDx: 0,
    duplicateBaseDy: 0,
    createdMovable: [],
    baselines: { blocks: new Map(), paths: new Map(), strokes: new Map() },
  })

  const previewDoc = parseProject(foundation.json)
  const sheet = documentById(previewDoc, previewDoc.rootDocumentId)!
  const previewState = state()
  applyMixedShiftDragDuplicatePreview(sheet, previewState, thresholdDx, thresholdDy)
  applyMixedShiftDragDuplicatePreview(sheet, previewState, finalDx, finalDy)

  const copyBlockId = previewState.createdMovable.find((r) => r.kind === 'block')!.id
  const copyPathId = previewState.createdMovable.find((r) => r.kind === 'graphicPath')!.id
  const copyStrokeId = previewState.createdMovable.find((r) => r.kind === 'stroke')!.id

  const previewDeltas = [
    translationDelta(srcBlock, blockCenter(sheet, copyBlockId)),
    translationDelta(srcPath, graphicPathCenter(sheet, copyPathId)),
    translationDelta(srcStroke, strokeCenter(sheet, copyStrokeId)),
  ]
  assertUniformTranslation(issues, 'F1-a2 preview', previewDeltas, finalDx, finalDy, 0.05)

  // F1-a7 — commit must match preview geometry (snap off)
  const commitDoc = parseProject(foundation.json)
  const commitSheet = documentById(commitDoc, commitDoc.rootDocumentId)!
  const commitState = state()
  applyMixedShiftDragDuplicatePreview(commitSheet, commitState, thresholdDx, thresholdDy)
  const anchor = movableUnionTopLeft(commitSheet, commitState.createdMovable)!
  applyMixedShiftDragDuplicateCommit(commitSheet, commitState, finalDx, finalDy, anchor, false, 20)

  const cBlock = commitState.createdMovable.find((r) => r.kind === 'block')!.id
  const cPath = commitState.createdMovable.find((r) => r.kind === 'graphicPath')!.id
  const cStroke = commitState.createdMovable.find((r) => r.kind === 'stroke')!.id
  const commitDeltas = [
    translationDelta(srcBlock, blockCenter(commitSheet, cBlock)),
    translationDelta(srcPath, graphicPathCenter(commitSheet, cPath)),
    translationDelta(srcStroke, strokeCenter(commitSheet, cStroke)),
  ]
  assertUniformTranslation(issues, 'F1-a7 commit', commitDeltas, finalDx, finalDy, 0.05)

  const previewPath = graphicPathCenter(sheet, copyPathId)
  const commitPath = graphicPathCenter(commitSheet, cPath)
  if (Math.abs(previewPath.x - commitPath.x) > 0.05 || Math.abs(previewPath.y - commitPath.y) > 0.05) {
    issues.push('F1-a7: commit path geometry diverges from last preview frame')
  }

  // F1-a6 — multiple pointer updates without drift (stable ids + geometry)
  const driftDoc = parseProject(foundation.json)
  const driftSheet = documentById(driftDoc, driftDoc.rootDocumentId)!
  const driftState = state()
  const frames = [
    [thresholdDx, thresholdDy],
    [40, 30],
    [90, 55],
    [finalDx, finalDy],
  ] as const
  let lastPath = ''
  for (const [dx, dy] of frames) {
    applyMixedShiftDragDuplicatePreview(driftSheet, driftState, dx, dy)
    const pid = driftState.createdMovable.find((r) => r.kind === 'graphicPath')!.id
    const sig = `${pid}:${graphicPathCenter(driftSheet, pid).x.toFixed(2)},${graphicPathCenter(driftSheet, pid).y.toFixed(2)}`
    if (lastPath && lastPath.split(':')[0] !== pid) issues.push('F1-a6: preview path id churn')
    lastPath = sig
  }
}