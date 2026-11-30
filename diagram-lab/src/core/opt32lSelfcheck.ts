/**
 * OPT-3.2-L-Fix — label canonical placement parity + refreshAll idempotence.
 */

import { prepareRecipe } from '../bench/nodeMeasure'
import {
  loadMyTest1M8Project,
  loadMyTest1Project,
  G3_BLOCK_IDS,
  G3_ROOT_DOC_ID,
  M8_BOUNDARY_BLOCK_ID,
  M8_CHILD_DOC_ID,
} from '../bench/correctnessFixtures'
import { documentById } from './component'
import { parseDocument, serialize } from './document'
import {
  blockPlacementRefreshClosure,
  buildGeometryTopologyIndex,
  buildGeometryWorkingLookup,
} from './geometryDependencyIndex'
import {
  labelPlacement,
  labelPlacementWithLiveEndsScratch,
  moveBlock,
  moveBlocksGroup,
  refreshAll,
  segmentLabelPoint,
} from './geometry'
import { setBlockFields } from './edit'
import { parseProject } from './project'

type Check = (ok: boolean, message: string) => void

function cloneDoc(doc: import('./document').DiagramDocument) {
  return parseDocument(serialize(doc))
}

const EXACT_EPS = 1e-6

function pointsEqual(a: { x: number; y: number } | null, b: { x: number; y: number } | null, eps: number): boolean {
  if (!a || !b) return a === b
  return Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps
}

function assertLabelParityForSegmentIds(
  check: Check,
  sheet: import('./document').DiagramDocument,
  segmentIds: ReadonlySet<string>,
  context: string,
): void {
  let count = 0
  for (const label of sheet.labels) {
    if (label.anchor.kind !== 'segment' || !segmentIds.has(label.anchor.segmentId)) continue
    count += 1
    const direct = labelPlacement(sheet, label.id)
    const scratch = labelPlacementWithLiveEndsScratch(sheet, label.id)
    if (!pointsEqual(direct, scratch, EXACT_EPS)) {
      check(
        false,
        `${context}: label ${label.id} on ${label.anchor.segmentId} parity failed direct=(${direct?.x},${direct?.y}) scratch=(${scratch?.x},${scratch?.y})`,
      )
    }
  }
  check(count > 0, `${context}: tested ${count} label(s) on selected segments`)
  check(true, `${context}: scratch parity eps<=${EXACT_EPS}`)
}

function assertAllSegmentLabelsParity(check: Check, sheet: import('./document').DiagramDocument, context: string): void {
  const ids = new Set(sheet.segments.map((segment) => segment.id))
  assertLabelParityForSegmentIds(check, sheet, ids, context)
}

function assertMatchesWirePolyline(check: Check, sheet: import('./document').DiagramDocument, context: string): void {
  let count = 0
  for (const label of sheet.labels) {
    if (label.anchor.kind !== 'segment') continue
    count += 1
    const anchor = label.anchor
    if (anchor.kind !== 'segment') continue
    const segment = sheet.segments.find((item) => item.id === anchor.segmentId)
    if (!segment) {
      check(false, `${context}: missing segment for ${label.id}`)
      continue
    }
    const fromPoints = segmentLabelPoint(
      segment.points.map((point) => ({ ...point })),
      anchor,
    )
    const placed = labelPlacement(sheet, label.id)
  check(pointsEqual(fromPoints, placed, EXACT_EPS), `${context}: label ${label.id} matches wire polyline`)
  }
  check(count > 0, `${context}: wire-alignment label count`)
}

export function runOpt32lSelfcheck(check: Check): void {
  const c75Prepared = prepareRecipe({ topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' })
  const c75 = parseProject(c75Prepared.projectSerialized).documents[0]!
  refreshAll(c75)
  assertAllSegmentLabelsParity(check, c75, 'OPT-3.2-L C/75 after refreshAll')
  assertMatchesWirePolyline(check, c75, 'OPT-3.2-L C/75 wire alignment baseline')

  const block0 = c75Prepared.recipeContext.block0Id
  const home = c75Prepared.recipeContext.block0Home
  const moved = cloneDoc(c75)
  moveBlock(moved, block0, home.x + 31, home.y + 7)
  const topo = buildGeometryTopologyIndex(moved)
  const lookup = buildGeometryWorkingLookup(moved)
  const closure = new Set(blockPlacementRefreshClosure(topo, lookup, new Set([block0])))
  assertLabelParityForSegmentIds(check, moved, closure, 'OPT-3.2-L C/75 after moveBlock (closure)')
  assertMatchesWirePolyline(check, moved, 'OPT-3.2-L C/75 wire alignment after move')

  const g3 = loadMyTest1Project()
  const g3Sheet = documentById(g3, G3_ROOT_DOC_ID)!
  refreshAll(g3Sheet)
  const placements = new Map<string, { x: number; y: number }>()
  for (const bid of G3_BLOCK_IDS) {
    const b = g3Sheet.blocks.find((x) => x.id === bid)!
    placements.set(bid, { x: b.x - 40, y: b.y + 15 })
  }
  const g3Moved = cloneDoc(g3Sheet)
  moveBlocksGroup(g3Moved, placements)
  refreshAll(g3Moved)
  assertAllSegmentLabelsParity(check, g3Moved, 'OPT-3.2-L G3 after move+refreshAll')

  const m8 = loadMyTest1M8Project()
  const child = documentById(m8, M8_CHILD_DOC_ID)!
  refreshAll(child)
  const boundary = child.blocks.find((b) => b.id === M8_BOUNDARY_BLOCK_ID)!
  const m8Moved = cloneDoc(child)
  moveBlock(m8Moved, M8_BOUNDARY_BLOCK_ID, boundary.x - 8, boundary.y + 5)
  refreshAll(m8Moved)
  assertAllSegmentLabelsParity(check, m8Moved, 'OPT-3.2-L M8 after move+refreshAll')

  const resizeDoc = cloneDoc(parseProject(prepareRecipe({ topology: 'C', blocks: 25, seed: 1, geometry: 'simple', wiring: 'stubs' }).projectSerialized).documents[0]!)
  refreshAll(resizeDoc)
  const rb = resizeDoc.blocks[0]!
  setBlockFields(resizeDoc, rb.id, { width: rb.width + 20, height: rb.height + 12 })
  assertAllSegmentLabelsParity(check, resizeDoc, 'OPT-3.2-L after resize setBlockFields')

  const c75fresh = parseProject(prepareRecipe({ topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' }).projectSerialized).documents[0]!
  const d0 = serialize(c75fresh)
  refreshAll(c75fresh)
  const d1 = serialize(c75fresh)
  const d1Doc = parseDocument(d1)
  refreshAll(d1Doc)
  const d2 = serialize(d1Doc)
  check(d1 === d2, 'OPT-3.2-L: consecutive refreshAll is idempotent (D1 === D2)')
  const d0Doc = parseDocument(d0)
  refreshAll(d0Doc)
  check(serialize(d0Doc) === d1, 'OPT-3.2-L: refreshAll from benchgen reaches fixed point (D0→D1 equals prior D1)')
}