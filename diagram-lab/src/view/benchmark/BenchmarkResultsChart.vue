<script setup lang="ts">
import { computed } from 'vue'
import type { BenchmarkOperationId } from '../../bench/definitions'
import {
  buildChartPoints,
  listMeasuredOperations,
  supportsPerStepMetric,
  type ChartMetricKind,
  type ChartStat,
  type ChartType,
  type ChartXAxis,
} from '../../bench/benchmarkChartData'
import type { C2cBrowserSessionReport } from '../../bench/browserRunner'

const props = withDefaults(
  defineProps<{
    report: C2cBrowserSessionReport
    operation: BenchmarkOperationId
    xAxis: ChartXAxis
    stat: ChartStat
    metricKind: ChartMetricKind
    chartType: ChartType
    /** Full-page chart view — taller plot area */
    tall?: boolean
  }>(),
  { tall: false },
)

const OPS_LABEL: Record<string, string> = {
  installMount: 'Install / Mount',
  blockDragPreview: 'Block Drag Preview',
  blockDragCommit: 'Block Drag Commit',
  resizeBlock: 'Resize Block',
  placePort: 'Place Port',
  pan: 'Pan',
  zoom: 'Zoom',
  undo: 'Undo',
  redo: 'Redo',
}

const points = computed(() =>
  buildChartPoints(props.report, props.operation, props.xAxis, props.stat, props.metricKind),
)

const hasOperationData = computed(() =>
  props.report.recipes.some((recipe) => recipe.operations.some((op) => op.operation === props.operation)),
)

const emptyReason = computed(() => {
  if (!hasOperationData.value) return `No ${props.operation} measurements in this session.`
  if (props.metricKind === 'perStep' && !supportsPerStepMetric(props.operation)) {
    return 'This operation has no preview ms/step metric.'
  }
  return null
})

const layout = computed(() => {
  const width = props.tall ? 960 : 800
  const height = props.tall ? 520 : 300
  const pad = { l: 64, r: 32, t: 36, b: 72 }
  const innerW = width - pad.l - pad.r
  const innerH = height - pad.t - pad.b
  const ys = points.value.map((point) => point.yValue)
  const maxY = Math.max(1e-6, ...ys, 1)
  const n = points.value.length

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => ({
    fraction,
    value: maxY * fraction,
    y: pad.t + innerH - fraction * innerH,
  }))

  const xs = points.value.map((point) => point.xValue)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const xSpan = Math.max(1e-6, maxX - minX)

  const xPos = (xValue: number, index: number): number => {
    if (props.chartType === 'line') {
      if (xSpan <= 1e-6) return pad.l + innerW / 2
      return pad.l + ((xValue - minX) / xSpan) * innerW
    }
    const slotW = n > 0 ? innerW / n : innerW
    return pad.l + slotW * (index + 0.5)
  }

  const slotW = n > 0 ? innerW / n : innerW
  const positioned = points.value.map((point, index) => {
    const x = xPos(point.xValue, index)
    const barW = props.chartType === 'bar' ? Math.min(52, slotW * 0.62) : 0
    const y = pad.t + innerH - (point.yValue / maxY) * innerH
    return { ...point, x, y, barW, index }
  })

  const xTickValues = [...new Set(xs)].sort((a, b) => a - b)
  const xTicks =
    props.chartType === 'line'
      ? xTickValues.map((value) => ({
          value,
          x: xPos(value, 0),
        }))
      : positioned.map((point) => ({ value: point.xValue, x: point.x }))

  const unit = points.value[0]?.unit ?? 'ms'

  return { width, height, pad, maxY, minX, maxX, positioned, yTicks, xTicks, unit, innerH, innerW, linearX: props.chartType === 'line' }
})

const title = computed(() => {
  const op = OPS_LABEL[props.operation] ?? props.operation
  const metric =
    props.metricKind === 'perStep' ? 'Preview ms/step' : `${props.stat} (${layout.value.unit})`
  return `${op} — ${metric}`
})
</script>

