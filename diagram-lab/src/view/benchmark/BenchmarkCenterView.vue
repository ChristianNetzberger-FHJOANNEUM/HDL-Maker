<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { runC2d1ViewportAttribution } from '../../bench/c2d1Autobench'
import { runC2d2RenderPipelineAttribution } from '../../bench/c2d2Autobench'
import { runC2d3EditingAttribution } from '../../bench/c2d3Autobench'
import { runOpt22P4SpotCheck } from '../../bench/opt22SpotAutobench'
import { runOpt32dCheckpoint } from '../../bench/opt32dAutobench'
import { runOpt32tTriage } from '../../bench/opt32tAutobench'
import { runOpt32lCheckpoint } from '../../bench/opt32lAutobench'
import { exposeC2eDriver, installC2eDriver } from '../../bench/c2eBenchDriver'
import DiagramStage from '../DiagramStage.vue'
import BenchmarkResultsChart from './BenchmarkResultsChart.vue'
import { BENCHGEN_SIZES, type BenchTopology, type BenchGeometry, type BenchWiring } from '../../core/benchgen'
import { BENCHMARK_PROFILES, effectiveDefinitionFromProfile, type BenchmarkProfileId } from '../../bench/profiles'
import type { BenchmarkOperationId } from '../../bench/definitions'
import { BROWSER_ONLY_OPS, FUTURE_OPS, NODE_ONLY_OPS } from '../../bench/browserAdapter'
import { fingerprintFromEffective } from '../../bench/results'
import { runBrowserBenchmarkSession, type C2cBrowserSessionReport, type BenchProgress } from '../../bench/browserRunner'
import {
  listMeasuredOperations,
  normalizeChartMetric,
  supportsPerStepMetric,
  type ChartMetricKind,
  type ChartStat,
  type ChartType,
  type ChartXAxis,
} from '../../bench/benchmarkChartData'

const stageRef = shallowRef<InstanceType<typeof DiagramStage> | null>(null)

const profileId = ref<BenchmarkProfileId>('quick')
const topology = ref<BenchTopology>('C')
const geometry = ref<BenchGeometry>('simple')
const wiring = ref<BenchWiring>('stubs')
const seed = ref(1)
const warmup = ref(1)
const measuredSamples = ref(2)
const previewSteps = ref(20)
const viewportMode = ref<'fit' | 'zoom1'>('fit')
const instrumentation = ref(false)
const selectedSizes = ref<number[]>([25, 50])
const selectedOperations = ref<BenchmarkOperationId[]>([...BENCHMARK_PROFILES.quick.operations])

const running = ref(false)
const progress = ref<BenchProgress | null>(null)
const startedAt = ref<number | null>(null)
const report = ref<C2cBrowserSessionReport | null>(null)
const error = ref<string | null>(null)
const workspaceTab = ref<'run' | 'table' | 'chart'>('run')
const chartOperation = ref<BenchmarkOperationId>('blockDragPreview')
const chartXAxis = ref<ChartXAxis>('blocks')
const chartStat = ref<ChartStat>('median')
const chartMetricKind = ref<ChartMetricKind>('total')
const chartType = ref<ChartType>('bar')
let abort: AbortController | null = null

watch(report, (value) => {
  if (!value) return
  const ops = listMeasuredOperations(value)
  if (ops.length && !ops.includes(chartOperation.value)) {
    chartOperation.value = ops[0]!
  }
})

watch(chartOperation, (operation) => {
  chartMetricKind.value = normalizeChartMetric(operation, chartMetricKind.value)
})

watch(running, (isRunning) => {
  if (isRunning) workspaceTab.value = 'run'
})

function setWorkspaceTab(tab: 'run' | 'table' | 'chart'): void {
  if (running.value && tab !== 'run') return
  workspaceTab.value = tab
}

const PREVIEW_OPS = new Set<BenchmarkOperationId>(['blockDragPreview', 'resizeBlock', 'placePort'])

