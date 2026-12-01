#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..')
const MAIN_DL = join(REPO, 'diagram-lab')
const OUT = join(MAIN_DL, 'benchmark-results')
const STAMP = new Date().toISOString().slice(0, 10)

const opt41b = JSON.parse(
  readFileSync(join(OUT, `d5d0opt41c2-checkpoint-0f35646-${STAMP}.json`), 'utf8'),
)
const opt41a = JSON.parse(
  readFileSync(
    join(REPO, '.worktrees/opt41a/diagram-lab/benchmark-results', `d5d0opt41c2-checkpoint-202919c-${STAMP}.json`),
    'utf8',
  ),
)

function row(blocks, suite) {
  const x = suite.recipes.find((r) => r.recipe.blocks === blocks)
  return x
}

function gestureModel(rec, steadySteps = 9) {
  return rec.init.step1SyncMs + steadySteps * rec.steadyS2.wallPerStepMedianMs + rec.commit.medianMs
}

const c75a = row(75, opt41a.suite)
const c75b = row(75, opt41b.suite)
const deltaInit = c75b.init.step1SyncMs - c75a.init.step1SyncMs
const deltaWall = c75a.steadyS2.wallPerStepMedianMs - c75b.steadyS2.wallPerStepMedianMs
const breakEven = deltaWall > 0 ? deltaInit / deltaWall : null

const merged = {
  id: 'd5d0-opt41c2-checkpoint-comparison',
  capturedAt: new Date().toISOString(),
  gitWorkingTree: {
    revision: execSync('git rev-parse HEAD', { cwd: REPO, encoding: 'utf8' }).trim(),
    dirty: execSync('git status --porcelain', { cwd: REPO, encoding: 'utf8' }).trim().length > 0,
  },
  checkpoints: {
    '202919c': { hash: '202919c45208416276518bbfe5a17a3213155cc7', label: 'OPT-4.1a', artifact: opt41a },
    '0f35646': { hash: '0f356469878d672a010d212786e07589459cfb8b', label: 'OPT-4.1b', artifact: opt41b },
  },
  comparisonTable: [25, 50, 75].map((blocks) => {
    const a = row(blocks, opt41a.suite)
    const b = row(blocks, opt41b.suite)
    return {
      recipe: `C${blocks}/seed1/simple/stubs`,
      initStep1Ms: { opt41a: a.init.step1SyncMs, opt41b: b.init.step1SyncMs, delta: b.init.step1SyncMs - a.init.step1SyncMs },
      presentationCaptureMs: {
        opt41a: a.init.presentationCaptureMs,
        opt41b: b.init.presentationCaptureMs,
        note: '41a: kein scoped capture; Feld aus Timing nur indikativ / oft N/A',
      },
      steadySyncS1Ms: { opt41a: a.steadyS1.syncPerStepMedianMs, opt41b: b.steadyS1.syncPerStepMedianMs },
      netArrowSteadyMs: { opt41a: a.steadyS1.netArrowPerStepMedianMs, opt41b: b.steadyS1.netArrowPerStepMedianMs },
      pacedSyncS2Ms: { opt41a: a.steadyS2.syncPerStepMedianMs, opt41b: b.steadyS2.syncPerStepMedianMs },
      waitToRafMs: { opt41a: a.steadyS2.waitToRafPerStepMedianMs, opt41b: b.steadyS2.waitToRafPerStepMedianMs },
      pacedWallMs: { opt41a: a.steadyS2.wallPerStepMedianMs, opt41b: b.steadyS2.wallPerStepMedianMs },
      commitMs: { opt41a: a.commit.medianMs, opt41b: b.commit.medianMs },
    }
  }),
  gestureModelC75: {
    formula: 'T(N) = T_init_step1 + N * T_paced_wall_steady + T_commit (N = steady previews steps 2–10 → N=9)',
    n9: { opt41a: gestureModel(c75a), opt41b: gestureModel(c75b) },
    breakEvenSteadyPreviews: breakEven,
    interpretation:
      breakEven != null && breakEven > 0
        ? `Break-even bei ~${breakEven.toFixed(1)} steady previews (paced wall).`
        : 'In dieser Messung kein Break-even zugunsten 4.1b (_INIT höher oder _steady nicht niedriger).',
  },
  pointerC75: { opt41a: opt41a.pointerC75, opt41b: opt41b.pointerC75 },
  instrumentationControl: { opt41a: opt41a.suite.controlC75, opt41b: opt41b.suite.controlC75 },
}

mkdirSync(OUT, { recursive: true })
const outPath = join(OUT, `d5d0opt41c2-checkpoint-comparison-${STAMP}.json`)
writeFileSync(outPath, `${JSON.stringify(merged, null, 2)}\n`)
copyFileSync(
  join(REPO, '.worktrees/opt41a/diagram-lab/benchmark-results', `d5d0opt41c2-checkpoint-202919c-${STAMP}.json`),
  join(OUT, `d5d0opt41c2-checkpoint-202919c-${STAMP}.json`),
)
console.log(`wrote ${outPath}`)