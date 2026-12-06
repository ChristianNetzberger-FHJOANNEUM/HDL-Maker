<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type {
  AppearanceContinuousGesture,
  AppearanceGestureHost,
  AppearanceLiveOpacityTarget,
} from './appearanceGesture'
import type { DiagramDocument } from '../../core/document'
import { useAppearanceNumericGesture } from './useAppearanceNumericGesture'

const props = defineProps<{
  label: string
  opacity: number
  disabled?: boolean
  dataAttr?: string
  commitLabel?: string
  host?: AppearanceGestureHost
  livePreview?: AppearanceLiveOpacityTarget
  livePreviewTargets?: AppearanceLiveOpacityTarget[]
  mixed?: boolean
  gesture: AppearanceContinuousGesture
  applyOpacity: (draft: DiagramDocument, value: number) => void
}>()

const fromModelPercent = () => Math.round(props.opacity * 100)

const displayPercent = ref(fromModelPercent())
const rangeRef = ref<HTMLInputElement | null>(null)
const numberRef = ref<HTMLInputElement | null>(null)

const numeric = useAppearanceNumericGesture({
  gesture: props.gesture,
  host: () => props.host,
  commitLabel: () => props.commitLabel,
  keyFor: (value) => value.toFixed(4),
})

watch(
  () => props.opacity,
  () => {
    if (!numeric.capturing.value) displayPercent.value = fromModelPercent()
  },
)

function opacityFromPercent(raw: number): number {
  return Math.min(1, Math.max(0, raw / 100))
}

function clearLiveOpacityPreview(): void {
  if (!props.host) return
  if (props.livePreviewTargets) {
    for (const target of props.livePreviewTargets) props.host.setLiveOpacityPreview(target, null)
    return
  }
  if (props.livePreview) props.host.setLiveOpacityPreview(props.livePreview, null)
}

function setLiveOpacityPreviewValue(value: number): void {
  if (!props.host || props.disabled) return
  if (props.livePreviewTargets) {
    for (const target of props.livePreviewTargets) props.host.setLiveOpacityPreview(target, value)
    return
  }
  if (props.livePreview) props.host.setLiveOpacityPreview(props.livePreview, value)
}

function applyFromDisplayPercent(raw: number): void {
  const clamped = Math.min(100, Math.max(0, Math.round(raw)))
  displayPercent.value = clamped
  const value = opacityFromPercent(clamped)
  numeric.notePreviewValue(value, props.opacity)
  const apply = (draft: DiagramDocument) => props.applyOpacity(draft, value)
  if (props.host && !props.disabled && (numeric.shouldTrackGesture() || props.host.isGesturing())) {
    setLiveOpacityPreviewValue(value)
  }
  numeric.ensureGestureStarted(props.opacity)
  props.gesture.onInput(apply)
}

function onRangeInput(event: Event): void {
  applyFromDisplayPercent(Number((event.target as HTMLInputElement).value))
}

function onRangeInputWhenCapture(event: PointerEvent): void {
  if (!numeric.capturing.value) return
  const el = event.currentTarget as HTMLInputElement
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0) return
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
  applyFromDisplayPercent(Math.round(ratio * 100))
}

function onNumberInput(event: Event): void {
  applyFromDisplayPercent(Number((event.target as HTMLInputElement).value))
}

function syncFromDomInputs(): void {
  if (props.disabled) return
  const raw = rangeRef.value?.value ?? numberRef.value?.value
  if (raw !== undefined && raw.length > 0) applyFromDisplayPercent(Number(raw))
}

function finishGesture(): void {
  syncFromDomInputs()
  numeric.finishGesture({
    getFinalValue: () => opacityFromPercent(displayPercent.value),
    persist: (draft, value) => props.applyOpacity(draft, value),
    persistMessage: 'Opacity updated.',
    resetDisplayFromModel: () => {
      displayPercent.value = fromModelPercent()
    },
    clearEphemeralPreview: clearLiveOpacityPreview,
  })
}

function cancelGestureOnly(): void {
  numeric.cancelGestureOnly({
    resetDisplayFromModel: () => {
      displayPercent.value = fromModelPercent()
    },
    clearEphemeralPreview: clearLiveOpacityPreview,
  })
}

function onFocus(): void {
  if (numeric.capturing.value || props.disabled) return
  displayPercent.value = fromModelPercent()
  numeric.beginLocalGesture(props.opacity, props.disabled)
}

function onPointerDown(event: PointerEvent): void {
  if (props.disabled) return
  displayPercent.value = fromModelPercent()
  numeric.onPointerDown(event, props.opacity, props.disabled)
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
  numeric.abortActiveGesture({
    resetDisplayFromModel: () => {
      displayPercent.value = fromModelPercent()
    },
    clearEphemeralPreview: clearLiveOpacityPreview,
  })
})

const percent = computed(() => displayPercent.value)
const showMixed = computed(() => Boolean(props.mixed && !numeric.capturing.value))
</script>

<template>
  <p v-if="showMixed" class="hint" :data-appearance-opacity-mixed="dataAttr">Mixed</p>
  <label>
    {{ label }}
    <input
      ref="rangeRef"
      type="range"
      min="0"
      max="100"
      step="1"
      :value="showMixed ? undefined : percent"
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
      :value="showMixed ? undefined : percent"
      :placeholder="showMixed ? '—' : undefined"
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