/**
 * Node measurement operations for the shared engine (canonical core paths).
 */

import { createProject, documentById } from '../core/component'
import {
  generateBenchDocument,
  normalizeBenchGenConfig,
  validateBenchDocument,
  type BenchGenConfig,
} from '../core/benchgen'
import type { BenchmarkRecipe } from './definitions'
import { parseDocument, serialize, type DiagramDocument } from '../core/document'
import { emptyDocument } from '../core/edit'
import { moveBlock } from '../core/geometry'
import { durationStatsMs, sumWaypointCount } from '../core/d5d0bStats'
import { parseProject, serializeProject } from '../core/project'
import { TransactionManager } from '../core/transaction'
import {
  resetBenchInstrumentation,
  setBenchInstrumentation,
  snapshotBenchInstrumentation,
} from '../core/benchInstrumentation'
import { snapshotEditingInstrumentation } from '../core/editingInstrumentation'
import type { BenchmarkOperationId } from './definitions'
import {
  statsFromBatch,
  timeBatch,
  type CancellationKind,
  type OperationInstrumentationPeak,
  type OperationMeasureContext,
  type OperationMeasureResult,
} from './engine'
import {
  correctnessStatusFromVerdicts,
  verifyMoveBlockResult,
  verifyP3GestureSemantics,
  verifyRecipeLoad,
  type RecipeDocumentContext,
} from './recipeCorrectness'

export type PreparedRecipe = {
  config: Required<BenchGenConfig>
  doc: DiagramDocument
  docSerialized: string
  projectSerialized: string
  documentHash: string
  recipeContext: RecipeDocumentContext
  counts: {
    blocks: number
    segments: number
    ports: number
    nets: number
    serializedDocBytes: number
    serializedProjectBytes: number
    waypoints: number
  }
  errors: string[]
}

export function prepareRecipe(recipe: BenchGenConfig | BenchmarkRecipe): PreparedRecipe {
  const config = normalizeBenchGenConfig(recipe as BenchGenConfig)
  const errors: string[] = []
  let doc: DiagramDocument
  let documentHash = ''
  try {
    const built = generateBenchDocument(config)
    doc = built.doc
    documentHash = built.hash
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    errors.push(`generate failed: ${message}`)
    const empty = emptyDocument()
    return {
      config,
      doc: empty,
      docSerialized: serialize(empty),
      projectSerialized: serializeProject(createProject('err', empty)),
      documentHash: '',
      recipeContext: {
        doc: empty,
        block0Id: '',
        block0Home: { x: 0, y: 0 },
        projectSerialized: '',
        segment0Id: null,
      },
      counts: {
        blocks: 0,
        segments: 0,
        ports: 0,
        nets: 0,
        serializedDocBytes: 0,
        serializedProjectBytes: 0,
        waypoints: 0,
      },
      errors,
    }
  }
  const valid = validateBenchDocument(doc)
  if (!valid.ok) errors.push(...valid.errors.slice(0, 3))
  const docSerialized = serialize(doc)
  const projectSerialized = serializeProject(createProject('C2b bench', doc))
  const block0 = doc.blocks[0]
  const recipeContext: RecipeDocumentContext = {
    doc,
    block0Id: block0?.id ?? '',
    block0Home: { x: block0?.x ?? 0, y: block0?.y ?? 0 },
    projectSerialized,
    segment0Id: doc.segments[0]?.id ?? null,
  }
  return {
    config,
    doc,
    docSerialized,
    projectSerialized,
    documentHash,
    recipeContext,
    counts: {
      blocks: doc.blocks.length,
      segments: doc.segments.length,
      ports: doc.ports.length,
      nets: doc.nets.length,
      serializedDocBytes: docSerialized.length,
      serializedProjectBytes: projectSerialized.length,
      waypoints: sumWaypointCount(doc.segments),
    },
    errors,
  }
}

function instrumentationPeakFromSnapshots(): OperationInstrumentationPeak {
  const bench = snapshotBenchInstrumentation()
  const edit = snapshotEditingInstrumentation()
  return {
    refreshAllCallsPeak: bench.refreshAllCalls,
    refreshSegmentCallsPeak: bench.refreshSegmentCalls,
    segmentsProcessedPeak: bench.segmentsProcessedOnRefreshAll,
    editPreviewBaselineRestoresPeak: edit.editPreviewBaselineRestores,
    projectPreviewBaselineRestoresPeak: edit.projectPreviewBaselineRestores,
    projectPreviewSheetLocalRestoresPeak: edit.projectPreviewSheetLocalRestores,
    projectPreviewActiveDocumentClonesPeak: edit.projectPreviewActiveDocumentClones,
    projectPreviewInactiveDocumentAliasesPeak: edit.projectPreviewInactiveDocumentAliases,
    projectGestureBaselineCapturesPeak: edit.projectGestureBaselineCaptures,
    editCommitSerializeCallsPeak: edit.editCommitSerializeCalls,
    projectCommitSerializeCallsPeak: edit.projectCommitSerializeCalls,
  }
}

