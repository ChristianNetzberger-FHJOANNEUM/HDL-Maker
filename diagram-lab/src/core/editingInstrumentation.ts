/**
 * Opt-in counters for edit-preview baseline restores and commit serialization (D5d.0-C2d.3).
 */

import { isBenchInstrumentationEnabled } from './benchInstrumentation'

export type EditingInstrumentationSnapshot = {
  editPreviewBaselineRestores: number
  projectPreviewBaselineRestores: number
  editCommitSerializeCalls: number
  projectCommitSerializeCalls: number
}

let editPreviewBaselineRestores = 0
let projectPreviewBaselineRestores = 0
let editCommitSerializeCalls = 0
let projectCommitSerializeCalls = 0

export function resetEditingInstrumentation(): void {
  editPreviewBaselineRestores = 0
  projectPreviewBaselineRestores = 0
  editCommitSerializeCalls = 0
  projectCommitSerializeCalls = 0
}

export function snapshotEditingInstrumentation(): EditingInstrumentationSnapshot {
  return {
    editPreviewBaselineRestores,
    projectPreviewBaselineRestores,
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

export function recordEditCommitSerialize(): void {
  if (!isBenchInstrumentationEnabled()) return
  editCommitSerializeCalls += 1
}

export function recordProjectCommitSerialize(): void {
  if (!isBenchInstrumentationEnabled()) return
  projectCommitSerializeCalls += 1
}