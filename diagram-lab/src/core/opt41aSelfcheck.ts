/**
 * OPT-4.1a — closure-local baseline restoration vs full-sheet clone.
 */

import { prepareRecipe } from '../bench/nodeMeasure'
import { documentById } from './component'
import { moveBlock, moveBlocksGroup } from './geometry'
import { computeBlockPlacementMutationHull } from './gestureClosureLocal'
import { serialize } from './document'
import { parseProject } from './project'
import { setBlockPlacementPreviewMovedIds } from './gestureGeometryContext'
import {
  resetEditingInstrumentation,
  snapshotEditingInstrumentation,
} from './editingInstrumentation'
import { setBenchInstrumentation } from './benchInstrumentation'
import { setForceSheetClonePreviewRestoreForTests, TransactionManager } from './transaction'
import { loadOpt4aJunctionWaypointProject, OPT4A_BLOCK_IDS, OPT4A_ROOT_DOC_ID } from '../bench/correctnessFixtures'
import { topologyStructuralDigest } from './geometryDependencyIndex'
import { assertSegmentEndpointConsistency } from './opt4aSubsetSelfcheck'
import { resetGeometryPlacementInstrumentation, snapshotGeometryPlacementInstrumentation } from './geometryPlacementInstrumentation'

type Check = (ok: boolean, message: string) => void

