/**
 * D5d.0-C2a — executable correctness harness (Node). Correctness runs outside measured intervals.
 */

import { documentById } from '../core/component'
import { parseDocument, serialize } from '../core/document'
import { endpointPoint, moveBlock, moveBlocksGroup } from '../core/geometry'
import { generateBenchDocument, normalizeBenchGenConfig, validateBenchDocument } from '../core/benchgen'
import { EditSession } from '../core/session'
import { serializeProject } from '../core/project'
import { TransactionManager } from '../core/transaction'
import { placeTemplate, addPortAt, BLOCK_TEMPLATES } from '../core/edit'
import { commitWire } from '../core/nets'
import { portAnchor } from '../core/geometry'
import type { BenchmarkRunStatus } from './results'
import {
  allPassed,
  assertBlockDimensions,
  assertBlockPosition,
  assertBlockUnchanged,
  assertCentroidTranslated,
  assertDocumentSerializedEquals,
  assertFreeEndpoint,
  fixedWaypointCentroid,
  near,
  assertFixedWaypointCoords,
  assertFixedWaypointCount,
  assertFixedWaypointMinCount,
  assertFixedWaypointNear,
  assertSegmentPolyline,
  assertWaypointNear,
  assertIndependentlyReplayable,
  assertPortAnchor,
  assertTopologyEqual,
  type CorrectnessVerdict,
} from './correctness'
import {
  C2A_MANUAL_TRUNK_BEND_X,
  C2A_MOVE_TARGET,
  C2A_RESIZE,
  C2A_PROTECTED_FIXED_MIN,
  C2A_PROTECTED_HOME,
  C2A_FIXED_BEND,
  manualTrunkBendFixture,
  portMoveFixture,
  protectedFixedBendFixture,
  projectWithRootSheet,
  loadMyTest1Project,
  loadMyTest1M8Project,
  G3_ROOT_DOC_ID,
  G3_SEGMENT_ID,
  G3_CONTROL_SEGMENT_ID,
  G3_BLOCK_IDS,
  G3_CHILD_DOC_ID,
  M8_CHILD_DOC_ID,
  M8_BOUNDARY_BLOCK_ID,
  M8_SEGMENT_ID,
  resizeFixture,
  twoBlockStubFixture,
} from './correctnessFixtures'
import { BENCHMARK_PROFILES } from './profiles'
import { acceptedForBaselineCompare, type ExecutionStatus, type CorrectnessStatus } from './results'

export type HarnessCaseResult = {
  caseId: string
  kind: 'positive' | 'negative'
  /** For positive: all assertions must pass. For negative: at least one assertion must fail (detector works). */
  passed: boolean
  assertions: CorrectnessVerdict[]
}

export type C2aHarnessReport = {
  package: 'C2a'
  profile: typeof BENCHMARK_PROFILES['c2a-correctness']
  cases: HarnessCaseResult[]
  status: BenchmarkRunStatus
  ok: boolean
  summary: string
}

function casePositive(caseId: string, assertions: CorrectnessVerdict[]): HarnessCaseResult {
  return { caseId, kind: 'positive', passed: allPassed(assertions), assertions }
}

function caseNegative(caseId: string, assertions: CorrectnessVerdict[]): HarnessCaseResult {
  const detected = assertions.some((item) => !item.ok)
  return { caseId, kind: 'negative', passed: detected, assertions }
}

function runMoveBlockDirect(): HarnessCaseResult {
  const { doc, blockA, blockB, segmentA, baselineTopology, blockBBaseline, expectedFreeAfterMove } = twoBlockStubFixture()
  moveBlock(doc, blockA, C2A_MOVE_TARGET.x, C2A_MOVE_TARGET.y)
  const assertions = [
    assertBlockPosition(doc, blockA, C2A_MOVE_TARGET.x, C2A_MOVE_TARGET.y, 'move.direct.position'),
    assertFreeEndpoint(doc, segmentA, expectedFreeAfterMove, 'move.stub.free-end'),
    assertTopologyEqual(doc, baselineTopology, 'move.topology'),
    assertBlockUnchanged(doc, blockB, blockBBaseline, 'move.unrelated-block'),
  ]
  return casePositive('positive/moveBlock-direct', assertions)
}

