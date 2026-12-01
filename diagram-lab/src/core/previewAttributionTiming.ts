/**
 * OPT-4.1c.1 — bounded preview phase timings (production diagnostic, opt-in).
 */

export type PreviewAttributionPhase =
  | 'gesture.beginGeometryContext'
  | 'preview.closureRestore'
  | 'geometry.workingLookup'
  | 'geometry.applyBlockPlacements'
  | 'presentation.capture'
  | 'presentation.capture.evalFlowNodes'
  | 'presentation.capture.evalWires'
  | 'presentation.capture.evalLabels'
  | 'presentation.capture.clone'
  | 'presentation.closure'
  | 'preview.settle.rafNextTick'
  | 'preview.settle.longTasks'
  | 'presentation.netArrow'
  | 'presentation.scopedPatch'
  | 'presentation.docAlias'
  | 'preview.syncTotal'

type PhaseSample = { phase: PreviewAttributionPhase; ms: number; previewIndex: number }

let enabled = false
let previewIndex = -1
let samples: PhaseSample[] = []
const totals = new Map<PreviewAttributionPhase, number>()
const counts = new Map<PreviewAttributionPhase, number>()

export function setPreviewAttributionTiming(on: boolean): void {
  enabled = on
  if (!on) resetPreviewAttributionTiming()
}

export function isPreviewAttributionTimingEnabled(): boolean {
  return enabled
}

export function resetPreviewAttributionTiming(): void {
  previewIndex = -1
  samples = []
  totals.clear()
  counts.clear()
}

export function beginPreviewAttributionSample(): void {
  if (!enabled) return
  previewIndex += 1
}

export function recordPreviewAttributionPhase(phase: PreviewAttributionPhase, ms: number): void {
  if (!enabled || ms < 0) return
  samples.push({ phase, ms, previewIndex: Math.max(0, previewIndex) })
  totals.set(phase, (totals.get(phase) ?? 0) + ms)
  counts.set(phase, (counts.get(phase) ?? 0) + 1)
}

export function timePreviewAttributionPhase<T>(phase: PreviewAttributionPhase, fn: () => T): T {
  if (!enabled) return fn()
  const t0 = performance.now()
  try {
    return fn()
  } finally {
    recordPreviewAttributionPhase(phase, performance.now() - t0)
  }
}

function medianOf(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!
}

export type PreviewAttributionSnapshot = {
  enabled: boolean
  previewSamples: number
  phases: Record<
    string,
    {
      calls: number
      totalMs: number
      medianMs: number
      maxMs: number
    }
  >
  rawSamples: PhaseSample[]
}

export function snapshotPreviewAttributionTiming(): PreviewAttributionSnapshot {
  const phases: PreviewAttributionSnapshot['phases'] = {}
  const byPhase = new Map<PreviewAttributionPhase, number[]>()
  for (const row of samples) {
    const list = byPhase.get(row.phase) ?? []
    list.push(row.ms)
    byPhase.set(row.phase, list)
  }
  for (const [phase, list] of byPhase) {
    phases[phase] = {
      calls: list.length,
      totalMs: list.reduce((a, b) => a + b, 0),
      medianMs: medianOf(list),
      maxMs: Math.max(...list),
    }
  }
  return {
    enabled,
    previewSamples: previewIndex + 1,
    phases,
    rawSamples: [...samples],
  }
}