function beginBlockDrag(tm: TransactionManager, sheetId: string): void {
  const begun = tm.begin('block-drag', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  if (!begun.ok) throw new Error(begun.message)
}

export function runOpt41aSelfcheck(check: Check): void {
  setBenchInstrumentation(true)

  const prepared = prepareRecipe({ topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' })
  let live = parseProject(prepared.projectSerialized)
  const sheetId = live.rootDocumentId
  const block0 = prepared.recipeContext.block0Id
  const block1 = live.documents[0]!.blocks[1]!.id
  const home = prepared.recipeContext.block0Home
  const deltas = [
    { dx: 11, dy: 0 },
    { dx: -9, dy: 7 },
    { dx: 0, dy: 0 },
    { dx: 22, dy: -14 },
    { dx: 11, dy: 0 },
  ]

  const runTrajectory = (closure: boolean): string => {
    resetEditingInstrumentation()
    setForceSheetClonePreviewRestoreForTests(!closure)
    live = parseProject(prepared.projectSerialized)
    let project = live
    const tm = new TransactionManager({
      get: () => project,
      set: (next) => {
        project = next
        live = next
      },
    })
    beginBlockDrag(tm, sheetId)
    const beforeRef = documentById(project, sheetId)!.blocks.find((item) => item.id === block1)
    for (const { dx, dy } of deltas) {
      setBlockPlacementPreviewMovedIds(closure ? new Set([block0]) : null)
      tm.preview((proj) => {
        moveBlock(documentById(proj, sheetId)!, block0, home.x + dx, home.y + dy)
      })
    }
  const afterRef = documentById(project, sheetId)!.blocks.find((item) => item.id === block1)
    check(
      closure ? beforeRef === afterRef : true,
      closure ? 'OPT-4.1a C/75 unrelated block identity stable' : 'OPT-4.1a clone path baseline',
    )
    tm.cancel()
    return serialize(documentById(project, sheetId)!)
  }

  const closureSer = runTrajectory(true)
  const cloneSer = runTrajectory(false)
  check(closureSer === cloneSer, 'OPT-4.1a closure trajectory matches full-clone geometry fingerprint')

  setForceSheetClonePreviewRestoreForTests(false)
  resetEditingInstrumentation()
  live = parseProject(prepared.projectSerialized)
  let project = live
  const tm = new TransactionManager({
    get: () => project,
    set: (next) => {
      project = next
      live = next
    },
  })
  beginBlockDrag(tm, sheetId)
  setBlockPlacementPreviewMovedIds(new Set([block0]))
  tm.preview((proj) => moveBlock(documentById(proj, sheetId)!, block0, home.x + 5, home.y + 3))
  const snap = snapshotEditingInstrumentation()
  check(snap.projectPreviewClosureLocalRestores >= 1, 'OPT-4.1a closure restore counted')
  check(snap.projectPreviewActiveDocumentClones === 0, 'OPT-4.1a preview skips active document clone')
  tm.cancel()

  resetGeometryPlacementInstrumentation()
  setBenchInstrumentation(true)
  project = parseProject(prepared.projectSerialized)
  const sheet0 = documentById(project, sheetId)!
  const hullSingle = computeBlockPlacementMutationHull(sheet0, new Set([block0]))
  check(hullSingle.blockIds.length === 1, `OPT-4.1a C/75 hull blocks=${hullSingle.blockIds.length}`)
  check(hullSingle.segmentIds.length >= 1, `OPT-4.1a C/75 hull segments=${hullSingle.segmentIds.length}`)
  check(hullSingle.segmentIds.length < sheet0.segments.length, 'OPT-4.1a C/75 hull smaller than full sheet')

  const projRef = project
  const tm2 = new TransactionManager({
    get: () => project,
    set: (next) => {
      project = next
    },
  })
  beginBlockDrag(tm2, sheetId)
  const portOnOther = sheet0.ports.find((p) => p.blockId === block1)
  const segOutsideHull = sheet0.segments.find((s) => !hullSingle.segmentIds.includes(s.id))
  setBlockPlacementPreviewMovedIds(new Set([block0]))
  tm2.preview((proj) => moveBlock(documentById(proj, sheetId)!, block0, home.x + 9, home.y + 6))
  const geom = snapshotGeometryPlacementInstrumentation()
  check(project === projRef, 'OPT-4.1a project ref stable across closure preview')
  check(geom.refreshAllCalls === 0, 'OPT-4.1a no refreshAll')
  check(geom.refreshSegmentCalls >= 1, 'OPT-4.1a refreshSegment on placement')
  check(geom.topologyIndexReuses >= 1, 'OPT-4.1a topology index reused')
  if (portOnOther) {
    const portAfter = documentById(project, sheetId)!.ports.find((p) => p.id === portOnOther.id)
    check(portAfter === portOnOther, 'OPT-4.1a unaffected port ref stable')
  }
  if (segOutsideHull) {
    const segAfter = documentById(project, sheetId)!.segments.find((s) => s.id === segOutsideHull.id)
    check(segAfter === segOutsideHull, 'OPT-4.1a sample segment outside hull ref stable')
  }
  tm2.cancel()

  const opt4a = loadOpt4aJunctionWaypointProject()
  const root = documentById(opt4a, OPT4A_ROOT_DOC_ID)!
  const topo0 = topologyStructuralDigest(root)
  const hull = computeBlockPlacementMutationHull(root, new Set([OPT4A_BLOCK_IDS[0]!, OPT4A_BLOCK_IDS[1]!]))
  check(hull.blockIds.length === 2, 'OPT-4.1a hull includes moved blocks')
  check(hull.segmentIds.length > 0, 'OPT-4.1a hull has segments')

  let partial = parseProject(JSON.stringify(opt4a))
  let partialProj = partial
  const ptm = new TransactionManager({
    get: () => partialProj,
    set: (next) => {
      partialProj = next
      partial = next
    },
  })
  beginBlockDrag(ptm, OPT4A_ROOT_DOC_ID)
  const moved = new Set([OPT4A_BLOCK_IDS[2]!, OPT4A_BLOCK_IDS[4]!])
  const b0 = documentById(partialProj, OPT4A_ROOT_DOC_ID)!.blocks.find((b) => b.id === OPT4A_BLOCK_IDS[0]!)!
  setBlockPlacementPreviewMovedIds(moved)
  ptm.preview((proj) => {
    const sheet = documentById(proj, OPT4A_ROOT_DOC_ID)!
    const placements = new Map<string, { x: number; y: number }>()
    for (const id of moved) {
      const b = sheet.blocks.find((item) => item.id === id)!
      placements.set(id, { x: b.x + 13, y: b.y - 9 })
    }
    moveBlocksGroup(sheet, placements)
  })
  const stationary = documentById(partialProj, OPT4A_ROOT_DOC_ID)!.blocks.find((b) => b.id === OPT4A_BLOCK_IDS[0]!)!
  check(stationary.x === b0.x && stationary.y === b0.y, 'OPT-4.1a partial drag stationary block')
  const partialSheet = documentById(partialProj, OPT4A_ROOT_DOC_ID)!
  const partialEndpoints = assertSegmentEndpointConsistency(partialSheet)
  check(
    partialEndpoints.length === 0,
    `OPT-4.1a partial preview endpoints (${partialEndpoints[0] ?? 'ok'})`,
  )
  ptm.cancel()

  setForceSheetClonePreviewRestoreForTests(false)
  setBlockPlacementPreviewMovedIds(null)
}