function runEditSessionPreviewCommit(): HarnessCaseResult {
  const fixture = twoBlockStubFixture()
  let live = fixture.doc
  const session = new EditSession(
    () => live,
    (next) => {
      live = next
    },
  )
  const baseline = serialize(live)
  const previewSteps = BENCHMARK_PROFILES['c2a-correctness'].previewSteps
  session.begin()
  for (let step = 1; step <= previewSteps; step += 1) {
    const x = 40 + step
    session.preview((doc) => moveBlock(doc, fixture.blockA, x, 60))
  }
  const mid = serialize(live)
  session.cancel()
  const afterCancel = serialize(live)
  const canUndoBeforeGesture = session.canUndo
  session.begin()
  for (let step = 1; step <= previewSteps; step += 1) {
    const x = 40 + step
    session.preview((doc) => moveBlock(doc, fixture.blockA, x, 60))
  }
  const canUndoAfterPreviews = session.canUndo
  session.commit()
  const afterCommit = serialize(live)
  session.undo()
  const afterUndo = serialize(live)
  session.redo()
  const afterRedo = serialize(live)

  const finalX = 40 + previewSteps
  const assertions = [
    assertDocumentSerializedEquals(parseDocument(afterCancel), baseline, 'preview.cancel.restores'),
    { id: 'preview.live-mutation', ok: mid !== baseline, message: mid !== baseline ? 'previews mutated live doc' : 'previews did not mutate' },
    {
      id: 'preview.no-history-before-commit',
      ok: canUndoAfterPreviews === canUndoBeforeGesture,
      message:
        canUndoAfterPreviews === canUndoBeforeGesture
          ? 'preview steps did not add undo entries'
          : 'preview steps changed undo depth before commit',
    },
    assertBlockPosition(live, fixture.blockA, finalX, 60, 'preview.commit.final-position'),
    assertDocumentSerializedEquals(parseDocument(afterUndo), baseline, 'undo.restores-baseline'),
    assertDocumentSerializedEquals(parseDocument(afterRedo), afterCommit, 'redo.restores-committed'),
  ]
  return casePositive('positive/editSession-preview-commit', assertions)
}

function freeEndPoint(doc: NonNullable<ReturnType<typeof documentById>>, segId: string) {
  const segment = doc.segments.find((item) => item.id === segId)!
  const end = segment.end.kind === 'free' ? segment.end : segment.start
  const point = endpointPoint(doc, end)
  if (!point) throw new Error(`free end missing on ${segId}`)
  return point
}