const ALL_OPS: BenchmarkOperationId[] = [
  'installMount',
  'blockDragPreview',
  'blockDragCommit',
  'resizeBlock',
  'placePort',
  'pan',
  'zoom',
  'undo',
  'redo',
  'moveBlock',
  'pointerDrag',
]

function applyProfilePreset(id: BenchmarkProfileId): void {
  if (id === 'custom' || id === 'c2a-correctness' || id === 'c2b-node-matrix') return
  const preset = BENCHMARK_PROFILES[id]
  warmup.value = preset.warmup
  measuredSamples.value = preset.measuredSamples
  previewSteps.value = preset.previewSteps
  viewportMode.value = preset.viewportMode
  selectedSizes.value = [...preset.sizes]
  selectedOperations.value = [...preset.operations]
}

function onProfileChange(): void {
  if (profileId.value !== 'custom') applyProfilePreset(profileId.value)
}

function operationsForRun(): BenchmarkOperationId[] {
  if (profileId.value === 'custom') {
    return selectedOperations.value.filter((op) => opEnabled(op))
  }
  if (profileId.value === 'c2a-correctness' || profileId.value === 'c2b-node-matrix') {
    return [...BENCHMARK_PROFILES[profileId.value].operations]
  }
  const preset = BENCHMARK_PROFILES[profileId.value as Exclude<BenchmarkProfileId, 'custom' | 'c2a-correctness' | 'c2b-node-matrix'>]
  return [...preset.operations]
}

