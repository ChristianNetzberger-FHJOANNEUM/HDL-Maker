/**
 * OPT-4.0-A3 — Select All (Ctrl/Cmd+A) policy on active sheet blocks.
 */

import { documentById } from './component'
import { parseDocument, serialize, type DiagramDocument } from './document'
import { moveBlocksGroup } from './geometry'
import {
  loadOpt4aJunctionWaypointProject,
  OPT4A_BLOCK_IDS,
  OPT4A_ROOT_DOC_ID,
} from '../bench/correctnessFixtures'
import {
  assertUniformRigidGroupTranslation,
  captureOpt4aGeometryBaseline,
} from './opt4aSelfcheck'
import {
  blockSelectAllBlockedByGesture,
  isSelectAllChord,
  selectAllKeyboardAction,
  selectAllUnlockedBlockIds,
} from '../view/interactionPolicy'

type Check = (ok: boolean, message: string) => void

function withLockedBlock(sheet: DiagramDocument, blockId: string): DiagramDocument {
  const doc = parseDocument(serialize(sheet))
  const block = doc.blocks.find((item) => item.id === blockId)
  if (block) block.locked = true
  return doc
}

export function runOpt4a3SelectAllSelfcheck(check: Check): void {
  const project = loadOpt4aJunctionWaypointProject()
  const root = documentById(project, OPT4A_ROOT_DOC_ID)!
  const allUnlocked = selectAllUnlockedBlockIds(root.blocks)

  check(allUnlocked.length === OPT4A_BLOCK_IDS.length, 'OPT-4.0-A3 root: five unlocked blocks')
  check(
    [...allUnlocked].sort().join() === [...OPT4A_BLOCK_IDS].sort().join(),
    'OPT-4.0-A3 root Select All ids match fixture',
  )

  const lockedSheet = withLockedBlock(root, OPT4A_BLOCK_IDS[0]!)
  const withLock = selectAllUnlockedBlockIds(lockedSheet.blocks)
  check(withLock.length === OPT4A_BLOCK_IDS.length - 1, 'OPT-4.0-A3 locked block excluded')
  check(!withLock.includes(OPT4A_BLOCK_IDS[0]!), 'OPT-4.0-A3 locked id absent')

  const child = project.documents.find((item) => item.id !== OPT4A_ROOT_DOC_ID && item.blocks.length === 1)
  check(child !== undefined, 'OPT-4.0-A3 child sheet present')
  if (child) {
    const childIds = selectAllUnlockedBlockIds(child.blocks)
    check(childIds.length === 1, 'OPT-4.0-A3 active-sheet scope: one block on child')
    check(!childIds.some((id) => OPT4A_BLOCK_IDS.includes(id as (typeof OPT4A_BLOCK_IDS)[number])), 'OPT-4.0-A3 child excludes root ids')
  }

  const empty = parseDocument(serialize(root))
  empty.blocks = []
  check(selectAllUnlockedBlockIds(empty.blocks).length === 0, 'OPT-4.0-A3 empty sheet')

  const twiceA = selectAllUnlockedBlockIds(root.blocks)
  const twiceB = selectAllUnlockedBlockIds(root.blocks)
  check(JSON.stringify(twiceA) === JSON.stringify(twiceB), 'OPT-4.0-A3 idempotent')

  const partial = new Set([OPT4A_BLOCK_IDS[0], OPT4A_BLOCK_IDS[2]])
  const replaced = new Set(selectAllUnlockedBlockIds(root.blocks))
  check(replaced.size === OPT4A_BLOCK_IDS.length, 'OPT-4.0-A3 replaces partial with full unlock set')
  check(
    [...partial].every((id) => replaced.has(id)) && replaced.size > partial.size,
    'OPT-4.0-A3 supersedes prior partial block selection',
  )

  check(selectAllKeyboardAction('text-editing') === 'native', 'OPT-4.0-A3-Fix1 text zone uses native Select All')
  check(selectAllKeyboardAction('diagram-surface') === 'diagram-blocks', 'OPT-4.0-A3-Fix1 diagram zone selects blocks')
  check(selectAllKeyboardAction('editor-chrome') === 'suppress-only', 'OPT-4.0-A3-Fix1 chrome suppresses browser Select All')
  check(selectAllKeyboardAction('unknown') === 'suppress-only', 'OPT-4.0-A3-Fix1 unknown suppresses browser Select All')
  check(isSelectAllChord('a', true), 'OPT-4.0-A3-Fix1 Ctrl+A chord')
  check(!isSelectAllChord('a', false), 'OPT-4.0-A3-Fix1 bare A ignored')

  check(blockSelectAllBlockedByGesture(true, false), 'OPT-4.0-A3 blocked during transaction gesture')
  check(blockSelectAllBlockedByGesture(false, true), 'OPT-4.0-A3 blocked during pointer manipulation')
  check(!blockSelectAllBlockedByGesture(false, false), 'OPT-4.0-A3 allowed when idle')

  const beforeSer = serialize(root)
  selectAllUnlockedBlockIds(root.blocks)
  check(serialize(root) === beforeSer, 'OPT-4.0-A3 selection helper does not mutate document')

  const dx = 11
  const dy = -7
  const rigidDoc = parseDocument(serialize(root))
  const rigidBefore = captureOpt4aGeometryBaseline(root)
  const placements = new Map<string, { x: number; y: number }>()
  for (const blockId of allUnlocked) {
    const home = rigidBefore.blockPositions[blockId]!
    placements.set(blockId, { x: home.x + dx, y: home.y + dy })
  }
  moveBlocksGroup(rigidDoc, placements)
  const rigidAfter = captureOpt4aGeometryBaseline(rigidDoc)
  const rigidErrs = assertUniformRigidGroupTranslation(rigidBefore, rigidAfter, new Set(allUnlocked), dx, dy)
  check(rigidErrs.length === 0, `OPT-4.0-A3 select-all-equivalent group move: ${rigidErrs[0] ?? 'ok'}`)
}