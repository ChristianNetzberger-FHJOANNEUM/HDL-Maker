<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import type { GraphicPath, StrokePattern } from '../../core/document'
import { DEFAULT_GRAPHIC_PATH_FILL_COLOUR, normalizeGraphicPathStyle } from '../../core/graphicPathDefaults'
import AppearanceColorField from './AppearanceColorField.vue'
import AppearanceOpacityControl from './AppearanceOpacityControl.vue'
import AppearanceWidthControl from './AppearanceWidthControl.vue'
import AppearanceStrokePatternSelect from './AppearanceStrokePatternSelect.vue'
import AppearanceFillSection from './AppearanceFillSection.vue'
import AppearancePathMarkersSection from './AppearancePathMarkersSection.vue'
import type { AppearanceGestureHost, AppearanceContinuousGesture } from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'
import type { PathMarkerInstance } from '../../core/document'

const props = defineProps<{
  path: GraphicPath
  host: AppearanceGestureHost
  strokeColourGesture: AppearanceContinuousGesture
  strokeOpacityGesture: AppearanceContinuousGesture
  strokeWidthGesture: AppearanceContinuousGesture
  fillColourGesture: AppearanceContinuousGesture
  fillOpacityGesture: AppearanceContinuousGesture
  applyStrokeColour: (draft: import('../../core/document').DiagramDocument, colour: string) => void
  applyStrokeOpacity: (draft: import('../../core/document').DiagramDocument, opacity: number) => void
  applyStrokeWidth: (draft: import('../../core/document').DiagramDocument, width: number) => void
  applyStrokePattern: (draft: import('../../core/document').DiagramDocument, pattern: StrokePattern) => void
  applyFillColour: (draft: import('../../core/document').DiagramDocument, colour: string) => void
  applyFillTransparent: (draft: import('../../core/document').DiagramDocument, transparent: boolean) => void
  applyFillOpacity: (draft: import('../../core/document').DiagramDocument, opacity: number) => void
  markerStartSizeGesture: AppearanceContinuousGesture
  markerEndSizeGesture: AppearanceContinuousGesture
  applyMarkerStart: (draft: import('../../core/document').DiagramDocument, patch: PathMarkerInstance | null) => void
  applyMarkerEnd: (draft: import('../../core/document').DiagramDocument, patch: PathMarkerInstance | null) => void
  onReset: () => void
}>()

const style = () => normalizeGraphicPathStyle(props.path.style)
const strokePattern = () => style().strokePattern ?? 'solid'
/** Effective no-fill (legacy paths without explicit `fillTransparent: false` count as unfilled). */
const fillTransparent = () => style().fillTransparent !== false
const fillColour = () =>
  style().fill && style().fill!.length > 0 ? style().fill! : DEFAULT_GRAPHIC_PATH_FILL_COLOUR

onBeforeUnmount(() => {
  if (!props.host.isGesturing()) return
  props.strokeColourGesture.onKeydownEscape()
  props.strokeOpacityGesture.onKeydownEscape()
  props.strokeWidthGesture.onKeydownEscape()
  props.fillColourGesture.onKeydownEscape()
  props.fillOpacityGesture.onKeydownEscape()
  props.markerStartSizeGesture.onKeydownEscape()
  props.markerEndSizeGesture.onKeydownEscape()
})

function onStrokePattern(pattern: StrokePattern): void {
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => props.applyStrokePattern(draft, pattern),
    'Line pattern updated.',
    () => strokePattern() === pattern,
  )
}

function onResetClick(): void {
  if (props.host.isGesturing()) props.host.cancelGesture()
  props.onReset()
}
</script>

<template>
  <section class="appearance-panel" data-graphic-path-appearance aria-label="Path appearance">
    <p class="hint">Appearance</p>
    <AppearanceColorField
      label="Line colour"
      :model-value="style().stroke"
      data-attr="path-stroke"
      :gesture="strokeColourGesture"
      :apply-colour="applyStrokeColour"
    />
    <AppearanceWidthControl
      label="Line width (px)"
      :width="style().strokeWidth"
      data-attr="path-stroke-width"
      commit-label="Path appearance"
      :host="host"
      :gesture="strokeWidthGesture"
      :apply-width="applyStrokeWidth"
    />
    <AppearanceOpacityControl
      label="Line opacity"
      :opacity="style().strokeOpacity"
      data-attr="path-stroke-opacity"
      commit-label="Path appearance"
      :host="host"
      :live-preview="{ kind: 'path-stroke', id: path.id }"
      :gesture="strokeOpacityGesture"
      :apply-opacity="applyStrokeOpacity"
    />
    <AppearanceStrokePatternSelect
      :model-value="strokePattern()"
      data-attr="path-stroke-pattern"
      :on-change="onStrokePattern"
    />
    <AppearancePathMarkersSection
      v-if="!path.closed"
      :path="path"
      :host="host"
      :marker-start-size-gesture="markerStartSizeGesture"
      :marker-end-size-gesture="markerEndSizeGesture"
      :apply-marker-start="applyMarkerStart"
      :apply-marker-end="applyMarkerEnd"
    />
    <AppearanceFillSection
      v-if="path.closed"
      :fill-colour="fillColour()"
      :fill-transparent="fillTransparent()"
      :fill-opacity="style().fillOpacity ?? 1"
      data-attr="path-fill"
      :host="host"
      :fill-colour-gesture="fillColourGesture"
      :fill-opacity-gesture="fillOpacityGesture"
      :apply-fill-colour="applyFillColour"
      :apply-fill-transparent="applyFillTransparent"
      :apply-fill-opacity="applyFillOpacity"
      :fill-path-id="path.id"
    />
    <button type="button" data-appearance-reset="graphic-path" @click="onResetClick">Reset appearance</button>
  </section>
</template>