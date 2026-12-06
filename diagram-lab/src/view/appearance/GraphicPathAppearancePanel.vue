<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import type { GraphicPath, StrokePattern } from '../../core/document'
import { DEFAULT_GRAPHIC_PATH_FILL_COLOUR, normalizeGraphicPathStyle } from '../../core/graphicPathDefaults'
import {
  buildGraphicPathLineAppearanceView,
  scalarUniformValue,
} from '../../core/appearance/graphicPathLineAppearance'
import AppearanceColorField from './AppearanceColorField.vue'
import AppearanceOpacityControl from './AppearanceOpacityControl.vue'
import AppearanceWidthControl from './AppearanceWidthControl.vue'
import AppearanceStrokePatternSelect from './AppearanceStrokePatternSelect.vue'
import AppearanceFillSection from './AppearanceFillSection.vue'
import AppearancePathMarkersSection from './AppearancePathMarkersSection.vue'
import type { AppearanceGestureHost, AppearanceContinuousGesture, AppearanceLiveOpacityTarget } from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'
import type { PathMarkerInstance } from '../../core/document'

const props = defineProps<{
  paths: GraphicPath[]
  pathStrokeLivePreviewTargets: AppearanceLiveOpacityTarget[]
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

const primaryPath = computed(() => props.paths[0]!)
const lineView = computed(() => buildGraphicPathLineAppearanceView(props.paths))

const strokeColour = computed(() =>
  scalarUniformValue(lineView.value.strokeColour, normalizeGraphicPathStyle(primaryPath.value.style).stroke),
)
const strokeWidth = computed(() =>
  scalarUniformValue(lineView.value.strokeWidth, normalizeGraphicPathStyle(primaryPath.value.style).strokeWidth),
)
const strokeOpacity = computed(() =>
  scalarUniformValue(lineView.value.strokeOpacity, normalizeGraphicPathStyle(primaryPath.value.style).strokeOpacity),
)
const strokePattern = computed(() =>
  scalarUniformValue(
    lineView.value.strokePattern,
    normalizeGraphicPathStyle(primaryPath.value.style).strokePattern ?? 'solid',
  ),
)

const style = () => normalizeGraphicPathStyle(primaryPath.value.style)
const fillTransparent = () => style().fillTransparent !== false
const fillColour = () =>
  style().fill && style().fill!.length > 0 ? style().fill! : DEFAULT_GRAPHIC_PATH_FILL_COLOUR

const showFill = computed(() => lineView.value.capabilities.fill && props.paths.length === 1)
const showMarkers = computed(() => lineView.value.capabilities.markers && props.paths.length === 1)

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
    () => lineView.value.strokePattern.kind === 'uniform' && lineView.value.strokePattern.value === pattern,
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
      :model-value="strokeColour"
      :mixed="lineView.strokeColour.kind === 'mixed'"
      data-attr="path-stroke"
      :gesture="strokeColourGesture"
      :apply-colour="applyStrokeColour"
    />
    <AppearanceWidthControl
      label="Line width (px)"
      :width="strokeWidth"
      :mixed="lineView.strokeWidth.kind === 'mixed'"
      data-attr="path-stroke-width"
      commit-label="Path appearance"
      :host="host"
      :gesture="strokeWidthGesture"
      :apply-width="applyStrokeWidth"
    />
    <AppearanceOpacityControl
      label="Line opacity"
      :opacity="strokeOpacity"
      :mixed="lineView.strokeOpacity.kind === 'mixed'"
      data-attr="path-stroke-opacity"
      commit-label="Path appearance"
      :host="host"
      :live-preview-targets="pathStrokeLivePreviewTargets"
      :gesture="strokeOpacityGesture"
      :apply-opacity="applyStrokeOpacity"
    />
    <AppearanceStrokePatternSelect
      :model-value="strokePattern"
      :mixed="lineView.strokePattern.kind === 'mixed'"
      data-attr="path-stroke-pattern"
      :on-change="onStrokePattern"
    />
    <AppearancePathMarkersSection
      v-if="showMarkers"
      :path="primaryPath"
      :host="host"
      :marker-start-size-gesture="markerStartSizeGesture"
      :marker-end-size-gesture="markerEndSizeGesture"
      :apply-marker-start="applyMarkerStart"
      :apply-marker-end="applyMarkerEnd"
    />
    <AppearanceFillSection
      v-if="showFill"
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
      :fill-path-id="primaryPath.id"
    />
    <button
      v-if="paths.length === 1"
      type="button"
      data-appearance-reset="graphic-path"
      @click="onResetClick"
    >
      Reset appearance
    </button>
  </section>
</template>