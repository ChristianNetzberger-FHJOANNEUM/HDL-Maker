<script setup lang="ts">
import AppearanceColorField from './AppearanceColorField.vue'
import AppearanceOpacityControl from './AppearanceOpacityControl.vue'
import type { AppearanceContinuousGesture, AppearanceGestureHost } from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'
import type { DiagramDocument } from '../../core/document'

const FILL_PRESETS = ['#cfe8ff', '#d8f0d8', '#fff4cc', '#f0d4d4', '#c8d4e0'] as const

const props = defineProps<{
  fillColour: string
  fillTransparent: boolean
  fillOpacity: number
  dataAttr?: string
  host: AppearanceGestureHost
  fillColourGesture: AppearanceContinuousGesture
  fillOpacityGesture: AppearanceContinuousGesture
  applyFillColour: (draft: DiagramDocument, colour: string) => void
  applyFillTransparent: (draft: DiagramDocument, transparent: boolean) => void
  applyFillOpacity: (draft: DiagramDocument, opacity: number) => void
  fillPathId: string
}>()

function onFillTransparent(event: Event): void {
  const transparent = (event.target as HTMLInputElement).checked
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => props.applyFillTransparent(draft, transparent),
    transparent ? 'Fill disabled.' : 'Fill enabled.',
    () => (props.fillTransparent !== false) === transparent,
  )
}

function onPreset(preset: string): void {
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => props.applyFillColour(draft, preset),
    'Fill colour updated.',
    () => !props.fillTransparent && props.fillColour.toLowerCase() === preset.toLowerCase(),
  )
}
</script>

<template>
  <p class="hint">Fill</p>
  <AppearanceColorField
    label="Fill colour"
    :model-value="fillColour"
    :disabled="fillTransparent"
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
      :disabled="fillTransparent"
      @click="onPreset(preset)"
    />
  </div>
  <label class="check">
    <input
      type="checkbox"
      :checked="fillTransparent"
      :data-appearance-fill-transparent="dataAttr"
      @change="onFillTransparent"
    />
    No fill
  </label>
  <AppearanceOpacityControl
    label="Fill opacity"
    :opacity="fillOpacity"
    :disabled="fillTransparent"
    data-attr="path-fill-opacity"
    commit-label="Path appearance"
    :host="host"
    :live-preview="{ kind: 'path-fill', id: fillPathId }"
    :gesture="fillOpacityGesture"
    :apply-opacity="applyFillOpacity"
  />
</template>