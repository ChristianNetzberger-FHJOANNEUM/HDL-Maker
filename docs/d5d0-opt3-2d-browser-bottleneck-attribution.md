# D5d.0-OPT-3.2-D — Bounded browser checkpoint and bottleneck attribution

**Status:** Diagnostic package (no optimization, no commit authorised).  
**Artifact:** [`diagram-lab/benchmark-results/d5d0opt32d-browser-bottleneck-2026-11-30.json`](../diagram-lab/benchmark-results/d5d0opt32d-browser-bottleneck-2026-11-30.json)  
**Driver:** `diagram-lab/scripts/d5d0opt32d-browser-bottleneck.ts`  
**Autobench:** `?benchmark&opt32d=auto` (`opt32dAutobench.ts`)  
**Follow-up triage:** [OPT-3.2-T](d5d0-opt3-2t-pointer-vs-p4-path-triage.md) — explains the 45 600 `refreshSegment` count (closure + label `liveEnds`, not `refreshAll`).

**Manual observation R10:** Block drag on C/75 (75 blocks, 1125 segments, 1125 ports) feels very sticky — unacceptable for this diagram size.

---

## 1. Existing infrastructure reused

| Asset | Role in OPT-3.2-D |
| --- | --- |
| Benchmark Center + `browserAdapter` / `browserRunner` | P4 `blockDragPreview` loop, sheet-local `beginBenchGesture`, C/50–C/75 recipes |
| OPT-2.2 spot protocol | Warmup 1, n=3, 60 preview steps, instrumentation OFF (primary) |
| C2d editing diagnostics | `refreshAll` / `refreshSegment` peaks, editing instrumentation IDs |
| C2e driver | Bounded **pointer** block drag (40 steps), `rebindAfterProjectCalls`, render-pipeline counters |
| `geometryPlacementInstrumentation` | GDI reuse, working lookup, closure refresh counts (diagnostic pass) |
| `gestureBaseline` + TM sheet-local | Active-sheet `structuredClone` each preview |
| Node compact probe (informational) | 60× gesture TM path, full vs incremental test mode |

**Not run:** Full C2d.3 campaign, full C2e matrix, C2d.1/C2d.2 sweeps.

**Build comparison:** OPT-3.1 geometry from commit `35327f3` vs current working tree (OPT-3.2 incremental) — **separate production builds**, no runtime toggle.

---

## 2. Primary browser checkpoint (instrumentation OFF)

Programmatic synchronous P4 path (60 previews per sample, block index 0).

| Recipe | Build | Median wall (60 steps) | **perStep median (ms)** |
| --- | --- | ---: | ---: |
| C/50 | OPT-3.1 full refresh (`35327f3` geometry) | ~1740 ms | **~29.0** |
| C/50 | OPT-3.2 incremental | ~296 ms | **~4.9** |
| C/75 | OPT-3.1 full refresh | ~6254 ms | **~104.2** |
| C/75 | OPT-3.2 incremental | ~649 ms | **~10.8** |

Correctness: **pass** on all four cells.

**Interpretation:** On the **programmatic** browser path, OPT-3.2 removes the dominant full-sheet geometry refresh cost. C/75 drops by roughly an order of magnitude in per-step wall time vs OPT-3.1-at-`35327f3` on the same protocol.

**Protocol caveat:** This is **not** pointer-paced drag; it does not include rAF pacing or production input coalescing.

**Informational reference:** OPT-2.2 spot (29 Nov) reported C/75 block drag ~286 ms/step (n=3, pre-OPT-3.2 HEAD) — different commit and mix of operations; not directly comparable as a single number.

---

## 3. Instrumented diagnostic (C/75, one 60-step programmatic sample)

| Stage | OPT-3.1 build | OPT-3.2 build | Classification |
| --- | --- | --- | --- |
| `refreshAllCalls` | 60 | 0 | **Confirmed** incremental |
| `refreshSegmentCalls` | 67500 (1125×60) | 900 (15×60) | **Confirmed** |
| Port capture (instrumented) | 900 inspections | 900 | **Confirmed** scoped |
| Topology index builds | 1 | 1 | **Confirmed** |
| Topology reuses | 60 | 60 | **Confirmed** |
| Working lookup builds | 60 | 60 | **Confirmed** |
| `projectPreviewSheetLocalRestores` | (not peaked in this pass) | 0 in c2e snapshot | Sheet-local TM path — **Supported** (see §3.1) |
| `rebindAfterProjectCalls` | 61 / 60 previews | 61 / 60 | **Confirmed** ~1 rebind/preview |
| Render pipeline peaks (sync P4) | all 0 | all 0 | **Not observed** in sync loop (counters gated / no Vue pacing) |

