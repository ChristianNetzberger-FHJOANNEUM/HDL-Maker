<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import type { Block, StrokePattern } from '../../core/document'
import {
  BLOCK_FILL_PRESETS,
  buildBlockAppearanceView,
  DEFAULT_BLOCK_FILL_PICKER,
  DEFAULT_BLOCK_STROKE_PICKER,
  DEFAULT_BLOCK_STROKE_WIDTH,
  DEFAULT_BLOCK_TEXT_PICKER,
  scalarUniformValue,
} from './adapters/blockSelectionAppearance'
import AppearanceColorField from './AppearanceColorField.vue'
import AppearanceOpacityControl from './AppearanceOpacityControl.vue'
import AppearanceWidthControl from './AppearanceWidthControl.vue'
import AppearanceStrokePatternSelect from './AppearanceStrokePatternSelect.vue'
import AppearanceFillSection from './AppearanceFillSection.vue'
import type { AppearanceContinuousGesture, AppearanceGestureHost, AppearanceLiveOpacityTarget } from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'

const COMMIT_LABEL = 'Block appearance'

const props = defineProps<{
  blocks: Block[]
  host: AppearanceGestureHost
  fillColourGesture: AppearanceContinuousGesture
  fillOpacityGesture: AppearanceContinuousGesture
  strokeColourGesture: AppearanceContinuousGesture
  strokeOpacityGesture: AppearanceContinuousGesture
  strokeWidthGesture: AppearanceContinuousGesture
  blockFillLivePreviewTargets: AppearanceLiveOpacityTarget[]
  blockStrokeLivePreviewTargets: AppearanceLiveOpacityTarget[]
  applyFillColour: (draft: import('../../core/document').DiagramDocument, colour: string) => void
  applyFillTransparent: (draft: import('../../core/document').DiagramDocument, transparent: boolean) => void
  applyFillOpacity: (draft: import('../../core/document').DiagramDocument, opacity: number) => void
  applyStrokeColour: (draft: import('../../core/document').DiagramDocument, colour: string) => void
  applyStrokeOpacity: (draft: import('../../core/document').DiagramDocument, opacity: number) => void
  applyStrokeWidth: (draft: import('../../core/document').DiagramDocument, width: number) => void
  applyStrokePattern: (draft: import('../../core/document').DiagramDocument, pattern: StrokePattern) => void
  applyTextColour: (draft: import('../../core/document').DiagramDocument, colour: string) => void
  onReset: () => void
}>()

const primary = computed(() => props.blocks[0]!)
const view = computed(() => buildBlockAppearanceView(props.blocks))

const fillTransparent = computed(() =>
  scalarUniformValue(view.value.fillTransparent, primary.value.style?.fillTransparent === true),
)
const fillColour = computed(() => scalarUniformValue(view.value.fillColour, DEFAULT_BLOCK_FILL_PICKER))
const fillOpacity = computed(() => scalarUniformValue(view.value.fillOpacity, 1))
const strokeColour = computed(() => scalarUniformValue(view.value.strokeColour, DEFAULT_BLOCK_STROKE_PICKER))
const strokeOpacity = computed(() => scalarUniformValue(view.value.strokeOpacity, 1))
const strokeWidth = computed(() => scalarUniformValue(view.value.strokeWidth, DEFAULT_BLOCK_STROKE_WIDTH))
const strokePattern = computed(() => scalarUniformValue(view.value.strokePattern, 'solid'))
const textColour = computed(() => scalarUniformValue(view.value.textColour, DEFAULT_BLOCK_TEXT_PICKER))

const canReset = computed(() => props.blocks.length === 1 && Boolean(props.blocks[0]?.style))

onBeforeUnmount(() => {
  props.fillColourGesture.onKeydownEscape()
  props.fillOpacityGesture.onKeydownEscape()
  props.strokeColourGesture.onKeydownEscape()
  props.strokeOpacityGesture.onKeydownEscape()
  props.strokeWidthGesture.onKeydownEscape()
})

