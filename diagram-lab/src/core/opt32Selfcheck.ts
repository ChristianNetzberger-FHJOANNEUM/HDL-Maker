/**
 * OPT-3.2 differential + structural regressions (test-only full refresh mode).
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
import { moveBlock, moveBlocksGroup, setBlockPlacementRefreshModeForTests } from './geometry'
import {
  blockPlacementRefreshClosure,
  buildGeometryTopologyIndex,
  buildGeometryWorkingLookup,
} from './geometryDependencyIndex'
import { parseProject, serializeProject } from './project'
import { setBenchInstrumentation } from './benchInstrumentation'
import { resetGeometryPlacementInstrumentation, snapshotGeometryPlacementInstrumentation } from './geometryPlacementInstrumentation'
import { TransactionManager } from './transaction'

type Check = (ok: boolean, message: string) => void

function cloneDoc(doc: ReturnType<typeof parseDocument>) {
  return parseDocument(serialize(doc))
}

function compareAfterPlacement(
  check: Check,
  label: string,
  before: import('./document').DiagramDocument,
  movedBlockIds: ReadonlySet<string>,
  apply: (doc: import('./document').DiagramDocument) => void,
): void {
  const fullDoc = cloneDoc(before)
  const incrDoc = cloneDoc(before)
  setBlockPlacementRefreshModeForTests('full')
  apply(fullDoc)
  setBlockPlacementRefreshModeForTests('incremental')
  apply(incrDoc)
  setBlockPlacementRefreshModeForTests('incremental')
  check(JSON.stringify(fullDoc.blocks) === JSON.stringify(incrDoc.blocks), `${label}: block geometry matches full refresh`)
  const topo = buildGeometryTopologyIndex(before)
  const lookupFull = buildGeometryWorkingLookup(fullDoc)
  const lookupIncr = buildGeometryWorkingLookup(incrDoc)
  const closure = blockPlacementRefreshClosure(topo, lookupFull, movedBlockIds)
  for (const segId of closure) {
    const sf = lookupFull.segmentById.get(segId)
    const si = lookupIncr.segmentById.get(segId)
    if (!sf || !si) {
      check(false, `${label}: missing closure segment ${segId}`)
      continue
    }
    check(JSON.stringify(sf) === JSON.stringify(si), `${label}: closure segment ${segId} matches full refresh`)
  }
}

export function runOpt32Selfcheck(check: Check): void {
  setBenchInstrumentation(true)
  setBlockPlacementRefreshModeForTests('incremental')

  const recipes = [
    { blocks: 25 as const, name: 'C/25' },
    { blocks: 50 as const, name: 'C/50' },
    { blocks: 75 as const, name: 'C/75' },
  ] as const
  for (const recipe of recipes) {
    const prepared = prepareRecipe({ topology: 'C', blocks: recipe.blocks, seed: 1, geometry: 'simple', wiring: 'stubs' })
    const doc = parseProject(prepared.projectSerialized).documents[0]!
    const block0 = prepared.recipeContext.block0Id
    const home = prepared.recipeContext.block0Home
    compareAfterPlacement(check, `OPT-3.2 ${recipe.name} single block`, doc, new Set([block0]), (d) =>
      moveBlock(d, block0, home.x + 17, home.y + 11),
    )
  }

  const g3 = loadMyTest1Project()
  const g3Sheet = documentById(g3, G3_ROOT_DOC_ID)!
  const g3Placements = new Map<string, { x: number; y: number }>()
  for (const bid of G3_BLOCK_IDS) {
    const b = g3Sheet.blocks.find((x) => x.id === bid)!
    g3Placements.set(bid, { x: b.x - 50, y: b.y + 20 })
  }
  compareAfterPlacement(check, 'OPT-3.2 G3 group', cloneDoc(g3Sheet), new Set(G3_BLOCK_IDS), (d) =>
    moveBlocksGroup(d, g3Placements),
  )

  const m8 = loadMyTest1M8Project()
  const child = documentById(m8, M8_CHILD_DOC_ID)!
  const boundary = child.blocks.find((b) => b.id === M8_BOUNDARY_BLOCK_ID)!
  compareAfterPlacement(check, 'OPT-3.2 M8 boundary', cloneDoc(child), new Set([M8_BOUNDARY_BLOCK_ID]), (d) =>
    moveBlock(d, M8_BOUNDARY_BLOCK_ID, boundary.x - 12, boundary.y + 8),
  )

  const p75 = prepareRecipe({ topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' })
  let live = parseProject(p75.projectSerialized)
  const sheetId = live.rootDocumentId
  const b0 = p75.recipeContext.block0Id
  const home = p75.recipeContext.block0Home
  const tm = new TransactionManager({
    get: () => live,
    set: (next) => {
      live = next
    },
  })
  resetGeometryPlacementInstrumentation()
  tm.begin('block-drag', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  for (let i = 0; i < 60; i += 1) {
    tm.preview((proj) => {
      const sheet = documentById(proj, sheetId)!
      moveBlock(sheet, b0, home.x + i, home.y)
    })
  }
  tm.cancel()
  const snap = snapshotGeometryPlacementInstrumentation()
  const totalSegs = documentById(parseProject(p75.projectSerialized), sheetId)!.segments.length
  check(snap.refreshAllCalls === 0, 'OPT-3.2: no refreshAll during block placement previews')
  check(snap.refreshSegmentCalls > 0 && snap.refreshSegmentCalls < totalSegs * 60, 'OPT-3.2: refreshSegment bounded vs sheet')
  check(snap.affectedClosureSegments > 0, 'OPT-3.2: records affected closure size')
  check(
    snap.affectedClosureSegments <= snap.refreshSegmentCalls,
    'OPT-3.2: refresh segment count tracks closure',
  )

  const p50 = prepareRecipe({ topology: 'C', blocks: 50, seed: 1, geometry: 'simple', wiring: 'stubs' })
  const sheet50 = parseProject(p50.projectSerialized).documents[0]!
  const b0_50 = p50.recipeContext.block0Id
  const b1 = sheet50.blocks[1]!.id
  const h0 = p50.recipeContext.block0Home
  const h1 = sheet50.blocks[1]!
  compareAfterPlacement(check, 'OPT-3.2 multi-block equal delta', cloneDoc(sheet50), new Set([b0_50, b1]), (d) => {
    const placements = new Map([
      [b0_50, { x: h0.x + 5, y: h0.y }],
      [b1, { x: h1.x + 5, y: h1.y }],
    ])
    moveBlocksGroup(d, placements)
  })

  setBenchInstrumentation(false)
  setBlockPlacementRefreshModeForTests('incremental')
}