### 3.1 B1 — Active-sheet baseline restoration

**Code fact:** `restoreProjectForSheetLocalPreview` → `structuredClone` of the frozen baseline **entire active sheet** per preview; inactive sheets alias frozen refs.

**Measured in this pass:** Editing counters in the synchronous loop do not attribute clone duration separately.

**Classification:** **Supported, not isolated** — clone cost is real and scales with sheet size (1125 segments); wall-time share on programmatic OPT-3.2 path is secondary after removing full refresh.

### 3.2 B2 — Working lookup

60 full-map rebuilds per 60 previews (75 blocks, 1125 ports, 1125 segments each) — instrumented totals `workingLookupBlocks` 4500 etc. **Confirmed** behaviour.

### 3.3 B3 — Incremental geometry

OPT-3.2 build: closure refresh **15 segments × 60** — **Confirmed effective** on programmatic path.

### 3.4 B4 — Document rebind

`rebindAfterProject()` after **every** `projectSheetAdapter.preview` — sets `doc.value` from live project graph.

**Classification:** **Confirmed** invocation count; **Unresolved** isolated wall-time fraction in programmatic loop.

### 3.5 B5 — Vue / Vue Flow (pointer sample only)

See §6 — `computedFlowNodesEval` 41, `computedWiresEval` 40, `computedLabelsEval` 40, `blockNodeUpdateCalls` **3075** over 40 pointer steps (~77/block update invocations per step class).

**Classification:** **Supported** reactive/render work on pointer path; **Not observed** on sync P4 diagnostic counters (0 peaks).

### 3.6 B6 — DOM / SVG / long tasks

Long-task observer: **0** in reported passes. No paint/layout attribution in this diagnostic.

**Classification:** **Unresolved** for paint; do not equate component counters with paint cost.

---

## 4. Object identity investigation (C/75, 5 previews)

After each sheet-local preview, compare JS references to previous preview:

| | blocksRefEqual | portsRefEqual | segmentsRefEqual |
| --- | ---: | ---: | ---: |
| Each of 4 transitions | **0** / 75 | **0** / 1125 | **0** / 1125 |

Moved block (index 0): **new reference every preview** (`movedBlockRefEqual: false`).

**Classification:** **Confirmed** — active sheet objects are entirely new identities each preview. This forces downstream consumers that key on reference change (e.g. `doc.value` rebind → Vue computeds) to treat the sheet as fully new even when only one block moves.

**Causal chain:** **Supported, not fully traced to DOM** — identity reset → rebind → (pointer path) material `blockNodeUpdateCalls` / wire label recomputation.

---

## 5. Pointer interaction diagnostic (C/75, n=1, 40 steps)

Headless Playwright drag, OPT-3.2 incremental **production build**, instrumentation ON.

| Metric | Value |
| --- | ---: |
| Wall clock | ~56.6 s |
| **perStep (wall)** | **~1416 ms** |
| `gesturePreviewCalls` | 39 (≈1 per pointer step) |
| `rebindAfterProjectCalls` | 40 |
| `refreshSegmentCalls` | **45600** (~1140/preview) |
| `blockNodeUpdateCalls` | 3075 |

**Critical divergence:** Programmatic P4 on the same build shows **~10.8 ms/step** and **900** refreshSegment calls over 60 steps (15 closure). Pointer sample shows **~1140 refreshSegment calls per preview** — consistent with **near full-sheet refresh per pointer preview**, not 15.

**Classification:** **Resolved in OPT-3.2-T** — pointer path uses incremental placement (15 closure) plus **1125 × `segmentWithLiveEnds` per rebind** from wire-name `labels` computed (`benchgen` creates one label per segment). See [OPT-3.2-T §4](d5d0-opt3-2t-pointer-vs-p4-path-triage.md). **Not** `refreshAll`; `refreshAllCalls` remained 0.

**Sticky-drag narrative:** **Supported** — pointer-paced wall time is orders of magnitude worse than sync P4 on the same build; R10 is **not** explained by programmatic benchmark alone.

**Do not claim** FPS or input latency from aggregate wall clock alone.

---

## 6. Evidence classification summary

