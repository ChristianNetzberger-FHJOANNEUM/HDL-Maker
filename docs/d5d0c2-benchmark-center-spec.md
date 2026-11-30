# D5d.0-C2 — Permanent Benchmark Center (architecture & implementation prep)

**Status:** **C2a–C2c implemented** (definitions, correctness harness, shared engine, Node adapter, Benchmark Center UI, 29 Nov 2026); **C2d–C2f not released**.  
**C2b accepted (29 Nov 2026):** Node P1 vs P3 — C/50 **P1≈1,19 ms**, **P3≈2,60 ms/step** (60 previews); historischer Browser-Pkg2 ≈29,7 ms/step (**~11× vs P3**, andere Definition/Fingerprint, P4-Pfad). Faktoren P3/P1: C/10 1,17× … C/100 ~2,1× — TransactionManager-Overhead auf Node überschaubar; Browser-Engpass vermutlich ab P4 (rebind/Vue Flow/SVG), siehe D5d.0-D/C2d.  
**Upstream:** [D5d prep §8](d5d-large-diagrams-prep.md), Package **1** Node baseline, Package **2** provisional browser baseline ([validation](d5d0c-pkg2-validation-report.md)).  
**Artefacts frozen:** `diagram-lab/benchmark-results/d5d0b-pkg1-node-*.json`, `d5d0c-pkg2-browser-2026-11-29.json` — do not overwrite on C2 work.

---

## 1. Package 2 acceptance (provisional)

Accepted as **provisional browser performance baseline**, **not** proof of real user-gesture performance.

| Item | Verdict |
| --- | --- |
| 8/8 recipe matrix complete | ✓ |
| Reproducible recipes (benchgen `d5d0a-5`) | ✓ |
| No recipe timeouts in JSON | ✓ |
| 60 synchronous previews (not 120) | Documented deviation |
| No pointer events / no drag FPS | Limitation |
| Exit 1 after export | Formally unresolved |
| Load validation | ✓ |
| Gesture correctness asserts | **Missing** |
| Layer isolation | **Open** |

**Interpretation locked for D5d.0-D:** Browser cost ≈ **`TransactionManager.preview` + project rebind + Vue/VF/SVG**, not comparable 1:1 to Node `moveBlock` alone. Topology **A/50 vs C/50** (5.4 vs 29.7 ms/preview step) shows **segments/ports** matter as much as block count.

---

## 2. Objective

One **shared benchmark engine** and **definition schema** powering:

| Consumer | Today | C2 target |
| --- | --- | --- |
| Node harness (D5d.0-B) | `scripts/d5d0b-node-benchmark.ts` | Same definitions, CLI profile flag |
| Browser harness (D5d.0-C) | `?d5d0c=auto` + Playwright driver | Benchmark Center UI + optional headless |
| CI smoke | — | **Quick** profile only (later) |
| Developer QA | — | **Quick / Standard** in-app |

**Invariants:** Canonical `DiagramDocument` / `DiagramProject`, real `moveBlock`, `setBlockFields`, `placePort`, `EditSession`, `TransactionManager` — **no** parallel document model, **no** benchmark-only router.

---

## 3. Existing reusable components

| Asset | Path | Reuse in C2 |
| --- | --- | --- |
| Generator + sizes | `src/core/benchgen.ts`, `BENCHGEN_SIZES` | Recipe source |
| Node timing stats | `src/core/d5d0bStats.ts` | All harnesses |
| Opt-in core counters | `src/core/benchInstrumentation.ts` | Diagnostic runs |
| Node runner | `scripts/d5d0b-node-benchmark.ts` | Refactor → engine module |
| Browser bridge | `src/bench/d5d0cBridge.ts`, `d5d0cStageHooks.ts`, `d5d0cAutobench.ts` | Engine ops behind adapter |
| Stage hook point | `DiagramStage.vue` (`?d5d0c`) | Replace with BC session API |
| Playwright driver | `scripts/d5d0c-browser-benchmark.ts` | Optional batch; BC uses in-page runner |
| Result JSON shape | `d5d0b-pkg1-node-v1`, `d5d0c-pkg2-browser-v1` | Versioned migration, not silent compare |