onMounted(async () => {
  applyProfilePreset(profileId.value)
  stageRef.value?.benchCleanup()
  const params = new URLSearchParams(window.location.search)
  if (params.get('c2e') === 'driver') {
    document.body.dataset.c2eDriver = 'pending'
    await nextTick()
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (stageRef.value?.benchContext()) break
      await new Promise((resolve) => setTimeout(resolve, 125))
    }
    const ctx = stageRef.value?.benchContext()
    if (!ctx) {
      document.body.dataset.c2eDriver = 'error'
      return
    }
    exposeC2eDriver(installC2eDriver(ctx))
    document.body.dataset.c2eDriver = 'ready'
    return
  }
  if (params.get('opt22spot') === 'auto') {
    document.body.dataset.opt22SpotStatus = 'running'
    await nextTick()
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (stageRef.value?.benchContext()) break
      await new Promise((resolve) => setTimeout(resolve, 125))
    }
    const ctx = stageRef.value?.benchContext()
    if (!ctx) {
      document.body.dataset.opt22SpotStatus = 'error'
      ;(window as unknown as { __OPT22_SPOT__?: { error: string } }).__OPT22_SPOT__ = { error: 'bench context not ready' }
      return
    }
    try {
      const report = await runOpt22P4SpotCheck(ctx)
      ;(window as unknown as { __OPT22_SPOT__?: unknown }).__OPT22_SPOT__ = report
      document.body.dataset.opt22SpotStatus = 'done'
    } catch (errorValue) {
      document.body.dataset.opt22SpotStatus = 'error'
      ;(window as unknown as { __OPT22_SPOT__?: unknown }).__OPT22_SPOT__ = {
        error: errorValue instanceof Error ? errorValue.message : String(errorValue),
      }
    }
    return
  }
  if (params.get('opt32d') === 'auto') {
    document.body.dataset.opt32dStatus = 'running'
    await nextTick()
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (stageRef.value?.benchContext()) break
      await new Promise((resolve) => setTimeout(resolve, 125))
    }
    const ctx = stageRef.value?.benchContext()
    if (!ctx) {
      document.body.dataset.opt32dStatus = 'error'
      ;(window as unknown as { __OPT32D__?: { error: string } }).__OPT32D__ = { error: 'bench context not ready' }
      return
    }
    try {
      const mode = params.get('geometryMode') === 'full' ? 'full' : params.get('geometryMode') === 'incremental' ? 'incremental' : 'unknown'
      const report = await runOpt32dCheckpoint(ctx, { geometryMode: mode })
      ;(window as unknown as { __OPT32D__?: unknown }).__OPT32D__ = report
      document.body.dataset.opt32dStatus = 'done'
    } catch (errorValue) {
      document.body.dataset.opt32dStatus = 'error'
      ;(window as unknown as { __OPT32D__?: unknown }).__OPT32D__ = {
        error: errorValue instanceof Error ? errorValue.message : String(errorValue),
      }
    }
    return
  }
  if (params.get('opt32l') === 'auto') {
    document.body.dataset.opt32lStatus = 'running'
    await nextTick()
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (stageRef.value?.benchContext()) break
      await new Promise((resolve) => setTimeout(resolve, 125))
    }
    const ctx = stageRef.value?.benchContext()
    if (!ctx) {
      document.body.dataset.opt32lStatus = 'error'
      ;(window as unknown as { __OPT32L__?: { error: string } }).__OPT32L__ = { error: 'bench context not ready' }
      return
    }
    try {
      const report = await runOpt32lCheckpoint(ctx)
      ;(window as unknown as { __OPT32L__?: unknown }).__OPT32L__ = report
      document.body.dataset.opt32lStatus = 'done'
    } catch (errorValue) {
      document.body.dataset.opt32lStatus = 'error'
      ;(window as unknown as { __OPT32L__?: unknown }).__OPT32L__ = {
        error: errorValue instanceof Error ? errorValue.message : String(errorValue),
      }
    }
    return
  }
  if (params.get('opt32t') === 'auto') {
    document.body.dataset.opt32tStatus = 'running'
    await nextTick()
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (stageRef.value?.benchContext()) break
      await new Promise((resolve) => setTimeout(resolve, 125))
    }
    const ctx = stageRef.value?.benchContext()
    if (!ctx) {
      document.body.dataset.opt32tStatus = 'error'
      ;(window as unknown as { __OPT32T__?: { error: string } }).__OPT32T__ = { error: 'bench context not ready' }
      return
    }
    try {
      const report = await runOpt32tTriage(ctx)
      ;(window as unknown as { __OPT32T__?: unknown }).__OPT32T__ = report
      document.body.dataset.opt32tStatus = 'done'
    } catch (errorValue) {
      document.body.dataset.opt32tStatus = 'error'
      ;(window as unknown as { __OPT32T__?: unknown }).__OPT32T__ = {
        error: errorValue instanceof Error ? errorValue.message : String(errorValue),
      }
    }
    return
  }
  if (params.get('c2d3') === 'auto') {
    document.body.dataset.c2d3Status = 'running'
    await nextTick()
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (stageRef.value?.benchContext()) break
      await new Promise((resolve) => setTimeout(resolve, 125))
    }
    const ctx = stageRef.value?.benchContext()
    if (!ctx) {
      document.body.dataset.c2d3Status = 'error'
      ;(window as unknown as { __C2D3_RESULTS__?: { error: string } }).__C2D3_RESULTS__ = { error: 'bench context not ready' }
      return
    }
    try {
      const c2d3Report = await runC2d3EditingAttribution(ctx)
      ;(window as unknown as { __C2D3_RESULTS__?: unknown }).__C2D3_RESULTS__ = c2d3Report
      document.body.dataset.c2d3Status = 'done'
    } catch (errorValue) {
      document.body.dataset.c2d3Status = 'error'
      ;(window as unknown as { __C2D3_RESULTS__?: unknown }).__C2D3_RESULTS__ = {
        error: errorValue instanceof Error ? errorValue.message : String(errorValue),
      }
    }
    return
  }
  if (params.get('c2d2') === 'auto') {
    document.body.dataset.c2d2Status = 'running'
    await nextTick()
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (stageRef.value?.benchContext()) break
      await new Promise((resolve) => setTimeout(resolve, 125))
    }
    const ctx = stageRef.value?.benchContext()
    if (!ctx) {
      document.body.dataset.c2d2Status = 'error'
      ;(window as unknown as { __C2D2_RESULTS__?: { error: string } }).__C2D2_RESULTS__ = { error: 'bench context not ready' }
      return
    }
    try {
      const c2d2Report = await runC2d2RenderPipelineAttribution(ctx)
      ;(window as unknown as { __C2D2_RESULTS__?: unknown }).__C2D2_RESULTS__ = c2d2Report
      document.body.dataset.c2d2Status = 'done'
    } catch (errorValue) {
      document.body.dataset.c2d2Status = 'error'
      ;(window as unknown as { __C2D2_RESULTS__?: unknown }).__C2D2_RESULTS__ = {
        error: errorValue instanceof Error ? errorValue.message : String(errorValue),
      }
    }
    return
  }
  if (params.get('c2d1') !== 'auto') return
  document.body.dataset.c2d1Status = 'running'
  await nextTick()
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (stageRef.value?.benchContext()) break
    await new Promise((resolve) => setTimeout(resolve, 125))
  }
  const ctx = stageRef.value?.benchContext()
  if (!ctx) {
    document.body.dataset.c2d1Status = 'error'
    ;(window as unknown as { __C2D1_RESULTS__?: { error: string } }).__C2D1_RESULTS__ = { error: 'bench context not ready' }
    return
  }
  try {
    const c2d1Report = await runC2d1ViewportAttribution(ctx)
    ;(window as unknown as { __C2D1_RESULTS__?: unknown }).__C2D1_RESULTS__ = c2d1Report
    document.body.dataset.c2d1Status = 'done'
  } catch (errorValue) {
    document.body.dataset.c2d1Status = 'error'
    ;(window as unknown as { __C2D1_RESULTS__?: unknown }).__C2D1_RESULTS__ = {
      error: errorValue instanceof Error ? errorValue.message : String(errorValue),
    }
  }
})