function runTransactionManagerGesture(): HarnessCaseResult {
  const box = projectWithRootSheet()
  const tm = TransactionManager.holding(box.project)
  let blockId = ''
  let segId = ''
  const freeDelta = { x: 50, y: 8 }
  const commitDelta = { x: 12, y: 8 }
  tm.transact('setup', (project) => {
    const doc = documentById(project, project.rootDocumentId)!
    blockId = placeTemplate(doc, BLOCK_TEMPLATES[1], false)
    const portId = addPortAt(doc, blockId, 'right', 0.5) ?? ''
    const at = portAnchor(doc, portId)!
    const free = { x: at.x + freeDelta.x, y: at.y + freeDelta.y }
    commitWire(doc, [at, free], { kind: 'port', portId, point: at }, { kind: 'free', point: free })
    segId = doc.segments[0]!.id
    return project
  })
  const baseline = serializeProject(tm.project)
  const depth0 = tm.undoDepth
  const root = () => documentById(tm.project, tm.project.rootDocumentId)!
  const baseFree = freeEndPoint(root(), segId)
  const block0 = root().blocks.find((item) => item.id === blockId)!
  tm.begin('drag')
  const steps = BENCHMARK_PROFILES['c2a-correctness'].previewSteps
  for (let step = 1; step <= steps; step += 1) {
    tm.preview((project) => {
      moveBlock(documentById(project, project.rootDocumentId)!, blockId, block0.x + step, block0.y + step)
    })
  }
  const depthDuringPreview = tm.undoDepth
  tm.cancel()
  const afterCancel = serializeProject(tm.project)
  const depthAfterCancel = tm.undoDepth
  const depthBeforeCommitGesture = tm.undoDepth
  tm.begin('drag')
  tm.preview((project) => {
    moveBlock(documentById(project, project.rootDocumentId)!, blockId, block0.x + commitDelta.x, block0.y + commitDelta.y)
  })
  tm.commit()
  const depthAfterCommit = tm.undoDepth
  const committed = serializeProject(tm.project)
  tm.undo()
  const afterUndo = serializeProject(tm.project)
  tm.redo()
  const afterRedo = serializeProject(tm.project)
  const expectedFreeAfterCommit = { x: baseFree.x + commitDelta.x, y: baseFree.y + commitDelta.y }

  const assertions = [
    {
      id: 'txn.cancel.depth-unchanged',
      ok: depthAfterCancel === depth0,
      message: depthAfterCancel === depth0 ? 'cancel left undo depth' : `cancel depth expected ${depth0} got ${depthAfterCancel}`,
    },
    {
      id: 'txn.cancel.project',
      ok: afterCancel === baseline,
      message: afterCancel === baseline ? 'cancel restores project snapshot' : 'cancel left project changed',
    },
    {
      id: 'txn.preview-no-history',
      ok: depthDuringPreview === depth0,
      message: depthDuringPreview === depth0 ? 'preview steps did not add history' : 'preview steps changed undo depth',
    },
    {
      id: 'txn.commit-one-entry',
      ok: depthAfterCommit === depthBeforeCommitGesture + 1,
      message:
        depthAfterCommit === depthBeforeCommitGesture + 1
          ? 'commit adds exactly one undo entry'
          : `commit depth expected ${depthBeforeCommitGesture + 1} got ${depthAfterCommit}`,
    },
    {
      id: 'txn.undo',
      ok: afterUndo === baseline,
      message: afterUndo === baseline ? 'undo restores baseline project' : 'undo snapshot mismatch',
    },
    {
      id: 'txn.redo',
      ok: afterRedo === committed,
      message: afterRedo === committed ? 'redo restores committed project' : 'redo snapshot mismatch',
    },
    assertFreeEndpoint(root(), segId, expectedFreeAfterCommit, 'txn.wire-free-end'),
  ]
  return casePositive('positive/transactionManager-gesture', assertions)
}

function runResize(): HarnessCaseResult {
  const { doc, blockId } = resizeFixture()
  return casePositive('positive/resize-block', [
    assertBlockDimensions(doc, blockId, C2A_RESIZE.width, C2A_RESIZE.height, 'resize.dimensions'),
  ])
}

function runPortMove(): HarnessCaseResult {
  const { doc, portId, expectedAnchor } = portMoveFixture()
  return casePositive('positive/placePort', [assertPortAnchor(doc, portId, expectedAnchor, 'port.independent-anchor')])
}

function runManualTrunkBend(): HarnessCaseResult {
  const { doc, segmentId, blockId } = manualTrunkBendFixture()
  moveBlock(doc, blockId, 120, 120)
  const bend = doc.segments.find((item) => item.id === segmentId)!.points[1]!
  return casePositive('positive/manual-trunk-bend', [
    {
      id: 'trunk.bend-x',
      ok: Math.abs(bend.x - C2A_MANUAL_TRUNK_BEND_X) < 0.5,
      message:
        Math.abs(bend.x - C2A_MANUAL_TRUNK_BEND_X) < 0.5
          ? `trunk bend x stays ${C2A_MANUAL_TRUNK_BEND_X}`
          : `trunk bend x expected ${C2A_MANUAL_TRUNK_BEND_X} got ${bend.x}`,
    },
  ])
}

function runBenchgenRepeatability(): HarnessCaseResult {
  const cfg = normalizeBenchGenConfig({ topology: 'C', blocks: 10, seed: 1, geometry: 'simple', wiring: 'stubs' })
  const built = generateBenchDocument(cfg)
  const valid = validateBenchDocument(built.doc)
  const baseline = serialize(built.doc)
  const target = built.doc.blocks[0]!
  const expectedX = target.x + 11
  const expectedY = target.y + 7
  const reference = parseDocument(baseline)
  moveBlock(reference, target.id, expectedX, expectedY)
  const referenceOut = serialize(reference)
  const replayOk = assertIndependentlyReplayable(
    baseline,
    referenceOut,
    (doc) => {
      const block = doc.blocks[0]!
      moveBlock(doc, block.id, block.x + 11, block.y + 7)
    },
    'benchgen.repeat',
  )
  return casePositive('positive/benchgen-repeatability', [
    { id: 'benchgen.validate', ok: valid.ok, message: valid.ok ? 'validateBenchDocument ok' : `validateBenchDocument: ${valid.errors.join('; ')}` },
    replayOk,
    assertBlockPosition(reference, target.id, expectedX, expectedY, 'benchgen.reference-position'),
  ])
}