---

## 4. Proposed module boundaries

```
diagram-lab/src/bench/
  definitions.ts      # BenchmarkDefinitionId, ops, recipes, effective measurement (C2a ✓)
  profiles.ts         # Quick / Standard / Full / Custom + c2a-correctness (C2a ✓)
  results.ts          # Status taxonomy, fingerprints, compare rules (C2a ✓)
  correctness.ts      # Assertions (geometry, history, topology) (C2a ✓)
  correctnessFixtures.ts / correctnessHarness.ts  # deterministic fixtures + runner (C2a ✓)
  engine.ts           # Run loop: warmup, samples, stats, cancel token, incremental persist (C2b)
  nodeAdapter.ts        # Document + EditSession + TransactionManager (sheet + project)
  browserAdapter.ts   # Stage bridge: preview/commit, viewport, future pointer driver

diagram-lab/src/view/benchmark/
  BenchmarkCenterView.vue   # Separate route; no user project mutation
  BenchmarkRunPanel.vue     # Config + progress + export
  BenchmarkComparePanel.vue # Same-definition compare only (read-only v1)

diagram-lab/scripts/
  d5d-bench-cli.ts      # node | browser | export-compare (orchestration only)
```

**Dependency rule:** `engine` and `correctness` import **core** only (no Vue). `browserAdapter` is the only layer that imports stage concerns. UI calls engine through adapters.

---

## 5. Benchmark Center UI (separate workspace)

**Route:** e.g. `/benchmark` or dedicated `benchmark.html` — **never** mixed with the user’s open design (per prep §8).

### 5.1 Controls (proposed)

| Group | Fields |
| --- | --- |
| Recipe | Topology, blocks, seed, geometry, wiring |
| Profile | Quick \| Standard \| Full \| Custom (+ explicit override warning) |
| Operations | Load, mount, pan, zoom, block drag preview, drag commit, resize, port, undo/redo, *(future)* pointer drag |
| Protocol | Warm-up, measured reps, preview steps, viewport (fit \| zoom=1), instrumentation on/off |
| Execution | Run, **Cancel**, recipe timeout, max total duration |
| Output | Progress %, per-op status, live log, **Save JSON**, copy fingerprint |

### 5.2 Progress & cancellation

- **Recipe granularity:** one JSON fragment per completed recipe (incremental append).
- **Cancel:** cooperative `AbortSignal` checked between ops and between preview steps; partial results retained with `status: cancelled`.
- **Completion:** explicit `status: completed \| failed \| cancelled \| timeout` — not inferred from process exit code alone.
- **Teardown:** browser driver must exit 0 when export succeeds (fix Playwright `finally` / explicit `process.exit(0)` — implementation task).

### 5.3 Fit and zoom=1

| Mode | Use |
| --- | --- |
| **Fit after load** | Default; matches Pkg2 (`fitToken` + 3× rAF settle) |
| **Zoom=1** | Separate result row when enabled — required by prep §9.3 |

---

## 6. Measurement profiles (proposal — not binding)

Same **engine**; profile sets parameters and **emits `profileId`** on every result file.

| Profile | Sizes (blocks) | Warm-up / measured | Preview steps | Typical use | Budget (target) |
| --- | --- | --- | --- | --- | --- |
| **Quick** | 25, 50 | 1 / 2 | 20 | After small changes | &lt; 2 min browser |
| **Standard** | 10, 25, 50, 75, 100 | 2 / 5 | 60 | Regression vs Pkg2 | &lt; 15 min |
| **Full** | Full ladder to 1000 | 2 / 5 | **120** | D5d.0-D campaign | Bounded; skip-on-timeout |
| **Custom** | User | User | User | Targeted (e.g. A/50 vs C/50) | User cap |

**Compatibility rule:** Compare runs only when `benchmarkDefinitionId`, `profileId`, `previewSteps`, op set, build mode, and instrumentation flag match. **Profile mismatch → informational only**, never regression %.

