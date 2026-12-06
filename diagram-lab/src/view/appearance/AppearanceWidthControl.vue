<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { AppearanceContinuousGesture, AppearanceGestureHost } from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'
import type { DiagramDocument } from '../../core/document'

const props = defineProps<{
  label: string
  width: number
  min?: number
  max?: number
  step?: number
  dataAttr?: string
  commitLabel?: string
  host?: AppearanceGestureHost
  gesture: AppearanceContinuousGesture
  applyWidth: (draft: DiagramDocument, value: number) => void
}>()

const min = props.min ?? 0.25
const max = props.max ?? 24
const step = props.step ?? 0.25

const displayWidth = ref(props.width)
const numberRef = ref<HTMLInputElement | null>(null)
const capturing = ref(false)
let gestureMoved = false
let gestureBaselineWidth: number | null = null
let captureTarget: HTMLInputElement | null = null
let capturePointerId: number | null = null
let gestureCancelled = false

watch(
  () => props.width,
  (w) => {
    if (!capturing.value) displayWidth.value = w
  },
)

function keyFor(value: number): string {
  return value.toFixed(3)
}

function clampWidth(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return gestureBaselineWidth ?? props.width
  return Math.min(max, Math.max(min, raw))
}

function applyFromDisplayWidth(raw: number): void {
  const value = clampWidth(raw)
  displayWidth.value = value
  const baseline = gestureBaselineWidth ?? props.width
  if (Math.abs(value - baseline) > 0.0005) gestureMoved = true
  props.gesture.onInput((draft) => props.applyWidth(draft, value))
}

function onNumberInput(event: Event): void {
  applyFromDisplayWidth(Number((event.target as HTMLInputElement).value))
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

function syncFromDomInput(): void {
  const raw = numberRef.value?.value
  if (raw !== undefined && raw.length > 0) applyFromDisplayWidth(Number(raw))
}

function finishGesture(): void {
  if (gestureCancelled) {
    gestureCancelled = false
    releaseCapture(captureTarget)
    capturing.value = false
    captureTarget = null
    displayWidth.value = props.width
    return
  }
  syncFromDomInput()
  releaseCapture(captureTarget)
  const hadCapture = capturing.value
  const value = clampWidth(displayWidth.value)
  const baselineWidth = gestureBaselineWidth ?? props.width
  gestureBaselineWidth = null
  const changed = Math.abs(value - baselineWidth) > 0.0005
  if (changed || gestureMoved) {
    gestureMoved = false
    props.gesture.onKeydownEscape()
    if (props.host) {
      appearanceDiscrete(
        props.host,
        props.commitLabel ?? 'Appearance',
        (draft) => props.applyWidth(draft, value),
        'Width updated.',
      )
    } else {
      props.gesture.onInput((draft) => props.applyWidth(draft, value))
      props.gesture.onPointerUp(keyFor(value))
    }
  } else if (hadCapture) {
    props.gesture.onKeydownEscape()
  }
  capturing.value = false
  captureTarget = null
}

function cancelGestureOnly(): void {
  releaseCapture(captureTarget)
  capturing.value = false
  captureTarget = null
  gestureMoved = false
  gestureBaselineWidth = null
  gestureCancelled = true
  props.gesture.onKeydownEscape()
}

function beginLocalGesture(): void {
  if (capturing.value) return
  capturing.value = true
  gestureCancelled = false
  gestureMoved = false
  gestureBaselineWidth = props.width
  displayWidth.value = props.width
  props.gesture.onPointerDown(keyFor(props.width))
}

function onFocus(): void {
  beginLocalGesture()
}

function onPointerDown(event: PointerEvent): void {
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

function onBlur(): void {
  if (capturing.value || gestureMoved) finishGesture()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    cancelGestureOnly()
    displayWidth.value = props.width
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    finishGesture()
  }
}

onBeforeUnmount(() => {
  if (capturing.value || gestureMoved) finishGesture()
})

const shownWidth = computed(() => displayWidth.value)
</script>

<template>
  <label>
    {{ label }}
    <input
      ref="numberRef"
      type="number"
      :min="min"
      :max="max"
      :step="step"
      :value="shownWidth"
      :data-appearance-width="dataAttr"
      @pointerdown="onPointerDown"
      @focus="onFocus"
      @input="onNumberInput"
      @change="finishGesture"
      @blur="onBlur"
      @keydown="onKeydown"
    />
  </label>
</template>