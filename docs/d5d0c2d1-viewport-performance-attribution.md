# D5d.0-C2d.1 — Viewport performance attribution (Pan / Zoom)

**Formal acceptance:** 2026-11-29 — C2d.1 fachlich abgenommen; checkpoint commit `D5d.0-C2d.1 viewport attribution accepted` (hash reported separately).  
**Package:** investigation and instrumentation only (no optimisations).  
**Report id:** `d5d0c2d1-viewport-v1` · **Timing attribution id:** `viewport-timing-v1`  
**Execution path id (from code):** `viewport-exec-flowbridge-v2` (see §4 — the frozen `2026-11-29` JSON predates this field in the payload).  
**Machine JSON:** `diagram-lab/benchmark-results/d5d0c2d1-viewport-2026-11-29.json` (immutable artifact).  
**C2c checkpoint (parent):** `52fd7b791aa3d1294517069aead1b898ca4d61ef` — `D5d.0-C2c benchmark center accepted` (not pushed).

---

## 1. Measurement protocol

| Parameter | Value |
| --- | --- |
| Topology / complexity / wiring / seed | C · simple · stubs · 1 |
| Block sizes | 10, 25, 50, 75, 100 |
| Viewport modes | `fit` · `zoom1` (zoom 1.0 after fit) |
| Warm-up | 2 (discarded) |
| **Measured samples** | **5** per operation |
| Pan steps / sample | **40** |
| Zoom steps / sample | **20** |
| Build | **production** |
| Runner | `?benchmark&c2d1=auto` (Playwright headless Chromium) |
| Primary pass | instrumentation off |
| Diagnostic pass | instrumentation on (`refreshAll` / `refreshSegment` counters) |
| Stats aggregation | `duration-linear-v2` (median, linear p95) |

### Environment (frozen JSON)

| Field | Value |
| --- | --- |
| OS | Windows 10 |
| Playwright viewport | 1440 × 900 |
| Diagram canvas (CSS) | 1160 × 692 |
| `devicePixelRatio` | 1 |

With **n = 5**, p95 and max are **indicative tail hints**, not robust production SLO estimates.

---

## 2. Measurement generations and comparability

| Generation | Execution path | Attribution id | Use |
| --- | --- | --- | --- |
| C2c dev / early browser matrix | `setViewport` → **stage ref only** (no FlowBridge) | none / legacy center | **Exploratory — not comparable** |
| **C2d.1 (this run)** | stage ref **+** `FlowBridge.setViewport` | `viewport-timing-v1` | **Reference for viewport-only cost** |
| C2d.2 (future) | Same as C2d.1 + DevTools trace | TBD | Render-pipeline attribution |
| C2e (future) | Pointer gestures | TBD | Real interaction parity |

**Do not** interpret a lower or higher pan/zoom number after the path fix as product performance improvement or regression — the **measurement definition changed**. Historical JSON files are preserved unchanged; classify pre-v2 pan/zoom rows as **incompatible** with `viewport-timing-v1`.

**Corrected path (`viewport-exec-flowbridge-v2`):** matches `moveViewPan` — update stage `viewport` and call Vue Flow via FlowBridge.

---

## 3. Execution path and timing boundaries

Per benchmark step:

1. **Sync `setViewport`** — measured as `syncSetViewportMs` (JavaScript through stage + FlowBridge call; not a full Vue flush or paint).
2. **Intentional pacing** — `await requestAnimationFrame()` once per step (part of the benchmark contract).
3. **Elapsed until rAF callback** — measured as `rafWaitMs` (wall clock from rAF schedule to callback). This interval **may include** main-thread work (Vue updates, layout, paint, compositing, other tasks, or idle waiting for the next display frame opportunity). It is **not** synonymous with “rendering time”.
4. **Not measured in v1:** isolated layout/paint/composite duration; Long Task breakdown; display FPS.

### Interpreting the ~16.67 ms/step floor (C/10–C/50 pan, zoom at C/10)

- **Effective step rate** = 1000 / (median ms per step). At ~16.65 ms/step → **~60 steps/s**. This is the reciprocal of benchmark wall time, **not** measured display FPS.
- At ~60 Hz displays, **one rAF wait per step** can yield ~16.67 ms **even when sync work is only a few milliseconds**. The floor is consistent with **frame pacing**, not with “16.67 ms of computation per step”.
- **Do not** equate “95–99 % of time in rAF wait” with “95–99 % rendering”. At C/10, most of the rAF interval may be **waiting**; at C/75, longer intervals (~28 ms median frame delta in diagnostics) suggest **missed frame opportunities** and/or heavier per-frame work — **hypothesis until traced (C2d.2)**.

