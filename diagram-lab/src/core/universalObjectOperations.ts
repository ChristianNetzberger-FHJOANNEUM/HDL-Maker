/**
 * UA1e.1d — universal object operations coordinator (framework-independent).
 */

import { setBlockLocked, setGraphicPathsLocked, setStrokesLocked } from './arrangement'
import { removeGraphicPaths, removeStrokes } from './commands'
import type { DiagramDocument } from './document'
import {
  captureFragment,
  captureGraphicPathFragment,
  captureStrokeFragment,
  deleteBlocks,
  DUPLICATE_OFFSET,
  fragmentHasPasteableContent,
  pasteFragment,
  type Fragment,
} from './edit'
import {
  permissionForRef,
  refsPermittedForOperation,
} from './selectionCapabilities'
import { idsOfKind, normalizeRefs, type ObjectRef } from './universalSelection'

export type MutatingObjectIntent = 'paste' | 'duplicate' | 'delete' | 'lock' | 'unlock'

export type OperationPlanNoop = { kind: 'noop'; reason: string }

export type OperationPlanMutate = {
  kind: 'mutate'
  label: string
  intent: MutatingObjectIntent
  apply: (draft: DiagramDocument) => OperationApplyResult
}

export type OperationPlan = OperationPlanNoop | OperationPlanMutate

export type OperationApplyResult = {
  createdIds?: string[]
  selectionRefs: ObjectRef[]
  status: string
  deletedCount?: number
  skippedLockedCount?: number
}

function mergeFragments(parts: Fragment[]): Fragment {
  const blocks = parts.flatMap((p) => p.blocks)
  const ports = parts.flatMap((p) => p.ports)
  const nets = parts.flatMap((p) => p.nets)
  const junctions = parts.flatMap((p) => p.junctions)
  const segments = parts.flatMap((p) => p.segments)
  const labels = parts.flatMap((p) => p.labels)
  const graphicPaths = parts.flatMap((p) => p.graphicPaths ?? [])
  const strokes = parts.flatMap((p) => p.strokes ?? [])
  const groupPart = parts.find((p) => p.group)?.group ?? null
  return {
    blocks,
    ports,
    nets,
    junctions,
    segments,
    labels,
    group: groupPart,
    groupName: groupPart?.name ?? null,
    graphicPaths: graphicPaths.length > 0 ? graphicPaths : undefined,
    strokes: strokes.length > 0 ? strokes : undefined,
  }
}

/** Heterogeneous capture for canonical selection (OD-d1). */
export function captureSelectionFragment(doc: DiagramDocument, refs: readonly ObjectRef[]): Fragment | null {
  const normalized = normalizeRefs(refs)
  if (normalized.length === 0) return null
  const parts: Fragment[] = []
  const blockIds = idsOfKind(normalized, 'block')
  const pathIds = idsOfKind(normalized, 'graphicPath')
  const strokeIds = idsOfKind(normalized, 'stroke')
  if (blockIds.length > 0) parts.push(captureFragment(doc, blockIds))
  if (pathIds.length > 0) parts.push(captureGraphicPathFragment(doc, pathIds))
  if (strokeIds.length > 0) parts.push(captureStrokeFragment(doc, strokeIds))
  if (parts.length === 0) return null
  if (parts.length === 1) return parts[0]!
  return mergeFragments(parts)
}

export function captureSelectionForCopy(doc: DiagramDocument, refs: readonly ObjectRef[]): Fragment | null {
  return captureSelectionFragment(doc, refs)
}

/** Clear lock on all newly pasted instances (OD-d3). */
export function unlockFreshInstances(doc: DiagramDocument, createdIds: string[]): void {
  for (const id of createdIds) {
    const block = doc.blocks.find((b) => b.id === id)
    if (block) {
      delete block.locked
      continue
    }
    const path = doc.graphicPaths.find((p) => p.id === id)
    if (path) {
      delete path.locked
      continue
    }
    const stroke = doc.strokes.find((s) => s.id === id)
    if (stroke) delete stroke.locked
  }
}

