/**
 * OPT-4.1c.3-A — gesture-local semantic net arrow analysis reuse (ordinary block translation).
 */

import type { DiagramDocument } from './document'
import { resolvePortDirection } from './portDirection'
import {
  buildNetArrowAnalyses,
  diagramArrowheadDefault,
  type NetArrowAnalysis,
} from './wireArrowheads'
import { isBenchInstrumentationEnabled } from './benchInstrumentation'

let cached: Map<string, NetArrowAnalysis> | null = null
let cachedFingerprint: string | null = null
let reuseCalls = 0
let invalidationCalls = 0
let gestureInitBuilds = 0

export function semanticNetArrowFingerprint(doc: DiagramDocument): string {
  const dirs = doc.ports.map((port) => `${port.id}:${resolvePortDirection(doc, port.id)}`).join('\0')
  const overrides = doc.segments.map((seg) => `${seg.id}:${seg.arrowheads ?? ''}:${seg.netId}`).join('\0')
  return `${diagramArrowheadDefault(doc)}\0${dirs}\0${overrides}`
}

function cloneAnalyses(map: Map<string, NetArrowAnalysis>): Map<string, NetArrowAnalysis> {
  const out = new Map<string, NetArrowAnalysis>()
  for (const [key, value] of map) {
    out.set(key, { automatic: value.automatic, receivers: new Set(value.receivers) })
  }
  return out
}

export function beginGestureSemanticNetArrow(doc: DiagramDocument): void {
  clearGestureSemanticNetArrow()
  cachedFingerprint = semanticNetArrowFingerprint(doc)
  cached = buildNetArrowAnalyses(doc)
  gestureInitBuilds += 1
}

export function clearGestureSemanticNetArrow(): void {
  cached = null
  cachedFingerprint = null
}

/**
 * Reuse gesture capture during ordinary translation previews when semantic deps are unchanged.
 * Callers on the block-placement scoped path must pass `ordinaryBlockPlacementPreview: true`.
 */
export function netArrowAnalysesForOrdinaryBlockPlacementPreview(
  doc: DiagramDocument,
  options?: { ordinaryBlockPlacementPreview?: boolean },
): Map<string, NetArrowAnalysis> {
  const blockPlacement = options?.ordinaryBlockPlacementPreview === true
  if (cached && blockPlacement) {
    if (isBenchInstrumentationEnabled()) reuseCalls += 1
    return cached
  }
  const fp = semanticNetArrowFingerprint(doc)
  if (cached && cachedFingerprint === fp) {
    if (isBenchInstrumentationEnabled()) reuseCalls += 1
    return cached
  }
  if (isBenchInstrumentationEnabled()) invalidationCalls += 1
  cachedFingerprint = fp
  cached = buildNetArrowAnalyses(doc)
  return cached
}

export function resetSemanticNetArrowInstrumentation(): void {
  reuseCalls = 0
  invalidationCalls = 0
  gestureInitBuilds = 0
}

export function snapshotSemanticNetArrowInstrumentation(): {
  reuseCalls: number
  invalidationCalls: number
  gestureInitBuilds: number
} {
  return { reuseCalls, invalidationCalls, gestureInitBuilds }
}

/** Test oracle: independent full build (not production steady path). */
export function freshNetArrowAnalysesForComparison(doc: DiagramDocument): Map<string, NetArrowAnalysis> {
  return cloneAnalyses(buildNetArrowAnalyses(doc))
}

export function netArrowAnalysesEquivalent(
  a: Map<string, NetArrowAnalysis>,
  b: Map<string, NetArrowAnalysis>,
): boolean {
  if (a.size !== b.size) return false
  for (const [segId, left] of a) {
    const right = b.get(segId)
    if (!right) return false
    if (left.automatic !== right.automatic) return false
    if (left.receivers.size !== right.receivers.size) return false
    for (const key of left.receivers) {
      if (!right.receivers.has(key)) return false
    }
  }
  return true
}