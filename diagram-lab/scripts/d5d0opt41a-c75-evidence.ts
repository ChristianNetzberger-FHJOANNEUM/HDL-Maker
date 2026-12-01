/**
 * OPT-4.1a — bounded C/75 closure-local evidence (headless).
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { prepareRecipe } from '../src/bench/nodeMeasure'
import { documentById } from '../src/core/component'
import { moveBlock } from '../src/core/geometry'
import { computeBlockPlacementMutationHull } from '../src/core/gestureClosureLocal'
import { setBlockPlacementPreviewMovedIds } from '../src/core/gestureGeometryContext'
import {
  resetEditingInstrumentation,
  snapshotEditingInstrumentation,
} from '../src/core/editingInstrumentation'
import { resetGeometryPlacementInstrumentation, snapshotGeometryPlacementInstrumentation } from '../src/core/geometryPlacementInstrumentation'
import { setBenchInstrumentation } from '../src/core/benchInstrumentation'
import { parseProject } from '../src/core/project'
import { setForceSheetClonePreviewRestoreForTests, TransactionManager } from '../src/core/transaction'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'benchmark-results', 'd5d0opt41a-c75-closure-evidence-2026-12-01.json')

function begin(tm: TransactionManager, sheetId: string): void {
  const r = tm.begin('block-drag', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  if (!r.ok) throw new Error(r.message)
}

function main(): void {
  setBenchInstrumentation(true)
  setForceSheetClonePreviewRestoreForTests(false)
  const prepared = prepareRecipe({ topology: 'C', blocks: 75, seed: 1, geometry: 'simple', wiring: 'stubs' })
  const sheetId = parseProject(prepared.projectSerialized).rootDocumentId
  const block0 = prepared.recipeContext.block0Id
  const block1 = parseProject(prepared.projectSerialized).documents[0]!.blocks[1]!.id
  const home = prepared.recipeContext.block0Home

  let project = parseProject(prepared.projectSerialized)
  const projectRef0 = project
  const sheet0 = documentById(project, sheetId)!
  const hull = computeBlockPlacementMutationHull(sheet0, new Set([block0]))
  const block1Ref0 = sheet0.blocks.find((b) => b.id === block1)
  const portOnB1 = sheet0.ports.find((p) => p.blockId === block1)
  const segOutside = sheet0.segments.find((s) => !hull.segmentIds.includes(s.id))
  const segOutsideRef0 = segOutside

  resetEditingInstrumentation()
  resetGeometryPlacementInstrumentation()
  const tm = new TransactionManager({
    get: () => project,
    set: (next) => {
      project = next
    },
  })
  begin(tm, sheetId)
  const previews = 3
  for (let step = 0; step < previews; step += 1) {
    setBlockPlacementPreviewMovedIds(new Set([block0]))
    tm.preview((proj) => {
      moveBlock(documentById(proj, sheetId)!, block0, home.x + 7 * (step + 1), home.y + 4 * (step + 1))
    })
  }
  const sheetN = documentById(project, sheetId)!
  const editSnap = snapshotEditingInstrumentation()
  const geomSnap = snapshotGeometryPlacementInstrumentation()

  const evidence = {
    id: 'd5d0-opt41a-c75-closure-evidence',
    capturedAt: new Date().toISOString(),
    recipe: 'C/75 blocks=75 seed=1 stubs',
    mutationHull: {
      blocks: hull.blockIds.length,
      junctions: hull.junctionIds.length,
      segments: hull.segmentIds.length,
    },
    previews,
    editing: editSnap,
    geometryPlacement: geomSnap,
    identity: {
      projectRefStable: project === projectRef0,
      activeDocumentRefStable: documentById(project, sheetId) === sheet0,
      unaffectedBlockRefStable: sheetN.blocks.find((b) => b.id === block1) === block1Ref0,
      unaffectedPortRefStable: portOnB1
        ? sheetN.ports.find((p) => p.id === portOnB1.id) === portOnB1
        : null,
      sampleSegmentOutsideHullRefStable: segOutsideRef0
        ? sheetN.segments.find((s) => s.id === segOutsideRef0.id) === segOutsideRef0
        : null,
      blocksTotal: sheetN.blocks.length,
      portsTotal: sheetN.ports.length,
      segmentsTotal: sheetN.segments.length,
    },
    remainingGlobal: {
      rebindAfterProjectPerPreview: 'DiagramStage (not measured headless)',
      flowNodesFullSheet: true,
      workingLookupBuildPerPreview: geomSnap.workingLookupBuilds,
    },
  }

  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, JSON.stringify(evidence, null, 2))
  console.log(JSON.stringify(evidence, null, 2))
}

main()