onUnmounted(() => {
  abort?.abort()
  stageRef.value?.benchCleanup()
})

const effectiveFingerprints = computed(() => {
  return buildDefinitions().map((def) => fingerprintFromEffective(def))
})

function buildDefinitions() {
  const sizes =
    profileId.value === 'custom'
      ? selectedSizes.value
      : profileId.value === 'c2a-correctness' || profileId.value === 'c2b-node-matrix'
        ? BENCHMARK_PROFILES[profileId.value].sizes
        : [...BENCHMARK_PROFILES[profileId.value as Exclude<BenchmarkProfileId, 'custom' | 'c2a-correctness' | 'c2b-node-matrix'>].sizes]

  const presetOps = operationsForRun()

  const profileKey: 'quick' | 'standard' | 'full' =
    profileId.value === 'standard' || profileId.value === 'full'
      ? profileId.value
      : profileId.value === 'custom'
        ? 'quick'
        : 'quick'

  return sizes.map((blocks) => {
    const recipe =
      topology.value === 'A' && blocks === 50
        ? { topology: 'A' as const, blocks: 50, seed: seed.value, geometry: geometry.value, wiring: wiring.value }
        : { topology: topology.value, blocks, seed: seed.value, geometry: geometry.value, wiring: wiring.value }
    const base = effectiveDefinitionFromProfile(
      profileKey,
      recipe,
      { warmup: warmup.value, measuredSamples: measuredSamples.value, previewSteps: previewSteps.value, instrumentation: instrumentation.value },
    )
    return {
      ...base,
      profileId: profileId.value,
      operations: presetOps,
      viewportMode: viewportMode.value,
    }
  })
}

const elapsedSec = computed(() => {
  if (!startedAt.value) return 0
  return Math.round((performance.now() - startedAt.value) / 100) / 10
})

const effectiveDefinitions = computed(() => buildDefinitions())

const flatResults = computed(() => {
  if (!report.value) return []
  return report.value.recipes.flatMap((recipe) =>
    recipe.operations.map((op) => ({
      recipe: recipe.recipeKey,
      operation: op.operation,
      median: op.median,
      p95: op.p95,
      max: op.max,
      perStep: op.perStepMedian,
      correctness: op.correctness,
      samples: op.samples,
      execution: recipe.status.execution,
      recipeCorrectness: recipe.status.correctness,
      blocks: recipe.counts.blocks,
      segments: recipe.counts.segments,
      ports: recipe.counts.ports,
      nets: recipe.counts.nets,
    })),
  )
})

