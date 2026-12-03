/**
 * OPT-4.0-A2 — all 31 nonempty block subsets on junction-waypoint fixture.
 */

import { documentById } from './component'
import { parseDocument, serialize, type DiagramDocument } from './document'
import { moveBlocksGroup, endpointPoint } from './geometry'
import { topologyStructuralDigest } from './geometryDependencyIndex'
import {
  loadOpt4aJunctionWaypointProject,
  OPT4A_BLOCK_IDS,
  OPT4A_ROOT_DOC_ID,
} from '../bench/correctnessFixtures'
import {
  assertUniformRigidGroupTranslation,
  captureOpt4aGeometryBaseline,
  OPT4A_RIGID_TOL,
} from './opt4aSelfcheck'

/** Primary diagonal used in Fix3 delivery reporting. */
const PRIMARY_DX = 13
const PRIMARY_DY = -9

const SUBSET_DISPLACEMENT_VECTORS: ReadonlyArray<{ label: string; dx: number; dy: number }> = [
  { label: 'diag+', dx: PRIMARY_DX, dy: PRIMARY_DY },
  { label: 'h+', dx: 17, dy: 0 },
  { label: 'h-', dx: -17, dy: 0 },
  { label: 'v+', dx: 0, dy: 14 },
  { label: 'v-', dx: 0, dy: -14 },
  { label: 'diag-', dx: -11, dy: -16 },
  { label: 'zero', dx: 0, dy: 0 },
]

export function assertSegmentEndpointConsistency(doc: DiagramDocument, tol = 0.5): string[] {
  const errors: string[] = []
  for (const segment of doc.segments) {
    const start = endpointPoint(doc, segment.start)
    const end = endpointPoint(doc, segment.end)
    const p0 = segment.points[0]
    const p1 = segment.points[segment.points.length - 1]
    if (start && Math.hypot(start.x - p0.x, start.y - p0.y) > tol) {
      errors.push(`${segment.id}: start endpoint gap`)
    }
    if (end && Math.hypot(end.x - p1.x, end.y - p1.y) > tol) {
      errors.push(`${segment.id}: end endpoint gap`)
    }
  }
  return errors
}

function subsetLabel(ids: readonly string[]): string {
  return ids.map((id) => id.slice(-4)).join('+')
}

function enumerateSubsets(): string[][] {
  const ids = [...OPT4A_BLOCK_IDS]
  const out: string[][] = []
  for (let mask = 1; mask < 1 << ids.length; mask += 1) {
    out.push(ids.filter((_, index) => (mask & (1 << index)) !== 0))
  }
  return out
}

type Check = (ok: boolean, message: string) => void

function runOneSubset(
  sheet: DiagramDocument,
  topologyHome: string,
  movedIds: readonly string[],
  vectorLabel: string,
  dx: number,
  dy: number,
  check: Check,
): void {
  const moved = new Set(movedIds)
  const before = captureOpt4aGeometryBaseline(sheet)
  const doc = parseDocument(serialize(sheet))
  const placements = new Map<string, { x: number; y: number }>()
  for (const blockId of movedIds) {
    const home = before.blockPositions[blockId]!
    placements.set(blockId, { x: home.x + dx, y: home.y + dy })
  }
  moveBlocksGroup(doc, placements)

  const tag = `OPT-4.0-A2 ${vectorLabel} ${subsetLabel(movedIds)}`

  const endpointErrs = assertSegmentEndpointConsistency(doc)
  const topoOk = topologyStructuralDigest(doc) === topologyHome
  if (moved.size === OPT4A_BLOCK_IDS.length) {
    check(topoOk, `${tag}: topology preserved`)
  } else {
    check(topoOk || endpointErrs.length === 0, `${tag}: partial move preserves endpoints (${endpointErrs[0] ?? 'digest changed, endpoints ok'})`)
  }

  if (dx === 0 && dy === 0) {
    const after = captureOpt4aGeometryBaseline(doc)
    check(
      JSON.stringify(after) === JSON.stringify(before),
      `${tag}: zero displacement is full geometry no-op`,
    )
    return
  }

  for (const blockId of OPT4A_BLOCK_IDS) {
    const b = before.blockPositions[blockId]!
    const a = doc.blocks.find((item) => item.id === blockId)!
    if (moved.has(blockId)) {
      const bdx = a.x - b.x
      const bdy = a.y - b.y
      if (Math.abs(bdx - dx) > OPT4A_RIGID_TOL || Math.abs(bdy - dy) > OPT4A_RIGID_TOL) {
        check(false, `${tag}: block ${blockId} placement`)
        continue
      }
    } else if (Math.abs(a.x - b.x) > OPT4A_RIGID_TOL || Math.abs(a.y - b.y) > OPT4A_RIGID_TOL) {
      check(false, `${tag}: stationary block ${blockId} moved`)
    }
  }

  check(endpointErrs.length === 0, `${tag}: endpoints ${endpointErrs[0] ?? 'ok'}`)

  if (moved.size === OPT4A_BLOCK_IDS.length) {
    const after = captureOpt4aGeometryBaseline(doc)
    const rigidErrs = assertUniformRigidGroupTranslation(before, after, moved, dx, dy)
    check(rigidErrs.length === 0, `${tag}: full rigid ${rigidErrs[0] ?? 'ok'}`)
  }
}

