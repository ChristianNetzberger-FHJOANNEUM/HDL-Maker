/**
 * OPT-4.0-A1 — uniform group translation (junction + branched wires).
 */

import { documentById } from './component'
import { parseDocument, serialize, type DiagramDocument, type Point } from './document'
import { moveBlock, moveBlocksGroup, setBlockPlacementRefreshModeForTests } from './geometry'
import { parseProject, serializeProject } from './project'
import { TransactionManager } from './transaction'
import {
  G3_BLOCK_IDS,
  G3_ROOT_DOC_ID,
  loadMyTest1Project,
  loadOpt4aJunctionWaypointProject,
  OPT4A_BLOCK_IDS,
  OPT4A_ROOT_DOC_ID,
} from '../bench/correctnessFixtures'
import { resetGeometryPlacementInstrumentation, snapshotGeometryPlacementInstrumentation } from './geometryPlacementInstrumentation'

export const OPT4A_RIGID_TOL = 0.02

export type Opt4aGeometryBaseline = {
  blockPositions: Record<string, Point>
  junctionPositions: Record<string, Point>
  segmentPoints: Record<string, readonly { x: number; y: number; fixed?: boolean }[]>
}

export function captureOpt4aGeometryBaseline(doc: DiagramDocument): Opt4aGeometryBaseline {
  const blockPositions: Record<string, Point> = {}
  for (const block of doc.blocks) blockPositions[block.id] = { x: block.x, y: block.y }
  const junctionPositions: Record<string, Point> = {}
  for (const junction of doc.junctions) junctionPositions[junction.id] = { x: junction.x, y: junction.y }
  const segmentPoints: Opt4aGeometryBaseline['segmentPoints'] = {}
  for (const segment of doc.segments) {
    segmentPoints[segment.id] = segment.points.map((p) => ({ x: p.x, y: p.y, fixed: p.fixed }))
  }
  return { blockPositions, junctionPositions, segmentPoints }
}

export function assertUniformRigidGroupTranslation(
  before: Opt4aGeometryBaseline,
  after: Opt4aGeometryBaseline,
  movedBlockIds: ReadonlySet<string>,
  dx: number,
  dy: number,
  tol = OPT4A_RIGID_TOL,
): string[] {
  const errors: string[] = []
  for (const blockId of movedBlockIds) {
    const b = before.blockPositions[blockId]
    const a = after.blockPositions[blockId]
    if (!b || !a) {
      errors.push(`block ${blockId} missing in baseline`)
      continue
    }
    if (Math.abs(a.x - b.x - dx) > tol || Math.abs(a.y - b.y - dy) > tol) {
      errors.push(`block ${blockId} expected Δ(${dx},${dy}) got (${a.x - b.x},${a.y - b.y})`)
    }
  }
  for (const [junctionId, b] of Object.entries(before.junctionPositions)) {
    const a = after.junctionPositions[junctionId]
    if (!a) {
      errors.push(`junction ${junctionId} missing after`)
      continue
    }
    if (Math.abs(a.x - b.x - dx) > tol || Math.abs(a.y - b.y - dy) > tol) {
      errors.push(`junction ${junctionId} expected Δ(${dx},${dy}) got (${a.x - b.x},${a.y - b.y})`)
    }
  }
  for (const [segId, pointsBefore] of Object.entries(before.segmentPoints)) {
    const pointsAfter = after.segmentPoints[segId]
    if (!pointsAfter) {
      errors.push(`segment ${segId} missing after`)
      continue
    }
    if (pointsAfter.length !== pointsBefore.length) {
      errors.push(`segment ${segId} point count ${pointsBefore.length} → ${pointsAfter.length}`)
      continue
    }
    for (let i = 0; i < pointsBefore.length; i += 1) {
      const pb = pointsBefore[i]!
      const pa = pointsAfter[i]!
      if (Boolean(pb.fixed) !== Boolean(pa.fixed)) {
        errors.push(`segment ${segId}[${i}] fixed flag changed`)
      }
      if (Math.abs(pa.x - pb.x - dx) > tol || Math.abs(pa.y - pb.y - dy) > tol) {
        errors.push(`segment ${segId}[${i}] expected Δ(${dx},${dy})`)
        break
      }
    }
  }
  return errors
}