function runNegativeWrongPosition(): HarnessCaseResult {
  const { doc, blockA } = twoBlockStubFixture()
  moveBlock(doc, blockA, C2A_MOVE_TARGET.x, C2A_MOVE_TARGET.y)
  return caseNegative('negative/wrong-position', [assertBlockPosition(doc, blockA, C2A_MOVE_TARGET.x + 50, C2A_MOVE_TARGET.y, 'detector.position')])
}

function runNegativeTopology(): HarnessCaseResult {
  const fixture = twoBlockStubFixture()
  fixture.doc.blocks.push({
    id: 'blk_intruder',
    name: 'intruder',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
  })
  return caseNegative('negative/topology-intruder', [assertTopologyEqual(fixture.doc, fixture.baselineTopology, 'detector.topology')])
}

function runFixedBendAfterRefresh(): HarnessCaseResult {
  const { doc, segmentId, expectedFixed, survivesRefresh } = protectedFixedBendFixture()
  return casePositive('positive/fixed-bend-refresh', [
    {
      id: 'fixed.refresh-survives',
      ok: survivesRefresh,
      message: survivesRefresh ? 'refresh keeps protected bend topology' : 'refresh dropped bend points',
    },
    assertFixedWaypointMinCount(doc, segmentId, C2A_PROTECTED_FIXED_MIN, 'fixed.count.after-refresh'),
  ])
}

function runFixedBendTranslateWithMove(): HarnessCaseResult {
  const { doc, segmentId, outBlock, inBlock, inHome } = protectedFixedBendFixture()
  const delta = { x: C2A_MOVE_TARGET.x - C2A_PROTECTED_HOME.x, y: C2A_MOVE_TARGET.y - C2A_PROTECTED_HOME.y }
  const beforeCount = doc.segments.find((item) => item.id === segmentId)!.points.filter((point) => point.fixed).length
  const centroidBefore = fixedWaypointCentroid(doc, segmentId)!
  moveBlocksGroup(
    doc,
    new Map([
      [outBlock, { x: C2A_MOVE_TARGET.x, y: C2A_MOVE_TARGET.y }],
      [inBlock, { x: inHome.x + delta.x, y: inHome.y + delta.y }],
    ]),
  )
  const afterCount = doc.segments.find((item) => item.id === segmentId)!.points.filter((point) => point.fixed).length
  const centroidAfter = fixedWaypointCentroid(doc, segmentId)!
  return casePositive('positive/fixed-bend-translate', [
    assertFixedWaypointMinCount(doc, segmentId, C2A_PROTECTED_FIXED_MIN, 'protected.fixed-preserved'),
    assertCentroidTranslated(centroidBefore, centroidAfter, delta, 'protected.fixed-centroid'),
    {
      id: 'protected.fixed-not-stripped',
      ok: afterCount >= beforeCount,
      message: afterCount >= beforeCount ? 'move kept fixed vertex ownership' : 'move reduced fixed vertex count',
    },
  ])
}

