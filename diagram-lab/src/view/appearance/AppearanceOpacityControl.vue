<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type {
  AppearanceContinuousGesture,
  AppearanceGestureHost,
  AppearanceLiveOpacityTarget,
} from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'
import type { DiagramDocument } from '../../core/document'

const props = defineProps<{
  label: string
  opacity: number
  disabled?: boolean
  dataAttr?: string
  commitLabel?: string
  host?: AppearanceGestureHost
  livePreview?: AppearanceLiveOpacityTarget
  gesture: AppearanceContinuousGesture
  applyOpacity: (draft: DiagramDocument, value: number) => void
}>()

const fromModelPercent = () => Math.round(props.opacity * 100)

const displayPercent = ref(fromModelPercent())
const rangeRef = ref<HTMLInputElement | null>(null)
const numberRef = ref<HTMLInputElement | null>(null)
const capturing = ref(false)
/** True after the model value diverges from the gesture baseline (preview applied). */
let gestureMoved = false
/** Model opacity at gesture start (preview can update props before we commit). */
let gestureBaselineOpacity: number | null = null
let captureTarget: HTMLInputElement | null = null
let capturePointerId: number | null = null
/** After Esc cancel, ignore the matching pointerup so DOM slider value cannot commit. */
let gestureCancelled = false

watch(
  () => props.opacity,
  () => {
    if (!capturing.value) displayPercent.value = fromModelPercent()
  },
)

function keyFor(value: number): string {
  return value.toFixed(4)
}

function opacityFromPercent(raw: number): number {
  return Math.min(1, Math.max(0, raw / 100))
}

function applyFromDisplayPercent(raw: number): void {
  const clamped = Math.min(100, Math.max(0, Math.round(raw)))
  displayPercent.value = clamped
  const value = opacityFromPercent(clamped)
  const baseline = gestureBaselineOpacity ?? props.opacity
  if (Math.abs(value - baseline) > 0.0005) gestureMoved = true
  const apply = (draft: DiagramDocument) => props.applyOpacity(draft, value)
  if (
    props.host &&
    props.livePreview &&
    !props.disabled &&
    (capturing.value || gestureMoved || props.host.isGesturing())
  ) {
    props.host.setLiveOpacityPreview(props.livePreview, value)
  }
  if (props.host && capturing.value && !props.host.isGesturing()) {
    props.gesture.onPointerDown(keyFor(gestureBaselineOpacity ?? props.opacity))
  }
  props.gesture.onInput(apply)
}

function clearLiveOpacityPreview(): void {
  if (props.host && props.livePreview) props.host.setLiveOpacityPreview(props.livePreview, null)
}

function onRangeInput(event: Event): void {
  applyFromDisplayPercent(Number((event.target as HTMLInputElement).value))
}

function onRangeInputWhenCapture(event: PointerEvent): void {
  if (!capturing.value) return
  const el = event.currentTarget as HTMLInputElement
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0) return
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
  applyFromDisplayPercent(Math.round(ratio * 100))
}

function onNumberInput(event: Event): void {
  applyFromDisplayPercent(Number((event.target as HTMLInputElement).value))
}

function releaseCapture(el: HTMLInputElement | null): void {
  if (el && capturePointerId !== null) {
    try {
      el.releasePointerCapture(capturePointerId)
    } catch {
      /* */
    }
  }
  capturePointerId = null
}

function syncFromDomInputs(): void {
  if (props.disabled) return
  const raw = rangeRef.value?.value ?? numberRef.value?.value
  if (raw !== undefined && raw.length > 0) applyFromDisplayPercent(Number(raw))
}

function finishGesture(): void {
  if (gestureCancelled) {
    gestureCancelled = false
    releaseCapture(captureTarget)
    capturing.value = false
    captureTarget = null
    displayPercent.value = fromModelPercent()
    return
  }
  syncFromDomInputs()
  releaseCapture(captureTarget)
  const hadCapture = capturing.value
  const value = opacityFromPercent(displayPercent.value)
  const baselineOpacity = gestureBaselineOpacity ?? props.opacity
  gestureBaselineOpacity = null
  const changed = Math.abs(value - baselineOpacity) > 0.0005
  if (changed || gestureMoved) {
    gestureMoved = false
    // Live preview uses the continuous gesture; persist via one discrete transact on release.
    props.gesture.onKeydownEscape()
    if (props.host) {
      appearanceDiscrete(
        props.host,
        props.commitLabel ?? 'Appearance',
        (draft) => props.applyOpacity(draft, value),
        'Opacity updated.',
      )
    } else {
      props.gesture.onInput((draft) => props.applyOpacity(draft, value))
      props.gesture.onPointerUp(keyFor(value))
    }
  } else if (hadCapture) {
    props.gesture.onKeydownEscape()
  }
  clearLiveOpacityPreview()
  capturing.value = false
  captureTarget = null
}

function cancelGestureOnly(): void {
  releaseCapture(captureTarget)
  capturing.value = false
  captureTarget = null
  gestureMoved = false
  gestureBaselineOpacity = null
  gestureCancelled = true
  clearLiveOpacityPreview()
  props.gesture.onKeydownEscape()
}

function beginLocalGesture(): void {
  if (capturing.value || props.disabled) return
  capturing.value = true
  gestureCancelled = false
  gestureMoved = false
  gestureBaselineOpacity = props.opacity
  displayPercent.value = fromModelPercent()
  props.gesture.onPointerDown(keyFor(props.opacity))
}

function onFocus(): void {
  beginLocalGesture()
}

function onPointerDown(event: PointerEvent): void {
  if (props.disabled) return
  const el = event.currentTarget as HTMLInputElement
  beginLocalGesture()
  captureTarget = el
  capturePointerId = event.pointerId
  try {
    el.setPointerCapture(event.pointerId)
  } catch {
    /* */
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    cancelGestureOnly()
    displayPercent.value = fromModelPercent()
  }
  if (event.key === 'Enter') finishGesture()
}

function bindNativeInput(el: HTMLInputElement | null, prev: HTMLInputElement | null | undefined): void {
  prev?.removeEventListener('input', onRangeInput as EventListener)
  el?.addEventListener('input', onRangeInput as EventListener)
}

onMounted(() => {
  watch(rangeRef, bindNativeInput, { immediate: true })
  watch(numberRef, bindNativeInput, { immediate: true })
})

onBeforeUnmount(() => {
  bindNativeInput(null, rangeRef.value)
  bindNativeInput(null, numberRef.value)
  if (capturing.value || gestureMoved) finishGesture()
})

const percent = computed(() => displayPercent.value)
</script>

<template>
  <label>
    {{ label }}
    <input
      ref="rangeRef"
      type="range"
      min="0"
      max="100"
      step="1"
      :value="percent"
      :disabled="disabled"
      :data-appearance-opacity-range="dataAttr"
      @pointerdown="onPointerDown"
      @pointermove="onRangeInputWhenCapture"
      @pointerup="finishGesture"
      @pointercancel="cancelGestureOnly"
      @keydown="onKeydown"
    />
  </label>
  <label>
    Opacity %
    <input
      ref="numberRef"
      type="number"
      min="0"
      max="100"
      step="1"
      :value="percent"
      :disabled="disabled"
      :data-appearance-opacity-number="dataAttr"
      @pointerdown="onPointerDown"
      @focus="onFocus"
      @input="onNumberInput"
      @change="finishGesture"
      @keydown="onKeydown"
    />
  </label>
</template>