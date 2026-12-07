<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import type { Stroke } from '../../core/document'
import {
  buildFreehandStrokeAppearanceView,
  scalarUniformValue,
  type FreehandStrokeAppearanceView,
} from './adapters/strokeSelectionAppearance'
import AppearanceColorField from './AppearanceColorField.vue'
import AppearanceOpacityControl from './AppearanceOpacityControl.vue'
import AppearanceWidthControl from './AppearanceWidthControl.vue'
import type { AppearanceContinuousGesture, AppearanceGestureHost } from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'

const props = defineProps<{
  strokes: Stroke[]
  host: AppearanceGestureHost
  colourGesture: AppearanceContinuousGesture
  opacityGesture: AppearanceContinuousGesture
  brushGesture: AppearanceContinuousGesture
  livePreviewTargets: import('./appearanceGesture').AppearanceLiveOpacityTarget[]
  applyColour: (draft: import('../../core/document').DiagramDocument, colour: string) => void
  applyOpacity: (draft: import('../../core/document').DiagramDocument, opacity: number) => void
  applyBrushSize: (draft: import('../../core/document').DiagramDocument, size: number) => void
  onReset: () => void
}>()

const view = computed((): FreehandStrokeAppearanceView => buildFreehandStrokeAppearanceView(props.strokes))

const strokeColour = computed(() =>
  scalarUniformValue(view.value.colour, props.strokes[0] ? props.strokes[0].color : '#2c3a4a'),
)
const brushSize = computed(() =>
  scalarUniformValue(view.value.brushSize, props.strokes[0]?.size ?? 8),
)
const strokeOpacity = computed(() => scalarUniformValue(view.value.opacity, 1))

onBeforeUnmount(() => {
  props.colourGesture.onKeydownEscape()
  props.opacityGesture.onKeydownEscape()
  props.brushGesture.onKeydownEscape()
})

function onResetClick(): void {
  if (props.host.isGesturing()) props.host.cancelGesture()
  props.onReset()
}

function onColourDiscrete(colour: string): void {
  const mixed = view.value.colour.kind === 'mixed'
  appearanceDiscrete(
    props.host,
    'Stroke appearance',
    (draft) => props.applyColour(draft, colour),
    'Brush colour updated.',
    () => !mixed && strokeColour.value.toLowerCase() === colour.toLowerCase(),
  )
}
</script>

<template>
  <section class="appearance-panel" data-stroke-appearance aria-label="Stroke appearance">
    <p class="hint">Appearance</p>
    <AppearanceColorField
      label="Brush colour"
      :model-value="strokeColour"
      :mixed="view.colour.kind === 'mixed'"
      data-attr="stroke-colour"
      :gesture="colourGesture"
      :apply-colour="applyColour"
      :on-discrete="onColourDiscrete"
    />
    <AppearanceWidthControl
      label="Brush size"
      :width="brushSize"
      :mixed="view.brushSize.kind === 'mixed'"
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
      :opacity="strokeOpacity"
      :mixed="view.opacity.kind === 'mixed'"
      data-attr="stroke-opacity"
      commit-label="Stroke appearance"
      :host="host"
      :live-preview-targets="livePreviewTargets"
      :gesture="opacityGesture"
      :apply-opacity="applyOpacity"
    />
    <button type="button" data-appearance-reset="stroke" @click="onResetClick">Reset appearance</button>
  </section>
</template>