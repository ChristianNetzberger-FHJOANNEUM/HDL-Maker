# D5d.0-OPT-4.1c.1 — End-to-end block-drag performance attribution

**Date:** 1 Dec 2026  
**Baseline:** OPT-4.1b @ `0f356469878d672a010d212786e07589459cfb8b` (dirty working tree with diagnostic-only timing hooks)  
**Artifact:** [`d5d0opt41c1-performance-attribution-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41c1-performance-attribution-2026-12-01.json)  
**Reproduce:** `npm run bench:opt41c1-attribution` (production build + Playwright Chromium headless, 1440×900, DPR 1)

---

## 1. Objective and scope

Diagnostic package only — **no production optimizations**. Measure **wall time and phase time** for C/75 single-block scoped block-drag preview on the accepted OPT-4.1b path (`setBlockPlacementPreviewMovedIds`, zero preview `rebindAfterProject`).

---

## 2. Reference scenario

| Field | Value |
| --- | --- |
| Topology | C, 75 blocks, seed 1, simple, stubs |
| Moved block | Index 0 (`blk_0`) |
| Geometry closure (steady previews) | 15 attached stub segments |
| Document | 1125 segments / ports / labels |
| Viewport | `fit` after load |

---

## 3. Measurement methods

| ID | Method | What it measures |
| --- | --- | --- |
| **S1** | Synchronous preview loop (10 steps, 1 warmup + 3 runs) | Application work inside `edits().preview` + scoped publish (no intentional rAF pacing) |
| **S2** | Paced preview (10 steps, 1× rAF + `nextTick` after each step) | S1 sync plus **deferred** reactive / frame opportunity cost |
| **S3** | Playwright pointer drag (10 moves, 2 s stationary hold) | Real Vue Flow drag path + automation `settle(1)` per step |
| **Control** | S1 wall time, instrumentation off | Attribution overhead check |

Application phases use `performance.now()` via `previewAttributionTiming` (opt-in). Counts reuse existing bench instrumentation.

**Limitation:** Chromium CDP `Tracing.start` failed in headless (`Invalid parameters`); **no browser trace timeline** in this artifact. Layout/paint split remains **unresolved** at the DevTools level.

---

## 4. Instrumentation overhead

| Pass | Median sync ms / preview step |
| --- | ---: |
| Control (no bench/timing counters) | **57.9** |
| S1 (instrumented) | **59.0** (steady-state median excl. step 1) |

Overhead ≈ **2 ms/step** — comparisons against uninstrumented historical runs remain valid with minor qualification.

---

## 5. Consolidated timing (steady-state preview steps 2–10)

Medians from S1 instrumented run unless noted. **Gesture-init step 1** is listed separately.

### 5.1 Gesture initialization (first preview only)

| Phase | Duration | Classification |
| --- | ---: | --- |
| `presentation.capture` (full flow/wire/label clone) | **~1040–1225 ms** | **Confirmed dominant** (one-time per gesture) |
| `gesture.beginGeometryContext` | ~4–6 ms | Measured minor |
| First preview `preview.syncTotal` (incl. capture) | **~1096–1288 ms** | **Confirmed dominant** (init) |

### 5.2 Steady-state synchronous preview (~59 ms / step)

| Phase (exclusive where noted) | Median ms | ≈ Share of sync | Calls/preview | Classification |
| --- | ---: | ---: | ---: | --- |
| `preview.syncTotal` (inclusive) | **59.0** | 100% | 1 | — |
| `presentation.netArrow` | **42.5** | **~72%** | 1 | **Confirmed significant** |
| `presentation.scopedPatch` (inclusive) | **53.7** | ~91% | 1 | Includes net arrow + patches |
| `geometry.applyBlockPlacements` | **2.8** | ~5% | 1 | Measured minor |
| `preview.closureRestore` | **1.1** | ~2% | 1 | Measured minor |
| `presentation.closure` | **4.7** | (nested in scopedPatch) | 1 | Measured minor |
| `geometry.workingLookup` | **0.4** | <1% | 1 | Measured minor |
| `presentation.docAlias` | **~0** | <1% | 1 | Measured minor |

**Note:** `presentation.scopedPatch` **includes** `buildNetArrowAnalyses` time. Exclusive wire/label/node patch work ≈ **~11 ms/step** (scopedPatch − netArrow, approximate).

Closure-local geometry (15 `refreshSegment` calls) is inside `applyBlockPlacements` — already low.

### 5.3 Paced preview (S2) — deferred work

| Metric | Value |
| --- | ---: |
| Sync accum (10 steps) | **1864 ms** (~63 ms/step) |
| rAF+`nextTick` settle accum | **2841 ms** (~**284 ms/step**) |
| Total wall | **4705 ms** (~**470 ms/step**) |

**Finding:** After each synchronous preview, **~280 ms/frame wait** — consistent with Vue scheduler + DOM/SVG update work **not** attributed inside `preview.syncTotal`. Classified **confirmed significant** for interactive pacing (S2 models one frame opportunity per step).

### 5.4 Pointer gesture (S3)

| Metric | Value |
| --- | ---: |
| Wall sync+move (excl. 2 s hold) | **~6470 ms** / 10 steps ≈ **647 ms/move** |
| Stationary hold 2 s | **0** extra previews, **0** extra BlockNode updates (control pass) |
| Mid-gesture scoped | **true**, rebind in preview **0**, 11 previews |
| BlockNode `onUpdated` | **160** (~14.5/preview) |

Pointer path >> S1 sync: difference includes Playwright/Vue Flow drag scheduling, per-step `settle(1)`, and browser rendering between steps — **not fully decomposed** (trace gap).

### 5.5 BlockNode attribution (S2 paced, instrumented)

| Metric | Value |
| --- | ---: |
| Total `onUpdated` | **84** |
| Distinct blocks | **20** (ids `blk_0`–`blk_19` in sample) |
| Moved block `blk_0` | **10** (every preview step) |
| Each `blk_1`…`blk_19` | **1** update during 10-step gesture |

**Finding:** Scoped publication still drives **broad BlockNode churn** (many unaffected blocks update at least once per paced gesture). Correlates with high settle cost; **not** proven that halving update count would halve latency.

---

## 6. Operation counts (S1 steady state, unchanged vs 4.1b)

Per preview: 0 rebind, 1 scoped publish, 1 working lookup build, 1 `buildNetArrowAnalyses`, ~15 wire + label patches, ~15 refresh segments. Counts alone do not explain UX; **time** implicates net-arrow rebuild and post-preview rendering.

---

## 7. Bottleneck classification (ranked for 4.1c.3)

| Rank | Bottleneck | Evidence | Expected leverage | Risk |
| ---: | --- | --- | --- | --- |
| 1 | **Per-preview full-sheet `buildNetArrowAnalyses`** | ~42.5 ms median ≈ 72% of steady sync | High if cached per gesture | Medium (correctness) |
| 2 | **Deferred reactive + browser work after preview** | S2 ~284 ms/step settle; S3 ≫ S1 | High for felt latency | Medium–high (Vue/DOM) |
| 3 | **One-time presentation capture at gesture start** | ~1.0–1.2 s first step | Improves gesture start | Medium |
| 4 | **Broad BlockNode updates** | 160/pointer, 84 paced w/ 19 passive blocks touched | Unknown until timed per component | Medium |
| 5 | Geometry closure / working lookup | ~3 ms combined | Low | Low |

**Not supported as primary:** further closure-local geometry tuning alone.

**Unresolved:** headless layout/paint/composite split; desktop headed vs headless scaling.

---

## 8. Smallest discriminating follow-up (if 4.1c.2 comparison is inconclusive)

1. Repeat S3 with **headed** Chromium + successful Performance trace (manual or fixed CDP categories).
2. Micro-benchmark: **scoped publish with net-arrow stubbed** (test hook only) to confirm ~43 ms contribution in isolation.
3. Correlate **BlockNode update** timestamps with **paint** markers in one traced pointer move.

---

## 9. Follow-up — OPT-4.1c.1-T (2026-12-01)

Extended attribution: [`d5d0-opt4-1c1-t-browser-trace-attribution.md`](d5d0-opt4-1c1-t-browser-trace-attribution.md)  
Artifact: [`d5d0opt41c1-t-trace-attribution-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41c1-t-trace-attribution-2026-12-01.json)

