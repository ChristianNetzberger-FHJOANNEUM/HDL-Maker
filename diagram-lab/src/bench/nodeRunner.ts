/**
 * C2b Node benchmark orchestration (uses engine utilities + nodeMeasure; no direct fs).
 */

import { BENCHGEN_RECIPE_VERSION } from '../core/benchgen'
import { C2_CENTER_DEFINITION_ID } from './definitions'
import { defaultClock, type ExecutionLimits, type RecipeMeasureResult } from './engine'
import { mergeRecipeCounts } from './engine'
import type { RecipeCounts } from './engine'
import { fingerprintFromEffective } from './results'
import { acceptedForBaselineCompare, type DefinitionFingerprint, type ExecutionStatus } from './results'
import type { EffectiveMeasurementDefinition } from './definitions'
import { c2bNodeMatrixDefinitions } from './profiles'
import { measureNodeOperation, prepareRecipe, type PreparedRecipe } from './nodeMeasure'
import type { OperationMeasureResult } from './engine'

export type NodeBenchEnvironment = {
  nodeVersion: string
  platform: string
  arch: string
  cpuModel: string
  cpuCount: number
  gitRevision: string
  gitDirty: boolean
}

export type C2bNodeReport = {
  benchmarkDefinitionId: typeof C2_CENTER_DEFINITION_ID
  generatorVersion: typeof BENCHGEN_RECIPE_VERSION
  profileId: 'c2b-node-matrix'
  environment: NodeBenchEnvironment
  limits: ExecutionLimits & { note: string }
  recipes: Array<
    RecipeMeasureResult & {
      counts: RecipeCounts
      fingerprint: DefinitionFingerprint
      operations: OperationMeasureResult[]
      baselineAccepted: boolean
    }
  >
  preliminaryObservations: string[]
  limitations: string[]
}

export type RunC2bNodeOptions = {
  definitions?: EffectiveMeasurementDefinition[]
  limits?: Partial<ExecutionLimits>
  signal?: AbortSignal
  onRecipeComplete?: (recipe: RecipeMeasureResult) => void
}

const DEFAULT_RECIPE_TIMEOUT_MS = 120_000