---

## 7. Benchmark correctness (required before regression gate)

Pkg2 `errors: []` is **insufficient**. C2 engine must attach per-operation **`correctness`**:

| Check | When | Pass criterion |
| --- | --- | --- |
| Load | After install | `validateBenchDocument` / project validate |
| Block position | After drag preview/commit | Block `x/y` equals expected delta vs baseline snapshot |
| Wire geometry | After move/resize/port | Segment count unchanged; stub endpoints within ε of anchors |
| Topology | After gestures | Net count, port count, block count unchanged unless op intends change |
| History depth | After commit | `canUndo`, `past.length` delta per protocol |
| Undo/redo | After undo/redo | `serialize(doc)` matches pre-gesture snapshot (or labeled field diff) |
| Independent state | Each sample | Fresh `parse(serialize(baseline))` before timed op |
| No spillover | After cancel | Document matches baseline or marked `contaminated` |

**Failure taxonomy:**

| Class | Meaning |
| --- | --- |
| `correctness_fail` | Wrong geometry/history — **invalid for perf compare** |
| `execution_fail` | Throw, OOM |
| `timeout` | Recipe or total cap |
| `cancelled` | User abort |

---

## 8. Comparable preview measurements (design — next engine version)

Goal: aligned probes **before** attributing Vue Flow or SVG.

| Probe | Environment | What it measures | Notes |
| --- | --- | --- | --- |
| **P1** `moveBlock` | Node | Core geometry only | Existing Pkg1 |
| **P2** `EditSession.preview` loop | Node | Sheet-level preview (no project) | New — isolates core+session |
| **P3** `TransactionManager.preview` loop | Node | Full project baseline replay + sheet apply | **Pair to browser** |
| **P4** `projectSheetAdapter.preview` | Browser | Same as P3 path in app | Existing Pkg2 drag |
| **P5** Pointer-driven drag | Browser | Real events + **rAF frame timestamps** | Future; uses stage hit targets |
| **P6** Post-sync paint | Browser | `requestAnimationFrame` ×2 after preview batch | Async render boundary; **not** subtracted from P4 |

**Reporting dimensions:**

| Metric | Meaning |
| --- | --- |
| Synchronous throughput | Wall / previewSteps (Pkg2) |
| Gesture wall | Pointer down→up (P5) |
| Frame interval | rAF deltas (P5, pan/zoom harness) |
| Commit wall | `commit()` only |

**Prohibition:** Do not infer “SVG cost = P4 − P1” — different scopes and batching.

**Investigation focus (no opt yet):** `TransactionManager.preview` → `parseProject(baseline)` → `apply(sheet)` → `rebindAfterProject` → Vue reactive graph — document call graph in implementation phase.

---

## 9. Layer attribution boundaries (existing measurement hooks)

| Layer | Boundary | Measurable today | Gap |
| --- | --- | --- | --- |
| Baseline copy | `serializeProject` / parse | Pkg1 history transact | Per-preview clone cost in P3 |
| Core geometry | `geometry.ts` | `benchInstrumentation` | On in diagnostics only |
| Reactive assign | `doc.value` / project store | — | Needs markers in adapter |
| Vue Flow sync | `FlowBridge` | — | Needs optional dev counter (no prod change until freigabe) |
| SVG paint | DOM | — | rAF after batch (P6), PerformanceObserver (optional) |
| History | `TransactionManager.commit` | Pkg1 + browser commit ms | Depth series 0/10/50 (prep §9.3) |

C2 **specifies** hook points; **forbids** production optimisations until D5d.0-D sign-off.

---

## 10. Result schema & compatibility

**Fingerprint** (minimum):

```text
definitionId + profileId + recipe + gitRevision + nodeVersion + buildMode
+ warmup + samples + previewSteps + instrumentation + viewportMode
```

**Pkg1/Pkg2 legacy:** Import as `definitionId` `d5d0b-pkg1-node-v1` / `d5d0c-pkg2-browser-v1`; C2 uses `d5d0c2-center-v1` when engine unifies.

