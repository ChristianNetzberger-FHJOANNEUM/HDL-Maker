# D5d.0-OPT-4.1c.1-T — Browser trace and presentation capture attribution

**Date:** 1 Dec 2026  
**Baseline:** OPT-4.1b @ `0f35646` (dirty working tree — diagnostic hooks only)  
**Parent:** [`d5d0-opt4-1c1-performance-attribution.md`](d5d0-opt4-1c1-performance-attribution.md)  
**Artifact:** [`d5d0opt41c1-t-trace-attribution-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41c1-t-trace-attribution-2026-12-01.json)  
**Reproduce:** `npm run bench:opt41c1-t-trace`

---

## 1. Objective

Bounded follow-up to OPT-4.1c.1:

1. Recover or substitute a **browser trace** for C/75 scoped pointer previews.
2. Decompose **`presentation.capture`** (~1 s).
3. Decompose the **~284 ms post-preview interval** (S2 paced).
4. Clarify **BlockNode** update breadth (84 updates in 4.1c.1 S2).

No production optimizations.

---

## 2. CDP trace recovery

| Attempt | Result |
| --- | --- |
| **4.1c.1 original** | `Tracing.start` without `traceConfig` → `Invalid parameters` |
| **4.1c.1-T headless** `traceConfig.includedCategories` | Start OK, **`Tracing.end` → no stream** |
| **4.1c.1-T headed** `traceConfig` | Same: **no stream** |
| **Playwright `context.tracing`** | **OK** — [`d5d0opt41c1-t-trace-playwright-2026-12-01.zip`](../diagram-lab/benchmark-results/d5d0opt41c1-t-trace-playwright-2026-12-01.zip) |

**Blocker:** Raw Chromium CDP timeline export remains **unreliable** in this Playwright automation environment. **CPU profile** via CDP (`Profiler.start/stop`) **succeeded** — [`d5d0opt41c1-t-cpu-profile-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41c1-t-cpu-profile-2026-12-01.json).

### Manual DevTools procedure (recommended for layout/paint split)

1. Production build: `npm run build && npx vite preview --port 4176`.
2. Open **Chrome** (not automation): `http://127.0.0.1:4176/?benchmark&c2e=driver`.
3. Console: `__C2E_DRIVER__.prepareRecipe({topology:'C',blocks:75,seed:1,geometry:'simple',wiring:'stubs'})`.
4. Performance panel → **Record** → drag block 0 for **3–5** pointer steps → Stop.
5. Export trace; correlate with `User timing` marks if `setUserTiming(true)` is enabled.

Scoped path check: `document.body.dataset.scopedPresentation === '1'` during drag.

---

## 3. Presentation capture decomposition (first preview of gesture)

Single `opt41c1TCaptureBreakdown()` on cold gesture (instrumented):

| Sub-phase | Time (ms) | Share of capture |
| --- | ---: | ---: |
| `evalLabels` (`labelsFull`) | **481** | **57%** |
| `evalWires` (`wiresFull`) | **224** | **26%** |
| `evalFlowNodes` (`flowNodesFull`) | **144** | **17%** |
| `clone` (shallow cache copy) | **0.6** | **<0.1%** |
| **Inclusive `presentation.capture`** | **849** | 100% |

**Finding:** Capture cost is almost entirely **full computed re-materialisation**, not cloning. **`buildNetArrowAnalyses` runs inside wire evaluation** (~91 ms across two calls on this path — includes wires computed during capture).

### Architectural implication (investigation only)

Immediately before gesture start, the editor **already holds** valid `flowNodesFull` / `wiresFull` / `labelsFull` results from the last full publication (idle sheet). **Re-running** all three computeds duplicates work that may still be cached in Vue's computed layer until invalidated. **Shallow adoption** of existing arrays (with lifecycle rules) could avoid ~850 ms init — subject to transaction/scoped lifecycle proof in 4.1c.3-B.

**Not implemented** in this package.

---

## 4. Deferred processing (settle detail, steps 2–5 steady state)

Five-step paced loop with **per-step split** after synchronous preview:

| Interval | Median ms/step | Interpretation |
| --- | ---: | --- |
| Sync preview (inclusive) | **61.6** | Aligns with 4.1c.1 S1 (~59 ms) |
| **`waitToRafMs`** (post-sync until rAF fires) | **233.5** | **~79%** of paced step wall |
| `rafToNextTickMs` | **~0** | Vue `nextTick` after rAF is immediate in this harness |
| **Settle total** (waitToRaf + rAF→tick) | **233.5** | ≈ former “284 ms” bucket (difference: step 1 init, 10 vs 5 steps) |
| Long tasks during settle window | **144.5** (median; 0–307 ms) | **Partial** overlap with frame wait — not additive wall time |
| Accounting remainder (wall − sync − settle) | **~0** | Populations are **consistent** for this 5-step run |

