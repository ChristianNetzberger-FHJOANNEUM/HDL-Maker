/**
 * OPT-2.1 regression tests (Node). Invoked from selfcheck.ts.
 */

import { prepareRecipe } from '../bench/nodeMeasure'
import {
  G3_BLOCK_IDS,
  G3_CHILD_DOC_ID,
  G3_ROOT_DOC_ID,
  G3_SEGMENT_ID,
  loadMyTest1Project,
  loadMyTest1M8Project,
  M8_CHILD_DOC_ID,
  M8_BOUNDARY_BLOCK_ID,
  M8_SEGMENT_ID,
} from '../bench/correctnessFixtures'
import { generateBenchDocument } from './benchgen'
import { documentById, type DiagramProject } from './component'
import { serialize, type DiagramDocument } from './document'
import { duplicateBlocks, placePort, setBlockFields } from './edit'
import { moveBlock, moveBlocksGroup } from './geometry'
import { setGestureBaselineMutationGuard } from './gestureBaseline'
import { parseProject, serializeProject } from './project'
import {
  resetEditingInstrumentation,
  snapshotEditingInstrumentation,
} from './editingInstrumentation'
import { setBenchInstrumentation } from './benchInstrumentation'
import { TransactionManager } from './transaction'

type Check = (ok: boolean, message: string) => void

function buildHierarchicalBenchProject(activeBlocks: 50 = 50, inactiveSheets = 19, inactiveBlocks: 50 = 50): DiagramProject {
  const activeBuilt = generateBenchDocument({
    topology: 'C',
    blocks: activeBlocks,
    seed: 1,
    geometry: 'simple',
    wiring: 'stubs',
  })
  const activeDoc = activeBuilt.doc
  const documents: DiagramDocument[] = [activeDoc]
  for (let index = 0; index < inactiveSheets; index += 1) {
    const built = generateBenchDocument({
      topology: 'C',
      blocks: inactiveBlocks,
      seed: (100 + index) as 100,
      geometry: 'simple',
      wiring: 'stubs',
    })
    documents.push(built.doc)
  }
  return {
    schemaVersion: 1,
    id: 'prj_hier_opt2',
    name: 'Hierarchical OPT-2 fixture',
    rootDocumentId: activeDoc.id,
    documents,
    components: [],
    extra: {},
  }
}