**Fields carried forward:** median, p95, max, sample counts, segment/block/hash, limitations[], correctness[], status.

---

## 11. Execution reliability (design responses)

| Risk | Mitigation |
| --- | --- |
| 45 min shell cap | Profile budgets; incremental JSONL; resumable matrix |
| Exit 1 after success | Explicit driver exit code; detach preview server |
| Full matrix cost | Full profile = optional recipes with per-size timeout |
| Partial run | Each recipe flushed to disk before next |

**No rerun** of existing Pkg2 matrix during C2 prep.

---

## 12. Incremental implementation packages (proposed order)

| Package | Scope | Freigabe |
| --- | --- | --- |
| **C2a** | `definitions.ts` + `profiles.ts` + `correctness.ts` + unit tests in Node | Spec approval |
| **C2b** | `engine.ts` + refactor Pkg1 Node CLI to engine | After C2a |
| **C2c** | `BenchmarkCenterView` + Standard profile in dev build only | After C2b |
| **C2d** | Node P3 `TransactionManager.preview` probe + browser P4 alignment row | After C2c |
| **C2e** | Pointer P5 + frame timing; Quick profile CI hook | After C2d |
| **C2f** | Compare UI + fingerprint enforcement | Optional |

**Out of scope for C2:** optimisations, generator changes, schema migration of user projects, BPSK artefact edits.

---

## 13. Performance orientation (development goals — not SLAs)

User discussion targets for **post-optimisation** phases only:

| Size | Orientation |
| --- | --- |
| 50 blocks | Fluid interaction; **target ~60 FPS** under real pointer drag (not sync throughput) |
| 100 | Fluid |
| 250 | Good interactive |
| 500 | Practical |
| 1000 | Reliable load + meaningful edit |

**Current baseline (Pkg2, sync preview):** C/50 ≈ 29.7 ms/step → **~34 steps/s** theoretical throughput — explains practical pain below ~60 FPS frame budget on continuous drag.

---

## 14. C2c manual acceptance checklist (smoke)

Bounded browser smoke — not the historic 45 min matrix.

| # | Check |
| --- | --- |
| 1 | Open editor normally; load or edit a project; note selection/history state. |
| 2 | Navigate to `?benchmark` (same origin); Benchmark Center opens with isolated hint. |
| 3 | Confirm file/fixture toolbar hidden; diagram viewport visible. |
| 4 | Profile **Quick**, topology **C**, size from preset; effective config shows recipe count. |
| 5 | **Run benchmark** — progress updates; diagram shows generated recipe during run. |
| 6 | **Cancel** mid-run — session ends cooperatively; partial rows may remain in table. |
| 7 | Run again to completion — results table (median/p95/max, correctness); **Export JSON** downloads. |
| 8 | **Back to editor** — prior user project unchanged; no benchmark doc persisted to workspace. |
| 9 | `npm run check`, `npm run selfcheck`, `npm run bench:correctness` exit 0. |
| 10 | Node-only ops (`moveBlock` P1, TM P3) disabled in UI; note `npm run bench:c2b` for Node. |

---

## 15. C2c-Fix1 (in progress)

**Root cause (cancel / empty results):** The browser runner called `checkAborted()` at the start of each recipe, which **threw** `AbortError` after a cooperative cancel. The engine had already appended completed recipe rows, but the session promise **never resolved**, so the UI left `report` null and hid export.

**Fix:** Cooperative cancel returns a partial `C2cBrowserSessionReport` (`sessionStatus: cancelled`) and streams `onPartialReport` after each recipe. UI enables JSON export when any operation rows exist.

## 16. C2c-Fix2 — Finalization & visualization

### Reproduced defects and root causes

