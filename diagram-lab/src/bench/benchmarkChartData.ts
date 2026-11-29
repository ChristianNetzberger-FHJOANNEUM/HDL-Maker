import type { BenchmarkOperationId } from './definitions'
import type { C2cBrowserSessionReport } from './browserRunner'

export type ChartXAxis = 'blocks' | 'segments' | 'ports' | 'nets'
export type ChartStat = 'median' | 'p95' | 'max'
export type ChartMetricKind = 'total' | 'perStep'
export type ChartType = 'bar' | 'line'

/** Operations whose timed path exposes preview wall / per-step (not pan/zoom/commit). */
const PREVIEW_PER_STEP_OPS = new Set<BenchmarkOperationId>(['blockDragPreview'])

export function supportsPerStepMetric(operation: BenchmarkOperationId): boolean {
  return PREVIEW_PER_STEP_OPS.has(operation)
}

export function normalizeChartMetric(operation: BenchmarkOperationId, metric: ChartMetricKind): ChartMetricKind {
  if (metric === 'perStep' && !supportsPerStepMetric(operation)) return 'total'
  return metric
}

export type ChartPoint = {
  recipeKey: string
  label: string
  xValue: number
  yValue: number
  unit: string
  incomplete: boolean
  correctness: string
  samples: number
}

const X_FROM_COUNTS: Record<ChartXAxis, (counts: C2cBrowserSessionReport['recipes'][0]['counts']) => number> = {
  blocks: (c) => c.blocks,
  segments: (c) => c.segments,
  ports: (c) => c.ports,
  nets: (c) => c.nets,
}

export function operationPresent(report: C2cBrowserSessionReport, operation: BenchmarkOperationId): boolean {
  return report.recipes.some((recipe) => recipe.operations.some((op) => op.operation === operation))
}

export function listMeasuredOperations(report: C2cBrowserSessionReport): BenchmarkOperationId[] {
  const ids = new Set<BenchmarkOperationId>()
  for (const recipe of report.recipes) {
    for (const op of recipe.operations) ids.add(op.operation)
  }
  return [...ids]
}

export function buildChartPoints(
  report: C2cBrowserSessionReport,
  operation: BenchmarkOperationId,
  xAxis: ChartXAxis,
  stat: ChartStat,
  metricKind: ChartMetricKind,
): ChartPoint[] {
  const points: ChartPoint[] = []
  for (const recipe of report.recipes) {
    const op = recipe.operations.find((item) => item.operation === operation)
    if (!op) continue
    if (op.correctness === 'fail') continue

    let yValue: number
    let unit = 'ms'
    if (metricKind === 'perStep') {
      if (op.perStepMedian === undefined) continue
      yValue = op.perStepMedian
      unit = 'ms/step'
    } else {
      yValue = op[stat]
    }

    const xValue = X_FROM_COUNTS[xAxis](recipe.counts)
    const incomplete = recipe.status.execution !== 'success'
    points.push({
      recipeKey: recipe.recipeKey,
      label: `${recipe.recipeKey} (${xAxis}=${xValue})${incomplete ? ' *' : ''}`,
      xValue,
      yValue,
      unit,
      incomplete,
      correctness: op.correctness,
      samples: op.samples,
    })
  }
  return points.sort((a, b) => a.xValue - b.xValue || a.recipeKey.localeCompare(b.recipeKey))
}