function beginSheetLocalGesture(tm: TransactionManager, sheetId: string, label: string): void {
  const begun = tm.begin(label, { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  if (!begun.ok) throw new Error(begun.message)
}

export function runGestureBaselineSelfcheck(check: Check): void {
  setBenchInstrumentation(true)
  resetEditingInstrumentation()
  setGestureBaselineMutationGuard(true)

  const prepared = prepareRecipe({ topology: 'C', blocks: 25, seed: 1, geometry: 'simple', wiring: 'stubs' })
  let liveProj = parseProject(prepared.projectSerialized)
  const rootId = liveProj.rootDocumentId
  const blockId = prepared.recipeContext.block0Id
  let project = liveProj
  const tm = new TransactionManager({
    get: () => project,
    set: (next) => {
      project = next
      liveProj = next
    },
  })
  const baseX = prepared.recipeContext.block0Home.x
  const baseY = prepared.recipeContext.block0Home.y

  beginSheetLocalGesture(tm, rootId, 'block-drag')
  tm.preview((proj) => moveBlock(documentById(proj, rootId)!, blockId, baseX + 5, baseY))
  tm.preview((proj) => moveBlock(documentById(proj, rootId)!, blockId, baseX + 40, baseY))
  const targetX = documentById(tm.project, rootId)!.blocks.find((item) => item.id === blockId)!.x
  check(targetX === baseX + 40, 'OPT-2.1: preview B after preview A uses absolute baseline positions')

  tm.cancel()
  const restored = documentById(tm.project, rootId)!.blocks.find((item) => item.id === blockId)!.x
  check(restored === baseX, 'OPT-2.1: cancel restores baseline geometry')

  beginSheetLocalGesture(tm, rootId, 'block-drag')
  tm.preview((proj) => moveBlock(documentById(proj, rootId)!, blockId, baseX + 7, baseY))
  const undoDepthBefore = tm.undoDepth
  const recorded = tm.commit()
  check(recorded && tm.undoDepth === undoDepthBefore + 1, 'OPT-2.1: changed gesture records one history entry')
  tm.undo()
  check(documentById(tm.project, rootId)!.blocks.find((item) => item.id === blockId)!.x === baseX, 'OPT-2.1: undo restores committed baseline')
  tm.redo()
  check(documentById(tm.project, rootId)!.blocks.find((item) => item.id === blockId)!.x === baseX + 7, 'OPT-2.1: redo restores gesture result')
  const noopSnap = prepared.projectSerialized
  let noopProj = parseProject(noopSnap)
  const noopTm = new TransactionManager({
    get: () => noopProj,
    set: (next) => {
      noopProj = next
    },
  })
  beginSheetLocalGesture(noopTm, noopProj.rootDocumentId, 'block-drag')
  noopTm.preview(() => {})
  const noop = noopTm.commit()
  check(!noop, 'OPT-2.1: unchanged gesture does not record history')

  const hier = buildHierarchicalBenchProject()
  let hierLive = parseProject(serializeProject(hier))
  const activeId = hierLive.rootDocumentId
  const inactiveId = hierLive.documents.find((document) => document.id !== activeId)!.id
  const inactiveBefore = serialize(documentById(hierLive, inactiveId)!)
  const activeBlock = documentById(hierLive, activeId)!.blocks[0]!.id
  let inactiveAliasRef: DiagramDocument | null = null
  const hierTm = new TransactionManager({
    get: () => hierLive,
    set: (next) => {
      hierLive = next
    },
  })

  resetEditingInstrumentation()
  beginSheetLocalGesture(hierTm, activeId, 'block-drag')
  for (let step = 0; step < 3; step += 1) {
    hierTm.preview((proj) => {
      const inactive = documentById(proj, inactiveId)!
      if (inactiveAliasRef === null) inactiveAliasRef = inactive
      moveBlock(documentById(proj, activeId)!, activeBlock, 40 + step, 40)
    })
  }
  const inactiveAfter = serialize(documentById(hierLive, inactiveId)!)
  check(inactiveAfter === inactiveBefore, 'OPT-2.1: inactive sheet serialize unchanged after previews')
  check(
    inactiveAliasRef !== null && documentById(hierLive, inactiveId) === inactiveAliasRef,
    'OPT-2.1: inactive sheet aliases baseline reference',
  )
  const dragCounters = snapshotEditingInstrumentation()
  check(dragCounters.projectPreviewBaselineRestores === 0, 'OPT-2.1: no full-project baseline parses on preview')
  check(dragCounters.projectPreviewSheetLocalRestores === 3, 'OPT-2.1: sheet-local restores count previews')
  check(dragCounters.projectPreviewActiveDocumentClones === 3, 'OPT-2.1: one active document clone per preview')
  check(dragCounters.projectPreviewInactiveDocumentAliases === 19 * 3, 'OPT-2.1: inactive aliases without deep copy')
  hierTm.cancel()

  resetEditingInstrumentation()
  const resizeBlockId = activeBlock
  const resizeWidth0 = documentById(hierLive, activeId)!.blocks.find((b) => b.id === resizeBlockId)!.width
  beginSheetLocalGesture(hierTm, activeId, 'resize')
  for (let step = 0; step < 3; step += 1) {
    hierTm.preview((proj) => {
      const sheet = documentById(proj, activeId)!
      const block = sheet.blocks.find((item) => item.id === resizeBlockId)!
      setBlockFields(sheet, block.id, { width: resizeWidth0 + 10 * (step + 1) })
    })
  }
  check(
    serialize(documentById(hierLive, inactiveId)!) === inactiveBefore,
    'OPT-2.2: inactive sheet unchanged after resize previews',
  )
  const resizeCounters = snapshotEditingInstrumentation()
  check(resizeCounters.projectPreviewBaselineRestores === 0, 'OPT-2.2: resize uses no full-project preview restore')
  check(resizeCounters.projectPreviewSheetLocalRestores === 3, 'OPT-2.2: resize sheet-local restores')
  hierTm.cancel()

  const portId = documentById(hierLive, activeId)!.ports.find((p) => p.blockId === resizeBlockId)?.id
  if (portId) {
    resetEditingInstrumentation()
    beginSheetLocalGesture(hierTm, activeId, 'port-drag')
    for (let step = 0; step < 3; step += 1) {
      hierTm.preview((proj) => {
        const sheet = documentById(proj, activeId)!
        const port = sheet.ports.find((item) => item.id === portId)
        if (!port) return
        placePort(sheet, portId, port.side, Math.min(0.85, (port.t ?? 0.5) + 0.02 * step))
      })
    }
    check(
      serialize(documentById(hierLive, inactiveId)!) === inactiveBefore,
      'OPT-2.2: inactive sheet unchanged after port previews',
    )
    const portCounters = snapshotEditingInstrumentation()
    check(portCounters.projectPreviewBaselineRestores === 0, 'OPT-2.2: port drag uses no full-project preview restore')
    check(portCounters.projectPreviewSheetLocalRestores === 3, 'OPT-2.2: port drag sheet-local restores')
    hierTm.cancel()
  }

  const origCount = parseProject(prepared.projectSerialized).documents[0]!.blocks.length
  let dupProject = parseProject(prepared.projectSerialized)
  const dupTm = new TransactionManager({
    get: () => dupProject,
    set: (next) => {
      dupProject = next
    },
  })
  const dupId = dupProject.rootDocumentId
  beginSheetLocalGesture(dupTm, dupId, 'block-drag')
  dupTm.preview((proj) => {
    const sheet = documentById(proj, dupId)!
    duplicateBlocks(sheet, [blockId], 20, 10)
  })
  dupTm.preview((proj) => {
    const sheet = documentById(proj, dupId)!
    duplicateBlocks(sheet, [blockId], 30, 15)
  })
  const dupSheet = documentById(dupTm.project, dupId)!
  check(
    dupSheet.blocks.length === origCount + 1,
    'OPT-2.1: duplicate-drag preview replaces copies each step',
  )
  dupTm.cancel()

  let g3Project = loadMyTest1Project()
  const childG3Before = serialize(g3Project.documents.find((d) => d.id === G3_CHILD_DOC_ID)!)
  const g3Placements = new Map<string, { x: number; y: number }>()
  for (const bid of G3_BLOCK_IDS) {
    const b = documentById(g3Project, G3_ROOT_DOC_ID)!.blocks.find((x) => x.id === bid)!
    g3Placements.set(bid, { x: b.x - 100, y: b.y + 40 })
  }
  let g3Live = g3Project
  const g3Tm = new TransactionManager({
    get: () => g3Live,
    set: (next) => {
      g3Live = next
    },
  })
  beginSheetLocalGesture(g3Tm, G3_ROOT_DOC_ID, 'block-drag')
  g3Tm.preview((proj) => moveBlocksGroup(documentById(proj, G3_ROOT_DOC_ID)!, g3Placements))
  const g3Points = documentById(g3Live, G3_ROOT_DOC_ID)!.segments.find((s) => s.id === G3_SEGMENT_ID)!.points
  check(g3Points[1]?.x === 410 && g3Points[1]?.fixed === true, 'G3: group translate fixed waypoint x via product path')
  check(g3Points[3]?.x === 990 && g3Points[3]?.y === 1195, 'G3: group translate end anchor')
  check(serialize(g3Live.documents.find((d) => d.id === G3_CHILD_DOC_ID)!) === childG3Before, 'G3: child doc under sheet-local preview')
  g3Tm.cancel()

  let m8Project = loadMyTest1M8Project()
  const childDoc = documentById(m8Project, M8_CHILD_DOC_ID)!
  const boundary = childDoc.blocks.find((b) => b.id === M8_BOUNDARY_BLOCK_ID)!
  moveBlock(childDoc, M8_BOUNDARY_BLOCK_ID, boundary.x - 40, boundary.y - 20)
  const m8Pts = childDoc.segments.find((s) => s.id === M8_SEGMENT_ID)!.points
  check(m8Pts[1]?.x === 190 && m8Pts[2]?.y === 190, 'M8: same-owner rigid translate fixed bends')
  check(m8Pts[4]?.x === 10 && m8Pts[4]?.y === 82.5, 'M8: lower horizontal segment rigid with block')

  setGestureBaselineMutationGuard(false)
  setBenchInstrumentation(false)
}