export function refsFromCreatedIds(doc: DiagramDocument, createdIds: string[]): ObjectRef[] {
  const out: ObjectRef[] = []
  for (const id of createdIds) {
    if (doc.blocks.some((b) => b.id === id)) out.push({ kind: 'block', id })
    else if (doc.graphicPaths.some((p) => p.id === id)) out.push({ kind: 'graphicPath', id })
    else if (doc.strokes.some((s) => s.id === id)) out.push({ kind: 'stroke', id })
  }
  return normalizeRefs(out)
}

function existsOnSheet(doc: DiagramDocument, ref: ObjectRef): boolean {
  if (ref.kind === 'block') return doc.blocks.some((b) => b.id === ref.id)
  if (ref.kind === 'graphicPath') return doc.graphicPaths.some((p) => p.id === ref.id)
  return doc.strokes.some((s) => s.id === ref.id)
}

function filterExisting(doc: DiagramDocument, refs: readonly ObjectRef[]): ObjectRef[] {
  return normalizeRefs(refs).filter((r) => existsOnSheet(doc, r))
}

export function planPaste(
  doc: DiagramDocument,
  fragment: Fragment | null,
  dx: number,
  dy: number,
): OperationPlan {
  if (!fragment || !fragmentHasPasteableContent(fragment)) {
    return { kind: 'noop', reason: 'Clipboard is empty.' }
  }
  return {
    kind: 'mutate',
    label: 'Paste',
    intent: 'paste',
    apply: (draft) => {
      const created = pasteFragment(draft, fragment, dx, dy)
      unlockFreshInstances(draft, created)
      const selectionRefs = refsFromCreatedIds(draft, created)
      if (created.length === 0) {
        return { createdIds: [], selectionRefs: [], status: 'Paste failed.' }
      }
      return {
        createdIds: created,
        selectionRefs,
        status: formatCreatedStatus(created.length, selectionRefs),
      }
    },
  }
}

export function planDuplicate(doc: DiagramDocument, refs: readonly ObjectRef[]): OperationPlan {
  const existing = filterExisting(doc, refs)
  if (existing.length === 0) return { kind: 'noop', reason: 'Nothing to duplicate.' }
  const fragment = captureSelectionFragment(doc, existing)
  if (!fragment || !fragmentHasPasteableContent(fragment)) {
    return { kind: 'noop', reason: 'Nothing to duplicate.' }
  }
  const dx = DUPLICATE_OFFSET
  const dy = DUPLICATE_OFFSET
  return {
    kind: 'mutate',
    label: 'Duplicate',
    intent: 'duplicate',
    apply: (draft) => {
      const created = pasteFragment(draft, fragment, dx, dy)
      unlockFreshInstances(draft, created)
      const selectionRefs = refsFromCreatedIds(draft, created)
      if (created.length === 0) {
        return { createdIds: [], selectionRefs: [], status: 'Nothing to duplicate.' }
      }
      return {
        createdIds: created,
        selectionRefs,
        status: formatCreatedStatus(created.length, selectionRefs, 'Duplicated'),
      }
    },
  }
}

export function planDelete(doc: DiagramDocument, refs: readonly ObjectRef[]): OperationPlan {
  const existing = filterExisting(doc, refs)
  if (existing.length === 0) return { kind: 'noop', reason: '' }
  const permitted = refsPermittedForOperation(doc, existing, 'delete')
  const skippedLockedCount = existing.length - permitted.length
  if (permitted.length === 0) {
    return { kind: 'noop', reason: 'Locked objects cannot be deleted.' }
  }
  const strokeIds = idsOfKind(permitted, 'stroke')
  const pathIds = idsOfKind(permitted, 'graphicPath')
  const blockIds = idsOfKind(permitted, 'block')
  const remaining = existing.filter((r) => !permitted.some((p) => p.kind === r.kind && p.id === r.id))
  return {
    kind: 'mutate',
    label: permitted.length < existing.length ? 'Delete selection (partial)' : 'Delete',
    intent: 'delete',
    apply: (draft) => {
      if (strokeIds.length > 0) removeStrokes(draft, strokeIds)
      if (pathIds.length > 0) removeGraphicPaths(draft, pathIds)
      if (blockIds.length > 0) deleteBlocks(draft, blockIds)
      const status = formatDeleteStatus(permitted.length, skippedLockedCount, remaining.length)
      return {
        selectionRefs: remaining,
        deletedCount: permitted.length,
        skippedLockedCount,
        status,
      }
    },
  }
}

