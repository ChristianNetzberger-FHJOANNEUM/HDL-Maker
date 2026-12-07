/**
 * UA1e.1a — universal selection foundation (pure).
 */
import { permissionForRef, refsPermittedForOperation } from '../core/selectionCapabilities'
import { emptyDocument, placeTemplate, BLOCK_TEMPLATES } from '../core/edit'
import { setBlockLocked } from '../core/arrangement'
import {
  addRefs,
  clearRefs,
  mergeHomogeneousKindIds,
  normalizeRefs,
  pruneRefs,
  refKey,
  refsEqual,
  removeRefs,
  setHomogeneousKindIds,
  setRefs,
  sheetRefValidator,
  toggleRef,
  derivedLegacyViews,
  type ObjectRef,
} from '../core/universalSelection'
import { addGraphicPath } from '../core/commands'

type Check = (ok: boolean, message: string) => void

export async function runUa1e1UniversalSelectionSelfcheck(check: Check): Promise<void> {
  const a: ObjectRef = { kind: 'block', id: 'b1' }
  const b: ObjectRef = { kind: 'graphicPath', id: 'b1' }
  check(refKey(a) !== refKey(b), 'same id different kinds distinguishable')
  check(!refsEqual(a, b), 'refsEqual respects kind')

  const duped = normalizeRefs([a, a, { kind: 'block', id: 'b2' }, a])
  check(duped.length === 2 && duped[0]!.id === 'b1' && duped[1]!.id === 'b2', 'dedupe preserves first order')

  let cur = clearRefs()
  check(cur.length === 0, 'clearRefs')

  cur = setRefs([a, { kind: 'stroke', id: 's1' }])
  check(cur.length === 2, 'setRefs')

  cur = addRefs(cur, [{ kind: 'block', id: 'b2' }, { kind: 'block', id: 'b1' }])
  check(cur.map(refKey).join(',') === 'block:b1,stroke:s1,block:b2', 'addRefs order')

  cur = toggleRef(cur, { kind: 'block', id: 'b1' })
  check(cur.length === 2 && !cur.some((r) => r.id === 'b1' && r.kind === 'block'), 'toggle remove')

  cur = toggleRef(cur, { kind: 'block', id: 'b1' })
  check(cur[cur.length - 1]!.id === 'b1', 'toggle add preserves order at end')

  cur = removeRefs(cur, [{ kind: 'stroke', id: 's1' }])
  check(cur.length === 2 && cur.every((r) => r.kind === 'block'), 'removeRefs')

  cur = setHomogeneousKindIds([], 'graphicPath', ['p1', 'p2'])
  check(cur.length === 2 && cur.every((r) => r.kind === 'graphicPath'), 'setHomogeneousKindIds')

  cur = mergeHomogeneousKindIds(cur, 'graphicPath', ['p2', 'p3'])
  check(cur.length === 3 && ids(cur).includes('p1') && ids(cur).includes('p3'), 'mergeHomogeneousKindIds')

  const views = derivedLegacyViews([
    { kind: 'block', id: 'x' },
    { kind: 'stroke', id: 'y' },
  ])
  check(views.domain === 'strokes' && views.strokeIds.has('y'), 'derived legacy views domain strokes')

  const doc = emptyDocument()
  const path = addGraphicPath(doc, {
    mode: 'line',
    closed: false,
    placement: { x: 0, y: 0 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ],
  })
  const valid = sheetRefValidator(doc)
  const pruned = pruneRefs(
    [
      { kind: 'graphicPath', id: path.id },
      { kind: 'graphicPath', id: 'missing' },
    ],
    valid,
  )
  check(pruned.length === 1 && pruned[0]!.id === path.id, 'prune invalid refs')

  const blockId = placeTemplate(doc, BLOCK_TEMPLATES[0]!, false)
  {
    setBlockLocked(doc, blockId, true)
    const lockedRef: ObjectRef = { kind: 'block', id: blockId }
    check(!permissionForRef(doc, lockedRef, 'move'), 'locked blocks cannot move')
    check(permissionForRef(doc, lockedRef, 'appearance'), 'locked blocks allow appearance')
    check(permissionForRef(doc, lockedRef, 'duplicate'), 'locked blocks allow duplicate')
    const permitted = refsPermittedForOperation(doc, [lockedRef], 'move')
    check(permitted.length === 0, 'refsPermittedForOperation move')
  }
}

function ids(refs: ObjectRef[]): string[] {
  return refs.map((r) => r.id)
}