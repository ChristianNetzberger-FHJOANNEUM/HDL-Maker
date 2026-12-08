/**
 * UA1e.1b — shared canonical selection updates for object click / modifier gestures.
 */

import { idSetOfKind, type ObjectRef } from '../core/universalSelection'
import type { UniversalSelectionOwner } from './universalSelectionOwner'

export type CanonicalObjectClickInput = {
  owner: UniversalSelectionOwner
  ref: ObjectRef
  shift: boolean
  alt: boolean
  locked: boolean
  /** Normal block click replace — expand formal groups. */
  expandBlockReplaceIds?: (blockId: string) => string[]
  /** Homogeneous block-only shift — preserve group-expand semantics. */
  expandBlockShiftIds?: (blockIds: string[]) => string[]
}

export type CanonicalObjectClickResult = 'applied' | 'ignored'

/**
 * Updates canonical selection only — no document mutation, no legacy clear helpers.
 */
export function applyCanonicalObjectClick(input: CanonicalObjectClickInput): CanonicalObjectClickResult {
  const { owner, ref, shift, alt, locked, expandBlockReplaceIds, expandBlockShiftIds } = input
  const includeLocked = alt

  if (locked && !includeLocked) {
    if (shift && isRefInCanonical(owner, ref)) {
      owner.toggleCanonical(ref)
      return 'applied'
    }
    return 'ignored'
  }

  if (shift && includeLocked) {
    owner.toggleCanonical(ref)
    return 'applied'
  }

  if (shift) {
    if (ref.kind === 'block' && expandBlockShiftIds && !hasNonBlockInCanonical(owner)) {
      const blockIds = idSetOfKind(owner.canonical.value, 'block')
      const next = new Set(blockIds)
      if (next.has(ref.id)) next.delete(ref.id)
      else next.add(ref.id)
      owner.setCanonical(expandBlockShiftIds([...next]).map((id) => ({ kind: 'block', id }) as ObjectRef))
    } else {
      owner.toggleCanonical(ref)
    }
    return 'applied'
  }

  if (alt && locked) {
    owner.setCanonical([ref])
    return 'applied'
  }

  if (ref.kind === 'block' && expandBlockReplaceIds) {
    const ids = expandBlockReplaceIds(ref.id)
    owner.setCanonical(ids.map((id) => ({ kind: 'block', id }) as ObjectRef))
  } else {
    owner.setCanonical([ref])
  }
  return 'applied'
}

function isRefInCanonical(owner: UniversalSelectionOwner, ref: ObjectRef): boolean {
  const key = `${ref.kind}:${ref.id}`
  return owner.canonical.value.some((r) => `${r.kind}:${r.id}` === key)
}

function hasNonBlockInCanonical(owner: UniversalSelectionOwner): boolean {
  return owner.canonical.value.some((r) => r.kind !== 'block')
}