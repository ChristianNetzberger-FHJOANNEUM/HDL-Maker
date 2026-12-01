/**
 * Opt-in counters for edit-preview baseline restores and commit serialization (D5d.0-C2d.3).
 */

import { isBenchInstrumentationEnabled } from './benchInstrumentation'

export type EditingInstrumentationSnapshot = {
  editPreviewBaselineRestores: number
  projectPreviewBaselineRestores: number
  projectPreviewSheetLocalRestores: number
  projectPreviewClosureLocalRestores: number
  projectPreviewClosureFieldsRestored: number
  projectPreviewActiveDocumentClones: number
  projectPreviewInactiveDocumentAliases: number
  projectGestureBaselineCaptures: number
  editCommitSerializeCalls: number
  projectCommitSerializeCalls: number
}

let editPreviewBaselineRestores = 0
let projectPreviewBaselineRestores = 0
let projectPreviewSheetLocalRestores = 0
let projectPreviewClosureLocalRestores = 0
let projectPreviewClosureFieldsRestored = 0
let projectPreviewActiveDocumentClones = 0
let projectPreviewInactiveDocumentAliases = 0
let projectGestureBaselineCaptures = 0
let editCommitSerializeCalls = 0
let projectCommitSerializeCalls = 0

export function resetEditingInstrumentation(): void {
  editPreviewBaselineRestores = 0
  projectPreviewBaselineRestores = 0
  projectPreviewSheetLocalRestores = 0
  projectPreviewClosureLocalRestores = 0
  projectPreviewClosureFieldsRestored = 0
  projectPreviewActiveDocumentClones = 0
  projectPreviewInactiveDocumentAliases = 0
  projectGestureBaselineCaptures = 0
  editCommitSerializeCalls = 0
  projectCommitSerializeCalls = 0
}

export function snapshotEditingInstrumentation(): EditingInstrumentationSnapshot {
  return {
    editPreviewBaselineRestores,
    projectPreviewBaselineRestores,
    projectPreviewSheetLocalRestores,
    projectPreviewClosureLocalRestores,
    projectPreviewClosureFieldsRestored,
    projectPreviewActiveDocumentClones,
    projectPreviewInactiveDocumentAliases,
    projectGestureBaselineCaptures,
    editCommitSerializeCalls,
    projectCommitSerializeCalls,
  }
}

export function recordEditPreviewBaselineRestore(): void {
  if (!isBenchInstrumentationEnabled()) return
  editPreviewBaselineRestores += 1
}

export function recordProjectPreviewBaselineRestore(): void {
  if (!isBenchInstrumentationEnabled()) return
  projectPreviewBaselineRestores += 1
}

export function recordProjectPreviewSheetLocalRestore(): void {
  if (!isBenchInstrumentationEnabled()) return
  projectPreviewSheetLocalRestores += 1
}

export function recordProjectPreviewClosureLocalRestore(): void {
  if (!isBenchInstrumentationEnabled()) return
  projectPreviewClosureLocalRestores += 1
}

export function recordProjectPreviewClosureFieldsRestored(count: number): void {
  if (!isBenchInstrumentationEnabled()) return
  projectPreviewClosureFieldsRestored += count
}

export function recordProjectPreviewActiveDocumentClone(): void {
  if (!isBenchInstrumentationEnabled()) return
  projectPreviewActiveDocumentClones += 1
}

export function recordProjectPreviewInactiveDocumentAliases(count: number): void {
  if (!isBenchInstrumentationEnabled()) return
  projectPreviewInactiveDocumentAliases += count
}

export function recordProjectGestureBaselineCapture(): void {
  if (!isBenchInstrumentationEnabled()) return
  projectGestureBaselineCaptures += 1
}

export function recordEditCommitSerialize(): void {
  if (!isBenchInstrumentationEnabled()) return
  editCommitSerializeCalls += 1
}

export function recordProjectCommitSerialize(): void {
  if (!isBenchInstrumentationEnabled()) return
  projectCommitSerializeCalls += 1
}