---

## 4. Correctness invariants (diagnostic pass)

**40 / 40** pan and zoom operations: **correctness pass**.

| Invariant | Result |
| --- | --- |
| `refreshAll()` (max per sample) | **0** |
| `refreshSegment()` | **0** |
| Document hash / block positions / history depth | **unchanged** |

Geometry refresh is **ruled out** as the direct cause of viewport benchmark cost on this path.

---

## 5. Primary results — viewport `fit` (wall time, production primary pass)

All times in **milliseconds**. **Steps:** pan 40, zoom 20. **Samples:** 5 measured (after warm-up 2).

### Pan

| Blocks | Segments | Ports | Median | p95 | Max | ms/step | Eff. step rate (/s) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 75 | 150 | 666.1 | 667.6 | 667.8 | 16.65 | 60.1 |
| 25 | 375 | 375 | 666.1 | 667.8 | 667.8 | 16.65 | 60.1 |
| 50 | 375 | 750 | 666.7 | 667.5 | 667.6 | 16.67 | 60.0 |
| **75** | **1125** | **1125** | **1160.9** | **1214.6** | **1224.6** | **29.02** | **34.5** |
| 100 | 550 | 1500 | 818.5 | 862.4 | 866.6 | 20.46 | 48.9 |

### Zoom

| Blocks | Segments | Ports | Median | p95 | Max | ms/step | Eff. step rate (/s) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 75 | 150 | 333.1 | 334.0 | 334.1 | 16.66 | 60.0 |
| 25 | 375 | 375 | 404.6 | 428.6 | 430.4 | 20.23 | 49.4 |
| 50 | 375 | 750 | 600.2 | 609.6 | 611.1 | 30.01 | 33.3 |
| **75** | **1125** | **1125** | **1478.2** | **1485.7** | **1486.9** | **73.91** | **13.5** |
| 100 | 550 | 1500 | 1121.5 | 1289.3 | 1319.7 | 56.08 | 17.8 |

**C/75 zoom ms/step ÷ C/75 pan ms/step ≈ 2.55** (73.91 / 29.02) — leads C2d.2 zoom vs pan comparison (H5).

Diagnostic sync vs rAF (median of **per-sample totals**, same JSON rows — illustrative split, not mutually exclusive with other main-thread work inside rAF gap):

| Recipe | Op | Sync total med. (ms) | rAF wait total med. (ms) | Frame interval med. (ms) |
| --- | --- | ---: | ---: | ---: |
| C/10 fit | pan | 5.8 | 660.5 | 16.6 |
| C/75 fit | pan | 8.2 | 1152.5 | 28.2 |
| C/75 fit | zoom | 4.4 | 1473.5 | 68.9 |
| C/100 fit | zoom | 4.7 | 1116.8 | 55.6 |

Sync viewport work stays **&lt; 10 ms** per full sample even at C/75; the scaling signal is in **longer rAF-interval statistics**, not in geometry hooks.

### Viewport `zoom1` (median wall ms / ms per step — primary)

| Blocks | Segments | Pan med. | Pan ms/step | Zoom med. | Zoom ms/step |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 75 | 666.2 | 16.65 | 332.8 | 16.64 |
| 75 | 1125 | **941.5** | **23.54** | **1212.2** | **60.61** |
| 100 | 550 | 666.7 | 16.67 | 715.3 | 35.76 |

(Full zoom1 grid: see JSON `viewportMode: "zoom1"`.)

---

## 6. C/75 vs C/100 (density)

| Blocks | Segments | Ports |
| ---: | ---: | ---: |
| 75 | 1125 | 1125 |
| 100 | 550 | 1500 |

Peak cost aligns with **C/75 segment density**, not monotonic block count. **We do not claim** segment count alone is the sole driver (C/25 vs C/50 share 375 segments but zoom differs; paint area and zoom level matter).

---

## 7. Instrumentation and session pairing

Diagnostic counters (`refreshAll` / `refreshSegment`) add negligible cost when **comparing pan at C/10** (primary 666.1 ms vs diagnostic 666.5 ms, **+0.1 %**).

Primary and diagnostic matrices are **separate full sessions** (not interleaved A/B per sample). For larger recipes, session-order effects dominate apparent deltas:

| Op | C/100 fit pan | Primary | Diagnostic | Apparent Δ |
| --- | --- | ---: | ---: | ---: |
| pan | | 818.5 | 677.3 | −17 % |

**Do not** attribute such gaps to instrumentation alone; treat as **run variability** (GC, thermal, headless scheduling) unless reproduced with paired micro-benchmarks. Zoom fit shows similar **session-level** spread (e.g. C/75 primary 1478 ms vs diagnostic 1217 ms).

