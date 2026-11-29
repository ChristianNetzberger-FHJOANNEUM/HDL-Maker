#!/usr/bin/env tsx
/** D5d.0-C2b — shared engine Node matrix (bounded; P1 vs P3). */

import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { runC2bNodeBenchmark, type NodeBenchEnvironment } from '../src/bench/nodeRunner'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT_DIR = join(ROOT, 'diagram-lab', 'benchmark-results')
const OUT_JSON = join(OUT_DIR, 'd5d0c2-c2b-node-2026-11-29.json')

function captureEnvironment(): NodeBenchEnvironment {
  let gitRevision = 'unknown'
  let gitDirty = false
  try {
    gitRevision = execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim()
    gitDirty = execSync('git status --porcelain', { cwd: ROOT, encoding: 'utf8' }).trim().length > 0
  } catch {
    /* no git */
  }
  const cpu = cpus()[0]
  return {
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    cpuModel: cpu?.model ?? 'unknown',
    cpuCount: cpus().length,
    gitRevision,
    gitDirty,
  }
}

function main(): void {
  const env = captureEnvironment()
  const partial: unknown[] = []
  const report = runC2bNodeBenchmark(env, {
    onRecipeComplete(recipe) {
      partial.push({
        recipeKey: recipe.recipeKey,
        status: recipe.status,
        operations: recipe.operations.map((op) => ({
          operation: op.operation,
          median: op.durationMs.median,
          p95: op.durationMs.p95,
          max: op.durationMs.max,
          correctness: op.correctness,
          phases: op.phases,
        })),
      })
      process.stdout.write(`recipe ${recipe.recipeKey} status=${recipe.status.execution}/${recipe.status.correctness}\n`)
    },
  })
  mkdirSync(OUT_DIR, { recursive: true })
  writeFileSync(OUT_JSON, `${JSON.stringify({ ...report, incremental: partial }, null, 2)}\n`)
  console.log(`wrote ${OUT_JSON}`)
  console.log('observations:')
  for (const line of report.preliminaryObservations) console.log(`- ${line}`)
  const failed = report.recipes.filter((item) => !item.baselineAccepted)
  if (failed.length) {
    console.error(`recipes without baseline acceptance: ${failed.map((item) => item.recipeKey).join(', ')}`)
    process.exit(1)
  }
  process.exit(0)
}

main()