| Hypothesis / bottleneck | Verdict |
| --- | --- |
| Full-sheet geometry refresh dominated OPT-3.1 programmatic browser path | **Confirmed** |
| OPT-3.2 removes that cost on programmatic browser path | **Confirmed** |
| Sheet-local clone replaces all active-sheet identities each preview | **Confirmed** |
| Rebind runs every preview | **Confirmed** |
| Reactive/vue-flow work on pointer path | **Supported** (counters); **Not isolated** (ms) |
| Baseline clone dominates after OPT-3.2 (programmatic) | **Hypothesis** — smaller than former refresh; not timed |
| Pointer stickiness = same cost class as sync P4 | **Not observed** — pointer >> P4 |
| Render pipeline / paint primary on sync P4 | **Not observed** (counters 0) |

---

## 7. OPT-3.2 technical review (correctness, separate from perf)

| Item | Status |
| --- | --- |
| Outside-closure differential vs full refresh | Documented in OPT-3.2 report — closure **Confirmed** match; unrelated normalisation **Known limitation** |
| Test-only full refresh mode | `setBlockPlacementRefreshModeForTests` — **Confirmed**, not in production |
| Junction closure | Implemented BFS on junction peers — **Confirmed** in code; no junction on C/75 stub recipe |
| Full-refresh idempotence side effects | **Confirmed** on bench C/25 probe (outside-closure diffs) |

---

## 8. Recommended optimization sequence

| Finding | Recommendation |
| --- | --- |
| Programmatic browser path already ~11 ms/step on C/75 with OPT-3.2 | **Do not** spend more geometry-only work before understanding pointer/rebind path |
| Pointer path ~1.4 s/step + high `blockNodeUpdateCalls` | Investigate **OPT-4** (rebind / reactivity) and **preview architecture** (stable identities, affected-closure restore) **before** OPT-3.3/3.4 |
| Identity reset each preview | Treat **Option B** (shared preview/reactivity architecture) as **higher priority** than incremental resize/port geometry alone |
| OPT-3.3 / OPT-3.4 | **Defer** until pointer-path refresh attribution is reconciled and OPT-4 direction is reviewed |

**Architecture hypotheses (not authorised):**

- Preserve unaffected object references across topology-invariant previews.
- Restore only affected dependency closure instead of full active-sheet clone.
- Avoid global `doc.value` replacement when sheet content is partially unchanged.

Preserve: baseline-relative semantics, G3/M8, GDI rules, composite-command compatibility (see strategic vision §3.12).

---

## 9. Measurement limitations

- n=3 programmatic samples; p95 not robust.
- Headless Chrome ≠ user GPU / main-thread load.
- Sync P4 ≠ pointer drag.
- Render counters inactive or zero in sync loop; pointer sample n=1.
- Cannot infer paint by subtracting Node from browser timings.
- OPT-3.1 browser build temporarily swapped `geometry.ts` + `selfcheck.ts` from `35327f3`; bench bundle includes `opt32dAutobench` in both builds.
- Git dirty at capture (`2f23f73` + uncommitted OPT-3.2 code).

---

## 10. Working tree inventory (diagnostic delivery)

| Path | Role |
| --- | --- |
| `diagram-lab/src/core/geometry.ts` | OPT-3.2 incremental (uncommitted) |
| `diagram-lab/src/core/geometryDependencyIndex.ts` | GDI + closure |
| `diagram-lab/src/core/opt32Selfcheck.ts` | Differential tests |
| `diagram-lab/src/bench/opt32dAutobench.ts` | Browser autobench |
| `diagram-lab/scripts/d5d0opt32d-browser-bottleneck.ts` | Driver |
| `diagram-lab/src/bench/browserAdapter.ts` | Geometry placement reset in diagnostic loop |
| `diagram-lab/src/view/benchmark/BenchmarkCenterView.vue` | `opt32d=auto` hook |

**Committed:** OPT-3.1 `35327f3`, docs `2f23f73`. **Not committed:** OPT-3.2 implementation, this diagnostic doc, benchmark JSON.

---

## 11. Unresolved questions

1. ~~Why does the pointer diagnostic report **~1140 `refreshSegmentCalls` per preview**…~~ **Answered in OPT-3.2-T:** 15 (`geom:closure`) + 1125 (`geom:liveEnds` via `labelPlacement` on C/75 stubs).
2. What fraction of pointer wall time is baseline clone vs rebind vs Vue Flow vs geometry?
3. Does interactive (non-headless) behave like pointer or P4?
4. Would stable identities + targeted updates bring pointer path toward the **~11 ms/step** programmatic class?

**Await explicit review** before further optimization implementation.