Headlines:

- **`presentation.capture`** ≈ 850 ms = **re-eval** `labelsFull`/`wiresFull`/`flowNodesFull` (~481/224/144 ms); **clone <1 ms**.
- Paced interval ≈ **233 ms wait-to-rAF** per step (not `nextTick`-bound); long tasks overlap partially (~145 ms median).
- **All 75** BlockNodes receive at least one `onUpdated` during a 5-step gesture wave.

---

## 10. Implications for roadmap

- **OPT-4.1c.2:** Compare frozen checkpoints using **same S1/S2/S3 protocol** — not legacy C2d.3 sync-only loops without scoped path.
- **OPT-4.1c.3 (only if justified):** Prioritize **per-gesture net-arrow reuse** and **post-`triggerRef` render narrowing** before new presentation architecture.
- **No Canvas/WebGL migration** on this evidence alone.

---

## 11. Correctness gates (unchanged production behaviour)

| Gate | Result |
| --- | --- |
| `npm run check` | PASS |
| `npm run selfcheck` | PASS (with new timing hooks; no semantic tests added) |
| `npm run bench:correctness` | PASS |
| `npm run verify:bpsk2-ref` | PASS |

Diagnostic code paths are gated behind `setPreviewAttributionTiming` / bench instrumentation — inactive in normal use.

---

## 12. Files touched (diagnostic)

| Path | Role |
| --- | --- |
| `src/core/previewAttributionTiming.ts` | Phase timings |
| `src/core/blockNodeAttribution.ts` | Per-block update counts |
| `src/bench/opt41c1Attribution.ts` | S1/S2 browser runners |
| `scripts/d5d0opt41c1-performance-attribution.ts` | Orchestration + S3 |
| Hooks in `geometry.ts`, `gestureGeometryContext.ts`, `gestureClosureLocal.ts`, `wireArrowheads.ts`, `scopedPresentationPublish.ts`, `DiagramStage.vue`, `BlockNode.vue` |

**No git commit** in this package (per scope). Uncommitted local state; preserve unrelated working-tree files.

---

## 13. Answer to the core question

**Where does Diagram-Lab spend time during C/75 block-drag preview?**

1. **Steady synchronous preview (~60 ms):** dominated by **`buildNetArrowAnalyses` (~43 ms)**, not geometry.
2. **Felt interactivity (paced/pointer):** **hundreds of ms per step** after sync — **deferred Vue/DOM/SVG work**, not captured in application sync timers.
3. **Gesture start:** **~1 s** first capture of full presentation caches.

Algorithmic wins in OPT-3.2/4.1a/4.1b reduced the wrong costs; **semantic rebuild and rendering still dominate** what users perceive on C/75.