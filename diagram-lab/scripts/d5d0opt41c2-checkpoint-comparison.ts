#!/usr/bin/env tsx
/**
 * OPT-4.1c.2 — run matched comparison (41b from main, 41a from worktree).
 */

import { execSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..')
const MAIN_DL = join(REPO, 'diagram-lab')
const WT41A = join(REPO, '.worktrees', 'opt41a')
const OUT = join(MAIN_DL, 'benchmark-results')
const STAMP = new Date().toISOString().slice(0, 10)

function gitMeta() {
  return {
    revision: execSync('git rev-parse HEAD', { cwd: REPO, encoding: 'utf8' }).trim(),
    dirty: execSync('git status --porcelain', { cwd: REPO, encoding: 'utf8' }).trim().length > 0,
  }
}

function runCheckpoint(cwd: string, checkpoint: string, port: number): unknown {
  const env = { ...process.env, OPT41C2_CHECKPOINT: checkpoint, OPT41C2_PORT: String(port) }
  const build = spawnSync('npm', ['run', 'build'], { cwd, shell: true, stdio: 'inherit', env })
  if (build.status !== 0) throw new Error(`build failed for ${checkpoint}`)
  const run = spawnSync('npx', ['tsx', 'scripts/d5d0opt41c2-runner.ts'], { cwd, shell: true, stdio: 'inherit', env })
  if (run.status !== 0) throw new Error(`runner failed for ${checkpoint}`)
  const path = join(cwd, 'benchmark-results', `d5d0opt41c2-checkpoint-${checkpoint}-${STAMP}.json`)
  return JSON.parse(readFileSync(path, 'utf8'))
}

function getC75(row: { recipes: { recipe: { blocks: number }; init: { step1SyncMs: number; presentationCaptureMs: number | null }; steadyS1: { syncPerStepMedianMs: number }; steadyS2: { syncPerStepMedianMs: number; waitToRafPerStepMedianMs: number; wallPerStepMedianMs: number }; commit: { medianMs: number } }[] }) {
  return row.recipes.find((r) => r.recipe.blocks === 75)!
}

function gestureModel(init: number, steady: number, commit: number, n: number) {
  return init + n * steady + commit
}

function main(): void {
  mkdirSync(OUT, { recursive: true })
  console.log('Applying overlay to 4.1a worktree…')
  spawnSync('node', ['scripts/opt41c2-apply-diagnostic-overlay.mjs', WT41A], {
    cwd: MAIN_DL,
    shell: true,
    stdio: 'inherit',
  })
  const wtDl = join(WT41A, 'diagram-lab')
  if (!existsSync(join(wtDl, 'node_modules'))) {
    console.log('Installing 4.1a worktree dependencies…')
    const ci = spawnSync('npm', ['ci'], { cwd: wtDl, shell: true, stdio: 'inherit' })
    if (ci.status !== 0) throw new Error('npm ci failed in 4.1a worktree')
  }
  const wtDl = join(WT41A, 'diagram-lab')
  if (!existsSync(join(wtDl, 'node_modules'))) {
    console.log('Installing 4.1a worktree dependencies…')
    const ci = spawnSync('npm', ['ci'], { cwd: wtDl, shell: true, stdio: 'inherit' })
    if (ci.status !== 0) throw new Error('npm ci failed in 4.1a worktree')
  }

  const git = gitMeta()
  const opt41b = runCheckpoint(MAIN_DL, '0f35646', 4173)
  const opt41a = runCheckpoint(join(WT41A, 'diagram-lab'), '202919c', 4174)

  const c75_41a = getC75((opt41a as { suite: never }).suite)
  const c75_41b = getC75((opt41b as { suite: never }).suite)

  const deltaInit = c75_41b.init.step1SyncMs - c75_41a.init.step1SyncMs
  const deltaSteady = c75_41a.steadyS2.wallPerStepMedianMs - c75_41b.steadyS2.wallPerStepMedianMs
  const breakEvenN = deltaSteady > 0 ? deltaInit / deltaSteady : null

  const merged = {
    id: 'd5d0-opt41c2-checkpoint-comparison',
    capturedAt: new Date().toISOString(),
    gitWorkingTree: git,
    checkpoints: {
      '202919c': { hash: '202919c45208416276518bbfe5a17a3213155cc7', label: 'OPT-4.1a', report: opt41a },
      '0f35646': { hash: '0f356469878d672a010d212786e07589459cfb8b', label: 'OPT-4.1b', report: opt41b },
    },
    diagnosticOverlayFiles: [
      'previewAttributionTiming.ts',
      'blockNodeAttribution.ts',
      'presentationPublicationInstrumentation.ts (41a stub counters)',
      'opt41c1Attribution.ts',
      'opt41c2Comparison.ts',
      'c2eBenchDriver.ts',
      'instrumentation hooks in geometry/wireArrowheads/gesture*',
      'BlockNode.vue attribution',
      'DiagramStage 41a: preview.syncTotal only; 41b: full capture phases',
    ],
  gestureModelC75: {
      formula: 'T(N) = T_init + N * T_steady + T_commit (steady = S2 wall/step, steps 2-10)',
      n9SteadySteps: {
        opt41a: gestureModel(
          c75_41a.init.step1SyncMs,
          c75_41a.steadyS2.wallPerStepMedianMs,
          c75_41a.commit.medianMs,
          9,
        ),
        opt41b: gestureModel(
          c75_41b.init.step1SyncMs,
          c75_41b.steadyS2.wallPerStepMedianMs,
          c75_41b.commit.medianMs,
          9,
        ),
      },
      breakEvenSteadyPreviewsApprox: breakEvenN != null && Number.isFinite(breakEvenN) ? breakEvenN : null,
    },
    c75Comparison: { opt41a: c75_41a, opt41b: c75_41b },
  }

  const outPath = join(OUT, `d5d0opt41c2-checkpoint-comparison-${STAMP}.json`)
  writeFileSync(outPath, `${JSON.stringify(merged, null, 2)}\n`)
  console.log(`wrote ${outPath}`)
}

main()