---

## 8. Confirmed vs unresolved

### Confirmed

- Zero geometry refresh on viewport-only ops; document/history stable.
- Corrected FlowBridge measurement path for comparability going forward.
- Sync `setViewport` cost small vs total; C/75 peak reproduced under production automation.

### Unresolved (C2d.2 hypotheses — not proven)

| Id | Hypothesis |
| --- | --- |
| H1 | Unnecessary Vue component updates on viewport change |
| H2 | SVG path / label recomputation without geometry refresh |
| H3 | Vue Flow node/port sync cost |
| H4 | Layout / paint / composite cost |
| H5 | Pan (translate) vs zoom (scale) pipeline difference |
| H6 | GC / allocation spikes |

---

## 9. Manual DevTools procedure (C2d.2 prep — documentation only)

**Goal:** trace-based evidence for H1–H6; separate **trace facts** from **interpretation**.

### Setup

1. `cd diagram-lab` → `npm run build` → `npm run preview` (or dev with production bundle).
2. Open `http://127.0.0.1:4174/?benchmark` (adjust port).
3. DevTools → **Performance**. Enable **Screenshots** optional; **Web Vitals** off.
4. **Gear:** enable **Advanced paint instrumentation** if available; note **CPU throttling: none** unless deliberately testing.
5. Fix window: **1440×900**, OS scaling 100 %, **DPR 1** if possible (match automation).
6. Benchmark Center **Custom:** topology **C**, simple, stubs, seed **1**, warmup **2**, samples **5**, viewport **fit**, ops **pan** only (then repeat **zoom** only).

### Recipes to compare

Run **three isolated recordings** (do not combine in one trace):

| Recording | Size | Op | Steps (fixed by bench) |
| --- | --- | --- | --- |
| A | C/50 | pan | 40/step loop |
| B | C/75 | pan | 40 |
| C | C/100 | pan | 40 |
| D | C/50 | zoom | 20 |
| E | C/75 | zoom | 20 |
| F | C/100 | zoom | 20 |

Start recording → **Run** in Benchmark Center → stop when progress completes (or after pan/zoom op only if you cancel early — prefer full single-op recipe).

### What to mark in the trace (Main thread)

| Signal | DevTools label / pattern | Trace fact vs hypothesis |
| --- | --- | --- |
| Scripting | Yellow **Scripting** blocks | Fact: time in JS |
| Vue / app | Frames under `*.vue` / diagram-lab chunks | Hypothesis until mapped to call stack |
| Style/layout | **Recalculate Style**, **Layout** | Fact if event present |
| Paint | **Paint**, **Paint Image** | Fact |
| Composite | **Composite Layers** | Fact |
| Long tasks | Red triangles &gt; 50 ms | Fact |
| Frame gap | **Frame** / **THPT** vs 16.7 ms budget | Fact (interval), not FPS claim |

### rAF comparison discipline

- Benchmark **rafWaitMs** = time until rAF **callback** after each `setViewport`.
- Trace **frame duration** ≈ display pipeline, not identical to rAF wait.
- Record both; **do not** subtract sync timing from rAF and label the remainder “paint”.

### Export

Save `.json` trace + note recipe, build git hash, canvas CSS size from Results export. Attach to C2d.2 report; no code changes required in this step.

---

## 10. Regression verification

After C2d.1 review doc/code touch: `npm run check`, `selfcheck`, `bench:correctness`, `verify:bpsk2-ref` — expected **pass**.

C2c UI layout **unchanged**; only measurement-path sync + `c2d1=auto` autostart.

---

## 11. Files (C2d.1 — pending commit approval)

| Area | Files |
| --- | --- |
| Attribution | `browserAdapter.ts`, `browserRunner.ts`, `viewportBench.ts`, `c2d1Autobench.ts`, `profiles.ts`, `definitions.ts` |
| Stage | `DiagramStage.vue` |
| Session | `session.ts` |
| Center | `BenchmarkCenterView.vue` |
| Driver | `scripts/d5d0c2d1-viewport-attribution.ts`, `package.json` |
| Artifacts | `benchmark-results/d5d0c2d1-viewport-2026-11-29.json` (frozen) |

---

## 12. Recommended C2d.2 entry

1. Execute DevTools procedure for C/50, C/75, C/100 × pan + zoom.
2. Correlate trace layout/paint with diagnostic `frameIntervalMedianMs`.
3. Test H1/H2 via Vue devtools or selective counters (design in C2d.2 work order — **not in this package**).