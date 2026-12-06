<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import type { Stroke } from '../../core/document'
import AppearanceColorField from './AppearanceColorField.vue'
import AppearanceOpacityControl from './AppearanceOpacityControl.vue'
import AppearanceWidthControl from './AppearanceWidthControl.vue'
import type { AppearanceContinuousGesture, AppearanceGestureHost } from './appearanceGesture'

const props = defineProps<{
  stroke: Stroke
  host: AppearanceGestureHost
  colourGesture: AppearanceContinuousGesture
  opacityGesture: AppearanceContinuousGesture
  brushGesture: AppearanceContinuousGesture
  applyColour: (draft: import('../../core/document').DiagramDocument, colour: string) => void
  applyOpacity: (draft: import('../../core/document').DiagramDocument, opacity: number) => void
  applyBrushSize: (draft: import('../../core/document').DiagramDocument, size: number) => void
  onReset: () => void
}>()

const opacity = () => (typeof props.stroke.opacity === 'number' ? props.stroke.opacity : 1)

onBeforeUnmount(() => {
  props.colourGesture.onKeydownEscape()
  props.opacityGesture.onKeydownEscape()
  props.brushGesture.onKeydownEscape()
})

function onResetClick(): void {
  if (props.host.isGesturing()) props.host.cancelGesture()
  props.onReset()
}
</script>

<template>
  <section class="appearance-panel" data-stroke-appearance aria-label="Stroke appearance">
    <p class="hint">Appearance</p>
    <AppearanceColorField
      label="Brush colour"
      :model-value="stroke.color"
      data-attr="stroke-colour"
      :gesture="colourGesture"
      :apply-colour="applyColour"
    />
    <AppearanceWidthControl
      label="Brush size"
      :width="stroke.size"
      :min="0.5"
      :max="48"
      :step="0.5"
      data-attr="stroke-brush"
      commit-label="Stroke appearance"
      :host="host"
      :gesture="brushGesture"
      :apply-width="applyBrushSize"
    />
    <AppearanceOpacityControl
      label="Opacity"
      :opacity="opacity()"
      data-attr="stroke-opacity"
      commit-label="Stroke appearance"
      :host="host"
      :live-preview="{ kind: 'stroke', id: stroke.id }"
      :gesture="opacityGesture"
      :apply-opacity="applyOpacity"
    />
    <button type="button" data-appearance-reset="stroke" @click="onResetClick">Reset appearance</button>
  </section>
</template>