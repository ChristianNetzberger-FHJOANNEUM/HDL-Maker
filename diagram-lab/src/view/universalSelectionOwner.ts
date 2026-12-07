/**
 * UA1e.1a — view-layer canonical selection owner + derived legacy id sets.
 */

import { customRef, ref, watch, type Ref } from 'vue'
import type { DiagramDocument } from '../core/document'
import {
  derivedLegacyViews,
  mergeHomogeneousKindIds,
  normalizeRefs,
  pruneRefs,
  removeKind,
  setHomogeneousKindIds,
  sheetRefValidator,
  toggleRef,
  type LegacySelectionDomain,
  type ObjectRef,
  type UniversalObjectKind,
} from '../core/universalSelection'

export type UniversalSelectionOwner = {
  canonical: Ref<ObjectRef[]>
  selected: Ref<Set<string>>
  selectedGraphicPathIds: Ref<Set<string>>
  selectedStrokeIds: Ref<Set<string>>
  setCanonical: (refs: readonly ObjectRef[]) => void
  addCanonical: (refs: readonly ObjectRef[]) => void
  toggleCanonical: (ref: ObjectRef) => void
  clearCanonical: () => void
  pruneForSheet: (sheet: DiagramDocument) => void
  setHomogeneousIds: (kind: UniversalObjectKind, ids: string[], replace: boolean) => void
  getLegacyDomain: () => LegacySelectionDomain
}

function legacyIdSetRef(
  canonical: Ref<ObjectRef[]>,
  revision: Ref<number>,
  kind: UniversalObjectKind,
): Ref<Set<string>> {
  return customRef<Set<string>>((track, trigger) => ({
    get() {
      revision.value
      track()
      return derivedLegacyViews(canonical.value)[
        kind === 'block' ? 'blockIds' : kind === 'graphicPath' ? 'graphicPathIds' : 'strokeIds'
      ]
    },
    set(ids: Set<string>) {
      canonical.value = setHomogeneousKindIds(canonical.value, kind, ids)
      revision.value += 1
      trigger()
    },
  }))
}

/**
 * `interactionSelectionDomain` (Stage: `selectionDomain`) is **not** selection ownership.
 * When canonical is empty it retains marquee / select-all / Esc context (UA1e.1a–f); removed in e1.1g.
 */
export function createUniversalSelectionOwner(options: {
  interactionSelectionDomain: Ref<LegacySelectionDomain>
}): UniversalSelectionOwner {
  const canonical = ref<ObjectRef[]>([])
  const revision = ref(0)

  watch(canonical, () => {
    revision.value += 1
  })

  watch(
    canonical,
    (refs) => {
      if (refs.length > 0) {
        options.interactionSelectionDomain.value = derivedLegacyViews(refs).domain
      }
    },
    { deep: true },
  )

  const selected = legacyIdSetRef(canonical, revision, 'block')
  const selectedGraphicPathIds = legacyIdSetRef(canonical, revision, 'graphicPath')
  const selectedStrokeIds = legacyIdSetRef(canonical, revision, 'stroke')

  function setCanonical(refs: readonly ObjectRef[]): void {
    canonical.value = normalizeRefs(refs)
  }

  function addCanonical(refs: readonly ObjectRef[]): void {
    canonical.value = normalizeRefs([...canonical.value, ...refs])
  }

  function toggleCanonical(ref: ObjectRef): void {
    canonical.value = toggleRef(canonical.value, ref)
  }

  function clearCanonical(): void {
    canonical.value = []
  }

  function pruneForSheet(sheet: DiagramDocument): void {
    canonical.value = pruneRefs(canonical.value, sheetRefValidator(sheet))
  }

  function setHomogeneousIds(kind: UniversalObjectKind, ids: string[], replace: boolean): void {
    canonical.value = replace
      ? setHomogeneousKindIds(canonical.value, kind, ids)
      : mergeHomogeneousKindIds(canonical.value, kind, ids)
  }

  return {
    canonical,
    selected,
    selectedGraphicPathIds,
    selectedStrokeIds,
    setCanonical,
    addCanonical,
    toggleCanonical,
    clearCanonical,
    pruneForSheet,
    setHomogeneousIds,
    getLegacyDomain: () => derivedLegacyViews(canonical.value).domain,
  }
}

/** Sheet-local view memory (blocks only until UA1e.1c extends kinds). */
export function blockIdsFromCanonical(refs: readonly ObjectRef[]): string[] {
  return refs.filter((r) => r.kind === 'block').map((r) => r.id)
}

export function blockRefsFromIds(ids: readonly string[]): ObjectRef[] {
  return ids.map((id) => ({ kind: 'block', id }))
}

export function pruneCanonicalKind(canonical: Ref<ObjectRef[]>, kind: UniversalObjectKind): void {
  canonical.value = removeKind(canonical.value, kind)
}