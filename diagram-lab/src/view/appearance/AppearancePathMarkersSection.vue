<script setup lang="ts">
import { computed } from 'vue'
import type { GraphicPath, PathMarkerShapeId, PathMarkerSizeMode } from '../../core/document'
import {
  defaultMarkerSize,
  MARKER_SIZE_ABSOLUTE_MAX,
  MARKER_SIZE_ABSOLUTE_MIN,
  MARKER_SIZE_STROKE_RELATIVE_MAX,
  MARKER_SIZE_STROKE_RELATIVE_MIN,
} from '../../core/pathMarkers/normalize'
import type { GraphicPathMarkerEndpointView } from '../../core/appearance/graphicPathMarkerAppearance'
import { scalarUniformValue } from '../../core/appearance/graphicPathMarkerAppearance'
import type { AppearanceContinuousGesture, AppearanceGestureHost } from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'
import AppearanceWidthControl from './AppearanceWidthControl.vue'

const props = defineProps<{
  paths: GraphicPath[]
  markerStartView: GraphicPathMarkerEndpointView
  markerEndView: GraphicPathMarkerEndpointView
  host: AppearanceGestureHost
  markerStartSizeGesture: AppearanceContinuousGesture
  markerEndSizeGesture: AppearanceContinuousGesture
  applyMarkerStart: (
    draft: import('../../core/document').DiagramDocument,
    patch: import('../../core/document').PathMarkerInstance | null,
  ) => void
  applyMarkerEnd: (
    draft: import('../../core/document').DiagramDocument,
    patch: import('../../core/document').PathMarkerInstance | null,
  ) => void
  applyMarkerStartShape: (
    draft: import('../../core/document').DiagramDocument,
    shape: PathMarkerShapeId | 'none',
  ) => void
  applyMarkerEndShape: (
    draft: import('../../core/document').DiagramDocument,
    shape: PathMarkerShapeId | 'none',
  ) => void
  applyMarkerStartSizeMode: (
    draft: import('../../core/document').DiagramDocument,
    mode: PathMarkerSizeMode,
  ) => void
  applyMarkerEndSizeMode: (
    draft: import('../../core/document').DiagramDocument,
    mode: PathMarkerSizeMode,
  ) => void
  applyMarkerStartSize: (draft: import('../../core/document').DiagramDocument, size: number) => void
  applyMarkerEndSize: (draft: import('../../core/document').DiagramDocument, size: number) => void
}>()

type ShapeOption = { id: PathMarkerShapeId | 'none'; label: string }

const shapeOptions: ShapeOption[] = [
  { id: 'none', label: 'None' },
  { id: 'arrowFilled', label: 'Filled arrow' },
  { id: 'arrowOpen', label: 'Open arrow' },
  { id: 'circle', label: 'Circle' },
  { id: 'circleFilled', label: 'Filled circle' },
  { id: 'square', label: 'Square' },
  { id: 'squareFilled', label: 'Filled square' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'diamondFilled', label: 'Filled diamond' },
  { id: 'bar', label: 'Bar' },
  { id: 'barDouble', label: 'Double bar' },
]

const primaryPath = computed(() => props.paths[0]!)

const startShapeDisplay = computed(() =>
  scalarUniformValue(
    props.markerStartView.shape,
    props.markerStartView.shape.kind === 'uniform'
      ? props.markerStartView.shape.value
      : 'none',
  ),
)
const endShapeDisplay = computed(() =>
  scalarUniformValue(props.markerEndView.shape, props.markerEndView.shape.kind === 'uniform' ? props.markerEndView.shape.value : 'none'),
)

const startSize = computed(() =>
  scalarUniformValue(props.markerStartView.size, defaultMarkerSize('arrowFilled', 'strokeRelative')),
)
const endSize = computed(() =>
  scalarUniformValue(props.markerEndView.size, defaultMarkerSize('arrowFilled', 'strokeRelative')),
)

const startSizeModeDisplay = computed(() =>
  scalarUniformValue(props.markerStartView.sizeMode, 'strokeRelative' as PathMarkerSizeMode),
)
const endSizeModeDisplay = computed(() =>
  scalarUniformValue(props.markerEndView.sizeMode, 'strokeRelative' as PathMarkerSizeMode),
)

function onStartShape(event: Event): void {
  const raw = (event.target as HTMLSelectElement).value
  if (!raw) return
  const value = raw as PathMarkerShapeId | 'none'
  const mixed = props.markerStartView.shape.kind === 'mixed'
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => props.applyMarkerStartShape(draft, value),
    'Start marker updated.',
    () => !mixed && startShapeDisplay.value === value,
  )
}

function onEndShape(event: Event): void {
  const raw = (event.target as HTMLSelectElement).value
  if (!raw) return
  const value = raw as PathMarkerShapeId | 'none'
  const mixed = props.markerEndView.shape.kind === 'mixed'
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => props.applyMarkerEndShape(draft, value),
    'End marker updated.',
    () => !mixed && endShapeDisplay.value === value,
  )
}

function onStartSizeMode(event: Event): void {
  const mode = (event.target as HTMLSelectElement).value as PathMarkerSizeMode
  if (mode !== 'absolute' && mode !== 'strokeRelative') return
  const mixed = props.markerStartView.sizeMode.kind === 'mixed'
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => props.applyMarkerStartSizeMode(draft, mode),
    'Start marker size mode updated.',
    () => !mixed && startSizeModeDisplay.value === mode,
  )
}