| Issue | Root cause |
| --- | --- |
| **Layout on panel collapse** | CSS Grid auto-placement: with `v-show` side panels, `.sheet-column` dropped into column 1 (240px). `fitView` then refit to a narrow box (e.g. zoom ~0.25). |
| **Commit ms/step** | `blockDragCommit` exported preview `perStepMedian` unrelated to commit median. |
| **Cancel → correctness fail** | Recipe rows set `correctness: fail` on cooperative cancel instead of `not_run`. |
| **Viewport metadata** | Session JSON lacked diagram canvas CSS size; only window + transform. |
| **p95 = min on n=2** | Legacy `durationStatsMs` used index median / rank, not linear interpolation. |

### Implemented corrections

- **Fix A:** `.lab.bench-workspace` explicit grid columns; `.bench-panels-collapsed` single-column; `fitToken` after panel toggle; panel toggle locked during run.
- **Fix B:** `blockDragCommit` reports `commitMs` only; `diagnostics.previewWallMedianMs`; UI ms/step shows `—` for commit.
- **Fix C:** Cancelled / incomplete recipes → `correctness: not_run` unless an op failed assertions.
- **Fix D:** Per-recipe `measurementEnvironment` + session `environment` with `diagramCanvasCss`, `viewportMode`, `sidePanelsOpen`, `statsAggregationId`.
- **Fix E:** `DURATION_STATS_AGGREGATION_ID = duration-linear-v2`; even-n median mean; linear p95; selfcheck cases n=1,2,5,20.
- **Fix F:** `BenchmarkResultsChart.vue` + Table/Chart toggle; canonical `benchmarkChartData.ts`.

**Fingerprint:** Recipe/config fingerprints unchanged. Timings aggregated with `duration-linear-v2` are not directly comparable to legacy index-p95 JSON without checking `statsAggregationId`.

### Automated verification

- `npm run check`, `selfcheck` (includes stats block), `bench:correctness`.

### Remaining manual acceptance

Layout A1–A9, chart D1–D9, cancel C1–C5 per Fix2 work order §9.

## 17. C2c-Fix3 — Chart metrics and measurement stability

| Issue | Root cause | Fix |
| --- | --- | --- |
| Pan + Preview ms/step | Chart metric not reset on operation change | `supportsPerStepMetric` / auto-reset to total |
| Pan/Zoom `samples: 1` | `browserRunner` hardcoded `samples: 1` while stats used 2 post-warmup samples | Return `g.samples` from pan/zoom; full `undoMs`/`redoMs` stats |
| Canvas height drift | Results table grew during run → `.bc-layout` shrank (~42% canvas loss) | Fixed `26vh` results dock during run; defer table/chart until `!running` |
| Bar clipping | X scaled to data max with bar half-width past viewport | Index-based slots + wider right padding |

`measurementEnvironment` refreshed before each timed operation. Session `limitations` notes canvas drift if sizes differ.

## 18. Chart line X-axis

Line charts use **linear numeric** X positioning from min→max count; bar charts keep **categorical** slot spacing per recipe.

## 19. C2c formal acceptance (29 Nov 2026)

**Status: ACCEPTED.** All manual acceptance tests passed including the final three (Pan/Zoom sample counts, metric auto-switch, cancel/tabs/export). Benchmark Center UI **frozen** except measurement requirements or verified defects.

Accepted scope: isolated workspace; profiles Quick/Standard/Full/Custom; size/op selection; progress+cancel; partial JSON export; execution vs correctness semantics; `duration-linear-v2` stats; Run/Results/Charts pages; panel collapse; linear numeric line X-axis; charts; user project isolation; full 5×9 Custom session (45 ops) correctness pass.

## 20. Next package (C2d.1)

**C2c accepted 29 Nov 2026.** Benchmark Center UI frozen except measurement requirements or verified defects.

**C2d.1 authorized:** viewport pan/zoom attribution (investigation only — no optimisations). Prior dev/Electron runs with **two samples** remain **exploratory** and do not establish causal performance attribution; primary C2d matrix uses production build, five measured samples, warm-up two.

**Pan/zoom comparability:** C2c pan/zoom before C2d.1 used bench `setViewport` on the stage ref **without** FlowBridge. C2d.1+ uses `viewport-exec-flowbridge-v2` and `viewport-timing-v1` (`docs/d5d0c2d1-viewport-performance-attribution.md`). Do not compare pre-v2 pan/zoom JSON directly to C2d.1 timings as product before/after.

