import { BENCHGEN_SIZES, type BenchGenConfig, type BenchGenSize } from '../core/benchgen'
import { getD5d0cBridge, type D5d0cBrowserReport } from './d5d0cBridge'

const RECIPE_TIMEOUT_MS = 240_000

type RecipeResult = {
  recipeId: string
  config: Required<BenchGenConfig>
  load: Awaited<ReturnType<ReturnType<typeof getD5d0cBridge>['loadRecipe']>>
  dragPreview: Awaited<ReturnType<ReturnType<typeof getD5d0cBridge>['measureBlockDragPreview']>>
  dragCommit: Awaited<ReturnType<ReturnType<typeof getD5d0cBridge>['measureBlockDragCommit']>>
  resize: Awaited<ReturnType<ReturnType<typeof getD5d0cBridge>['measureResizePreview']>>
  port: Awaited<ReturnType<ReturnType<typeof getD5d0cBridge>['measurePortPreview']>>
  pan: Awaited<ReturnType<ReturnType<typeof getD5d0cBridge>['measurePan']>>
  zoom: Awaited<ReturnType<ReturnType<typeof getD5d0cBridge>['measureZoom']>>
  undoRedo: Awaited<ReturnType<ReturnType<typeof getD5d0cBridge>['measureUndoRedo']>>
  diagnostic?: Awaited<ReturnType<ReturnType<typeof getD5d0cBridge>['measureDragDiagnosticInstrumented']>>
  errors: string[]
}

function buildMatrix(): Required<BenchGenConfig>[] {
  const sizes = [10, 25, 50, 75, 100, 200, 250] as const
  const recipes: Required<BenchGenConfig>[] = []
  for (const blocks of sizes) {
    if (!(BENCHGEN_SIZES as readonly number[]).includes(blocks)) continue
    recipes.push({ topology: 'C', blocks: blocks as BenchGenSize, seed: 1, geometry: 'simple', wiring: 'stubs' })
  }
  recipes.push({ topology: 'A', blocks: 50, seed: 1, geometry: 'simple', wiring: 'stubs' })
  return recipes
}

async function withTimeout<T>(label: string, ms: number, run: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms)
  })
  try {
    return await Promise.race([run(), timeout])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function runOne(config: Required<BenchGenConfig>): Promise<RecipeResult> {
  const bridge = getD5d0cBridge()
  const recipeId = `${config.topology}/${config.blocks}/stubs/seed${config.seed}`
  const errors: string[] = []
  const load = await withTimeout('load', RECIPE_TIMEOUT_MS, () => bridge.loadRecipe(config))
  const dragPreview = await withTimeout('dragPreview', RECIPE_TIMEOUT_MS, () => bridge.measureBlockDragPreview(0))
  const dragCommit = await withTimeout('dragCommit', RECIPE_TIMEOUT_MS, () => bridge.measureBlockDragCommit(0))
  const resize = await withTimeout('resize', RECIPE_TIMEOUT_MS, () => bridge.measureResizePreview(0))
  const port = await withTimeout('port', RECIPE_TIMEOUT_MS, () => bridge.measurePortPreview())
  const pan = await withTimeout('pan', 60_000, () => bridge.measurePan())
  const zoom = await withTimeout('zoom', 60_000, () => bridge.measureZoom())
  const undoRedo = await withTimeout('undoRedo', RECIPE_TIMEOUT_MS, () => bridge.measureUndoRedo())
  let diagnostic: RecipeResult['diagnostic']
  try {
    diagnostic = await withTimeout('diagnostic', 60_000, () => bridge.measureDragDiagnosticInstrumented())
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error))
  }
  return { recipeId, config, load, dragPreview, dragCommit, resize, port, pan, zoom, undoRedo, diagnostic, errors }
}

export async function runD5d0cAutobench(): Promise<D5d0cBrowserReport> {
  const recipes: RecipeResult[] = []
  const failures: string[] = []
  for (const config of buildMatrix()) {
    const id = `${config.topology}/${config.blocks}`
    try {
      recipes.push(await runOne(config))
    } catch (error) {
      failures.push(`${id}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const limitations = [
    'Preview steps: 60 (Package 2 initial; D5d prep target 120 for full campaign).',
    'Primary interactive ops use core instrumentation OFF; one diagnostic drag per recipe with instrumentation ON.',
    'Loads use in-process generate + openInstalled (not cold network fetch).',
    'Mount settle = 3× rAF after fit; includes Vue + Vue Flow + SVG paint indirectly.',
    'Pan/zoom measure viewport ref updates + rAF, not wheel DOM events.',
    failures.length ? `Failed recipes: ${failures.join('; ')}` : 'All matrix recipes completed.',
  ]
  const c50 = recipes.find((r) => r.config.topology === 'C' && r.config.blocks === 50)
  const c100 = recipes.find((r) => r.config.topology === 'C' && r.config.blocks === 100)
  const observations: string[] = []
  if (c50 && c100) {
    observations.push(
      `Browser drag preview wall C/50 median≈${c50.dragPreview.previewWallMs.median.toFixed(1)}ms vs C/100≈${c100.dragPreview.previewWallMs.median.toFixed(1)}ms (instrumentation off).`,
    )
    observations.push(
      `Browser commit-after-drag C/50 median≈${c50.dragCommit.commitMs.median.toFixed(1)}ms vs C/100≈${c100.dragCommit.commitMs.median.toFixed(1)}ms.`,
    )
  }
  if (c50) {
    observations.push(
      `Compare to Node Pkg1 moveBlock C/50≈1.1ms — browser preview wall is the UI stack, not core-only.`,
    )
  }
  return {
    benchmarkDefinitionId: 'd5d0c-pkg2-browser-v1',
    package1NodeDefinitionId: 'd5d0b-pkg1-node-v1',
    recipes,
    environment: {
      userAgent: navigator.userAgent,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      devicePixelRatio: window.devicePixelRatio,
      build: import.meta.env.MODE,
    },
    preliminaryObservations: observations,
    limitations,
  }
}