function onStrokePattern(pattern: StrokePattern): void {
  appearanceDiscrete(
    props.host,
    COMMIT_LABEL,
    (draft) => props.applyStrokePattern(draft, pattern),
    'Border pattern updated.',
    () => view.value.strokePattern.kind === 'uniform' && view.value.strokePattern.value === pattern,
  )
}

function onTextColourDiscrete(colour: string): void {
  appearanceDiscrete(
    props.host,
    COMMIT_LABEL,
    (draft) => props.applyTextColour(draft, colour),
    'Text colour updated.',
    () =>
      view.value.textColour.kind !== 'mixed' && textColour.value.toLowerCase() === colour.toLowerCase(),
  )
}

function onResetClick(): void {
  if (props.host.isGesturing()) props.host.cancelGesture()
  props.onReset()
}
</script>

<template>
  <section class="appearance-panel" data-block-appearance aria-label="Block appearance">
    <p v-if="blocks.length > 1" class="hint">{{ blocks.length }} blocks selected</p>
    <p class="hint">Block style</p>
    <AppearanceFillSection
      :fill-colour="fillColour"
      :fill-transparent="fillTransparent"
      :fill-opacity="fillOpacity"
      :fill-colour-mixed="view.fillColour.kind === 'mixed'"
      :fill-opacity-mixed="view.fillOpacity.kind === 'mixed'"
      :no-fill-mixed="view.fillTransparent.kind === 'mixed'"
      data-attr="block-fill"
      :fill-presets="BLOCK_FILL_PRESETS"
      :appearance-commit-label="COMMIT_LABEL"
      transparent-checkbox-label="Transparent fill"
      transparent-on-message="Fill set to transparent."
      transparent-off-message="Transparent fill cleared."
      fill-opacity-data-attr="block-fill-opacity"
      :host="host"
      :fill-colour-gesture="fillColourGesture"
      :fill-opacity-gesture="fillOpacityGesture"
      :fill-live-preview-targets="blockFillLivePreviewTargets"
      :apply-fill-colour="applyFillColour"
      :apply-fill-transparent="applyFillTransparent"
      :apply-fill-opacity="applyFillOpacity"
    />
    <p class="hint">Border</p>
    <AppearanceColorField
      label="Border colour"
      :model-value="strokeColour"
      :mixed="view.strokeColour.kind === 'mixed'"
      data-attr="block-stroke"
      :gesture="strokeColourGesture"
      :apply-colour="applyStrokeColour"
    />
    <AppearanceOpacityControl
      label="Border opacity"
      :opacity="strokeOpacity"
      :mixed="view.strokeOpacity.kind === 'mixed'"
      data-attr="block-stroke-opacity"
      :commit-label="COMMIT_LABEL"
      :host="host"
      :live-preview-targets="blockStrokeLivePreviewTargets"
      :gesture="strokeOpacityGesture"
      :apply-opacity="applyStrokeOpacity"
    />
    <AppearanceWidthControl
      label="Border width (px)"
      :width="strokeWidth"
      :mixed="view.strokeWidth.kind === 'mixed'"
      :min="0.25"
      :max="24"
      :step="0.25"
      data-attr="block-stroke-width"
      :commit-label="COMMIT_LABEL"
      :host="host"
      :gesture="strokeWidthGesture"
      :apply-width="applyStrokeWidth"
    />
    <AppearanceStrokePatternSelect
      label="Border pattern"
      :model-value="strokePattern"
      :mixed="view.strokePattern.kind === 'mixed'"
      data-attr="block-stroke-pattern"
      :on-change="onStrokePattern"
    />
    <AppearanceColorField
      label="Text colour"
      :model-value="textColour"
      :mixed="view.textColour.kind === 'mixed'"
      data-attr="block-text-colour"
      :on-discrete="onTextColourDiscrete"
    />
    <button type="button" data-block-reset-appearance :disabled="!canReset" @click="onResetClick">
      Reset appearance
    </button>
  </section>
</template>