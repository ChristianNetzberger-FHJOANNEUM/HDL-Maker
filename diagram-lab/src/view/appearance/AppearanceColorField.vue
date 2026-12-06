<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import type { AppearanceContinuousGesture } from './appearanceGesture'
import type { DiagramDocument } from '../../core/document'

const props = defineProps<{
  label: string
  modelValue: string
  disabled?: boolean
  dataAttr?: string
  gesture?: AppearanceContinuousGesture
  applyColour?: (draft: DiagramDocument, colour: string) => void
  onDiscrete?: (colour: string) => void
  mixed?: boolean
}>()

const displayColour = ref(props.modelValue)
const capturing = ref(false)

watch(
  () => props.modelValue,
  (c) => {
    if (!capturing.value) displayColour.value = c
  },
)

function applyColour(colour: string): void {
  displayColour.value = colour
  if (props.gesture && props.applyColour) {
    props.gesture.onInput((draft) => props.applyColour!(draft, colour))
    return
  }
  props.onDiscrete?.(colour)
}

function onInput(event: Event): void {
  applyColour((event.target as HTMLInputElement).value)
}

function finishGesture(): void {
  if (!capturing.value) return
  capturing.value = false
  window.removeEventListener('pointerup', onWindowPointerUp, true)
  window.removeEventListener('pointercancel', onWindowPointerUp, true)
  const colour = displayColour.value
  if (props.gesture) props.gesture.onPointerUp(colour)
}

function onWindowPointerUp(): void {
  finishGesture()
}

function onChange(event: Event): void {
  const colour = (event.target as HTMLInputElement).value
  if (props.gesture && props.applyColour) {
    if (!capturing.value) {
      props.gesture.onPointerDown(props.modelValue)
      capturing.value = true
    }
    props.gesture.onInput((draft) => props.applyColour!(draft, colour))
    props.gesture.onPointerUp(colour)
    capturing.value = false
    window.removeEventListener('pointerup', onWindowPointerUp, true)
    window.removeEventListener('pointercancel', onWindowPointerUp, true)
    return
  }
  props.onDiscrete?.(colour)
}

function onPointerDown(): void {
  if (props.disabled || !props.gesture) return
  capturing.value = true
  displayColour.value = props.modelValue
  props.gesture.onPointerDown(props.modelValue)
  window.addEventListener('pointerup', onWindowPointerUp, true)
  window.addEventListener('pointercancel', onWindowPointerUp, true)
}

onBeforeUnmount(() => {
  if (capturing.value) finishGesture()
})
</script>

<template>
  <p v-if="props.mixed && !capturing" class="hint" :data-appearance-color-mixed="dataAttr">Mixed</p>
  <label class="colour">
    {{ label }}
    <input
      type="color"
      :value="props.mixed && !capturing ? '#808080' : displayColour"
      :disabled="disabled"
      :data-appearance-color="dataAttr"
      @pointerdown="onPointerDown"
      @input="onInput"
      @change="onChange"
    />
  </label>
</template>