**C2d.1 status:** ACCEPTED — checkpoint `229492791aa3d1294517069aead1b898ca4d61ef`. See `docs/d5d0c2d1-viewport-performance-attribution.md`.  
**C2d.2 status:** ACCEPTED (29 Nov 2026) — manual DevTools T1–T4 + headless JSON. See `docs/d5d0c2d2-render-pipeline-attribution.md`. Pan/zoom attribution **complete**; no further pan/zoom matrix without new authorization.  
**C2d.3 status:** **ACCEPTED** (29 Nov 2026) — `docs/d5d0c2d3-editing-operation-attribution.md`, artifact `d5d0c2d3-editing-2026-11-29.json`, driver `npm run bench:c2d3`.  
**C2e status:** **ACCEPTED** (30 Nov 2026) — `docs/d5d0c2e-pointer-gesture-benchmark.md`, `d5d0c2e-pointer-gesture-2026-11-29.json`, drivers `npm run bench:c2e` (full matrix, frozen artifact) and `npm run bench:c2e-port-verify` (C/75 port micro-check). Pointer-gesture **attribution package complete**.

**D5d.0-D status:** **ACCEPTED** (30 Nov 2026) — `docs/d5d0d-benchmark-consolidation-and-optimization-plan.md`. **Benchmark development phase closed.** Optimization uses frozen JSON + Pkg-OPT-0 protocol (`docs/d5d0-opt0-optimization-baseline.md`, review).

**Pkg-OPT-0:** **ACCEPTED** (30 Nov 2026) — `docs/d5d0-opt0-optimization-baseline.md`. Default matrix **C/25, C/50, C/75**; C/100 optional; C/250+ checkpoint only.

**Pkg-OPT-1:** **ACCEPTED** — attribution + resize dedup micro-fix (`docs/d5d0-opt1-resize-dedup-micro-fix.md`). Pointer primary: `d5d0opt1-resize-pointer-primary-2026-11-30.json`.

**Pkg-OPT-2:** Gesture baseline architecture — `docs/d5d0-opt2-gesture-baseline-architecture.md` (review, uncommitted).

**C2e measurement note:** Requested pointer moves ≠ measured DOM delivery; preview counts (diagnostic) ≠ pointer moves. See C2e report §16.

## 21. Measurement insights (C2c acceptance run — prep for C2d)

User analysis from a full Custom browser session (five sizes, 45 ops, correctness pass, ~145 s):

| Blocks | Segments | Ports |
| --- | ---: | ---: |
| 10 | 75 | 150 |
| 25 | 375 | 375 |
| 50 | 375 | 750 |
| **75** | **1.125** | **1.125** |
| 100 | 550 | 1.500 |

C/75 has substantially more segments than C/100 — **deterministic recipe property**, not a chart defect.

**Implication:** X-axis **blocks** alone is insufficient for scaling law claims; chart **segments / ports / nets** axes are required. Peak at C/75 aligns with generator stub/routed geometry, not “75 blocks is worst case.”

**Pan (C2d P4 focus):** Ideal cost is O(1) transform; measured cost includes rAF loop (40 steps) + paint/DOM. Hypotheses (unproven): Vue computed refresh, Vue Flow node/edge sync, SVG path work, layout/paint, visibility — not document geometry mutation.

**Controlled matrices (future, generator unchanged for now):**

| Series | Vary | Hold constant |
| --- | --- | --- |
| A | blocks | segment density |
| B | segments | blocks |
| C | ports | blocks + segments |
| D | zoom | whole diagram |

**Caveats:** Dev/Electron build; `measuredSamples: 2` → wide pan spread at C/100 (e.g. 669–1424 ms). Use `statsAggregationId`, canvas env, and fingerprint before regression compare.

**Generator:** No change during optimization work orders unless explicitly authorized — preserves Pkg1/Pkg2 and frozen benchmark JSON reproducibility (D5d.0-D accepted).