function onEndSizeMode(event: Event): void {
  const mode = (event.target as HTMLSelectElement).value as PathMarkerSizeMode
  if (mode !== 'absolute' && mode !== 'strokeRelative') return
  const mixed = props.markerEndView.sizeMode.kind === 'mixed'
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => props.applyMarkerEndSizeMode(draft, mode),
    'End marker size mode updated.',
    () => !mixed && endSizeModeDisplay.value === mode,
  )
}

const startSizeMin = computed(() =>
  startSizeModeDisplay.value === 'absolute' ? MARKER_SIZE_ABSOLUTE_MIN : MARKER_SIZE_STROKE_RELATIVE_MIN,
)
const startSizeMax = computed(() =>
  startSizeModeDisplay.value === 'absolute' ? MARKER_SIZE_ABSOLUTE_MAX : MARKER_SIZE_STROKE_RELATIVE_MAX,
)
const endSizeMin = computed(() =>
  endSizeModeDisplay.value === 'absolute' ? MARKER_SIZE_ABSOLUTE_MIN : MARKER_SIZE_STROKE_RELATIVE_MIN,
)
const endSizeMax = computed(() =>
  endSizeModeDisplay.value === 'absolute' ? MARKER_SIZE_ABSOLUTE_MAX : MARKER_SIZE_STROKE_RELATIVE_MAX,
)

const startMixedMode = computed(() => props.markerStartView.sizeMode.kind === 'mixed')
const endMixedMode = computed(() => props.markerEndView.sizeMode.kind === 'mixed')
</script>

<template>
  <div class="appearance-marker-section" data-path-markers>
    <p class="hint">Path markers</p>
    <div class="appearance-marker-endpoint" data-marker-start>
      <label>Start shape
        <select
          data-path-marker-start-shape
          :value="markerStartView.shape.kind === 'mixed' ? '' : startShapeDisplay"
          @change="onStartShape"
        >
          <option v-if="markerStartView.shape.kind === 'mixed'" value="" disabled selected hidden>Mixed</option>
          <option v-for="opt in shapeOptions" :key="`s-${opt.id}`" :value="opt.id">{{ opt.label }}</option>
        </select>
      </label>
      <template v-if="markerStartView.endpointActive">
        <label>Start size mode
          <select
            data-path-marker-start-mode
            :value="markerStartView.sizeMode.kind === 'mixed' ? '' : startSizeModeDisplay"
            @change="onStartSizeMode"
          >
            <option v-if="markerStartView.sizeMode.kind === 'mixed'" value="" disabled selected hidden>Mixed</option>
            <option value="strokeRelative">Stroke-relative</option>
            <option value="absolute">Absolute</option>
          </select>
        </label>
        <p v-if="startMixedMode" class="hint" data-path-marker-start-mode-mixed>Size modes differ — numeric size has no shared unit</p>
        <AppearanceWidthControl
          label="Start size"
          :width="startSize"
          :mixed="markerStartView.size.kind === 'mixed'"
          :min="startSizeMin"
          :max="startSizeMax"
          :step="startSizeModeDisplay === 'absolute' ? 0.5 : 0.25"
          data-attr="path-marker-start-size"
          commit-label="Path appearance"
          :host="host"
          :gesture="markerStartSizeGesture"
          :apply-width="(draft, value) => applyMarkerStartSize(draft, value)"
        />
      </template>
    </div>
    <div class="appearance-marker-endpoint" data-marker-end>
      <label>End shape
        <select
          data-path-marker-end-shape
          :value="markerEndView.shape.kind === 'mixed' ? '' : endShapeDisplay"
          @change="onEndShape"
        >
          <option v-if="markerEndView.shape.kind === 'mixed'" value="" disabled selected hidden>Mixed</option>
          <option v-for="opt in shapeOptions" :key="`e-${opt.id}`" :value="opt.id">{{ opt.label }}</option>
        </select>
      </label>
      <template v-if="markerEndView.endpointActive">
        <label>End size mode
          <select
            data-path-marker-end-mode
            :value="markerEndView.sizeMode.kind === 'mixed' ? '' : endSizeModeDisplay"
            @change="onEndSizeMode"
          >
            <option v-if="markerEndView.sizeMode.kind === 'mixed'" value="" disabled selected hidden>Mixed</option>
            <option value="strokeRelative">Stroke-relative</option>
            <option value="absolute">Absolute</option>
          </select>
        </label>
        <p v-if="endMixedMode" class="hint" data-path-marker-end-mode-mixed>Size modes differ — numeric size has no shared unit</p>
        <AppearanceWidthControl
          label="End size"
          :width="endSize"
          :mixed="markerEndView.size.kind === 'mixed'"
          :min="endSizeMin"
          :max="endSizeMax"
          :step="endSizeModeDisplay === 'absolute' ? 0.5 : 0.25"
          data-attr="path-marker-end-size"
          commit-label="Path appearance"
          :host="host"
          :gesture="markerEndSizeGesture"
          :apply-width="(draft, value) => applyMarkerEndSize(draft, value)"
        />
      </template>
    </div>
  </div>
</template>