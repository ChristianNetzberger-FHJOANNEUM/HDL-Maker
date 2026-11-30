/**
 * OPT-3.1 GDI + scoped port capture regressions (Node).
 */

import { prepareRecipe } from '../bench/nodeMeasure'
import { loadMyTest1M8Project, loadMyTest1Project, M8_CHILD_DOC_ID, M8_BOUNDARY_BLOCK_ID } from '../bench/correctnessFixtures'
import { documentById } from './component'
import { serialize, type DiagramDocument } from './document'
import { duplicateBlocks } from './edit'
import { applyBlockPlacements, moveBlock } from './geometry'
import {
  buildGeometryTopologyIndex,
  buildGeometryWorkingLookup,
  topologyStructuralDigest,
} from './geometryDependencyIndex'
import {
  resetGeometryPlacementInstrumentation,
  snapshotGeometryPlacementInstrumentation,
} from './geometryPlacementInstrumentation'
import { setBenchInstrumentation } from './benchInstrumentation'
import { parseProject } from './project'
import { TransactionManager } from './transaction'

type Check = (ok: boolean, message: string) => void

function assertIndexCoversDoc(doc: DiagramDocument, check: Check): void {
  const index = buildGeometryTopologyIndex(doc)
  for (const block of doc.blocks) {
    const ports = index.portsByBlockId.get(block.id) ?? []
    const expected = doc.ports.filter((p) => p.blockId === block.id).map((p) => p.id).sort()
    const got = [...ports].sort()
    check(got.join() === expected.join(), `GDI: ports for block ${block.id}`)
  }
  for (const segment of doc.segments) {
    if (segment.start.kind === 'port') {
      const list = index.segmentsByPortId.get(segment.start.portId) ?? []
      check(list.includes(segment.id), `GDI: segment ${segment.id} indexed on start port`)
    }
    if (segment.end.kind === 'port') {
      const list = index.segmentsByPortId.get(segment.end.portId) ?? []
      check(list.includes(segment.id), `GDI: segment ${segment.id} indexed on end port`)
    }
    if (segment.start.kind === 'junction') {
      const list = index.segmentsByJunctionId.get(segment.start.junctionId) ?? []
      check(list.includes(segment.id), `GDI: junction start ${segment.start.junctionId}`)
    }
    if (segment.end.kind === 'junction') {
      const list = index.segmentsByJunctionId.get(segment.end.junctionId) ?? []
      check(list.includes(segment.id), `GDI: junction end ${segment.end.junctionId}`)
    }
  }
  for (const label of doc.labels) {
    if (label.anchor.kind !== 'segment') continue
    const list = index.labelsBySegmentId.get(label.anchor.segmentId) ?? []
    check(list.includes(label.id), `GDI: label ${label.id} on segment ${label.anchor.segmentId}`)
  }
}

