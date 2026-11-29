import type { EffectiveMeasurementDefinition } from './definitions'
import { LEGACY_DEFINITION_IDS } from './definitions'

export type ExecutionStatus =
  | 'success'
  | 'execution_fail'
  | 'timeout'
  | 'cancelled'
  | 'incomplete'

export type CorrectnessStatus = 'pass' | 'fail' | 'skipped' | 'not_run'

/** Performance numbers are invalid for baseline compare when correctness !== pass. */
export type BenchmarkRunStatus = {
  execution: ExecutionStatus
  correctness: CorrectnessStatus
}

export type DefinitionFingerprint = {
  definitionId: string
  profileId: string
  recipeKey: string
  previewSteps: number
  warmup: number
  measuredSamples: number
  instrumentation: boolean
  viewportMode: string
  operationsKey: string
}

export function fingerprintFromEffective(def: EffectiveMeasurementDefinition): DefinitionFingerprint {
  const { topology, blocks, seed, geometry, wiring } = def.recipe
  const recipeKey = `${topology}/${blocks}/s${seed}/${geometry}/${wiring}`
  return {
    definitionId: def.definitionId,
    profileId: def.profileId,
    recipeKey,
    previewSteps: def.previewSteps,
    warmup: def.warmup,
    measuredSamples: def.measuredSamples,
    instrumentation: def.instrumentation,
    viewportMode: def.viewportMode,
    operationsKey: def.operations.join(','),
  }
}

export type CompareCompatibility = 'comparable' | 'informational' | 'incompatible'

export function compareFingerprints(a: DefinitionFingerprint, b: DefinitionFingerprint): CompareCompatibility {
  if (a.definitionId !== b.definitionId) return 'incompatible'
  const keys: (keyof DefinitionFingerprint)[] = [
    'recipeKey',
    'previewSteps',
    'warmup',
    'measuredSamples',
    'instrumentation',
    'viewportMode',
    'operationsKey',
  ]
  const match = keys.every((key) => a[key] === b[key])
  if (!match) return 'incompatible'
  if (a.profileId !== b.profileId) return 'informational'
  return 'comparable'
}

/** Legacy Pkg1/Pkg2 files remain readable; never upgrade in place. */
export function isLegacyDefinitionId(id: string): boolean {
  return id === LEGACY_DEFINITION_IDS.nodePkg1 || id === LEGACY_DEFINITION_IDS.browserPkg2
}

export function acceptedForBaselineCompare(status: BenchmarkRunStatus): boolean {
  return status.execution === 'success' && status.correctness === 'pass'
}

export function fingerprintDigest(fingerprint: DefinitionFingerprint): string {
  const stable = [
    fingerprint.definitionId,
    fingerprint.profileId,
    fingerprint.recipeKey,
    fingerprint.previewSteps,
    fingerprint.warmup,
    fingerprint.measuredSamples,
    fingerprint.instrumentation ? 1 : 0,
    fingerprint.viewportMode,
    fingerprint.operationsKey,
  ].join('|')
  let hash = 0
  for (let index = 0; index < stable.length; index += 1) {
    hash = (hash * 31 + stable.charCodeAt(index)) | 0
  }
  return `fp_${(hash >>> 0).toString(16)}`
}