<template>
  <div class="bc-chart" :class="{ tall }">
    <p class="bc-chart-title">{{ title }}</p>
    <p v-if="emptyReason" class="hint">{{ emptyReason }}</p>
    <p v-else-if="!points.length" class="hint">No plottable points for this operation and metric.</p>
    <svg
      v-else
      class="bc-chart-svg"
      :viewBox="`0 0 ${layout.width} ${layout.height}`"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      :aria-label="title"
    >
      <g class="grid">
        <line
          v-for="tick in layout.yTicks"
          :key="tick.fraction"
          :x1="layout.pad.l"
          :y1="tick.y"
          :x2="layout.width - layout.pad.r"
          :y2="tick.y"
        />
      </g>
      <line
        :x1="layout.pad.l"
        :y1="layout.height - layout.pad.b"
        :x2="layout.width - layout.pad.r"
        :y2="layout.height - layout.pad.b"
        class="axis"
      />
      <line :x1="layout.pad.l" :y1="layout.pad.t" :x2="layout.pad.l" :y2="layout.height - layout.pad.b" class="axis" />
      <text :x="layout.pad.l - 6" :y="layout.pad.t + 10" class="axis-label" text-anchor="end">
        {{ layout.unit }}
      </text>
      <text
        v-for="tick in layout.yTicks"
        :key="`y-${tick.fraction}`"
        :x="layout.pad.l - 8"
        :y="tick.y + 3"
        class="axis-label"
        text-anchor="end"
      >
        {{ tick.value >= 100 ? tick.value.toFixed(0) : tick.value.toFixed(1) }}
      </text>
      <text
        v-for="tick in layout.xTicks"
        :key="`x-${tick.value}`"
        :x="tick.x"
        :y="layout.height - layout.pad.b + 16"
        class="tick"
        text-anchor="middle"
      >
        {{ tick.value }}
      </text>
      <text :x="layout.pad.l" :y="layout.height - 8" class="axis-label">
        {{ layout.linearX ? layout.minX : 0 }}
      </text>
      <text :x="layout.width - layout.pad.r" :y="layout.height - 8" class="axis-label" text-anchor="end">
        {{ layout.linearX ? `${xAxis} (→${layout.maxX})` : xAxis }}
      </text>
      <template v-if="chartType === 'bar'">
        <g v-for="point in layout.positioned" :key="point.recipeKey">
          <rect
            :x="point.x - point.barW / 2"
            :y="point.y"
            :width="point.barW"
            :height="layout.height - layout.pad.b - point.y"
            :class="point.incomplete ? 'bar partial' : 'bar'"
          />
          <text :x="point.x" :y="layout.height - layout.pad.b + 16" class="tick" text-anchor="middle">
            {{ point.xValue }}
          </text>
          <text :x="point.x" :y="point.y - 6" class="value-label" text-anchor="middle">
            {{ point.yValue.toFixed(1) }}
          </text>
          <title>{{ point.label }} — {{ point.yValue.toFixed(2) }} {{ point.unit }}</title>
        </g>
      </template>
      <template v-else>
        <polyline
          v-if="layout.positioned.length > 1"
          :points="layout.positioned.map((point) => `${point.x},${point.y}`).join(' ')"
          class="line"
        />
        <g v-for="point in layout.positioned" :key="point.recipeKey">
          <circle :cx="point.x" :cy="point.y" r="5" :class="point.incomplete ? 'dot partial' : 'dot'" />
          <title>{{ point.label }} — {{ point.yValue.toFixed(2) }} {{ point.unit }}</title>
        </g>
      </template>
    </svg>
    <p class="hint">
      X-axis: {{ xAxis }}{{ chartType === 'line' ? ' (linear numeric scale)' : ' (categorical bar slots)' }}.
      * = incomplete recipe.
    </p>
  </div>
</template>

<style scoped>
.bc-chart-title {
  margin: 0 0 0.35rem;
  font-size: 0.9rem;
  font-weight: 600;
}
.bc-chart.tall {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
}
.bc-chart.tall .bc-chart-svg {
  flex: 1;
  min-height: 360px;
  height: min(68vh, 640px);
}
.bc-chart-svg {
  width: 100%;
  max-width: 100%;
  height: auto;
  background: #161a22;
  border: 1px solid #3c4450;
  border-radius: 4px;
}
.grid line {
  stroke: #2a3140;
  stroke-width: 1;
}
.axis {
  stroke: #8a9199;
  stroke-width: 1;
}
.axis-label,
.tick,
.value-label {
  fill: #e8eaed;
  font-size: 10px;
}
.value-label {
  font-size: 9px;
  fill: #bdc1c6;
}
.bar {
  fill: #4a9eff;
}
.bar.partial {
  fill: #c9a227;
}
.line {
  fill: none;
  stroke: #7bdcb5;
  stroke-width: 2;
}
.dot {
  fill: #7bdcb5;
}
.dot.partial {
  fill: #fdd663;
}
.hint {
  margin: 0.35rem 0 0;
  color: #bdc1c6;
  font-size: 0.8rem;
}
</style>