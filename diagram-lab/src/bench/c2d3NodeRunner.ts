/**
 * D5d.0-C2d.3 — Node attribution matrix (P1 + P3).
 */

import { BENCHGEN_RECIPE_VERSION } from '../core/benchgen'
import { C2D3_EDITING_ATTRIBUTION_ID } from './definitions'
import { defaultClock, mergeRecipeCounts, type ExecutionLimits, type RecipeMeasureResult } from './engine'
import type { RecipeCounts } from './engine'
import { acceptedForBaselineCompare, fingerprintFromEffective, type DefinitionFingerprint, type ExecutionStatus } from './results'
import type { EffectiveMeasurementDefinition } from './definitions'
import { c2d3NodeMatrixDefinitions } from './profiles'
import { measureNodeOperation, prepareRecipe, type PreparedRecipe } from './nodeMeasure'
import type { OperationMeasureResult } from './engine'
import type { NodeBenchEnvironment } from './nodeRunner'
import { analyzeBlockEditTarget, findMaxConnectivityBlockIndex } from './editingTarget'

export type C2d3NodeReport = {
  benchmarkDefinitionId: typeof C2D3_EDITING_ATTRIBUTION_ID
  generatorVersion: typeof BENCHGEN_RECIPE_VERSION
  profileId: 'c2d3-editing-node-primary' | 'c2d3-editing-node-diagnostic'
  environment: NodeBenchEnvironment
  limits: ExecutionLimits & { note: string }
  recipes: Array<
    RecipeMeasureResult & {
      counts: RecipeCounts
      fingerprint: DefinitionFingerprint
      operations: OperationMeasureResult[]
      baselineAccepted: boolean
      editTargets: {
        primary: ReturnType<typeof analyzeBlockEditTarget>
        highConnectivity: ReturnType<typeof analyzeBlockEditTarget>
        highConnectivityBlockIndex: number
      }
    }
  >
  preliminaryObservations: string[]
  limitations: string[]
}

export type RunC2d3NodeOptions = {
  definitions?: EffectiveMeasurementDefinition[]
  profileId: C2d3NodeReport['profileId']
  limits?: Partial<ExecutionLimits>
  signal?: AbortSignal
  onRecipeComplete?: (recipe: RecipeMeasureResult) => void
}

const DEFAULT_RECIPE_TIMEOUT_MS = 180_000

export function runC2d3NodeBenchmark(environment: NodeBenchEnvironment, options: RunC2d3NodeOptions): C2d3NodeReport {
  const instrumentation = options.profileId.includes('diagnostic')
  const definitions = options.definitions ?? c2d3NodeMatrixDefinitions(instrumentation)
  const limits: ExecutionLimits = {
    recipeTimeoutMs: options.limits?.recipeTimeoutMs ?? DEFAULT_RECIPE_TIMEOUT_MS,
    totalTimeoutMs: options.limits?.totalTimeoutMs,
    signal: options.signal,
  }
  const clock = defaultClock
  const totalStart = clock.now()
  const recipes: C2d3NodeReport['recipes'] = []
  const observations: string[] = []

  for (let index = 0; index < definitions.length; index += 1) {
    if (limits.signal?.aborted) break
    if (limits.totalTimeoutMs && clock.now() - totalStart > limits.totalTimeoutMs) break

    const definition = definitions[index]!
    const recipeStarted = clock.now()
    const prepared = prepareRecipe(definition.recipe)
    const highIndex = findMaxConnectivityBlockIndex(prepared.doc)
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
        editTargets: {
          primary: analyzeBlockEditTarget(prepared.doc, 0),
          highConnectivity: analyzeBlockEditTarget(prepared.doc, highIndex),
          highConnectivityBlockIndex: highIndex,
        },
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
      const measured = measureNodeOperation(
        prepared,
        {
          definition,
          recipe: definition.recipe,
          limits,
          clock,
          signal: limits.signal ?? new AbortController().signal,
          onProgress: () => {},
          checkBoundary,
        },
        operation,
      )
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
    const partial: RecipeMeasureResult = {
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
    const enriched = {
      ...mergeRecipeCounts(partial, { ...prepared.counts, documentHash: prepared.documentHash }),
      fingerprint: fingerprintFromEffective(definition),
      baselineAccepted: acceptedForBaselineCompare(status) && operations.every((op) => op.correctness === 'pass'),
      editTargets: {
        primary: analyzeBlockEditTarget(prepared.doc, 0),
        highConnectivity: analyzeBlockEditTarget(prepared.doc, highIndex),
        highConnectivityBlockIndex: highIndex,
      },
    }
    recipes.push(enriched)
    options.onRecipeComplete?.(partial)
  }

  for (const blocks of [25, 50, 75]) {
    const row = recipes.find((item) => item.recipe.blocks === blocks)
    if (!row) continue
    const p1 = row.operations.find((op) => op.operation === 'moveBlock')?.durationMs.median ?? 0
    const p3 = row.operations.find((op) => op.operation === 'blockDragPreview')
    const wall = p3?.durationMs.median ?? 0
    const perStep = p3?.phases?.previewMsPerStep?.median ?? 0
    observations.push(
      `C/${blocks} P1≈${p1.toFixed(3)} ms; P3 wall≈${wall.toFixed(1)} ms (${perStep.toFixed(3)} ms/step, 60 steps).`,
    )
  }

  return {
    benchmarkDefinitionId: C2D3_EDITING_ATTRIBUTION_ID,
    generatorVersion: BENCHGEN_RECIPE_VERSION,
    profileId: options.profileId,
    environment,
    limits: {
      ...limits,
      note: 'Timeouts and cancel are checked only at operation/preview-step boundaries — they cannot interrupt a running synchronous sample.',
    },
    recipes,
    preliminaryObservations: observations,
    limitations: [
      'P3 uses TransactionManager.preview + parseProject baseline restore (no Vue).',
      'P1 is one moveBlock on a fresh parse — not gesture preview semantics.',
      'Instrumentation peaks on diagnostic pass only; primary timings have instrumentation off.',
      'Browser P4 uses EditSession + live Vue stack — not subtract P3 from P4 to infer rendering.',
    ],
  }
}