function lockStateRefs(
  doc: DiagramDocument,
  refs: readonly ObjectRef[],
  targetLocked: boolean,
): { toChange: ObjectRef[]; already: number } {
  const existing = filterExisting(doc, refs)
  const toChange: ObjectRef[] = []
  let already = 0
  for (const ref of existing) {
    if (!permissionForRef(doc, ref, 'lock')) continue
    const locked =
      ref.kind === 'block'
        ? doc.blocks.find((b) => b.id === ref.id)?.locked === true
        : ref.kind === 'graphicPath'
          ? doc.graphicPaths.find((p) => p.id === ref.id)?.locked === true
          : doc.strokes.find((s) => s.id === ref.id)?.locked === true
    if (locked === targetLocked) already += 1
    else toChange.push(ref)
  }
  return { toChange, already }
}

export function planLockUnlock(
  doc: DiagramDocument,
  refs: readonly ObjectRef[],
  locked: boolean,
): OperationPlan {
  const existing = filterExisting(doc, refs)
  if (existing.length === 0) return { kind: 'noop', reason: '' }
  const { toChange } = lockStateRefs(doc, existing, locked)
  if (toChange.length === 0) {
    return {
      kind: 'noop',
      reason: locked ? 'Selection is already locked.' : 'Selection is already unlocked.',
    }
  }
  const blockIds = idsOfKind(toChange, 'block')
  const pathIds = idsOfKind(toChange, 'graphicPath')
  const strokeIds = idsOfKind(toChange, 'stroke')
  const label = locked ? 'Lock selection' : 'Unlock selection'
  return {
    kind: 'mutate',
    label,
    intent: locked ? 'lock' : 'unlock',
    apply: (draft) => {
      for (const id of blockIds) setBlockLocked(draft, id, locked)
      if (pathIds.length > 0) setGraphicPathsLocked(draft, pathIds, locked)
      if (strokeIds.length > 0) setStrokesLocked(draft, strokeIds, locked)
      const noun = locked ? 'locked' : 'unlocked'
      const count = toChange.length
      return {
        selectionRefs: existing,
        status:
          count === 1
            ? `Object ${noun}.`
            : `${count} object${count === 1 ? '' : 's'} ${noun}.`,
      }
    },
  }
}

function formatCreatedStatus(count: number, refs: ObjectRef[], verb = 'Pasted'): string {
  const blocks = refs.filter((r) => r.kind === 'block').length
  const paths = refs.filter((r) => r.kind === 'graphicPath').length
  const strokes = refs.filter((r) => r.kind === 'stroke').length
  const kinds = [blocks, paths, strokes].filter((n) => n > 0).length
  if (kinds > 1) return `${verb} ${count} objects.`
  if (strokes > 0) return `${verb} ${strokes} freehand stroke${strokes === 1 ? '' : 's'}.`
  if (paths > 0) return `${verb} ${paths} graphic path${paths === 1 ? '' : 's'}.`
  return `${verb} ${blocks} block${blocks === 1 ? '' : 's'}.`
}

function formatDeleteStatus(deleted: number, skippedLocked: number, remaining: number): string {
  let msg =
    deleted === 1 ? 'Deleted 1 object.' : `Deleted ${deleted} objects.`
  if (skippedLocked > 0) {
    msg += ` Skipped ${skippedLocked} locked.`
  }
  if (remaining > 0 && skippedLocked > 0) {
    msg = `Deleted ${deleted}; ${skippedLocked} locked kept in selection.`
  }
  return msg
}