const chartOperations = computed(() => (report.value ? listMeasuredOperations(report.value) : []))

const chartAllowsPerStep = computed(() => supportsPerStepMetric(chartOperation.value))

function formatPerStep(operation: BenchmarkOperationId, perStep: number | undefined): string {
  if (perStep === undefined || !PREVIEW_OPS.has(operation)) return '—'
  return perStep.toFixed(2)
}

const canExport = computed(() => Boolean(report.value?.recipes?.some((recipe) => recipe.operations.length > 0)))

const sessionBanner = computed(() => {
  if (!report.value) return null
  if (report.value.sessionStatus === 'cancelled') {
    return `Cancelled — ${report.value.recipes.length} recipe row(s), ${flatResults.value.length} measurement(s) preserved.`
  }
  if (report.value.sessionStatus === 'success') {
    return `Completed in ${report.value.elapsedMs} ms (profile ${report.value.profileId}).`
  }
  return `Session ${report.value.sessionStatus} after ${report.value.elapsedMs} ms.`
})

function opEnabled(op: BenchmarkOperationId): boolean {
  if (NODE_ONLY_OPS.has(op)) return false
  if (FUTURE_OPS.has(op)) return false
  return BROWSER_ONLY_OPS.has(op)
}

function opLabel(op: BenchmarkOperationId): string {
  if (NODE_ONLY_OPS.has(op)) return `${op} (Node only)`
  if (FUTURE_OPS.has(op)) return `${op} (C2d/C2e)`
  return op
}

async function runBenchmark(): Promise<void> {
  if (running.value) return
  const ctx = stageRef.value?.benchContext()
  if (!ctx) {
    error.value = 'Editor not ready'
    return
  }
  const definitions = buildDefinitions()
  if (!definitions.length) {
    error.value = 'Select at least one diagram size'
    return
  }
  if (!operationsForRun().length) {
    error.value = 'Select at least one browser operation (Custom profile)'
    return
  }
  error.value = null
  report.value = null
  running.value = true
  startedAt.value = performance.now()
  abort = new AbortController()
  try {
    const sessionProfileId = profileId.value
    report.value = await runBrowserBenchmarkSession({
      ctx,
      definitions,
      profileId: sessionProfileId,
      signal: abort.signal,
      recipeTimeoutMs: 240_000,
      onProgress: (event) => {
        progress.value = event
      },
      onPartialReport: (partial) => {
        report.value = partial
      },
      yieldToUi: () => new Promise((resolve) => setTimeout(resolve, 0)),
    })
    error.value = report.value.sessionStatus === 'cancelled' ? null : error.value
  } catch (errorValue) {
    error.value = errorValue instanceof Error ? errorValue.message : String(errorValue)
  } finally {
    running.value = false
    abort = null
    progress.value = null
  }
}

function cancelRun(): void {
  abort?.abort()
}

