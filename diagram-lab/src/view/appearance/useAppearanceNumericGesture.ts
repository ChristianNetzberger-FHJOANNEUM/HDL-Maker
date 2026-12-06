import { ref } from 'vue'
import type { AppearanceContinuousGesture, AppearanceGestureHost } from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'
import type { DiagramDocument } from '../../core/document'

const DEFAULT_EPSILON = 0.0005

export type AppearanceNumericGestureDeps = {
  gesture: AppearanceContinuousGesture
  host: () => AppearanceGestureHost | undefined
  commitLabel: () => string | undefined
  keyFor: (value: number) => string
  epsilon?: number
}

export type NumericGestureFinishArgs = {
  getFinalValue: () => number
  persist: (draft: DiagramDocument, value: number) => void
  persistMessage: string
  resetDisplayFromModel: () => void
  clearEphemeralPreview?: () => void
  /** D9 — first absolute commit while inspector shows mixed (no single baseline). */
  forceCommit?: boolean
}

export type NumericGestureCancelArgs = {
  resetDisplayFromModel: () => void
  clearEphemeralPreview?: () => void
}

/**
 * Shared pointer / Esc / discrete-commit lifecycle for appearance numeric controls (UA1c.3.0).
 * Parameter-specific preview (live opacity map, clamping, DOM sync) stays in the Vue control.
 */
export function useAppearanceNumericGesture(deps: AppearanceNumericGestureDeps) {
  const capturing = ref(false)
  let gestureMoved = false
  let gestureBaseline: number | null = null
  let captureTarget: HTMLInputElement | null = null
  let capturePointerId: number | null = null
  let gestureCancelled = false
  const epsilon = deps.epsilon ?? DEFAULT_EPSILON

  function releaseCapture(): void {
    if (captureTarget && capturePointerId !== null) {
      try {
        captureTarget.releasePointerCapture(capturePointerId)
      } catch {
        /* */
      }
    }
    capturePointerId = null
  }

  function beginLocalGesture(modelValue: number, disabled?: boolean): void {
    if (capturing.value || disabled) return
    capturing.value = true
    gestureCancelled = false
    gestureMoved = false
    gestureBaseline = modelValue
    deps.gesture.onPointerDown(deps.keyFor(modelValue))
  }

  function getBaseline(modelFallback: number): number {
    return gestureBaseline ?? modelFallback
  }

  function notePreviewValue(value: number, modelFallback: number): void {
    const baseline = getBaseline(modelFallback)
    if (Math.abs(value - baseline) > epsilon) gestureMoved = true
  }

  /** Opacity: begin sheet gesture on first input after pointerdown if not open yet. */
  function ensureGestureStarted(modelFallback: number): void {
    const host = deps.host()
    if (host && capturing.value && !host.isGesturing()) {
      deps.gesture.onPointerDown(deps.keyFor(getBaseline(modelFallback)))
    }
  }

  function finishGesture(args: NumericGestureFinishArgs): void {
    if (gestureCancelled) {
      gestureCancelled = false
      releaseCapture()
      capturing.value = false
      captureTarget = null
      args.resetDisplayFromModel()
      return
    }
    releaseCapture()
    const hadCapture = capturing.value
    const value = args.getFinalValue()
    const baseline = gestureBaseline
    gestureBaseline = null
    const baselineValue = baseline ?? value
    const changed = Math.abs(value - baselineValue) > epsilon
    if (changed || gestureMoved || args.forceCommit) {
      gestureMoved = false
      deps.gesture.onKeydownEscape()
      const host = deps.host()
      if (host) {
        appearanceDiscrete(
          host,
          deps.commitLabel() ?? 'Appearance',
          (draft) => args.persist(draft, value),
          args.persistMessage,
        )
      } else {
        deps.gesture.onInput((draft) => args.persist(draft, value))
        deps.gesture.onPointerUp(deps.keyFor(value))
      }
    } else if (hadCapture) {
      deps.gesture.onKeydownEscape()
    }
    args.clearEphemeralPreview?.()
    capturing.value = false
    captureTarget = null
  }

  function cancelGestureOnly(args: NumericGestureCancelArgs): void {
    releaseCapture()
    capturing.value = false
    captureTarget = null
    gestureMoved = false
    gestureBaseline = null
    gestureCancelled = true
    args.clearEphemeralPreview?.()
    deps.gesture.onKeydownEscape()
  }

  function abortActiveGesture(args: NumericGestureCancelArgs): void {
    if (!capturing.value && !gestureMoved) return
    cancelGestureOnly(args)
    args.resetDisplayFromModel()
  }

  function onPointerDown(event: PointerEvent, modelValue: number, disabled?: boolean): void {
    if (disabled) return
    const el = event.currentTarget as HTMLInputElement
    beginLocalGesture(modelValue, disabled)
    captureTarget = el
    capturePointerId = event.pointerId
    try {
      el.setPointerCapture(event.pointerId)
    } catch {
      /* */
    }
  }

  return {
    capturing,
    beginLocalGesture,
    getBaseline,
    notePreviewValue,
    ensureGestureStarted,
    finishGesture,
    cancelGestureOnly,
    abortActiveGesture,
    onPointerDown,
    shouldTrackGesture: () => capturing.value || gestureMoved,
  }
}