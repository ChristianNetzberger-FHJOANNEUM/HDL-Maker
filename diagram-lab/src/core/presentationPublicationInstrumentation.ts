/**
 * OPT-4.1b — scoped presentation publication counters (opt-in via benchInstrumentation).
 */

import { isBenchInstrumentationEnabled } from './benchInstrumentation'

let scopedPublicationCalls = 0
let skippedFullRebindCalls = 0
let flowNodePatches = 0
let flowNodeReplacements = 0
let wirePatches = 0
let labelPatches = 0
let scopedFlowNodesEvalBypass = 0
let presentationCacheCaptures = 0
let flowNodesFullEvaluations = 0
let wiresFullEvaluations = 0
let labelsFullEvaluations = 0

export type PresentationPublicationSnapshot = {
  scopedPublicationCalls: number
  skippedFullRebindCalls: number
  flowNodePatches: number
  flowNodeReplacements: number
  wirePatches: number
  labelPatches: number
  scopedFlowNodesEvalBypass: number
  presentationCacheCaptures: number
  flowNodesFullEvaluations: number
  wiresFullEvaluations: number
  labelsFullEvaluations: number
}

export function resetPresentationPublicationInstrumentation(): void {
  scopedPublicationCalls = 0
  skippedFullRebindCalls = 0
  flowNodePatches = 0
  flowNodeReplacements = 0
  wirePatches = 0
  labelPatches = 0
  scopedFlowNodesEvalBypass = 0
  presentationCacheCaptures = 0
  flowNodesFullEvaluations = 0
  wiresFullEvaluations = 0
  labelsFullEvaluations = 0
}

export function snapshotPresentationPublicationInstrumentation(): PresentationPublicationSnapshot {
  return {
    scopedPublicationCalls,
    skippedFullRebindCalls,
    flowNodePatches,
    flowNodeReplacements,
    wirePatches,
    labelPatches,
    scopedFlowNodesEvalBypass,
    presentationCacheCaptures,
    flowNodesFullEvaluations,
    wiresFullEvaluations,
    labelsFullEvaluations,
  }
}

function gated(): boolean {
  return isBenchInstrumentationEnabled()
}

export function recordScopedPresentationPublish(): void {
  if (!gated()) return
  scopedPublicationCalls += 1
}

export function recordSkippedFullRebindOnPreview(): void {
  if (!gated()) return
  skippedFullRebindCalls += 1
}

export function recordFlowNodePresentationPatch(): void {
  if (!gated()) return
  flowNodePatches += 1
}

export function recordFlowNodePresentationReplacement(): void {
  if (!gated()) return
  flowNodeReplacements += 1
}

export function recordWirePresentationPatch(): void {
  if (!gated()) return
  wirePatches += 1
}

export function recordLabelPresentationPatch(): void {
  if (!gated()) return
  labelPatches += 1
}

export function recordScopedFlowNodesEvalBypass(): void {
  if (!gated()) return
  scopedFlowNodesEvalBypass += 1
}

export function recordPresentationCacheCapture(): void {
  if (!gated()) return
  presentationCacheCaptures += 1
}

export function recordFlowNodesFullEvaluation(): void {
  if (!gated()) return
  flowNodesFullEvaluations += 1
}

export function recordWiresFullEvaluation(): void {
  if (!gated()) return
  wiresFullEvaluations += 1
}

export function recordLabelsFullEvaluation(): void {
  if (!gated()) return
  labelsFullEvaluations += 1
}