export function runOpt4aSubsetSelfcheck(check: Check): void {
  const sheet = documentById(loadOpt4aJunctionWaypointProject(), OPT4A_ROOT_DOC_ID)!
  const topologyHome = topologyStructuralDigest(sheet)
  const subsets = enumerateSubsets()
  check(subsets.length === 31, 'OPT-4.0-A2 subset count is 31')

  for (const { label, dx, dy } of SUBSET_DISPLACEMENT_VECTORS) {
    for (const movedIds of subsets) {
      runOneSubset(sheet, topologyHome, movedIds, label, dx, dy, check)
    }
  }

  const circlePair = ['blk_8e781fac9f8f', 'blk_077fbebbb5f1']
  const pairDoc = parseDocument(serialize(sheet))
  const pairBefore = captureOpt4aGeometryBaseline(sheet)
  const pairPlacements = new Map(
    circlePair.map((id) => {
      const home = pairBefore.blockPositions[id]!
      return [id, { x: home.x + 22, y: home.y + 14 }]
    }),
  )
  moveBlocksGroup(pairDoc, pairPlacements)
  const jnc = pairBefore.junctionPositions.jnc_c12b9e91209d
  const jncAfter = pairDoc.junctions.find((item) => item.id === 'jnc_c12b9e91209d')
  check(
    jnc !== undefined &&
      jncAfter !== undefined &&
      Math.abs(jncAfter.x - jnc.x) < OPT4A_RIGID_TOL &&
      Math.abs(jncAfter.y - jnc.y) < OPT4A_RIGID_TOL,
    'OPT-4.0-A2 R3 pair: stationary junction jnc_c12b9e91209d',
  )

  const portPortRigidIds = new Set(['blk_536ee8718649', 'blk_4df8ee0d3e72'])
  const ppDoc = parseDocument(serialize(sheet))
  const ppBefore = captureOpt4aGeometryBaseline(sheet)
  const ppDx = 8
  const ppDy = -6
  const ppPlacements = new Map(
    [...portPortRigidIds].map((id) => {
      const home = ppBefore.blockPositions[id]!
      return [id, { x: home.x + ppDx, y: home.y + ppDy }]
    }),
  )
  moveBlocksGroup(ppDoc, ppPlacements)
  const segRigid = ppDoc.segments.find((s) => s.id === 'seg_2f5be285e404')
  const segRigidBefore = ppBefore.segmentPoints.seg_2f5be285e404
  check(segRigid !== undefined && segRigidBefore !== undefined, 'OPT-4.0-A2 Port–Port pair segment present')
  if (segRigid && segRigidBefore) {
    let rigidOk = true
    for (let i = 0; i < segRigidBefore.length; i += 1) {
      const pb = segRigidBefore[i]!
      const pa = segRigid.points[i]!
      if (
        Math.abs(pa.x - pb.x - ppDx) > OPT4A_RIGID_TOL ||
        Math.abs(pa.y - pb.y - ppDy) > OPT4A_RIGID_TOL
      ) {
        rigidOk = false
        break
      }
    }
    check(rigidOk, 'OPT-4.0-A2 partial move: Port–Port component rigid within moved pair')
  }
}