<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import AppearanceColorField from './AppearanceColorField.vue'
import AppearanceOpacityControl from './AppearanceOpacityControl.vue'
import type { AppearanceContinuousGesture, AppearanceGestureHost, AppearanceLiveOpacityTarget } from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'
import type { DiagramDocument } from '../../core/document'

const FILL_PRESETS = ['#cfe8ff', '#d8f0d8', '#fff4cc', '#f0d4d4', '#c8d4e0'] as const

const props = defineProps<{
  fillColour: string
  fillTransparent: boolean
  fillOpacity: number
  fillColourMixed?: boolean
  fillOpacityMixed?: boolean
  noFillMixed?: boolean
  dataAttr?: string
  host: AppearanceGestureHost
  fillColourGesture: AppearanceContinuousGesture
  fillOpacityGesture: AppearanceContinuousGesture
  fillLivePreviewTargets: AppearanceLiveOpacityTarget[]
  applyFillColour: (draft: DiagramDocument, colour: string) => void
  applyFillTransparent: (draft: DiagramDocument, transparent: boolean) => void
  applyFillOpacity: (draft: DiagramDocument, opacity: number) => void
}>()

const noFillInput = ref<HTMLInputElement | null>(null)

watch(
  () => props.noFillMixed,
  (mixed) => {
    if (noFillInput.value) noFillInput.value.indeterminate = Boolean(mixed)
  },
  { immediate: true },
)

onMounted(() => {
  if (noFillInput.value) noFillInput.value.indeterminate = Boolean(props.noFillMixed)
})

function allMatchNoFill(targetNoFill: boolean): boolean {
  return !props.noFillMixed && props.fillTransparent === targetNoFill
}

function onFillTransparent(event: Event): void {
  const noFill = (event.target as HTMLInputElement).checked
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => props.applyFillTransparent(draft, noFill),
    noFill ? 'Fill disabled.' : 'Fill enabled.',
    () => allMatchNoFill(noFill),
  )
}

function onPreset(preset: string): void {
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => props.applyFillColour(draft, preset),
    'Fill colour updated.',
    () =>
      !props.fillColourMixed &&
      !props.fillTransparent &&
      props.fillColour.toLowerCase() === preset.toLowerCase(),
  )
}

const controlsDisabled = () => props.fillTransparent && !props.noFillMixed
</script>

<template>
  <p class="hint">Fill</p>
  <AppearanceColorField
    label="Fill colour"
    :model-value="fillColour"
    :mixed="fillColourMixed"
    :disabled="controlsDisabled()"
    :data-attr="dataAttr"
    :gesture="fillColourGesture"
    :apply-colour="applyFillColour"
  />
  <div class="colour-presets" role="group" aria-label="Fill presets">
    <button
      v-for="preset in FILL_PRESETS"
      :key="preset"
      type="button"
      class="colour-swatch"
      :style="{ background: preset }"
      :title="preset"
      :data-fill-preset="preset"
      :disabled="controlsDisabled()"
      @click="onPreset(preset)"
    />
  </div>
  <p v-if="noFillMixed" class="hint" data-appearance-nofill-mixed="path-fill">Mixed</p>
  <label class="check">
    <input
      ref="noFillInput"
      type="checkbox"
      :checked="noFillMixed ? false : fillTransparent"
      :data-appearance-fill-transparent="dataAttr"
      @change="onFillTransparent"
    />
    No fill
  </label>
  <AppearanceOpacityControl
    label="Fill opacity"
    :opacity="fillOpacity"
    :mixed="fillOpacityMixed"
    :disabled="controlsDisabled()"
    data-attr="path-fill-opacity"
    commit-label="Path appearance"
    :host="host"
    :live-preview-targets="fillLivePreviewTargets"
    :gesture="fillOpacityGesture"
    :apply-opacity="applyFillOpacity"
  />
</template>