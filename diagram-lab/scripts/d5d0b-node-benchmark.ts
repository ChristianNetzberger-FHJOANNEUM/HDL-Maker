/**
 * D5d.0-B Package 1 — Node Diagram Core baseline (no Vue / Vue Flow).
 * Methodology: docs/d5d-large-diagrams-prep.md §9.
 */

import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createProject } from '../src/core/component'
import {
  BENCHGEN_RECIPE_VERSION,
  BENCHGEN_SIZES,
  generateBenchDocument,
  validateBenchDocument,
  type BenchGenConfig,
  type BenchTopology,
} from '../src/core/benchgen'
import {
  resetBenchInstrumentation,
  setBenchInstrumentation,
  snapshotBenchInstrumentation,
} from '../src/core/benchInstrumentation'
import { parseDocument, serialize, type DiagramDocument } from '../src/core/document'
import { setBlockFields, placePort } from '../src/core/edit'
import { moveBlock, refreshAll, refreshSegment } from '../src/core/geometry'
import { durationStatsMs, sumWaypointCount, type DurationStatsMs } from '../src/core/d5d0bStats'
import { parseProject, serializeProject } from '../src/core/project'
import { EditSession } from '../src/core/session'
import { TransactionManager } from '../src/core/transaction'

const BENCHMARK_DEFINITION_ID = 'd5d0b-pkg1-node-v1'
const WARMUP = 5
const SAMPLES = 20
const HISTORY_LIMIT = 40

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT_DIR = join(ROOT, 'diagram-lab', 'benchmark-results')

export type BenchOperation =
  | 'generate'
  | 'parseLoad'
  | 'serialize'
  | 'refreshAll'
  | 'refreshSegment'
  | 'moveBlock'
  | 'resizeBlock'
  | 'placePort'
  | 'historyTransact'
  | 'historyTransactProject'
  | 'undo'
  | 'redo'

type OpResult = {
  operation: BenchOperation
  /** Instrumentation off, fewer samples — overhead probe only. */
  preparationMs?: DurationStatsMs
  durationMs: DurationStatsMs
  instrumentation: ReturnType<typeof snapshotBenchInstrumentation>
  correctness: { ok: boolean; notes: string[] }
}

type RecipeResult = {
  recipeId: string
  config: Required<BenchGenConfig>
  documentHash: string
  counts: {
    blocks: number
    ports: number
    nets: number
    segments: number
    junctions: number
    labels: number
    waypoints: number
    serializedDocBytes: number
    serializedProjectBytes: number
  }
  operations: OpResult[]
  errors: string[]
  omitted: string[]
}

type BenchmarkReport = {
  benchmarkDefinitionId: typeof BENCHMARK_DEFINITION_ID
  generatorVersion: typeof BENCHGEN_RECIPE_VERSION
  gitRevision: string
  gitDirty: boolean
  nodeVersion: string
  platform: string
  methodology: {
    warmup: number
    samples: number
    historyLimit: number
    instrumentationDefault: boolean
  }
  matrix: {
    topologies: BenchTopology[]
    sizes: number[]
    wiring: string
    geometry: string
    seed: number
    omitted: string[]
  }
  recipes: RecipeResult[]
  preliminaryObservations: string[]
}

function tryGitRevision(): { revision: string; dirty: boolean } {
  try {
    const revision = execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim()
    const status = execSync('git status --porcelain', { cwd: ROOT, encoding: 'utf8' }).trim()
    return { revision, dirty: status.length > 0 }
  } catch {
    return { revision: 'unknown', dirty: false }
  }
}

function timeMany(run: () => void, warmup: number, samples: number): DurationStatsMs {
  for (let i = 0; i < warmup; i += 1) run()
  const times: number[] = []
  for (let i = 0; i < samples; i += 1) {
    const t0 = performance.now()
    run()
    times.push(performance.now() - t0)
  }
  return durationStatsMs(times)
}

function cloneDoc(doc: DiagramDocument): DiagramDocument {
  return parseDocument(serialize(doc))
}