function runFixedBendUndoRedo(): HarnessCaseResult {
  const fixture = protectedFixedBendFixture()
  let live = fixture.doc
  const session = new EditSession(
    () => live,
    (next) => {
      live = next
    },
  )
  const delta = { x: C2A_MOVE_TARGET.x - C2A_PROTECTED_HOME.x, y: C2A_MOVE_TARGET.y - C2A_PROTECTED_HOME.y }
  const baseline = fixedWaypointCentroid(live, fixture.segmentId)
  if (!baseline) {
    return casePositive('positive/fixed-bend-undo-redo', [
      { id: 'protected.fixed-present', ok: false, message: 'no fixed centroid on baseline' },
    ])
  }
  session.execute((doc) => {
    moveBlocksGroup(
      doc,
      new Map([
        [fixture.outBlock, { x: C2A_MOVE_TARGET.x, y: C2A_MOVE_TARGET.y }],
        [fixture.inBlock, { x: fixture.inHome.x + delta.x, y: fixture.inHome.y + delta.y }],
      ]),
    )
  })
  session.undo()
  const undone = fixedWaypointCentroid(live, fixture.segmentId) ?? baseline
  const undoVerdict = {
    id: 'protected.undo-centroid',
    ok: near(undone, baseline, 2),
    message: near(undone, baseline, 2) ? 'undo restores fixed centroid' : 'undo centroid drifted from baseline',
  }
  session.redo()
  const redoVerdict = assertFixedWaypointMinCount(live, fixture.segmentId, C2A_PROTECTED_FIXED_MIN, 'protected.redo-fixed-count')
  return casePositive('positive/fixed-bend-undo-redo', [undoVerdict, redoVerdict])
}

function runNegativeFixedBendRemoved(): HarnessCaseResult {
  const { doc, segmentId, expectedFixed } = protectedFixedBendFixture()
  const segment = doc.segments.find((item) => item.id === segmentId)!
  for (const point of segment.points) delete point.fixed
  return caseNegative('negative/fixed-bend-removed', [
    assertFixedWaypointMinCount(doc, segmentId, C2A_PROTECTED_FIXED_MIN, 'detector.fixed-min'),
  ])
}

function runG3MyTest1GroupTranslate(): HarnessCaseResult {
  const project = loadMyTest1Project()
  const root = documentById(project, G3_ROOT_DOC_ID)!
  const childBefore = serialize(project.documents.find((item) => item.id === G3_CHILD_DOC_ID)!)
  const placements = new Map<string, { x: number; y: number }>()
  const dx = -100
  const dy = 40
  for (const blockId of G3_BLOCK_IDS) {
    const block = root.blocks.find((item) => item.id === blockId)!
    placements.set(blockId, { x: block.x + dx, y: block.y + dy })
  }
  moveBlocksGroup(root, placements)
  const expected = [
    { x: 1040, y: 930 },
    { x: 410, y: 930, fixed: true },
    { x: 410, y: 1195, fixed: true },
    { x: 990, y: 1195 },
  ] as const
  const controlExpected = [
    { x: 1130, y: 910 },
    { x: 1280, y: 910 },
    { x: 1280, y: 1170 },
  ] as const
  const childAfter = serialize(project.documents.find((item) => item.id === G3_CHILD_DOC_ID)!)
  return casePositive('positive/g3-my-test1-group-translate', [
    assertSegmentPolyline(root, G3_SEGMENT_ID, expected, 'g3.fixed-u-wire'),
    assertSegmentPolyline(root, G3_CONTROL_SEGMENT_ID, controlExpected, 'g3.control-wire'),
    {
      id: 'g3.child-doc-unchanged',
      ok: childBefore === childAfter,
      message: childBefore === childAfter ? 'child document unchanged' : 'child document drifted',
    },
  ])
}

function runG3PartialSingleBlockMove(): HarnessCaseResult {
  const project = loadMyTest1Project()
  const root = documentById(project, G3_ROOT_DOC_ID)!
  const topBlock = G3_BLOCK_IDS[0]!
  const before = root.segments.find((item) => item.id === G3_SEGMENT_ID)!.points.map((point) => ({ ...point }))
  moveBlock(root, topBlock, root.blocks.find((item) => item.id === topBlock)!.x - 100, root.blocks.find((item) => item.id === topBlock)!.y)
  const after = root.segments.find((item) => item.id === G3_SEGMENT_ID)!.points
  const startMoved = near(after[0]!, { x: 1040, y: 890 })
  const innerFixedKept = after.some((point) => point.fixed && point.x === 510)
  return casePositive('positive/g3-partial-single-block', [
    {
      id: 'g3.partial-start-moved',
      ok: startMoved,
      message: startMoved ? 'partial move re-anchored start' : 'start not at expected partial position',
    },
    {
      id: 'g3.partial-routing-semantics',
      ok: innerFixedKept,
      message: innerFixedKept ? 'partial move preserved routing semantics' : 'partial move unexpected fixed drift',
    },
    {
      id: 'g3.partial-topology',
      ok: after.length === before.length,
      message: 'waypoint count stable on partial move',
    },
  ])
}