type Check = (ok: boolean, message: string) => void

function cloneDoc(doc: DiagramDocument): DiagramDocument {
  return parseDocument(serialize(doc))
}

export function runOpt4aSelfcheck(check: Check): void {
  setBlockPlacementRefreshModeForTests('incremental')
  const project = loadOpt4aJunctionWaypointProject()
  const sheet = documentById(project, OPT4A_ROOT_DOC_ID)!
  const dx = 37
  const dy = -22

  const fullFive = cloneDoc(sheet)
  const beforeFive = captureOpt4aGeometryBaseline(fullFive)
  const placements = new Map<string, Point>()
  for (const blockId of OPT4A_BLOCK_IDS) {
    const home = beforeFive.blockPositions[blockId]!
    placements.set(blockId, { x: home.x + dx, y: home.y + dy })
  }
  moveBlocksGroup(fullFive, placements)
  const afterFive = captureOpt4aGeometryBaseline(fullFive)
  const errsFive = assertUniformRigidGroupTranslation(beforeFive, afterFive, new Set(OPT4A_BLOCK_IDS), dx, dy)
  check(errsFive.length === 0, `OPT-4.0-A1 five-block rigid: ${errsFive[0] ?? 'ok'}`)
  check(fullFive.segments.length === 20, 'OPT-4.0-A1 fixture has 20 segments')
  check(fullFive.junctions.length === 4, 'OPT-4.0-A1 fixture has 4 junctions')

  const partial = cloneDoc(sheet)
  const partialId = OPT4A_BLOCK_IDS[1]!
  const home = partial.blocks.find((b) => b.id === partialId)!
  moveBlock(partial, partialId, home.x + 11, home.y + 7)
  check(
    partial.segments.length === sheet.segments.length,
    'OPT-4.0-A1 single-block move preserves segment count',
  )

  const g3Sheet = documentById(loadMyTest1Project(), G3_ROOT_DOC_ID)!
  const g3Clone = cloneDoc(g3Sheet)
  const g3Before = captureOpt4aGeometryBaseline(g3Clone)
  const g3Dx = 5
  const g3Dy = 5
  const g3Placements = new Map<string, Point>()
  for (const bid of G3_BLOCK_IDS) {
    const home = g3Before.blockPositions[bid]!
    g3Placements.set(bid, { x: home.x + g3Dx, y: home.y + g3Dy })
  }
  moveBlocksGroup(g3Clone, g3Placements)
  const g3After = captureOpt4aGeometryBaseline(g3Clone)
  const g3Errs = assertUniformRigidGroupTranslation(g3Before, g3After, new Set(G3_BLOCK_IDS), g3Dx, g3Dy)
  check(g3Errs.length === 0, `OPT-4.0-A1 G3 three-block group: ${g3Errs[0] ?? 'ok'}`)

  let live = parseProject(serializeProject(project))
  const tm = new TransactionManager({
    get: () => live,
    set: (next) => {
      live = next
    },
  })
  resetGeometryPlacementInstrumentation()
  const previewDx = 12
  const previewDy = 8
  const previewBefore = captureOpt4aGeometryBaseline(documentById(live, OPT4A_ROOT_DOC_ID)!)
  tm.begin('block-drag', { activeDocumentId: OPT4A_ROOT_DOC_ID, previewRestore: 'sheet-local' })
  for (let step = 1; step <= 4; step += 1) {
    tm.preview((proj) => {
      const draft = documentById(proj, OPT4A_ROOT_DOC_ID)!
      const stepPlacements = new Map<string, Point>()
      for (const blockId of OPT4A_BLOCK_IDS) {
        const homePos = previewBefore.blockPositions[blockId]!
        stepPlacements.set(blockId, { x: homePos.x + previewDx * step, y: homePos.y + previewDy * step })
      }
      moveBlocksGroup(draft, stepPlacements)
    })
  }
  const mid = captureOpt4aGeometryBaseline(documentById(live, OPT4A_ROOT_DOC_ID)!)
  const previewErrs = assertUniformRigidGroupTranslation(
    previewBefore,
    mid,
    new Set(OPT4A_BLOCK_IDS),
    previewDx * 4,
    previewDy * 4,
  )
  check(previewErrs.length === 0, `OPT-4.0-A1 preview rigid: ${previewErrs[0] ?? 'ok'}`)
  tm.commit()
  const committed = captureOpt4aGeometryBaseline(documentById(live, OPT4A_ROOT_DOC_ID)!)
  const commitErrs = assertUniformRigidGroupTranslation(
    previewBefore,
    committed,
    new Set(OPT4A_BLOCK_IDS),
    previewDx * 4,
    previewDy * 4,
  )
  check(commitErrs.length === 0, `OPT-4.0-A1 commit rigid: ${commitErrs[0] ?? 'ok'}`)
  const snap = snapshotGeometryPlacementInstrumentation()
  check(snap.refreshAllCalls === 0, 'OPT-4.0-A1 no refreshAll during uniform group placement')
  tm.cancel()

  const stabilityProject = parseProject(serializeProject(loadOpt4aJunctionWaypointProject()))
  let stabilityLive = stabilityProject
  const stabilityTm = new TransactionManager({
    get: () => stabilityLive,
    set: (next) => {
      stabilityLive = next
    },
  })
  const stabilityBefore = captureOpt4aGeometryBaseline(documentById(stabilityLive, OPT4A_ROOT_DOC_ID)!)
  const applyDelta = (proj: typeof stabilityProject, dx: number, dy: number) => {
    const draft = documentById(proj, OPT4A_ROOT_DOC_ID)!
    const placements = new Map<string, Point>()
    for (const blockId of OPT4A_BLOCK_IDS) {
      const home = stabilityBefore.blockPositions[blockId]!
      placements.set(blockId, { x: home.x + dx, y: home.y + dy })
    }
    moveBlocksGroup(draft, placements)
  }
  stabilityTm.begin('block-drag', { activeDocumentId: OPT4A_ROOT_DOC_ID, previewRestore: 'sheet-local' })
  const idemDx = 19
  const idemDy = -11
  stabilityTm.preview((proj) => applyDelta(proj, idemDx, idemDy))
  const idemSnapA = captureOpt4aGeometryBaseline(documentById(stabilityLive, OPT4A_ROOT_DOC_ID)!)
  stabilityTm.preview((proj) => applyDelta(proj, idemDx, idemDy))
  const idemSnapB = captureOpt4aGeometryBaseline(documentById(stabilityLive, OPT4A_ROOT_DOC_ID)!)
  check(
    JSON.stringify(idemSnapA) === JSON.stringify(idemSnapB),
    'OPT-4.0-A1-Fix2 preview idempotent at equal displacement',
  )
  stabilityTm.preview((proj) => applyDelta(proj, 33, 7))
  stabilityTm.preview((proj) => applyDelta(proj, idemDx, idemDy))
  const trajBack = captureOpt4aGeometryBaseline(documentById(stabilityLive, OPT4A_ROOT_DOC_ID)!)
  const trajErrs = assertUniformRigidGroupTranslation(stabilityBefore, trajBack, new Set(OPT4A_BLOCK_IDS), idemDx, idemDy)
  check(trajErrs.length === 0, `OPT-4.0-A1-Fix2 trajectory independence: ${trajErrs[0] ?? 'ok'}`)
  stabilityTm.preview((proj) => applyDelta(proj, 0, 0))
  const zeroSnap = captureOpt4aGeometryBaseline(documentById(stabilityLive, OPT4A_ROOT_DOC_ID)!)
  check(
    JSON.stringify(stabilityBefore) === JSON.stringify(zeroSnap),
    'OPT-4.0-A1-Fix2 return-to-zero restores gesture baseline geometry',
  )
  stabilityTm.cancel()

  const fixture = loadOpt4aJunctionWaypointProject()
  check(
    documentById(fixture, OPT4A_ROOT_DOC_ID)!.junctions.some((j) => j.id === 'jnc_b95b9fcfbac2'),
    'OPT-4.0-A1 junction fixture wired',
  )
}