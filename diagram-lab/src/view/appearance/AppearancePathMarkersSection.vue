<script setup lang="ts">
import { computed } from 'vue'
import type { GraphicPath, PathMarkerShapeId, PathMarkerSizeMode } from '../../core/document'
import {
  defaultMarkerSize,
  normalizePathMarkerInstance,
  normalizePathMarkerSizeMode,
  MARKER_SIZE_ABSOLUTE_MAX,
  MARKER_SIZE_ABSOLUTE_MIN,
  MARKER_SIZE_STROKE_RELATIVE_MAX,
  MARKER_SIZE_STROKE_RELATIVE_MIN,
} from '../../core/pathMarkers/normalize'
import type { AppearanceContinuousGesture, AppearanceGestureHost } from './appearanceGesture'
import { appearanceDiscrete } from './appearanceGesture'
import AppearanceWidthControl from './AppearanceWidthControl.vue'

const props = defineProps<{
  path: GraphicPath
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

const startNorm = computed(() => normalizePathMarkerInstance(props.path.style?.markerStart))
const endNorm = computed(() => normalizePathMarkerInstance(props.path.style?.markerEnd))

function startShapeValue(): PathMarkerShapeId | 'none' {
  return startNorm.value?.shape ?? 'none'
}
function endShapeValue(): PathMarkerShapeId | 'none' {
  return endNorm.value?.shape ?? 'none'
}

function startSize(): number {
  const n = startNorm.value
  if (!n) return defaultMarkerSize('arrowFilled', 'strokeRelative')
  return n.size
}
function endSize(): number {
  const n = endNorm.value
  if (!n) return defaultMarkerSize('arrowFilled', 'absolute')
  return n.size
}

function startSizeMode(): PathMarkerSizeMode {
  return startNorm.value?.sizeMode ?? 'strokeRelative'
}
function endSizeMode(): PathMarkerSizeMode {
  return endNorm.value?.sizeMode ?? 'strokeRelative'
}

function onStartShape(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as PathMarkerShapeId | 'none'
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => {
      if (value === 'none') props.applyMarkerStart(draft, null)
      else {
        const prior = normalizePathMarkerInstance(props.path.style?.markerStart)
        props.applyMarkerStart(draft, {
          shape: value,
          size: prior?.size,
          sizeMode: prior?.sizeMode,
        })
      }
    },
    'Start marker updated.',
    () => startShapeValue() === value,
  )
}

function onEndShape(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as PathMarkerShapeId | 'none'
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => {
      if (value === 'none') props.applyMarkerEnd(draft, null)
      else {
        const prior = normalizePathMarkerInstance(props.path.style?.markerEnd)
        props.applyMarkerEnd(draft, {
          shape: value,
          size: prior?.size,
          sizeMode: prior?.sizeMode,
        })
      }
    },
    'End marker updated.',
    () => endShapeValue() === value,
  )
}

function onStartSizeMode(event: Event): void {
  const mode = (event.target as HTMLSelectElement).value as PathMarkerSizeMode
  if (startShapeValue() === 'none') return
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => {
      const prior = normalizePathMarkerInstance(props.path.style?.markerStart)
      if (!prior) return
      props.applyMarkerStart(draft, { ...prior, sizeMode: mode })
    },
    'Start marker size mode updated.',
    () => startSizeMode() === mode,
  )
}

function onEndSizeMode(event: Event): void {
  const mode = (event.target as HTMLSelectElement).value as PathMarkerSizeMode
  if (endShapeValue() === 'none') return
  appearanceDiscrete(
    props.host,
    'Path appearance',
    (draft) => {
      const prior = normalizePathMarkerInstance(props.path.style?.markerEnd)
      if (!prior) return
      props.applyMarkerEnd(draft, { ...prior, sizeMode: mode })
    },
    'End marker size mode updated.',
    () => endSizeMode() === mode,
  )
}

const startSizeMin = computed(() =>
  startSizeMode() === 'absolute' ? MARKER_SIZE_ABSOLUTE_MIN : MARKER_SIZE_STROKE_RELATIVE_MIN,
)
const startSizeMax = computed(() =>
  startSizeMode() === 'absolute' ? MARKER_SIZE_ABSOLUTE_MAX : MARKER_SIZE_STROKE_RELATIVE_MAX,
)
const endSizeMin = computed(() =>
  endSizeMode() === 'absolute' ? MARKER_SIZE_ABSOLUTE_MIN : MARKER_SIZE_STROKE_RELATIVE_MIN,
)
const endSizeMax = computed(() =>
  endSizeMode() === 'absolute' ? MARKER_SIZE_ABSOLUTE_MAX : MARKER_SIZE_STROKE_RELATIVE_MAX,
)
</script>

<template>
  <div class="appearance-marker-section" data-path-markers>
    <p class="hint">Path markers</p>
    <div class="appearance-marker-endpoint" data-marker-start>
      <label>Start shape
        <select data-path-marker-start-shape :value="startShapeValue()" @change="onStartShape">
          <option v-for="opt in shapeOptions" :key="`s-${opt.id}`" :value="opt.id">{{ opt.label }}</option>
        </select>
      </label>
      <template v-if="startShapeValue() !== 'none'">
        <label>Start size mode
          <select data-path-marker-start-mode :value="startSizeMode()" @change="onStartSizeMode">
            <option value="strokeRelative">Stroke-relative</option>
            <option value="absolute">Absolute</option>
          </select>
        </label>
        <AppearanceWidthControl
          label="Start size"
          :width="startSize()"
          :min="startSizeMin"
          :max="startSizeMax"
          :step="startSizeMode() === 'absolute' ? 0.5 : 0.25"
          data-attr="path-marker-start-size"
          commit-label="Path appearance"
          :host="host"
          :gesture="markerStartSizeGesture"
          :apply-width="(draft, value) => applyMarkerStart(draft, { shape: startShapeValue() as PathMarkerShapeId, size: value, sizeMode: startSizeMode() })"
        />
      </template>
    </div>
    <div class="appearance-marker-endpoint" data-marker-end>
      <label>End shape
        <select data-path-marker-end-shape :value="endShapeValue()" @change="onEndShape">
          <option v-for="opt in shapeOptions" :key="`e-${opt.id}`" :value="opt.id">{{ opt.label }}</option>
        </select>
      </label>
      <template v-if="endShapeValue() !== 'none'">
        <label>End size mode
          <select data-path-marker-end-mode :value="endSizeMode()" @change="onEndSizeMode">
            <option value="strokeRelative">Stroke-relative</option>
            <option value="absolute">Absolute</option>
          </select>
        </label>
        <AppearanceWidthControl
          label="End size"
          :width="endSize()"
          :min="endSizeMin"
          :max="endSizeMax"
          :step="endSizeMode() === 'absolute' ? 0.5 : 0.25"
          data-attr="path-marker-end-size"
          commit-label="Path appearance"
          :host="host"
          :gesture="markerEndSizeGesture"
          :apply-width="(draft, value) => applyMarkerEnd(draft, { shape: endShapeValue() as PathMarkerShapeId, size: value, sizeMode: endSizeMode() })"
        />
      </template>
    </div>
  </div>
</template>