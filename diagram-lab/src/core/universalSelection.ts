/**
 * UA1e.1a — canonical universal selection (framework-independent).
 * Ordered, duplicate-free ObjectRef collection; identity is kind + id.
 */

export type UniversalObjectKind = 'block' | 'graphicPath' | 'stroke'

export type ObjectRef =
  | { kind: 'block'; id: string }
  | { kind: 'graphicPath'; id: string }
  | { kind: 'stroke'; id: string }

export type LegacySelectionDomain = 'blocks' | 'graphicPaths' | 'strokes'

export function refKey(ref: ObjectRef): string {
  return `${ref.kind}:${ref.id}`
}

export function refsEqual(a: ObjectRef, b: ObjectRef): boolean {
  return a.kind === b.kind && a.id === b.id
}

/** Normalize: dedupe by kind+id, preserve first occurrence order. */
export function normalizeRefs(refs: readonly ObjectRef[]): ObjectRef[] {
  const seen = new Set<string>()
  const out: ObjectRef[] = []
  for (const ref of refs) {
    const key = refKey(ref)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(ref)
  }
  return out
}

export function clearRefs(): ObjectRef[] {
  return []
}

export function setRefs(refs: readonly ObjectRef[]): ObjectRef[] {
  return normalizeRefs(refs)
}

export function addRefs(current: readonly ObjectRef[], toAdd: readonly ObjectRef[]): ObjectRef[] {
  return normalizeRefs([...current, ...toAdd])
}

export function toggleRef(current: readonly ObjectRef[], ref: ObjectRef): ObjectRef[] {
  const key = refKey(ref)
  const has = current.some((r) => refKey(r) === key)
  if (has) return current.filter((r) => refKey(r) !== key)
  return normalizeRefs([...current, ref])
}

export function removeRefs(current: readonly ObjectRef[], toRemove: readonly ObjectRef[]): ObjectRef[] {
  const drop = new Set(toRemove.map(refKey))
  return current.filter((r) => !drop.has(refKey(r)))
}

export function removeKind(current: readonly ObjectRef[], kind: UniversalObjectKind): ObjectRef[] {
  return current.filter((r) => r.kind !== kind)
}

/** Homogeneous replace: selection contains only refs of `kind`. */
export function setHomogeneousKindIds(
  current: readonly ObjectRef[],
  kind: UniversalObjectKind,
  ids: Iterable<string>,
): ObjectRef[] {
  const list = [...ids]
  if (list.length === 0) return removeKind(current, kind)
  return normalizeRefs(list.map((id) => ({ kind, id }) as ObjectRef))
}

export function mergeHomogeneousKindIds(
  current: readonly ObjectRef[],
  kind: UniversalObjectKind,
  ids: Iterable<string>,
): ObjectRef[] {
  const other = current.filter((r) => r.kind !== kind)
  const existing = idsOfKind(current, kind)
  const merged = [...other]
  for (const id of new Set([...existing, ...ids])) merged.push({ kind, id } as ObjectRef)
  return normalizeRefs(merged)
}

export function idsOfKind(refs: readonly ObjectRef[], kind: UniversalObjectKind): string[] {
  return refs.filter((r) => r.kind === kind).map((r) => r.id)
}

export function idSetOfKind(refs: readonly ObjectRef[], kind: UniversalObjectKind): Set<string> {
  return new Set(idsOfKind(refs, kind))
}

export function pruneRefs(current: readonly ObjectRef[], isValid: (ref: ObjectRef) => boolean): ObjectRef[] {
  return current.filter(isValid)
}

export function legacySelectionDomain(refs: readonly ObjectRef[]): LegacySelectionDomain {
  if (idsOfKind(refs, 'stroke').length > 0) return 'strokes'
  if (idsOfKind(refs, 'graphicPath').length > 0) return 'graphicPaths'
  return 'blocks'
}

export function derivedLegacyViews(refs: readonly ObjectRef[]): {
  blockIds: Set<string>
  graphicPathIds: Set<string>
  strokeIds: Set<string>
  domain: LegacySelectionDomain
} {
  return {
    blockIds: idSetOfKind(refs, 'block'),
    graphicPathIds: idSetOfKind(refs, 'graphicPath'),
    strokeIds: idSetOfKind(refs, 'stroke'),
    domain: legacySelectionDomain(refs),
  }
}

export function sheetRefValidator(sheet: {
  blocks: readonly { id: string }[]
  graphicPaths: readonly { id: string }[]
  strokes: readonly { id: string }[]
}): (ref: ObjectRef) => boolean {
  return (ref) => {
    if (ref.kind === 'block') return sheet.blocks.some((b) => b.id === ref.id)
    if (ref.kind === 'graphicPath') return sheet.graphicPaths.some((p) => p.id === ref.id)
    return sheet.strokes.some((s) => s.id === ref.id)
  }
}