function measureOnClones(
  baseline: DiagramDocument,
  op: (doc: DiagramDocument) => void,
  warmup: number,
  samples: number,
  useInstrumentation: boolean,
): { stats: DurationStatsMs; instrumentation: ReturnType<typeof snapshotBenchInstrumentation> } {
  const snap = serialize(baseline)
  setBenchInstrumentation(useInstrumentation)
  const stats = timeMany(() => {
    resetBenchInstrumentation()
    const doc = parseDocument(snap)
    op(doc)
  }, warmup, samples)
  const instrumentation = snapshotBenchInstrumentation()
  setBenchInstrumentation(false)
  return { stats, instrumentation }
}

function runRecipe(config: Required<BenchGenConfig>): RecipeResult {
  const recipeId = `${config.topology}/${config.blocks}/seed${config.seed}/${config.wiring}`
  const errors: string[] = []
  const omitted: string[] = []
  const operations: OpResult[] = []

  let genResult: ReturnType<typeof generateBenchDocument>
  try {
    setBenchInstrumentation(false)
    const generateStats = timeMany(() => {
      genResult = generateBenchDocument(config)
    }, WARMUP, SAMPLES)
    operations.push({
      operation: 'generate',
      durationMs: generateStats,
      instrumentation: snapshotBenchInstrumentation(),
      correctness: { ok: true, notes: ['validate on final generate'] },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    errors.push(`generate failed: ${message}`)
    return {
      recipeId,
      config,
      documentHash: '',
      counts: {
        blocks: 0,
        ports: 0,
        nets: 0,
        segments: 0,
        junctions: 0,
        labels: 0,
        waypoints: 0,
        serializedDocBytes: 0,
        serializedProjectBytes: 0,
      },
      operations,
      errors,
      omitted: ['all operations after generate'],
    }
  }

  const doc = genResult!.doc
  const valid = validateBenchDocument(doc)
  if (!valid.ok) errors.push(...valid.errors.slice(0, 3))

  const docBytes = serialize(doc)
  const project = createProject('D5d bench', doc)
  const projectBytes = serializeProject(project)

  const counts = {
    blocks: doc.blocks.length,
    ports: doc.ports.length,
    nets: doc.nets.length,
    segments: doc.segments.length,
    junctions: doc.junctions.length,
    labels: doc.labels.length,
    waypoints: sumWaypointCount(doc.segments),
    serializedDocBytes: docBytes.length,
    serializedProjectBytes: projectBytes.length,
  }

  const snap = docBytes
  const parseStats = timeMany(() => {
    parseDocument(snap)
  }, WARMUP, SAMPLES)
  operations.push({
    operation: 'parseLoad',
    durationMs: parseStats,
    instrumentation: snapshotBenchInstrumentation(),
    correctness: {
      ok: parseDocument(snap).segments.length === doc.segments.length,
      notes: ['segment count stable after parse'],
    },
  })

  const serStats = timeMany(() => {
    serialize(parseDocument(snap))
  }, WARMUP, SAMPLES)
  operations.push({
    operation: 'serialize',
    durationMs: serStats,
    instrumentation: snapshotBenchInstrumentation(),
    correctness: { ok: true, notes: [] },
  })

  const baseline = cloneDoc(doc)
  const block0 = baseline.blocks[0]!
  const port0 = baseline.ports.find((port) => port.blockId === block0.id)
  const segment0 = baseline.segments[0]

  const opDefs: Array<{
    operation: BenchOperation
    run: (d: DiagramDocument) => void
    check?: (d: DiagramDocument) => boolean
    skip?: boolean
  }> = [
    {
      operation: 'refreshAll',
      run: (d) => refreshAll(d),
      check: (d) => validateBenchDocument(d).ok,
    },
    {
      operation: 'refreshSegment',
      run: (d) => {
        const seg = d.segments[0]
        if (seg) refreshSegment(d, seg)
      },
      skip: !segment0,
    },
    {
      operation: 'moveBlock',
      run: (d) => moveBlock(d, block0.id, block0.x + 12, block0.y + 8),
      check: (d) => d.blocks.find((block) => block.id === block0.id)!.x === block0.x + 12,
    },
    {
      operation: 'resizeBlock',
      run: (d) => setBlockFields(d, block0.id, { width: block0.width + 8, height: block0.height + 8 }),
    },
    {
      operation: 'placePort',
      run: (d) => {
        if (!port0) return
        placePort(d, port0.id, port0.side, Math.min(0.95, port0.t + 0.08))
      },
      skip: !port0,
    },
  ]

  for (const def of opDefs) {
    if (def.skip) {
      omitted.push(def.operation)
      continue
    }
    const withInstr = measureOnClones(baseline, def.run, WARMUP, SAMPLES, true)
    const withoutInstr = measureOnClones(baseline, def.run, 2, 5, false)
    const probe = cloneDoc(baseline)
    def.run(probe)
    const ok = def.check ? def.check(probe) : validateBenchDocument(probe).ok
    operations.push({
      operation: def.operation,
      preparationMs: withoutInstr.stats,
      durationMs: withInstr.stats,
      instrumentation: withInstr.instrumentation,
      correctness: { ok, notes: withoutInstr.stats.samples < SAMPLES ? ['overhead probe used 5 samples only'] : [] },
    })
  }

  // History via EditSession (document-level, same ops as selfcheck bench path)
  {
    const historyNotes: string[] = []
    const historySnap = serialize(baseline)
    const transactTimes: number[] = []
    for (let w = 0; w < WARMUP; w += 1) {
      let current = parseDocument(historySnap)
      const session = new EditSession(
        () => current,
        (next) => {
          current = next
        },
      )
      session.execute((draft) => moveBlock(draft, block0.id, block0.x + 4, block0.y))
    }
    for (let s = 0; s < SAMPLES; s += 1) {
      let current = parseDocument(historySnap)
      const session = new EditSession(
        () => current,
        (next) => {
          current = next
        },
      )
      const t0 = performance.now()
      session.execute((draft) => moveBlock(draft, block0.id, block0.x + 4, block0.y))
      transactTimes.push(performance.now() - t0)
    }
    const undoTimes: number[] = []
    const redoTimes: number[] = []
    for (let s = 0; s < SAMPLES; s += 1) {
      let current = parseDocument(historySnap)
      const session = new EditSession(
        () => current,
        (next) => {
          current = next
        },
      )
      session.execute((draft) => moveBlock(draft, block0.id, block0.x + 4, block0.y))
      const t0 = performance.now()
      session.undo()
      undoTimes.push(performance.now() - t0)
    }
    for (let s = 0; s < SAMPLES; s += 1) {
      let current = parseDocument(historySnap)
      const session = new EditSession(
        () => current,
        (next) => {
          current = next
        },
      )
      session.execute((draft) => moveBlock(draft, block0.id, block0.x + 4, block0.y))
      session.undo()
      const t0 = performance.now()
      session.redo()
      redoTimes.push(performance.now() - t0)
    }
    const serializedHistoryBytes = historySnap.length
    historyNotes.push(`editSession snapshot bytes≈${serializedHistoryBytes} (one entry, not cumulative depth)`)
    operations.push({
      operation: 'historyTransact',
      durationMs: durationStatsMs(transactTimes),
      instrumentation: snapshotBenchInstrumentation(),
      correctness: { ok: true, notes: historyNotes },
    })
    operations.push({
      operation: 'undo',
      durationMs: durationStatsMs(undoTimes),
      instrumentation: snapshotBenchInstrumentation(),
      correctness: { ok: true, notes: [] },
    })
    operations.push({
      operation: 'redo',
      durationMs: durationStatsMs(redoTimes),
      instrumentation: snapshotBenchInstrumentation(),
      correctness: { ok: true, notes: [] },
    })
  }

  // Project TransactionManager sample (single transact move)
  {
    const projSnap = projectBytes
    const times: number[] = []
    for (let w = 0; w < WARMUP; w += 1) {
      const tm = TransactionManager.holding(parseProject(projSnap), { limit: HISTORY_LIMIT })
      const root = tm.project.rootDocumentId
      tm.transact('Move', (p) => {
        const sheet = p.documents.find((item) => item.id === root)
        if (!sheet) return { ok: false, message: 'missing root' }
        moveBlock(sheet, block0.id, block0.x + 2, block0.y)
        return p
      })
    }
    for (let s = 0; s < SAMPLES; s += 1) {
      const tm = TransactionManager.holding(parseProject(projSnap), { limit: HISTORY_LIMIT })
      const root = tm.project.rootDocumentId
      const t0 = performance.now()
      tm.transact('Move', (p) => {
        const sheet = p.documents.find((item) => item.id === root)
        if (!sheet) return { ok: false, message: 'missing root' }
        moveBlock(sheet, block0.id, block0.x + 2, block0.y)
        return p
      })
      times.push(performance.now() - t0)
    }
    operations.push({
      operation: 'historyTransactProject',
      durationMs: durationStatsMs(times),
      instrumentation: snapshotBenchInstrumentation(),
      correctness: {
        ok: true,
        notes: ['TransactionManager: parseProject clone + serialize diff + moveBlock'],
      },
    })
  }

  return {
    recipeId,
    config,
    documentHash: genResult!.hash,
    counts,
    operations,
    errors,
    omitted,
  }
}

function buildMatrix(): Required<BenchGenConfig>[] {
  const sizes = [10, 25, 50, 75, 100, 200, 250, 500, 1000] as const
  const recipes: Required<BenchGenConfig>[] = []
  for (const blocks of sizes) {
    recipes.push({
      topology: 'C',
      blocks,
      seed: 1,
      geometry: 'simple',
      wiring: 'stubs',
    })
  }
  recipes.push({ topology: 'A', blocks: 50, seed: 1, geometry: 'simple', wiring: 'stubs' })
  return recipes
}

function heapNote(): { heapUsedMb: number; unreliable: boolean } {
  const heapUsedMb = Math.round((process.memoryUsage().heapUsed / (1024 * 1024)) * 10) / 10
  return { heapUsedMb, unreliable: true }
}

function preliminaryFromReport(recipes: RecipeResult[]): string[] {
  const notes: string[] = []
  const c50 = recipes.find((r) => r.config.topology === 'C' && r.config.blocks === 50)
  const c100 = recipes.find((r) => r.config.topology === 'C' && r.config.blocks === 100)
  const c1000 = recipes.find((r) => r.config.topology === 'C' && r.config.blocks === 1000)
  if (c50 && c1000) {
    const refresh50 = c50.operations.find((o) => o.operation === 'refreshAll')?.durationMs.median ?? 0
    const refresh1000 = c1000.operations.find((o) => o.operation === 'refreshAll')?.durationMs.median ?? 0
    notes.push(
      `Node refreshAll median C/50≈${refresh50.toFixed(2)}ms vs C/1000≈${refresh1000.toFixed(2)}ms (preliminary; instrumentation on).`,
    )
  }
  if (c50 && c100) {
    const ser50 = c50.counts.serializedDocBytes
    const ser100 = c100.counts.serializedDocBytes
    notes.push(`Serialized doc bytes grow C/50→C/100: ${ser50}→${ser100} (not heap usage).`)
  }
  if (c1000?.errors.length) notes.push(`C/1000 generation or validation reported errors — inspect recipe row.`)
  else if (c1000) notes.push('C/1000 generated and parsed in Node — browser load failure (if any) is not reproduced here.')
  notes.push('Compare instrumented durationMs vs preparationMs before attributing cost to instrumentation.')
  notes.push('Package 2 candidate: browser harness (D5d.0-C) on same matrix subset 25–100.')
  return notes
}

function writeHumanReport(report: BenchmarkReport, jsonPath: string): void {
  const lines: string[] = [
    '# D5d.0-B Package 1 — Node Diagram Core baseline',
    '',
    `**Definition:** \`${report.benchmarkDefinitionId}\` | **Generator:** ${report.generatorVersion} | **Git:** \`${report.gitRevision}\`${report.gitDirty ? ' (dirty working tree)' : ''}`,
    '',
    `**Methodology:** warmup ${report.methodology.warmup}, samples ${report.methodology.samples} (Node). Instrumentation default **on** for geometry ops; 5-sample off probe where listed as \`preparationMs\`.`,
    '',
    '## Executed recipes',
    '',
  ]
  for (const recipe of report.recipes) {
    lines.push(`### ${recipe.recipeId}`)
    lines.push(`Hash: \`${recipe.documentHash.slice(0, 16)}…\` | blocks ${recipe.counts.blocks} | segments ${recipe.counts.segments} | bytes ${recipe.counts.serializedDocBytes}`)
    if (recipe.errors.length) lines.push(`**Errors:** ${recipe.errors.join('; ')}`)
    if (recipe.omitted.length) lines.push(`**Omitted ops:** ${recipe.omitted.join(', ')}`)
    lines.push('')
    lines.push('| Operation | median ms | p95 ms | max ms | refreshAll calls | refreshSegment calls |')
    lines.push('| --- | ---: | ---: | ---: | ---: | ---: |')
    for (const op of recipe.operations) {
      const ins = op.instrumentation
      const insNote =
        op.operation === 'refreshAll' || op.operation === 'moveBlock' || op.operation === 'resizeBlock' || op.operation === 'placePort'
          ? `${ins.refreshAllCalls}`
          : '—'
      const segNote =
        op.operation === 'refreshAll' || op.operation === 'moveBlock'
          ? `${ins.refreshSegmentCalls}`
          : '—'
      lines.push(
        `| ${op.operation} | ${op.durationMs.median.toFixed(3)} | ${op.durationMs.p95.toFixed(3)} | ${op.durationMs.max.toFixed(3)} | ${insNote} | ${segNote} |`,
      )
    }
    lines.push('')
  }
  lines.push('## Preliminary observations (not confirmed root cause)', '')
  for (const note of report.preliminaryObservations) lines.push(`- ${note}`)
  lines.push('')
  lines.push(`Machine-readable: \`${jsonPath.replace(/\\/g, '/')}\``)
  lines.push('')
  lines.push('**Stop line:** Await review before D5d.0-C browser harness or Benchmark Center.')

  const mdPath = join(ROOT, 'docs', 'd5d0b-pkg1-node-benchmark-report.md')
  writeFileSync(mdPath, `${lines.join('\n')}\n`)
  console.log(`wrote ${mdPath}`)
}

function main(): void {
  const git = tryGitRevision()
  const heap = heapNote()
  console.log(`d5d0b-node-benchmark: heapUsed≈${heap.heapUsedMb}MB (indicator only)`)
  const matrix = buildMatrix()
  const recipes: RecipeResult[] = []
  for (const config of matrix) {
    console.log(`recipe ${config.topology}/${config.blocks} …`)
    recipes.push(runRecipe(config))
  }
  const report: BenchmarkReport = {
    benchmarkDefinitionId: BENCHMARK_DEFINITION_ID,
    generatorVersion: BENCHGEN_RECIPE_VERSION,
    gitRevision: git.revision,
    gitDirty: git.dirty,
    nodeVersion: process.version,
    platform: process.platform,
    methodology: {
      warmup: WARMUP,
      samples: SAMPLES,
      historyLimit: HISTORY_LIMIT,
      instrumentationDefault: true,
    },
    matrix: {
      topologies: ['C', 'A'],
      sizes: [...BENCHGEN_SIZES],
      wiring: 'stubs',
      geometry: 'simple',
      seed: 1,
      omitted: ['topology B', 'routed wiring', 'complex geometry', 'full Cartesian product'],
    },
    recipes,
    preliminaryObservations: preliminaryFromReport(recipes),
  }
  mkdirSync(OUT_DIR, { recursive: true })
  const stamp = new Date().toISOString().slice(0, 10)
  const jsonPath = join(OUT_DIR, `d5d0b-pkg1-node-${stamp}.json`)
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`wrote ${jsonPath}`)
  writeHumanReport(report, jsonPath)
}

main()