function beginGesture(tm: TransactionManager, sheetId: string): void {
  const begun = tm.begin('block-drag', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  if (!begun.ok) throw new Error(begun.message)
}

export function runGdiSelfcheck(check: Check): void {
  setBenchInstrumentation(true)
  resetGeometryPlacementInstrumentation()

  const g3 = loadMyTest1Project()
  const root = documentById(g3, g3.rootDocumentId)!
  const beforeDigest = topologyStructuralDigest(root)
  const beforeSer = serialize(root)
  assertIndexCoversDoc(root, check)
  const afterSer = serialize(root)
  check(beforeSer === afterSer && topologyStructuralDigest(root) === beforeDigest, 'GDI: index build does not mutate document')

  const m8 = loadMyTest1M8Project()
  const child = documentById(m8, M8_CHILD_DOC_ID)!
  const boundaryBefore = serialize(child)
  assertIndexCoversDoc(child, check)
  const block = child.blocks.find((b) => b.id === M8_BOUNDARY_BLOCK_ID)!
  moveBlock(child, M8_BOUNDARY_BLOCK_ID, block.x - 5, block.y)
  check(serialize(child) !== boundaryBefore, 'GDI: M8 move still mutates geometry')
  resetGeometryPlacementInstrumentation()
  moveBlock(child, M8_BOUNDARY_BLOCK_ID, block.x, block.y)
  const snap = snapshotGeometryPlacementInstrumentation()
  const portsOnBlock = child.ports.filter((p) => p.blockId === M8_BOUNDARY_BLOCK_ID).length
  check(snap.portsCaptured === portsOnBlock, 'OPT-3.1a: captured ports limited to moved block ports')
  check(snap.portsInspected === portsOnBlock, 'OPT-3.1a: inspected equals captured for single block')
  const rootPorts = documentById(m8, m8.rootDocumentId)!.ports.length
  check(rootPorts > portsOnBlock, 'OPT-3.1a: hierarchical project has more ports than M8 child boundary block')

  const prepared75 = prepareRecipe({ topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' })
  const proj75 = parseProject(prepared75.projectSerialized)
  const sheet75 = documentById(proj75, proj75.rootDocumentId)!
  const totalPorts = sheet75.ports.length
  const block0 = prepared75.recipeContext.block0Id
  const portsBlock0 = sheet75.ports.filter((p) => p.blockId === block0).length
  resetGeometryPlacementInstrumentation()
  const home = prepared75.recipeContext.block0Home
  moveBlock(sheet75, block0, home.x + 3, home.y)
  const c75 = snapshotGeometryPlacementInstrumentation()
  check(c75.portsCaptured === portsBlock0, `OPT-3.1a C/75: captured ${c75.portsCaptured} not ${totalPorts}`)
  check(c75.portsCaptured < totalPorts / 10, 'OPT-3.1a C/75: scoped capture is strict subset of document ports')

  let live75 = proj75
  const tm75 = new TransactionManager({
    get: () => live75,
    set: (next) => {
      live75 = next
    },
  })
  resetGeometryPlacementInstrumentation()
  beginGesture(tm75, proj75.rootDocumentId)
  const previews = 8
  for (let i = 0; i < previews; i += 1) {
    tm75.preview((p) => {
      const sheet = documentById(p, p.rootDocumentId)!
      moveBlock(sheet, block0, home.x + i, home.y)
    })
  }
  const gest = snapshotGeometryPlacementInstrumentation()
  check(gest.topologyIndexBuilds === 1, 'OPT-3.1b: one topology build at gesture begin')
  check(gest.topologyIndexReuses >= previews, 'OPT-3.1b: topology reused each preview')
  check(gest.workingLookupBuilds === previews, 'OPT-3.1b: working lookup rebuilt per preview (fresh working copy)')
  tm75.cancel()

  const prepared50 = prepareRecipe({ topology: 'C', blocks: 50, seed: 1, geometry: 'simple', wiring: 'stubs' })
  let live50 = parseProject(prepared50.projectSerialized)
  const b0 = prepared50.recipeContext.block0Id
  const b1 = live50.documents[0]!.blocks[1]!.id
  const h0 = prepared50.recipeContext.block0Home
  const h1 = live50.documents[0]!.blocks.find((b) => b.id === b1)!
  const tm50 = new TransactionManager({
    get: () => live50,
    set: (next) => {
      live50 = next
    },
  })
  resetGeometryPlacementInstrumentation()
  beginGesture(tm50, live50.rootDocumentId)
  tm50.preview((p) => {
    const sheet = documentById(p, p.rootDocumentId)!
    applyBlockPlacements(
      sheet,
      new Map([
        [b0, { x: h0.x + 10, y: h0.y }],
        [b1, { x: h1.x + 10, y: h1.y }],
      ]),
    )
  })
  const multi = snapshotGeometryPlacementInstrumentation()
  const sheetAfter = documentById(live50, live50.rootDocumentId)!
  const unionPorts = sheetAfter.ports.filter((p) => p.blockId === b0 || p.blockId === b1).length
  check(multi.portsCaptured === unionPorts, 'OPT-3.1a: multi-block capture is union of moved block ports')
  check(unionPorts >= 2, 'OPT-3.1a: multi-block fixture has ports on both blocks')
  tm50.cancel()

  let dupLive = parseProject(prepared50.projectSerialized)
  const dupTm = new TransactionManager({
    get: () => dupLive,
    set: (next) => {
      dupLive = next
    },
  })
  resetGeometryPlacementInstrumentation()
  beginGesture(dupTm, dupLive.rootDocumentId)
  dupTm.preview((p) => {
    const sheet = documentById(p, p.rootDocumentId)!
    duplicateBlocks(sheet, [b0], 20, 0)
    moveBlock(sheet, b0, h0.x + 2, h0.y)
  })
  const dupSnap = snapshotGeometryPlacementInstrumentation()
  check(dupSnap.topologyIndexInvalidations >= 1, 'OPT-3.1b: topology invalidated when duplicate changes topology')
  dupTm.cancel()

  const lookupDoc = documentById(live50, live50.rootDocumentId)!
  const index = buildGeometryTopologyIndex(lookupDoc)
  const lookup = buildGeometryWorkingLookup(lookupDoc)
  check(lookup.blockById.size === lookupDoc.blocks.length, 'GDI: block lookup complete')
  check(lookup.portById.size === lookupDoc.ports.length, 'GDI: port lookup complete')
  check(lookup.segmentById.size === lookupDoc.segments.length, 'GDI: segment lookup complete')
  check(index.fingerprint.length > 0, 'GDI: fingerprint non-empty')

  const t0 = performance.now()
  for (let i = 0; i < 30; i += 1) {
    const d = parseProject(prepared75.projectSerialized)
    const s = documentById(d, d.rootDocumentId)!
    moveBlock(s, block0, home.x + i, home.y)
  }
  const isolatedMs = performance.now() - t0

  resetGeometryPlacementInstrumentation()
  let benchLive = parseProject(prepared75.projectSerialized)
  const benchTm = new TransactionManager({
    get: () => benchLive,
    set: (next) => {
      benchLive = next
    },
  })
  beginGesture(benchTm, benchLive.rootDocumentId)
  const t1 = performance.now()
  for (let i = 0; i < 30; i += 1) {
    benchTm.preview((p) => {
      const sheet = documentById(p, p.rootDocumentId)!
      moveBlock(sheet, block0, home.x + i, home.y)
    })
  }
  const gestureMs = performance.now() - t1
  benchTm.cancel()
  const benchG = snapshotGeometryPlacementInstrumentation()
  check(benchG.refreshAllCalls === 0, 'OPT-3.2: block placement uses incremental refresh (no refreshAll)')
  check(benchG.refreshSegmentCalls > 0, 'OPT-3.2: incremental refreshSegment during gesture')
  check(gestureMs < isolatedMs * 4, `OPT-3.1 compact: gesture path ${gestureMs.toFixed(1)}ms vs isolated ${isolatedMs.toFixed(1)}ms (bounded)`)

  setBenchInstrumentation(false)
}