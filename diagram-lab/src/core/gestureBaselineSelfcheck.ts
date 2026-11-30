/**
 * OPT-2.1 regression tests (Node). Invoked from selfcheck.ts.
 */

import { prepareRecipe } from '../bench/nodeMeasure'
import { generateBenchDocument } from './benchgen'
import { documentById, type DiagramProject } from './component'
import { serialize, type DiagramDocument } from './document'
import { duplicateBlocks } from './edit'
import { moveBlock } from './geometry'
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

function beginSheetLocalBlockDrag(tm: TransactionManager, sheetId: string): void {
  const begun = tm.begin('block-drag', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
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

  beginSheetLocalBlockDrag(tm, rootId)
  tm.preview((proj) => moveBlock(documentById(proj, rootId)!, blockId, baseX + 5, baseY))
  tm.preview((proj) => moveBlock(documentById(proj, rootId)!, blockId, baseX + 40, baseY))
  const targetX = documentById(tm.project, rootId)!.blocks.find((item) => item.id === blockId)!.x
  check(targetX === baseX + 40, 'OPT-2.1: preview B after preview A uses absolute baseline positions')

  tm.cancel()
  const restored = documentById(tm.project, rootId)!.blocks.find((item) => item.id === blockId)!.x
  check(restored === baseX, 'OPT-2.1: cancel restores baseline geometry')

  beginSheetLocalBlockDrag(tm, rootId)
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
  beginSheetLocalBlockDrag(noopTm, noopProj.rootDocumentId)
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
  beginSheetLocalBlockDrag(hierTm, activeId)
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
  const counters = snapshotEditingInstrumentation()
  check(counters.projectPreviewBaselineRestores === 0, 'OPT-2.1: no full-project baseline parses on preview')
  check(counters.projectPreviewSheetLocalRestores === 3, 'OPT-2.1: sheet-local restores count previews')
  check(counters.projectPreviewActiveDocumentClones === 3, 'OPT-2.1: one active document clone per preview')
  check(counters.projectPreviewInactiveDocumentAliases === 19 * 3, 'OPT-2.1: inactive aliases without deep copy')
  hierTm.cancel()

  const origCount = parseProject(prepared.projectSerialized).documents[0]!.blocks.length
  let dupProject = parseProject(prepared.projectSerialized)
  const dupTm = new TransactionManager({
    get: () => dupProject,
    set: (next) => {
      dupProject = next
    },
  })
  const dupId = dupProject.rootDocumentId
  beginSheetLocalBlockDrag(dupTm, dupId)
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

  setGestureBaselineMutationGuard(false)
  setBenchInstrumentation(false)
}