function exportJson(): void {
  if (!report.value) return
  const blob = new Blob([`${JSON.stringify(report.value, null, 2)}\n`], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `d5d0c2-benchmark-center-${Date.now()}.json`
  anchor.click()
  URL.revokeObjectURL(url)
}

function exitToEditor(): void {
  const url = new URL(window.location.href)
  url.searchParams.delete('benchmark')
  window.location.href = url.toString()
}
</script>

<template>
  <div class="benchmark-center">
    <header class="bc-header">
      <div class="bc-header-title">
        <h1>Diagram-Lab Benchmark Center</h1>
        <p class="hint">Isolated workspace — your normal project is not loaded here.</p>
        <nav class="bc-workspace-tabs" role="tablist" aria-label="Benchmark workspace">
          <button
            type="button"
            role="tab"
            class="bc-tab"
            :class="{ on: workspaceTab === 'run' }"
            :aria-selected="workspaceTab === 'run'"
            @click="setWorkspaceTab('run')"
          >
            Run
          </button>
          <button
            type="button"
            role="tab"
            class="bc-tab"
            :class="{ on: workspaceTab === 'table' }"
            :aria-selected="workspaceTab === 'table'"
            :disabled="!report || running"
            @click="setWorkspaceTab('table')"
          >
            Results table
          </button>
          <button
            type="button"
            role="tab"
            class="bc-tab"
            :class="{ on: workspaceTab === 'chart' }"
            :aria-selected="workspaceTab === 'chart'"
            :disabled="!report || running"
            @click="setWorkspaceTab('chart')"
          >
            Charts
          </button>
        </nav>
      </div>
      <div class="bc-actions">
        <button type="button" class="bc-btn secondary" @click="exitToEditor">Back to editor</button>
        <button type="button" class="bc-btn" :disabled="running" @click="runBenchmark">Run benchmark</button>
        <button type="button" class="bc-btn secondary" :disabled="!running" @click="cancelRun">Cancel</button>
        <button type="button" class="bc-btn secondary" :disabled="!canExport" @click="exportJson">Export JSON</button>
      </div>
    </header>

    <p v-if="running && progress" class="bc-progress">
      Recipe {{ progress.recipeIndex + 1 }}/{{ progress.recipeTotal }} — {{ progress.message }}
      <span v-if="elapsedSec">({{ elapsedSec }}s)</span>
      <span v-if="flatResults.length"> · {{ flatResults.length }} measurement(s) collected</span>
    </p>
    <p v-if="workspaceTab === 'run' && sessionBanner && !running" class="bc-session">{{ sessionBanner }}</p>
    <p v-if="error" class="bc-error">{{ error }}</p>

    <div class="bc-workspace-body">
    <div v-show="workspaceTab === 'run'" class="bc-run-stack">
    <div class="bc-layout">
      <aside class="bc-panel">
        <section>
          <h2>Profile</h2>
          <label>
            Profile
            <select v-model="profileId" :disabled="running" @change="onProfileChange">
              <option value="quick">Quick</option>
              <option value="standard">Standard</option>
              <option value="full">Full</option>
              <option value="custom">Custom</option>
            </select>
          </label>
        </section>

        <section>
          <h2>Recipe</h2>
          <label>Topology <select v-model="topology" :disabled="running"><option value="C">C</option><option value="A">A</option><option value="B">B</option></select></label>
          <label>Complexity <select v-model="geometry" :disabled="running"><option value="simple">Simple</option><option value="complex">Complex</option></select></label>
          <label>Wiring <select v-model="wiring" :disabled="running"><option value="stubs">Stubs</option><option value="routed">Routed</option></select></label>
          <label>Seed <input v-model.number="seed" type="number" min="1" :disabled="running" /></label>
        </section>

        <section>
          <h2>Protocol</h2>
          <label>Warm-up <input v-model.number="warmup" type="number" min="0" :disabled="running" /></label>
          <label>Samples <input v-model.number="measuredSamples" type="number" min="1" :disabled="running" /></label>
          <label>Preview steps <input v-model.number="previewSteps" type="number" min="1" :disabled="running" /></label>
          <label>Viewport
            <select v-model="viewportMode" :disabled="running"><option value="fit">Fit</option><option value="zoom1">Zoom 1</option></select>
          </label>
          <label class="bc-check"><input v-model="instrumentation" type="checkbox" :disabled="running" /> Instrumentation</label>
        </section>

        <section v-if="profileId === 'custom'">
          <h2>Sizes (blocks)</h2>
          <div class="bc-sizes">
            <label v-for="n in BENCHGEN_SIZES" :key="n" class="bc-check">
              <input v-model="selectedSizes" type="checkbox" :value="n" :disabled="running" /> {{ n }}
            </label>
          </div>
        </section>

        <section>
          <h2>Operations</h2>
          <p v-if="profileId !== 'custom'" class="hint">Preset from profile — switch to Custom to pick operations.</p>
          <div class="bc-ops-checks">
            <label v-for="op in ALL_OPS" :key="op" class="bc-check" :class="{ disabled: !opEnabled(op) }">
              <input
                v-model="selectedOperations"
                type="checkbox"
                :value="op"
                :disabled="running || !opEnabled(op) || profileId !== 'custom'"
              />
              {{ opLabel(op) }}
            </label>
          </div>
        </section>

        <section>
          <h2>Effective config (next run)</h2>
          <p class="hint">
            Profile <strong>{{ profileId }}</strong> · {{ effectiveDefinitions.length }} recipe(s) · ops:
            {{ operationsForRun().join(', ') }}
          </p>
          <p v-if="report" class="hint">
            Displayed results: profile <strong>{{ report.profileId }}</strong> · {{ report.sessionStatus }} ·
            aggregation {{ report.statsAggregationId }}
          </p>
          <ul class="bc-effective">
            <li v-for="(def, index) in effectiveDefinitions" :key="index">
              {{ def.recipe.topology }}/{{ def.recipe.blocks }} — warmup {{ def.warmup }}, samples {{ def.measuredSamples }},
              preview {{ def.previewSteps }}
            </li>
          </ul>
          <p class="hint">Node P1/P3: run <code>npm run bench:c2b</code> — not in browser.</p>
        </section>
      </aside>

      <main class="bc-stage">
        <DiagramStage
          ref="stageRef"
          :bench-workspace="true"
          :bench-panels-locked="running"
          class="bc-diagram"
        />
      </main>
    </div>
    </div>

    <section v-show="workspaceTab === 'table'" class="bc-table-page">
      <h2>Results</h2>
      <p v-if="sessionBanner" class="bc-session inline">{{ sessionBanner }}</p>
      <div class="bc-table-scroll">
        <table v-if="flatResults.length" class="bc-table">
          <thead>
            <tr>
              <th>Recipe</th>
              <th>Counts</th>
              <th>Operation</th>
              <th>Median ms</th>
              <th>p95</th>
              <th>Max</th>
              <th>ms/step</th>
              <th>Samples</th>
              <th>Recipe exec</th>
              <th>Recipe corr.</th>
              <th>Op corr.</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, index) in flatResults" :key="index">
              <td>{{ row.recipe }}</td>
              <td class="bc-counts">{{ row.blocks }} blk · {{ row.segments }} seg · {{ row.ports }} port</td>
              <td>{{ row.operation }}</td>
              <td>{{ row.median.toFixed(2) }}</td>
              <td>{{ row.p95.toFixed(2) }}</td>
              <td>{{ row.max.toFixed(2) }}</td>
              <td>{{ formatPerStep(row.operation, row.perStep) }}</td>
              <td>{{ row.samples }}</td>
              <td>{{ row.execution }}</td>
              <td>{{ row.recipeCorrectness }}</td>
              <td>{{ row.correctness }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-show="workspaceTab === 'chart'" class="bc-chart-page">
      <div class="bc-chart-controls">
        <label>
          Operation
          <select v-model="chartOperation">
            <option v-for="op in chartOperations" :key="op" :value="op">{{ op }}</option>
          </select>
        </label>
        <label>
          Metric
          <select v-model="chartMetricKind">
            <option value="total">Total ms (median / p95 / max)</option>
            <option v-if="chartAllowsPerStep" value="perStep">Preview ms/step</option>
          </select>
        </label>
        <label v-if="chartMetricKind === 'total'">
          Stat
          <select v-model="chartStat">
            <option value="median">Median</option>
            <option value="p95">p95</option>
            <option value="max">Max</option>
          </select>
        </label>
        <label>
          X-axis
          <select v-model="chartXAxis">
            <option value="blocks">Blocks</option>
            <option value="segments">Segments</option>
            <option value="ports">Ports</option>
            <option value="nets">Nets</option>
          </select>
        </label>
        <label>
          Chart
          <select v-model="chartType">
            <option value="bar">Bar</option>
            <option value="line">Line</option>
          </select>
        </label>
      </div>
      <BenchmarkResultsChart
        v-if="report && !running"
        tall
        :report="report"
        :operation="chartOperation"
        :x-axis="chartXAxis"
        :stat="chartStat"
        :metric-kind="chartMetricKind"
        :chart-type="chartType"
      />
    </section>
    </div>
  </div>
</template>

<style scoped>
.benchmark-center {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #0f1115;
  color: #e8eaed;
  font: 14px/1.4 system-ui, sans-serif;
  overflow: hidden;
}
.bc-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #2a2f3a;
  flex-shrink: 0;
}
.bc-header-title {
  flex: 1;
  min-width: 0;
}
.bc-workspace-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.5rem;
}
.bc-tab {
  padding: 0.3rem 0.65rem;
  border: 1px solid #3c4043;
  border-radius: 4px;
  background: #292d36;
  color: #e8eaed;
  cursor: pointer;
  font-size: 0.82rem;
}
.bc-tab.on {
  background: #1a73e8;
  border-color: #4a9eff;
}
.bc-tab:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.bc-workspace-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.bc-run-stack {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.bc-table-page,
.bc-chart-page {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0.75rem 1rem 1rem;
  overflow: hidden;
}
.bc-table-page h2,
.bc-chart-page h2 {
  margin: 0 0 0.5rem;
  font-size: 1rem;
}
.bc-table-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.bc-chart-page .bc-chart-controls {
  flex-shrink: 0;
}
.bc-chart-page {
  overflow: auto;
}
.bc-session.inline {
  margin-bottom: 0.5rem;
}
.bc-header h1 {
  margin: 0;
  font-size: 1.1rem;
}
.hint {
  margin: 0.25rem 0 0;
  color: #bdc1c6;
  font-size: 0.85rem;
}
.bc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.bc-btn {
  padding: 0.35rem 0.75rem;
  border: 1px solid #3c4043;
  background: #1a73e8;
  color: #fff;
  border-radius: 4px;
  cursor: pointer;
}
.bc-btn.secondary {
  background: #292d36;
}
.bc-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.bc-layout {
  flex: 1;
  display: grid;
  grid-template-columns: 280px 1fr;
  min-height: 0;
  overflow: hidden;
}
.bc-panel {
  overflow: auto;
  padding: 0.75rem;
  border-right: 1px solid #2a2f3a;
}
.bc-panel section {
  margin-bottom: 1rem;
}
.bc-panel h2 {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #9aa0a6;
}
.bc-panel label {
  display: block;
  margin-bottom: 0.35rem;
  font-size: 0.85rem;
}
.bc-panel select,
.bc-panel input[type='number'] {
  width: 100%;
  margin-top: 0.15rem;
}
.bc-check {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.bc-sizes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.25rem;
}
.bc-ops-checks {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.8rem;
}
.bc-ops-checks label.disabled {
  color: #b0b8c4;
  opacity: 0.65;
}
.bc-effective {
  margin: 0.35rem 0 0;
  padding-left: 1.1rem;
  font-size: 0.8rem;
  color: #c4c8cc;
}
.bc-session {
  margin: 0;
  padding: 0.35rem 1rem;
  background: #2a2418;
  color: #fdd663;
  font-size: 0.85rem;
}
.bc-counts {
  font-size: 0.75rem;
  color: #c4c8cc;
}
.bc-stage {
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.bc-diagram {
  flex: 1;
  min-height: 0;
}
.bc-progress {
  padding: 0.25rem 1rem;
  margin: 0;
  background: #1e2430;
  font-size: 0.85rem;
}
.bc-error {
  color: #f28b82;
  padding: 0.25rem 1rem;
  margin: 0;
}
.bc-btn.secondary.on {
  background: #3d4a5c;
  border-color: #7bdcb5;
}
.bc-chart-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  margin: 0.5rem 0;
  font-size: 0.85rem;
}
.bc-chart-controls label {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.bc-chart-controls select {
  min-width: 8rem;
}
.bc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8rem;
}
.bc-table th {
  color: #e8eaed;
  background: #1a1f28;
}
.bc-table th,
.bc-table td {
  border-bottom: 1px solid #3c4450;
  padding: 0.25rem 0.5rem;
  text-align: right;
  color: #e8eaed;
}
.bc-table th:first-child,
.bc-table td:first-child,
.bc-table th:nth-child(2),
.bc-table td:nth-child(2) {
  text-align: left;
}
</style>