function mergeInstrumentationPeaks(
  a: OperationInstrumentationPeak,
  b: OperationInstrumentationPeak,
): OperationInstrumentationPeak {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof OperationInstrumentationPeak>
  const out: OperationInstrumentationPeak = {}
  for (const key of keys) {
    const left = a[key] ?? 0
    const right = b[key] ?? 0
    out[key] = Math.max(left, right)
  }
  return out
}

function verdictsToResult(
  operation: BenchmarkOperationId,
  batch: ReturnType<typeof timeBatch>,
  verdicts: ReturnType<typeof verifyRecipeLoad>,
  notes: string[],
  phases?: OperationMeasureResult['phases'],
  instrumentationPeak?: OperationMeasureResult['instrumentationPeak'],
): OperationMeasureResult {
  const correctness = correctnessStatusFromVerdicts(verdicts)
  return {
    operation,
    durationMs: statsFromBatch(batch),
    phases,
    instrumentationPeak,
    correctness,
    correctnessNotes: verdicts.filter((item) => !item.ok).map((item) => item.message),
    verdicts,
    cancellation: batch.cancelled,
    notes,
  }
}

/** P1 — single moveBlock on fresh document clone (core geometry only). */
export function measureMoveBlockP1(prepared: PreparedRecipe, ctx: OperationMeasureContext): OperationMeasureResult {
  const { recipeContext } = prepared
  const delta = { x: 12, y: 8 }
  const snap = prepared.docSerialized
  setBenchInstrumentation(ctx.definition.instrumentation)
  const batch = timeBatch(ctx, () => {
    resetBenchInstrumentation()
    const doc = parseDocument(snap)
    moveBlock(doc, recipeContext.block0Id, recipeContext.block0Home.x + delta.x, recipeContext.block0Home.y + delta.y)
  })
  const instrumentationPeak = ctx.definition.instrumentation ? instrumentationPeakFromSnapshots() : undefined
  setBenchInstrumentation(false)
  const verdicts = [...verifyRecipeLoad(prepared.doc), ...verifyMoveBlockResult(recipeContext, delta)]
  return verdictsToResult(
    'moveBlock',
    batch,
    verdicts,
    [`probe=P1 moveBlock instrumentation=${ctx.definition.instrumentation}`],
    undefined,
    instrumentationPeak,
  )
}

function beginBenchBlockDragGesture(tm: TransactionManager): void {
  tm.begin('drag', { activeDocumentId: tm.project.rootDocumentId, previewRestore: 'sheet-local' })
}