function runM8SameOwnerChildBoundary(): HarnessCaseResult {
  const project = loadMyTest1M8Project()
  const child = documentById(project, M8_CHILD_DOC_ID)!
  const block = child.blocks.find((item) => item.id === M8_BOUNDARY_BLOCK_ID)!
  const rootDoc = project.documents.find((item) => item.id !== M8_CHILD_DOC_ID) ?? project.documents[0]!
  const rootBefore = serialize(rootDoc)
  const dx = -40
  const dy = -20
  moveBlock(child, M8_BOUNDARY_BLOCK_ID, block.x + dx, block.y + dy)
  const expected = [
    { x: 110, y: 82.5 },
    { x: 190, y: 82.5, fixed: true },
    { x: 190, y: 190, fixed: true },
    { x: 10, y: 190, fixed: true },
    { x: 10, y: 82.5, fixed: true },
    { x: 30, y: 82.5 },
  ] as const
  const rootAfter = serialize(rootDoc)
  return casePositive('positive/m8-same-owner-child-boundary', [
    assertSegmentPolyline(child, M8_SEGMENT_ID, expected, 'm8.same-owner-rigid'),
    {
      id: 'm8.block-position',
      ok: (() => {
        const moved = child.blocks.find((item) => item.id === M8_BOUNDARY_BLOCK_ID)!
        return moved.x === 30 && moved.y === 30
      })(),
      message: 'boundary block at (30, 30)',
    },
    {
      id: 'm8.root-unchanged',
      ok: rootBefore === rootAfter,
      message: rootBefore === rootAfter ? 'root document unchanged' : 'root document drifted',
    },
  ])
}

function runNegativeWrongFreeEnd(): HarnessCaseResult {
  const fixture = twoBlockStubFixture()
  moveBlock(fixture.doc, fixture.blockA, C2A_MOVE_TARGET.x, C2A_MOVE_TARGET.y)
  const wrong = { x: fixture.expectedFreeAfterMove.x + 100, y: fixture.expectedFreeAfterMove.y }
  return caseNegative('negative/wire-free-end', [assertFreeEndpoint(fixture.doc, fixture.segmentA, wrong, 'detector.free-end')])
}

export function runC2aCorrectnessHarness(): C2aHarnessReport {
  const cases: HarnessCaseResult[] = [
    runMoveBlockDirect(),
    runEditSessionPreviewCommit(),
    runTransactionManagerGesture(),
    runResize(),
    runPortMove(),
    runManualTrunkBend(),
    runBenchgenRepeatability(),
    runFixedBendAfterRefresh(),
    runFixedBendTranslateWithMove(),
    runFixedBendUndoRedo(),
    runG3MyTest1GroupTranslate(),
    runG3PartialSingleBlockMove(),
    runM8SameOwnerChildBoundary(),
    runNegativeFixedBendRemoved(),
    runNegativeWrongPosition(),
    runNegativeTopology(),
    runNegativeWrongFreeEnd(),
  ]
  const positives = cases.filter((item) => item.kind === 'positive')
  const negatives = cases.filter((item) => item.kind === 'negative')
  const allOk = cases.every((item) => item.passed)
  const execution: ExecutionStatus = allOk ? 'success' : 'execution_fail'
  const correctness: CorrectnessStatus = positives.every((item) => item.passed)
    ? negatives.every((item) => item.passed)
      ? 'pass'
      : 'fail'
    : 'fail'
  const status: BenchmarkRunStatus = { execution, correctness }
  const summary = allOk
    ? `C2a harness: ${positives.length} positive, ${negatives.length} negative — all passed`
  : `C2a harness failed: ${cases.filter((item) => !item.passed).map((item) => item.caseId).join(', ')}`
  return {
    package: 'C2a',
    profile: BENCHMARK_PROFILES['c2a-correctness'],
    cases,
    status,
    ok: allOk && acceptedForBaselineCompare(status),
    summary,
  }
}