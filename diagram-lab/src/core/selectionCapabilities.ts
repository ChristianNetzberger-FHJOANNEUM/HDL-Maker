/**
 * UA1e.1a — capability (kind supports op) vs permission (instance may run op).
 */

import type { DiagramDocument } from './document'
import type { ObjectRef, UniversalObjectKind } from './universalSelection'

export type SelectionOperation =
  | 'move'
  | 'resize'
  | 'nudge'
  | 'delete'
  | 'duplicate'
  | 'copy'
  | 'appearance'
  | 'lock'

export function capabilityForKind(kind: UniversalObjectKind, op: SelectionOperation): boolean {
  switch (op) {
    case 'move':
    case 'resize':
    case 'nudge':
    case 'delete':
    case 'duplicate':
    case 'copy':
    case 'appearance':
    case 'lock':
      return kind === 'block' || kind === 'graphicPath' || kind === 'stroke'
    default:
      return false
  }
}

export function intersectOperationAcrossKinds(
  kinds: readonly UniversalObjectKind[],
  op: SelectionOperation,
): boolean {
  if (kinds.length === 0) return false
  return kinds.every((kind) => capabilityForKind(kind, op))
}

function isLocked(doc: DiagramDocument, ref: ObjectRef): boolean {
  if (ref.kind === 'block') {
    const block = doc.blocks.find((b) => b.id === ref.id)
    return block?.locked === true
  }
  if (ref.kind === 'graphicPath') {
    const path = doc.graphicPaths.find((p) => p.id === ref.id)
    return path?.locked === true
  }
  const stroke = doc.strokes.find((s) => s.id === ref.id)
  return stroke?.locked === true
}

/** Instance permission — lock policy unchanged from UA1c. */
export function permissionForRef(doc: DiagramDocument, ref: ObjectRef, op: SelectionOperation): boolean {
  if (!capabilityForKind(ref.kind, op)) return false
  const locked = isLocked(doc, ref)
  switch (op) {
    case 'move':
    case 'resize':
    case 'nudge':
    case 'delete':
      return !locked
    case 'appearance':
      return true
    case 'copy':
    case 'duplicate':
      return true
    case 'lock':
      return true
    default:
      return false
  }
}

export function refsPermittedForOperation(
  doc: DiagramDocument,
  refs: readonly ObjectRef[],
  op: SelectionOperation,
): ObjectRef[] {
  return refs.filter((ref) => permissionForRef(doc, ref, op))
}

export function hasIncompatibleKindsForOperation(
  refs: readonly ObjectRef[],
  op: SelectionOperation,
): boolean {
  const kinds = [...new Set(refs.map((r) => r.kind))]
  return kinds.length > 1 && !intersectOperationAcrossKinds(kinds, op)
}

/** UA1e.1b — more than one UniversalObjectKind in canonical selection. */
export function isMixedKindSelection(refs: readonly ObjectRef[]): boolean {
  const kinds = new Set(refs.map((r) => r.kind))
  return kinds.size > 1
}

/**
 * Selection-level capability: mixed geometry (UA1e.1e P1+) vs appearance (e1.1f).
 * Lock state is enforced via permission + participant resolution, not here.
 */
export function selectionSupportsOperation(refs: readonly ObjectRef[], op: SelectionOperation): boolean {
  if (refs.length === 0) return false
  if (isMixedKindSelection(refs)) {
    if (op === 'copy' || op === 'duplicate' || op === 'delete' || op === 'lock') return true
    if (op === 'nudge' || op === 'move') {
      const kinds = [...new Set(refs.map((r) => r.kind))]
      return intersectOperationAcrossKinds(kinds, op)
    }
    return false
  }
  const kinds = [...new Set(refs.map((r) => r.kind))]
  return intersectOperationAcrossKinds(kinds, op)
}