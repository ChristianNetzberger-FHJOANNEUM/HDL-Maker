/**
 * Recipe-scoped correctness checks (outside measured intervals).
 */

import { documentById } from '../core/component'
import type { DiagramDocument } from '../core/document'
import { parseDocument, serialize } from '../core/document'
import { endpointPoint, moveBlock } from '../core/geometry'
import { validateBenchDocument } from '../core/benchgen'
import { parseProject, serializeProject } from '../core/project'
import { TransactionManager } from '../core/transaction'
import {
  assertBlockPosition,
  assertDocumentSerializedEquals,
  assertFreeEndpoint,
  assertTopologyEqual,
  captureTopology,
  type CorrectnessVerdict,
} from './correctness'

export type RecipeDocumentContext = {
  doc: DiagramDocument
  block0Id: string
  block0Home: { x: number; y: number }
  projectSerialized: string
  segment0Id: string | null
}

export function verifyRecipeLoad(doc: DiagramDocument): CorrectnessVerdict[] {
  const valid = validateBenchDocument(doc)
  return [
    {
      id: 'recipe.validateBenchDocument',
      ok: valid.ok,
      message: valid.ok ? 'bench document validates' : valid.errors.slice(0, 2).join('; '),
    },
    {
      id: 'recipe.has-blocks',
      ok: doc.blocks.length > 0,
      message: doc.blocks.length > 0 ? 'at least one block' : 'no blocks in recipe',
    },
  ]
}

export function verifyMoveBlockResult(ctx: RecipeDocumentContext, delta = { x: 12, y: 8 }): CorrectnessVerdict[] {
  const probe = parseDocument(serialize(ctx.doc))
  const expectedX = ctx.block0Home.x + delta.x
  const expectedY = ctx.block0Home.y + delta.y
  moveBlock(probe, ctx.block0Id, expectedX, expectedY)
  const topologyBefore = captureTopology(probe)
  return [
    assertBlockPosition(probe, ctx.block0Id, expectedX, expectedY, 'recipe.moveBlock.position'),
    assertTopologyEqual(probe, topologyBefore, 'recipe.moveBlock.topology'),
  ]
}

export function verifyP3GestureSemantics(
  ctx: RecipeDocumentContext,
  previewSteps: number,
): CorrectnessVerdict[] {
  const projectSnap = ctx.projectSerialized
  const verdicts: CorrectnessVerdict[] = []
  const project = parseProject(projectSnap)
  const blockId = ctx.block0Id
  const baseX = ctx.block0Home.x
  const baseY = ctx.block0Home.y

  const tm = TransactionManager.holding(parseProject(projectSnap))
  tm.begin('drag')
  for (let step = 0; step < previewSteps; step += 1) {
    tm.preview((proj) => {
      const sheet = documentById(proj, proj.rootDocumentId)!
      moveBlock(sheet, blockId, baseX + step, baseY)
    })
  }
  const liveAfterPreview = documentById(tm.project, tm.project.rootDocumentId)!
  verdicts.push(
    assertBlockPosition(liveAfterPreview, blockId, baseX + previewSteps - 1, baseY, 'p3.preview.final-position'),
  )
  tm.cancel()
  verdicts.push({
    id: 'p3.cancel.restores',
    ok: serializeProject(tm.project) === projectSnap,
    message: serializeProject(tm.project) === projectSnap ? 'cancel restores project snapshot' : 'cancel left project changed',
  })

  const tm2 = TransactionManager.holding(parseProject(projectSnap))
  tm2.begin('drag')
  for (let step = 0; step < previewSteps; step += 1) {
    tm2.preview((proj) => {
      const sheet = documentById(proj, proj.rootDocumentId)!
      moveBlock(sheet, blockId, baseX + step, baseY)
    })
  }
  tm2.commit()
  const committed = serializeProject(tm2.project)
  const finalX = baseX + previewSteps - 1
  verdicts.push(assertBlockPosition(documentById(tm2.project, tm2.project.rootDocumentId)!, blockId, finalX, baseY, 'p3.commit.position'))
  tm2.undo()
  verdicts.push({
    id: 'p3.undo',
    ok: serializeProject(tm2.project) === projectSnap,
    message: serializeProject(tm2.project) === projectSnap ? 'undo restores baseline' : 'undo snapshot mismatch',
  })
  tm2.redo()
  verdicts.push({
    id: 'p3.redo',
    ok: serializeProject(tm2.project) === committed,
    message: serializeProject(tm2.project) === committed ? 'redo restores committed' : 'redo mismatch',
  })

  if (ctx.segment0Id) {
    const rootDoc = documentById(parseProject(projectSnap), parseProject(projectSnap).rootDocumentId)!
    const seg = rootDoc.segments.find((item) => item.id === ctx.segment0Id)
    if (seg && (seg.start.kind === 'free' || seg.end.kind === 'free')) {
      const tm3 = TransactionManager.holding(parseProject(projectSnap))
      const root = () => documentById(tm3.project, tm3.project.rootDocumentId)!
      const block = root().blocks.find((item) => item.id === blockId)!
      const stubSeg = root().segments.find((item) => item.id === ctx.segment0Id)!
      const freeKind = stubSeg.end.kind === 'free' ? stubSeg.end : stubSeg.start
      const freeEnd = endpointPoint(root(), freeKind)
      if (!freeEnd) return verdicts
      const dx = 7
      const dy = 5
      tm3.begin('drag')
      tm3.preview((proj) => moveBlock(documentById(proj, proj.rootDocumentId)!, blockId, block.x + dx, block.y + dy))
      tm3.commit()
      verdicts.push(
        assertFreeEndpoint(
          documentById(tm3.project, tm3.project.rootDocumentId)!,
          ctx.segment0Id,
          { x: freeEnd.x + dx, y: freeEnd.y + dy },
          'p3.stub.free-end',
        ),
      )
    }
  }

  return verdicts
}

export function correctnessStatusFromVerdicts(verdicts: CorrectnessVerdict[]): 'pass' | 'fail' {
  return verdicts.every((item) => item.ok) ? 'pass' : 'fail'
}