export function runC2bNodeBenchmark(environment: NodeBenchEnvironment, options: RunC2bNodeOptions = {}): C2bNodeReport {
  const definitions = options.definitions ?? c2bNodeMatrixDefinitions()
  const limits: ExecutionLimits = {
    recipeTimeoutMs: options.limits?.recipeTimeoutMs ?? DEFAULT_RECIPE_TIMEOUT_MS,
    totalTimeoutMs: options.limits?.totalTimeoutMs,
    signal: options.signal,
  }
  const clock = defaultClock
  const totalStart = clock.now()
  const recipes: C2bNodeReport['recipes'] = []
  const observations: string[] = []

  for (let index = 0; index < definitions.length; index += 1) {
    if (limits.signal?.aborted) break
    if (limits.totalTimeoutMs && clock.now() - totalStart > limits.totalTimeoutMs) break

    const definition = definitions[index]!
    const recipeStarted = clock.now()
    const prepared = prepareRecipe(definition.recipe)
    const errors = [...prepared.errors]
    const operations: OperationMeasureResult[] = []
    const omitted: string[] = []
    let cancellation: RecipeMeasureResult['cancellation'] = 'none'

    if (prepared.errors.length) {
      recipes.push({
        recipeKey: `${definition.recipe.topology}/${definition.recipe.blocks}`,
        recipe: definition.recipe,
        fingerprint: fingerprintFromEffective(definition),
        counts: { ...prepared.counts, documentHash: prepared.documentHash || '' },
        operations: [],
        status: { execution: 'execution_fail', correctness: 'fail' },
        cancellation: 'none',
        errors,
        omitted: definition.operations,
        baselineAccepted: false,
      })
      options.onRecipeComplete?.(recipes[recipes.length - 1]!)
      continue
    }

    for (const operation of definition.operations) {
      const checkBoundary = () => {
        if (limits.signal?.aborted) return 'cooperative' as const
        if (clock.now() - recipeStarted > limits.recipeTimeoutMs) return 'recipe_timeout' as const
        if (limits.totalTimeoutMs && clock.now() - totalStart > limits.totalTimeoutMs) return 'total_timeout' as const
        return 'none' as const
      }
      const gate = checkBoundary()
      if (gate !== 'none') {
        cancellation = gate
        omitted.push(operation, ...definition.operations.slice(definition.operations.indexOf(operation) + 1))
        break
      }
      const measured = measureNodeOperation(prepared, {
        definition,
        recipe: definition.recipe,
        limits,
        clock,
        signal: limits.signal ?? new AbortController().signal,
        onProgress: () => {},
        checkBoundary,
      }, operation)
      if (!measured) {
        omitted.push(operation)
        continue
      }
      operations.push(measured)
      if (measured.cancellation !== 'none') cancellation = measured.cancellation
    }

    const correctnessFail = operations.some((op) => op.correctness === 'fail')
    const execution: ExecutionStatus =
      cancellation === 'cooperative'
        ? 'cancelled'
        : cancellation === 'recipe_timeout' || cancellation === 'total_timeout'
          ? 'timeout'
          : errors.length
            ? 'execution_fail'
            : omitted.length
              ? 'incomplete'
              : 'success'
    const status = { execution, correctness: correctnessFail ? ('fail' as const) : ('pass' as const) }
    let partial: RecipeMeasureResult = {
      recipeKey: `${definition.recipe.topology}/${definition.recipe.blocks}`,
      recipe: definition.recipe,
      fingerprint: fingerprintFromEffective(definition),
      counts: { ...prepared.counts, documentHash: prepared.documentHash },
      operations,
      status,
      cancellation,
      errors,
      omitted,
    }
    partial = mergeRecipeCounts(partial, { ...prepared.counts, documentHash: prepared.documentHash })
    const enriched = {
      ...partial,
      counts: { ...prepared.counts, documentHash: prepared.documentHash },
      fingerprint: fingerprintFromEffective(definition),
      baselineAccepted: acceptedForBaselineCompare(status) && operations.every((op) => op.correctness === 'pass'),
    }
    recipes.push(enriched)
    options.onRecipeComplete?.(partial)
  }

  const c50 = recipes.find((item) => item.recipe.topology === 'C' && item.recipe.blocks === 50)
  if (c50) {
    const p1 = c50.operations.find((op) => op.operation === 'moveBlock')?.durationMs.median ?? 0
    const p3 = c50.operations.find((op) => op.operation === 'blockDragPreview')?.phases?.previewMsPerStep?.median ?? 0
  const p3wall = c50.operations.find((op) => op.operation === 'blockDragPreview')?.durationMs.median ?? 0
    observations.push(`C/50 P1 moveBlock median≈${p1.toFixed(3)} ms (per isolated clone op).`)
    observations.push(`C/50 P3 preview wall median≈${p3wall.toFixed(2)} ms for 60 steps (≈${p3.toFixed(3)} ms/step).`)
    observations.push(
      'Historical browser Pkg2 preview≈29.7 ms/step — not directly comparable without matching definition fingerprint and full browser stack (P4).',
    )
    if (p3 > 0 && p1 > 0) {
      observations.push(`C/50 P3/P1 per-step ratio≈${(p3 / p1).toFixed(1)}× (Node TransactionManager path vs core-only).`)
    }
  }

  return {
    benchmarkDefinitionId: C2_CENTER_DEFINITION_ID,
    generatorVersion: BENCHGEN_RECIPE_VERSION,
    profileId: 'c2b-node-matrix',
    environment,
    limits: {
      ...limits,
      note: 'Timeouts and cancel are checked only at operation/preview-step boundaries — they cannot interrupt a running synchronous sample.',
    },
    recipes,
    preliminaryObservations: observations,
    limitations: [
      'P3 uses TransactionManager.preview without Vue rebind (P4 adds project sheet adapter cost).',
      'Instrumentation off for matrix — diagnostic runs may enable via custom effective definition.',
      'Correctness verified per recipe for measured operations; global C2a harness remains separate gate.',
    ],
  }
}