**Finding:** The paced interval is dominated by **time until the next animation frame**, not by an extra `nextTick` burst. That interval **includes browser scheduling, queued main-thread work, and likely paint/composite** — but CDP timeline did not confirm paint separately.

**Do not** equate 233 ms with pure rendering CPU; it is **frame pacing wall time** in headless Chromium with one rAF wait per preview.

### Relation to 4.1c.1 “~123 ms remainder”

For S2 **10 steps**, `wall (470) − sync (63×10) − settle (284×10)` mixes **step-1 capture/preview init** into the same averages. The 4.1c.1-T split shows **no mysterious third bucket** when step 1 is excluded and wall is measured per step (remainder ≈ 0).

---

## 5. BlockNode updates (settle detail, 5 preview steps)

| Metric | Value |
| --- | ---: |
| Total `onUpdated` | **79** |
| Distinct blocks | **75** (all blocks in diagram) |
| Moved block `blk_0` | **5** (one per step) |
| Each other block | **1** each (single wave during gesture) |
| Updates **during settle** (per step) | **1** (nearly all churn in **sync** phase) |

**Finding:** `triggerRef` on scoped buckets still correlates with **global BlockNode invalidation** — at gesture start/wave, **every block component updates at least once**, not only the moved block. Steady steps only add **moved-block** updates during sync; settle adds ~1 BlockNode tick per step (likely timer/frame coupling).

This does **not** prove 75× DOM mutation cost — `onUpdated` is component hook, not paint meter.

---

## 6. Consolidated attribution table

| Phase | Method | Median / typical | Classification |
| --- | --- | ---: | --- |
| Gesture init capture (eval full presentation) | 4.1c.1-T capture | **~850 ms** | **Confirmed dominant** (init) |
| Steady sync preview | 4.1c.1 S1 / 4.1c.1-T settle | **~60 ms** | — |
| └ net arrow (in scoped path) | 4.1c.1 timing | **~43 ms** | **Confirmed significant** |
| └ geometry / closure / lookup | 4.1c.1 | **~4 ms** | Minor |
| Post-sync frame wait | 4.1c.1-T settle | **~233 ms** | **Confirmed significant** (wall) |
| Browser layout/paint (exclusive) | CDP | **Unresolved** | Use manual trace or Playwright trace viewer |
| Pointer hold background | 4.1c.1 S3 | **0** extra | No action |

---

## 7. Bottleneck classification update

| ID | Bottleneck | 4.1c.1-T update |
| --- | --- | --- |
| **A** | Per-preview net arrow | Unchanged — top sync cost |
| **B** | Presentation capture | **Decomposed** — eval not clone; labels largest |
| **C** | Deferred / frame interval | **Decomposed** — mostly **rAF wait**, not nextTick |
| **D** | BlockNode breadth | **Confirmed** — all 75 blocks touched once per gesture wave |
| **E** | CDP raw timeline | **Blocked** in automation; Playwright zip + manual Chrome |

---

## 8. Handoff recommendations

### OPT-4.1c.2

Compare `202919c` vs `0f35646` using **same** `opt41c1S1` / `opt41c1TSettleDetail` / capture breakdown — not legacy rebind preview loops.

### OPT-4.1c.3-A — Semantic net-arrow reuse

Unchanged priority. Steady sync saving ~43 ms/step; paced saving depends on whether net-arrow work also runs on deferred path (partially — wiresFull during capture).

### OPT-4.1c.3-B — Presentation capture

**Highest leverage on gesture start:** avoid full **re-eval** of `labelsFull` / `wiresFull` / `flowNodesFull` when idle presentation is still valid; cloning is **not** the problem (0.6 ms).

### OPT-4.1c.3-C — Deferred / rendering

Target **frame-level work** after sync (233 ms wait), not further geometry. Requires **manual Performance trace** or analysis of Playwright trace zip to separate layout vs paint vs JS.

---

## 9. Scope

Diagnostic only. **No commit.** Prior 4.1c.1 JSON preserved. CPU profile and Playwright trace are **large** — inspect locally, not committed beyond generated artifacts in `benchmark-results/`.

---

## 10. Theoretical pacing model (recap)

If net arrow (−43 ms) and frame wait (−233 ms) were both fully removed from a ~294 ms/step paced step (63+233), steady paced step could approach **~60 ms** — still above 16.7 ms/frame at 60 Hz, but **~5×** better than today’s ~296 ms/step steady (excluding init). **Not a promise** — additive model; paint may not shrink 1:1 with rAF wait.