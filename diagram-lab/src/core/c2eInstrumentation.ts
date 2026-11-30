/**
 * D5d.0-C2e — gesture-path counters and User Timing marks (opt-in).
 */

import { isBenchInstrumentationEnabled } from './benchInstrumentation'

export const C2E_USER_TIMING_PREFIX = 'c2e:' as const

let userTimingEnabled = false
let gesturePreviewCalls = 0
let rebindAfterProjectCalls = 0

export function setC2eUserTiming(enabled: boolean): void {
  userTimingEnabled = enabled
}

export function resetC2eGestureCounters(): void {
  gesturePreviewCalls = 0
  rebindAfterProjectCalls = 0
}

export function snapshotC2eGestureCounters(): {
  gesturePreviewCalls: number
  rebindAfterProjectCalls: number
} {
  return { gesturePreviewCalls, rebindAfterProjectCalls }
}

export function recordGesturePreviewCall(): void {
  if (!isBenchInstrumentationEnabled()) return
  gesturePreviewCalls += 1
}

export function recordRebindAfterProject(): void {
  if (!isBenchInstrumentationEnabled()) return
  rebindAfterProjectCalls += 1
}

export function c2eMark(name: string): void {
  if (!userTimingEnabled) return
  try {
    performance.mark(`${C2E_USER_TIMING_PREFIX}${name}`)
  } catch {
    // ignored
  }
}