/** P3 — TransactionManager.preview loop (project path, 60 steps, cancel per sample like Pkg2 preview). */
export function measureBlockDragPreviewP3(prepared: PreparedRecipe, ctx: OperationMeasureContext): OperationMeasureResult {
  const steps = ctx.definition.previewSteps
  const { recipeContext } = prepared
  const snap = prepared.projectSerialized
  const blockId = recipeContext.block0Id
  const baseX = recipeContext.block0Home.x
  const baseY = recipeContext.block0Home.y

  setBenchInstrumentation(ctx.definition.instrumentation)

  const previewBatch = timeBatch(ctx, () => {
    resetBenchInstrumentation()
    const tm = TransactionManager.holding(parseProject(snap))
    beginBenchBlockDragGesture(tm)
    for (let step = 0; step < steps; step += 1) {
      const gate = ctx.checkBoundary(`preview step ${step + 1}/${steps}`)
      if (gate !== 'none') break
      tm.preview((proj) => {
        const sheet = documentById(proj, proj.rootDocumentId)!
        moveBlock(sheet, blockId, baseX + step, baseY)
      })
    }
    tm.cancel()
  })

  const commitTimes: number[] = []
  const undoTimes: number[] = []
  const redoTimes: number[] = []
  let cancelKind: CancellationKind = 'none'

  for (let index = 0; index < ctx.definition.warmup; index += 1) {
    const gate = ctx.checkBoundary(`commit warmup ${index + 1}`)
    if (gate !== 'none') {
      cancelKind = gate
      break
    }
    const tm = TransactionManager.holding(parseProject(snap))
    beginBenchBlockDragGesture(tm)
    for (let step = 0; step < steps; step += 1) tm.preview((p) => moveBlock(documentById(p, p.rootDocumentId)!, blockId, baseX + step, baseY))
    tm.commit()
  }

  const runTimedSamples = (label: string, measure: () => void, out: number[]) => {
    for (let index = 0; index < ctx.definition.warmup; index += 1) {
      const gate = ctx.checkBoundary(`${label} warmup ${index + 1}`)
      if (gate !== 'none') {
        cancelKind = gate
        return
      }
      measure()
    }
    for (let index = 0; index < ctx.definition.measuredSamples; index += 1) {
      const gate = ctx.checkBoundary(`${label} sample ${index + 1}`)
      if (gate !== 'none') {
        cancelKind = gate
        return
      }
      const t0 = ctx.clock.now()
      measure()
      out.push(ctx.clock.now() - t0)
    }
  }

  runTimedSamples('commit', () => {
    const tm = TransactionManager.holding(parseProject(snap))
    beginBenchBlockDragGesture(tm)
    for (let step = 0; step < steps; step += 1) {
      tm.preview((p) => moveBlock(documentById(p, p.rootDocumentId)!, blockId, baseX + step, baseY))
    }
    tm.commit()
  }, commitTimes)

  runTimedSamples('undo', () => {
    const tm = TransactionManager.holding(parseProject(snap))
    beginBenchBlockDragGesture(tm)
    for (let step = 0; step < steps; step += 1) {
      tm.preview((p) => moveBlock(documentById(p, p.rootDocumentId)!, blockId, baseX + step, baseY))
    }
    tm.commit()
    tm.undo()
  }, undoTimes)

  runTimedSamples('redo', () => {
    const tm = TransactionManager.holding(parseProject(snap))
    beginBenchBlockDragGesture(tm)
    for (let step = 0; step < steps; step += 1) {
      tm.preview((p) => moveBlock(documentById(p, p.rootDocumentId)!, blockId, baseX + step, baseY))
    }
    tm.commit()
    tm.undo()
    tm.redo()
  }, redoTimes)

  let instrumentationPeak: OperationInstrumentationPeak | undefined
  if (ctx.definition.instrumentation) {
    resetBenchInstrumentation()
    const tmProbe = TransactionManager.holding(parseProject(snap))
    beginBenchBlockDragGesture(tmProbe)
    for (let step = 0; step < steps; step += 1) {
      tmProbe.preview((p) => moveBlock(documentById(p, p.rootDocumentId)!, blockId, baseX + step, baseY))
    }
    const previewPeak = instrumentationPeakFromSnapshots()
    resetBenchInstrumentation()
    const tmCommit = TransactionManager.holding(parseProject(snap))
    beginBenchBlockDragGesture(tmCommit)
    for (let step = 0; step < steps; step += 1) {
      tmCommit.preview((p) => moveBlock(documentById(p, p.rootDocumentId)!, blockId, baseX + step, baseY))
    }
    tmCommit.commit()
    const commitPeak = instrumentationPeakFromSnapshots()
    instrumentationPeak = mergeInstrumentationPeaks(previewPeak, commitPeak)
  }

  setBenchInstrumentation(false)

  const verdicts = [...verifyRecipeLoad(prepared.doc), ...verifyP3GestureSemantics(recipeContext, steps)]
  const previewStats = statsFromBatch(previewBatch)
  const phases = {
    previewWallMs: previewStats,
    previewMsPerStep: statsFromBatch({
      ...previewBatch,
      timings: previewBatch.timings.map((wall) => (steps > 0 ? wall / steps : 0)),
    }),
    commitMs: durationStatsMs(commitTimes),
    undoMs: durationStatsMs(undoTimes),
    redoMs: durationStatsMs(redoTimes),
  }

  const cancellation = previewBatch.cancelled !== 'none' ? previewBatch.cancelled : cancelKind

  return {
    operation: 'blockDragPreview',
    durationMs: previewStats,
    phases,
    instrumentationPeak,
    correctness: correctnessStatusFromVerdicts(verdicts),
    correctnessNotes: verdicts.filter((item) => !item.ok).map((item) => item.message),
    verdicts,
    cancellation,
    notes: [
      'probe=P3 TransactionManager.preview',
      `previewSteps=${steps}`,
      'preview batch ends with cancel (Pkg2-compatible preview protocol)',
      'Not directly comparable to d5d0c-pkg2-browser-v1 unless semantics match — see effective definition fingerprint',
    ],
  }
}

export function measureNodeOperation(
  prepared: PreparedRecipe,
  ctx: OperationMeasureContext,
  operation: BenchmarkOperationId,
): OperationMeasureResult | null {
  if (!prepared.recipeContext.block0Id) {
    return {
      operation,
      durationMs: { samples: 0, median: 0, p95: 0, max: 0, min: 0 },
      correctness: 'fail',
      correctnessNotes: ['recipe has no block0'],
      verdicts: [],
      cancellation: 'none',
      notes: ['operation skipped'],
    }
  }
  switch (operation) {
    case 'moveBlock':
      return measureMoveBlockP1(prepared, ctx)
    case 'blockDragPreview':
      return measureBlockDragPreviewP3(prepared, ctx)
    default:
      return null
  }
}