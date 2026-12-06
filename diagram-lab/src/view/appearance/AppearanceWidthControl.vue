<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { AppearanceContinuousGesture, AppearanceGestureHost } from './appearanceGesture'
import type { DiagramDocument } from '../../core/document'
import { useAppearanceNumericGesture } from './useAppearanceNumericGesture'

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

const numeric = useAppearanceNumericGesture({
  gesture: props.gesture,
  host: () => props.host,
  commitLabel: () => props.commitLabel,
  keyFor: (value) => value.toFixed(3),
})

watch(
  () => props.width,
  (w) => {
    if (!numeric.capturing.value) displayWidth.value = w
  },
)

function clampWidth(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return numeric.getBaseline(props.width)
  return Math.min(max, Math.max(min, raw))
}

function applyFromDisplayWidth(raw: number): void {
  const value = clampWidth(raw)
  displayWidth.value = value
  numeric.notePreviewValue(value, props.width)
  props.gesture.onInput((draft) => props.applyWidth(draft, value))
}

function onNumberInput(event: Event): void {
  applyFromDisplayWidth(Number((event.target as HTMLInputElement).value))
}

function syncFromDomInput(): void {
  const raw = numberRef.value?.value
  if (raw !== undefined && raw.length > 0) applyFromDisplayWidth(Number(raw))
}

function finishGesture(): void {
  syncFromDomInput()
  numeric.finishGesture({
    getFinalValue: () => clampWidth(displayWidth.value),
    persist: (draft, value) => props.applyWidth(draft, value),
    persistMessage: 'Width updated.',
    resetDisplayFromModel: () => {
      displayWidth.value = props.width
    },
  })
}

function cancelGestureOnly(): void {
  numeric.cancelGestureOnly({
    resetDisplayFromModel: () => {
      displayWidth.value = props.width
    },
  })
}

function onFocus(): void {
  if (numeric.capturing.value) return
  displayWidth.value = props.width
  numeric.beginLocalGesture(props.width)
}

function onPointerDown(event: PointerEvent): void {
  onFocus()
  numeric.onPointerDown(event, props.width)
}

function onBlur(): void {
  if (numeric.shouldTrackGesture()) finishGesture()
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
  numeric.abortActiveGesture({
    resetDisplayFromModel: () => {
      displayWidth.value = props.width
    },
  })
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