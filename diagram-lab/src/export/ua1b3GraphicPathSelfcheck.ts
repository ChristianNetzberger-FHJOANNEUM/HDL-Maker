/**
 * UA1b.3 — graphic path multi-select, clipboard, lock (pure/core).
 */
import { addGraphicPath, applyGraphicPathSnapshot, removeGraphicPaths } from '../core/commands'
import { setGraphicPathsLocked } from '../core/arrangement'
import { parseFragmentJson, serializeFragmentForClipboard } from '../core/clipboardFragment'
import { serialize, parseDocument } from '../core/document'
import {
  captureGraphicPathFragment,
  duplicateGraphicPaths,
  emptyDocument,
  fragmentHasPasteableContent,
  pasteFragment,
} from '../core/edit'
import type { GraphicPathCommit } from '../core/graphicPathTool'
import {
  collectiveInteractionBounds,
  collectiveMembersFromPaths,
  collectiveResizeFromPointer,
  collectiveTranslateSnapshots,
} from '../core/graphicPathCollectiveEdit'
import { snapshotGraphicPath } from '../core/graphicPathEdit'
import { resizeBoxProportional, resizeBoxUniform } from '../core/edit'

type Check = (ok: boolean, message: string) => void

function addFromWorld(
  doc: ReturnType<typeof emptyDocument>,
  world: { x: number; y: number }[],
  closed: boolean,
  mode: GraphicPathCommit['mode'],
) {
  const local = world.map((p) => ({ x: p.x - world[0]!.x, y: p.y - world[0]!.y }))
  return addGraphicPath(doc, {
    mode,
    closed,
    placement: { x: world[0]!.x, y: world[0]!.y },
    localPoints: local,
  })
}

export async function runUa1b3GraphicPathSelfcheck(check: Check): Promise<void> {
  const doc = emptyDocument()
  const a = addFromWorld(doc, [{ x: 0, y: 0 }, { x: 80, y: 0 }], false, 'line')
  const b = addFromWorld(doc, [{ x: 20, y: 40 }, { x: 20, y: 100 }], false, 'line')
  const origins = new Map([
    [a.id, snapshotGraphicPath(a)],
    [b.id, snapshotGraphicPath(b)],
  ])
  const moved = collectiveTranslateSnapshots(origins, 10, 5)
  for (const [id, snap] of moved) check(applyGraphicPathSnapshot(doc, id, snap), 'collective translate applies')
  check(a.x === 10 && b.x === 30, 'collective translate preserves relative layout')

  const members = collectiveMembersFromPaths([a, b])
  const ibox = collectiveInteractionBounds([a, b], 8)
  const resized = collectiveResizeFromPointer(
    members,
    ibox,
    'se',
    { x: ibox.x + ibox.width + 40, y: ibox.y + ibox.height + 20 },
    false,
    8,
    false,
    8,
  )
  check(!('reason' in resized), 'collective free resize')
  if (!('reason' in resized)) {
    for (const [id, snap] of resized) check(applyGraphicPathSnapshot(doc, id, snap), 'collective resize apply')
  }

  const frag = captureGraphicPathFragment(doc, [a.id, b.id])
  check(frag.blocks.length === 0 && frag.graphicPaths?.length === 2, 'path fragment capture')
  const json = serializeFragmentForClipboard(frag)
  const round = parseFragmentJson(json)
  check(round !== null && fragmentHasPasteableContent(round), 'fragment clipboard round-trip')
  const doc2 = emptyDocument()
  const pasted = pasteFragment(doc2, round!, 5, 5)
  check(pasted.length === 2, 'paste two paths')
  check(pasted.every((id) => doc2.graphicPaths.some((p) => p.id === id)), 'fresh path ids')
  check(
    doc2.graphicPaths[0]!.points !== frag.graphicPaths![0]!.points,
    'independent point arrays on paste',
  )

  const dup = duplicateGraphicPaths(doc, [a.id], 20, 20)
  check(dup.length === 1 && dup[0] !== a.id, 'duplicate fresh id')
  setGraphicPathsLocked(doc, [a.id], true)
  const dupLocked = duplicateGraphicPaths(doc, [a.id], 5, 5)
  const lockedCopy = doc.graphicPaths.find((p) => p.id === dupLocked[0])
  check(lockedCopy?.locked === true, 'duplicate preserves source lock state')

  const origin = { x: 0, y: 0, width: 180, height: 90 }
  const uniform = resizeBoxUniform(origin, 'se', { x: 200, y: 150 }, false, 8)
  const proportional = resizeBoxProportional(origin, 'se', { x: 200, y: 150 }, false, 8)
  check(Math.abs(uniform.width - uniform.height) < 1e-6, 'uniform resize forces square box')
  check(Math.abs(proportional.width / proportional.height - 2) < 0.2, 'proportional resize keeps aspect on landscape box')
  check(parseFragmentJson('{ bad') === null, 'malformed fragment rejected')

  setGraphicPathsLocked(doc, [a.id], true)
  check(a.locked === true, 'lock persists on model')
  check(applyGraphicPathSnapshot(doc, a.id, snapshotGraphicPath(a)) === false, 'locked blocks snapshot apply')
  setGraphicPathsLocked(doc, [a.id], false)
  check(a.locked !== true, 'unlock clears property')

  const beforeDelete = doc.graphicPaths.length
  removeGraphicPaths(doc, [a.id, b.id])
  check(doc.graphicPaths.length === beforeDelete - 2, 'collective delete count')

  const legacy = parseFragmentJson(
    JSON.stringify({ v: 1, fragment: { blocks: [], ports: [], nets: [], junctions: [], segments: [], labels: [], group: null, groupName: null } }),
  )
  check(legacy !== null && !fragmentHasPasteableContent(legacy), 'empty legacy fragment parses without paths')

  const docPersist = emptyDocument()
  const p = addFromWorld(docPersist, [{ x: -10, y: 5 }, { x: 30, y: 5 }], false, 'line')
  p.locked = true
  const text = serialize(docPersist)
  const loaded = parseDocument(text)
  check(loaded.graphicPaths[0]?.locked === true, 'lock survives serialize')
}