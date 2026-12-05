/**
 * UA1b.4 — stroke object editing (pure/core).
 */
import { addStroke, applyStrokeSnapshot, removeStrokes } from '../core/commands'
import { setStrokesLocked } from '../core/arrangement'
import { parseFragmentJson, serializeFragmentForClipboard } from '../core/clipboardFragment'
import { serialize, parseDocument } from '../core/document'
import {
  captureStrokeFragment,
  duplicateStrokes,
  emptyDocument,
  fragmentHasPasteableContent,
  pasteFragment,
} from '../core/edit'
import {
  collectiveMembersFromStrokes,
  collectiveResizeStrokesFromPointer,
  collectiveStrokeInteractionBounds,
  collectiveTranslateStrokeSnapshots,
} from '../core/strokeCollectiveEdit'
import {
  nudgeStrokeSnapshotsWithObjectSnap,
  snapshotStroke,
  strokeSnapshotRigidTranslation,
} from '../core/strokeObjectEdit'

type Check = (ok: boolean, message: string) => void

function sampleStroke(doc: ReturnType<typeof emptyDocument>, pts: { x: number; y: number }[]) {
  return addStroke(
    doc,
    pts.map((p) => ({ ...p, pressure: 0.5 })),
  )!
}

export async function runUa1b4StrokeSelfcheck(check: Check): Promise<void> {
  const doc = emptyDocument()
  const a = sampleStroke(doc, [
    { x: 0, y: 0 },
    { x: 60, y: 0 },
    { x: 60, y: 40 },
  ])
  const b = sampleStroke(doc, [
    { x: 80, y: 10 },
    { x: 120, y: 50 },
  ])
  const sizeBefore = a.size
  const pressureBefore = a.points[1]!.pressure

  const origins = new Map([
    [a.id, snapshotStroke(a)],
    [b.id, snapshotStroke(b)],
  ])
  const moved = collectiveTranslateStrokeSnapshots(origins, 12, 3)
  for (const [id, snap] of moved) check(applyStrokeSnapshot(doc, id, snap), 'collective translate applies')
  check(a.points[0]!.x === 12 && b.points[0]!.x === 92, 'collective translate offsets')

  const members = collectiveMembersFromStrokes([a, b])
  const ibox = collectiveStrokeInteractionBounds([a, b], 8)
  const resized = collectiveResizeStrokesFromPointer(
    members,
    ibox,
    'se',
    { x: ibox.x + ibox.width + 30, y: ibox.y + ibox.height + 15 },
    false,
    8,
    false,
    8,
  )
  check(!('reason' in resized), 'collective stroke resize')
  if (!('reason' in resized)) {
    for (const [id, snap] of resized) check(applyStrokeSnapshot(doc, id, snap), 'stroke resize apply')
    check(a.size === sizeBefore && a.points[1]!.pressure === pressureBefore, 'resize preserves size and pressure')
  }

  const frag = captureStrokeFragment(doc, [a.id, b.id])
  check(frag.strokes?.length === 2 && frag.blocks.length === 0, 'stroke fragment capture')
  const json = serializeFragmentForClipboard(frag)
  const round = parseFragmentJson(json)
  check(round !== null && fragmentHasPasteableContent(round), 'stroke fragment clipboard round-trip')
  const doc2 = emptyDocument()
  const pasted = pasteFragment(doc2, round!, 5, 5)
  check(pasted.length === 2, 'paste two strokes')
  check(pasted.every((id) => doc2.strokes.some((s) => s.id === id)), 'fresh stroke ids')

  const dup = duplicateStrokes(doc, [a.id], 20, 20)
  check(dup.length === 1 && dup[0] !== a.id, 'duplicate fresh id')
  setStrokesLocked(doc, [a.id], true)
  const dupLocked = duplicateStrokes(doc, [a.id], 5, 5)
  const lockedCopy = doc.strokes.find((s) => s.id === dupLocked[0])
  check(lockedCopy?.locked === true, 'duplicate preserves lock')
  check(applyStrokeSnapshot(doc, a.id, snapshotStroke(b)) === false, 'locked blocks snapshot apply')
  setStrokesLocked(doc, [a.id], false)

  const beforeDelete = doc.strokes.length
  removeStrokes(doc, [a.id, b.id])
  check(doc.strokes.length <= beforeDelete - 2, 'collective delete')

  const docPersist = emptyDocument()
  const s = sampleStroke(docPersist, [
    { x: 1, y: 2 },
    { x: 10, y: 20 },
  ])
  s.locked = true
  const text = serialize(docPersist)
  const loaded = parseDocument(text)
  check(loaded.strokes[0]?.locked === true, 'stroke lock survives serialize')

  const snapDoc = emptyDocument()
  const offGrid = sampleStroke(snapDoc, [
    { x: 13, y: 17 },
    { x: 47, y: 23 },
  ])
  const originSnap = snapshotStroke(offGrid)
  const nudgeRightSnap = nudgeStrokeSnapshotsWithObjectSnap(
    new Map([[offGrid.id, originSnap]]),
    20,
    0,
    true,
    20,
  ).get(offGrid.id)!
  check(strokeSnapshotRigidTranslation(originSnap, nudgeRightSnap), 'nudge with snap: rigid translation')
  check(Math.abs(nudgeRightSnap.points[0]!.y - 17) < 1e-6, 'nudge with snap: unmoved axis unchanged')
  const perPointSnapWouldBreak =
    Math.abs(nudgeRightSnap.points[1]!.x - (47 + (nudgeRightSnap.points[0]!.x - 13))) > 1e-3
  check(!perPointSnapWouldBreak, 'nudge with snap: second sample shares delta')

  const nudgeOff = nudgeStrokeSnapshotsWithObjectSnap(
    new Map([[offGrid.id, originSnap]]),
    20,
    0,
    false,
    20,
  ).get(offGrid.id)!
  check(
    nudgeOff.points[0]!.x === 33 && nudgeOff.points[1]!.x === 67,
    'nudge snap off: exact +20 on all samples',
  )

  for (const [ndx, ndy] of [
    [20, 0],
    [-20, 0],
    [0, 20],
    [0, -20],
  ] as const) {
    const base = snapshotStroke(offGrid)
    const nudged = nudgeStrokeSnapshotsWithObjectSnap(
      new Map([[offGrid.id, base]]),
      ndx,
      ndy,
      true,
      20,
    ).get(offGrid.id)!
    check(strokeSnapshotRigidTranslation(base, nudged), `nudge four-way rigid (${ndx},${ndy})`)
  }

  let repeat = snapshotStroke(offGrid)
  for (let i = 0; i < 3; i += 1) {
    const next = nudgeStrokeSnapshotsWithObjectSnap(new Map([[offGrid.id, repeat]]), 20, 0, true, 20).get(
      offGrid.id,
    )!
    check(strokeSnapshotRigidTranslation(repeat, next), `repeated nudge rigid step ${i}`)
    repeat = next
  }

  const multiDoc = emptyDocument()
  const mA = sampleStroke(multiDoc, [
    { x: 11, y: 9 },
    { x: 31, y: 29 },
  ])
  const mB = sampleStroke(multiDoc, [
    { x: 101, y: 49 },
    { x: 121, y: 69 },
  ])
  const relBefore = mB.points[0]!.x - mA.points[0]!.x
  const multiOrigins = new Map([
    [mA.id, snapshotStroke(mA)],
    [mB.id, snapshotStroke(mB)],
  ])
  const multiMoved = nudgeStrokeSnapshotsWithObjectSnap(multiOrigins, 0, 20, true, 20)
  check(strokeSnapshotRigidTranslation(multiOrigins.get(mA.id)!, multiMoved.get(mA.id)!), 'multi nudge A rigid')
  check(strokeSnapshotRigidTranslation(multiOrigins.get(mB.id)!, multiMoved.get(mB.id)!), 'multi nudge B rigid')
  const relAfter = multiMoved.get(mB.id)!.points[0]!.x - multiMoved.get(mA.id)!.points[0]!.x
  check(Math.abs(relAfter - relBefore) < 1e-6, 'multi nudge preserves relative placement')

  const bodyMove = collectiveTranslateStrokeSnapshots(new Map([[offGrid.id, originSnap]]), 12.5, -4.25)
  const bodyMoved = bodyMove.get(offGrid.id)!
  check(strokeSnapshotRigidTranslation(originSnap, bodyMoved), 'body-move translate (no per-point snap) rigid')

  const wronglyPerPoint = {
    ...originSnap,
    points: originSnap.points.map((p) => ({
      ...p,
      x: Math.round((p.x + 20) / 20) * 20,
      y: Math.round((p.y + 20) / 20) * 20,
    })),
  }
  check(
    !strokeSnapshotRigidTranslation(originSnap, wronglyPerPoint),
    'regression guard: per-point quantize fails rigid test',
  )
}