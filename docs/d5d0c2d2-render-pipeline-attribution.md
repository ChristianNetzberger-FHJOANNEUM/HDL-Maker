# D5d.0-C2d.2 — Reactive and rendering pipeline attribution

**Status:** **ACCEPTED** (29 Nov 2026) — git checkpoint message `D5d.0-C2d.2 render pipeline attribution accepted` (full hash in closeout / `git log -1`).  
**Evidence:** headless JSON + **manual DevTools traces T1–T4** (user-side analysis; raw profiles **not** stored in repo).  
**Report id:** `d5d0c2d2-render-pipeline-v1` · **Render counters:** `render-pipeline-counters-v1`  
**Parent timings:** `viewport-timing-v1` · **Execution path:** `viewport-exec-flowbridge-v2`  
**JSON:** `diagram-lab/benchmark-results/d5d0c2d2-render-pipeline-2026-11-29.json`  
**C2d.1 checkpoint:** `229492791aa3d1294517069aead1b898ca4d61ef`

---

## 1. Objective

C2d.1 ruled out **geometry refresh** during viewport-only benchmarks. C2d.2 attributes **reactive / component / browser scheduling** costs for Pan and Zoom on topology C (stubs, seed 1), production build, five measured samples.

This package does **not** implement optimisations or generator changes.

---

## 2. Execution-path inventory (confirmed code path)

| Stage | Pan / Zoom bench behaviour | Expected on pure viewport change |
| --- | --- | --- |
| `benchContext.setViewport` | Updates `viewport` ref + `FlowBridge.setViewport` | Yes |
| `worldStyle` computed | Depends on `viewport` → **re-evaluates** | Yes (CSS transform on world SVG) |
| `wires` / `labels` / `flowNodes` computeds | Depend on **document**, not viewport | No full recompute expected |
| `BlockNode` | Receives `:zoom="viewport.zoom"` | **Pan:** zoom constant → no prop change. **Zoom:** zoom changes → updates expected |
| Vue Flow | `setViewport` + internal viewport watch → `publish` emit | Yes |
| `refreshAll` / `refreshSegment` | Instrumented | **0** (C2d.1 + C2d.2 diagnostic) |

**Hypothesis (pre-C2d.2):** Pan cost is dominated by **world-layer transform + Vue Flow + browser frame pipeline**, not per-wire geometry recompute.  
**Hypothesis (H5):** Zoom adds **per-block Vue updates** via `zoom` prop.

---

## 3. Measurement protocol

Identical matrix to C2d.1: sizes 10–100, viewport `fit` and `zoom1`, warmup 2, samples 5, pan 40 / zoom 20 steps, Playwright 1440×900, canvas ~1160×692, DPR 1.

| Pass | Instrumentation |
| --- | --- |
| Primary | Off (wall times only) |
| Diagnostic | On — geometry hooks + **render-pipeline counters** + Long Task observer (best-effort) |

Counters (diagnostic only): stage/FlowBridge viewport calls, selected computed evals, `BlockNode` `onUpdated`, long-task count/duration (peak per operation sample).

**Not measured:** automated layout/paint/composite split (DevTools trace gap — see §8).

---

## 4. Primary wall times — `fit` (median / p95 / max, n=5)

### Pan

| Blocks | Segs | Ports | Median | p95 | Max | ms/step |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 25 | 375 | 375 | 666.7 | 667.3 | 667.4 | 16.67 |
| 50 | 375 | 750 | 666.6 | 666.9 | 667.0 | 16.67 |
| **75** | **1125** | **1125** | **1072.8** | **1131.9** | **1141.6** | **26.82** |
| 100 | 550 | 1500 | 671.0 | 750.6 | 767.9 | 16.78 |

**C/25 vs C/50 (equal 375 segments):** median pan **indistinguishable** (~666.7 ms) — supports **weak block/port scaling on pan** under this protocol (**supported, not isolated** — other recipe properties differ).

**C/75 vs C/100:** C/75 **slower** despite fewer blocks — aligns with **segment-density peak** from C2d.1 (**supported, not isolated**).

### Zoom

| Blocks | Segs | Median | p95 | Max | ms/step |
| ---: | ---: | ---: | ---: | ---: | ---: |
| **75** | 1125 | 1213.5 | 1241.3 | 1242.2 | 60.68 |
| 100 | 550 | 929.3 | 1006.8 | 1021.7 | 46.46 |

Zoom C/75 vs C/100: C/75 slower — same density narrative as pan.

---

## 5. Diagnostic counters (peak per operation, diagnostic pass, `fit`)

Pan 40 steps → expect ~41 stage sets (40 + baseline reset). Zoom 20 steps → ~21 sets.

| Recipe | Op | worldStyle eval | wires eval | flowNodes eval | labels eval | block onUpdated | stage set | flow set | publish |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C/25 | pan | 80 | **0** | **0** | **0** | **0** | 41 | 41 | 40 |
| C/50 | pan | 80 | **0** | **0** | **0** | **0** | 41 | 41 | 40 |
| C/75 | pan | 80 | **0** | **0** | **0** | **0** | 41 | 41 | 40 |
| C/100 | pan | 80 | **0** | **0** | **0** | **0** | 41 | 41 | 40 |
| C/75 | zoom | 40 | **0** | **0** | **0** | **1500** | 21 | 21 | 20 |
| C/100 | zoom | 40 | **0** | **0** | **0** | **2000** | 21 | 21 | 20 |

Interpretation:

- **C/75 zoom:** 1500 ≈ **75 blocks × 20 steps** — **Confirmed:** zoom changes drive **BlockNode** updates (H1/H5 for zoom).
- **Pan:** **0** block `onUpdated` with non-zero `worldStyle` eval — **Confirmed:** pan does **not** propagate zoom prop changes; cost is **not** block-component churn at this layer.
- **Wire/label/flowNodes computeds:** **0** re-evaluations during sampled loops — **Not observed** for **instrumented** `wires` / `labels` / `flowNodes` computeds. This does **not** disprove SVG path DOM work, layout, paint, or uninstrumented Vue internals (H2).

Long-task peaks reported ~200 counts with identical durations across recipes — likely **observer buffering / headless artefact**. Classify long-task numbers as **unresolved / unreliable** until manual trace validates.

---

## 6. Hypothesis verdict summary

| Id | Hypothesis | Evidence | Verdict |
| --- | --- | --- | --- |
| H1 | Unnecessary Vue component updates on viewport change | Pan: 0 BlockNode updates; Zoom: blocks×steps | **Pan: not observed. Zoom: confirmed (zoom prop).** |
| H2 | SVG path / label position work | Instrumented computeds 0 | **Not observed** in scoped counters only. **SVG DOM/paint unresolved.** |
| H3 | Vue Flow internal work | flowSet ≈ steps; publish ≈ steps | **Supported** (calls track steps); cost not isolated |
| H4 | Browser layout/paint | No automated trace | **Unresolved** |
| H5 | Pan vs zoom cost structure | Pan no block updates; zoom block×steps | **Confirmed** structural difference |
| H6 | GC / allocations | Long tasks unreliable in headless | **Unresolved** |

---

## 7. Correctness (diagnostic pass)

Same invariants as C2d.1: **40/40** pan/zoom correctness pass, **0** geometry refresh, document/hash/history stable.

---

## 8. BlockNode `zoom` dependency (source audit — no code changes)

### Origin and propagation

| Step | Location | Mechanism |
| --- | --- | --- |
| 1 | `DiagramStage.vue` | `viewport` ref `{ x, y, zoom }` |
| 2 | Vue Flow slot `#node-block` | `:zoom="viewport.zoom"` passed to **every** `BlockNode` (translation uses world transform, not per-block props) |
| 3 | `BlockNode.vue` | `props.zoom` drives zoom-dependent **screen-constant** UI sizing |

### Template / computed consumers of `zoom` (genuinely zoom-dependent today)

| Feature | Mechanism | Requires per-block zoom prop? |
| --- | --- | --- |
| Resize handles | `handlePx = 12 / zoom` → handle width/height in px | Yes — keeps handle ~12 CSS px on screen |
| Port marks (symbol blocks) | `markPx = 3.5 / zoom` → `--port-mark`, `SymbolFace` `mark-radius` | Yes — constant mark size on screen |
| Port hit targets (plain blocks) | `hitPx` derived from `handlePx` | Yes |
| Symbol pin hit radius | `Math.max(handlePx, 8)` on `SymbolFace` | Yes |
| Block position / wire geometry | World transform via `worldStyle` | **No** — not via `BlockNode.zoom` |

**Pan bench:** `zoom` unchanged → Vue does not pass new `zoom` to blocks → **`onUpdated` 0** matches expectation.

**Zoom bench:** each step changes `viewport.zoom` → **each block** receives new prop → **`onUpdated` ≈ blocks × steps** (1500 = 75 × 20 **confirmed** in JSON).

**Important distinction:** `onUpdated` counts **Vue component update cycles**, not DOM node count or paint operations. Repaint may be cheaper or costlier than the update hook implies.

**Future optimisation hypothesis (not implemented):** lift screen-constant sizing to a single CSS/container signal (e.g. inverse scale on a parent) so zoom steps do not fan out to every block — **requires design proof** that handles/markers remain correct.

---

## 9. `worldStyle` evaluation counts (40 pan steps → 80)

`worldStyle` is a computed depending on `viewport`:

```1636:1640:diagram-lab/src/view/DiagramStage.vue
const worldStyle = computed(() => {
  recordWorldStyleComputedEval()
  return {
    transform: `translate(${viewport.value.x}px, ${viewport.value.y}px) scale(${viewport.value.zoom})`,
  }
})
```

**Two template bindings** share the same computed:

1. `<svg class="world-grid" :style="worldStyle">`
2. `<svg class="world" :style="worldStyle">` (wires, labels, junctions)

Per viewport invalidation Vue may evaluate the computed **once per reactive consumer** → **~2×** per `setViewport` step.

| Operation | Steps | Expected peak eval (2 consumers) |
| --- | ---: | ---: |
| Pan | 40 | **80** (matches diagnostic JSON) |
| Zoom | 20 | **40** (matches diagnostic JSON) |

This is **expected** dual-SVG structure, not by itself evidence of redundant work. Whether **two transformed SVG subtrees** amplify paint cost at high segment counts (e.g. C/75) is **unresolved** (trace T2).

Pan also updates Vue Flow viewport (separate layer from `world` SVG) — paint/composite may involve **both** stacks.

---

## 10. Pan — instrumented scope vs unresolved costs

### Not observed (instrumented diagnostic pass)

| Check | Result |
| --- | --- |
| `refreshAll` / `refreshSegment` | 0 |
| `wires` / `labels` / `flowNodes` computed eval | 0 |
| `BlockNode onUpdated` | 0 |
| Document / history invariants | pass |

### Confirmed

| Check | Result |
| --- | --- |
| `worldStyle` eval | 2 × steps |
| Stage + FlowBridge viewport sets | ≈ steps + 1 reset |

### Unresolved (not covered by counters)

- Vue Flow internal node/layer updates on pan
- Browser layout / paint / composite on large `world` SVG (many polylines/labels)
- GPU rasterization invalidation under CSS `transform` changes
- Framework scheduler / rAF gap (see C2d.1 — **not** equal to paint time)

**Do not** conclude “SVG is inherently too slow” without trace evidence.

---

## 11. Manual DevTools Performance traces (T1–T4)

**Scope:** programmatic Benchmark Center pan/zoom (same path as C2d.1/2), **not** pointer gestures (C2e).

### Environment setup

```text
cd diagram-lab
npm run build
npm run preview
```

| Item | Value |
| --- | --- |
| URL | `http://127.0.0.1:4174/?benchmark` |
| Browser | Chrome or Edge current stable |
| Window | 1440 × 900 (match automation; 100% OS scale) |
| DPR | Check `window.devicePixelRatio` (expect 1 at 100% scale) |
| DevTools dock | Bottom or undocked; **Performance** tab |

### Benchmark Center settings (minimize recording length)

| Field | Value |
| --- | --- |
| Profile | **Custom** |
| Topology C · simple · stubs · seed **1** |
| Viewport | **fit** |
| Warm-up | **0** (trace only) |
| Samples | **1** |
| Preview steps | default (irrelevant for pan/zoom) |
| Instrumentation | **off** (normal editor-equivalent bench) |
| Sizes / ops | See table below |

| Test | Sizes selected | Operations only |
| --- | --- | --- |
| **T1** | 50 | `pan` |
| **T2** | 75 | `pan` |
| **T3** | 75 | `zoom` |
| **T4** | 100 | `pan` |

Disable all other operations. One size per recording.

### Recording protocol (each test)

1. Open URL; wait until Benchmark Center Run tab is ready (stage visible).
2. Set Custom fields per table; confirm **only** one size checked.
3. **Performance** → gear: enable **Screenshots** optional; **Disable** CPU/network throttling unless deliberately testing.
4. Optional baseline: reload once (`Ctrl+R`) so the diagram is idle.
5. Click **Record** (●).
6. Immediately click **Run benchmark** in Benchmark Center.
7. Stop recording when progress shows the recipe **completed** (or within ~5 s after `pan`/`zoom` for that size — avoid multi-minute full matrix).
8. In the timeline inspect:
   - **Main** thread: yellow **Scripting**, purple **Rendering**, green **Painting**.
   - **Frames** track: frame duration vs 16.7 ms budget.
   - Zoom spikes: compare **T3** Scripting vs **T2**.
   - Pan C/75: **T2** Rendering/Paint vs **T1**/**T4**.
9. **Export:** Performance panel → **Save profile** (`.json` / `.cpuprofile` depending on browser) → name `c2d2-T{n}-C{blocks}-{op}-{date}.json`.
10. Note in a text file: git hash, DPR, canvas size from Benchmark results export if run, build `production`.

### What to capture in notes (per trace)

| Signal | Trace fact | Hypothesis |
| --- | --- | --- |
| Scripting blocks during op | Measured | May include Vue/Flow |
| Recalculate style / Layout | Event present? | Fact if shown |
| Paint / Composite | Event present? | Fact if shown |
| Frame gaps | Duration | Not the same as bench `rafWaitMs` |

### Limitations

- Bench uses **API `setViewport` + rAF pacing**, not wheel/MMB pan — comparable to C2d JSON, not C2e.
- Short **samples=1** trace may miss tail behaviour; acceptable for paint/script first pass.
- Cannot isolate a **single** of 40 pan steps without new instrumentation (not authorized).

---

## 12. Evidence classification (after T1–T4)

| Finding | Class |
| --- | --- |
| Zero geometry refresh on pan/zoom | **Confirmed** |
| Zoom: BlockNode `onUpdated` ≈ blocks × steps | **Confirmed** |
| Pan: BlockNode `onUpdated` 0 | **Confirmed** (instrumented) |
| Instrumented wire/label/flowNodes computeds 0 on viewport loop | **Not observed** (narrow scope) |
| C/25 vs C/50 pan ~equal with 375 segments | **Supported, not isolated** |
| C/75 pan/zoom peak vs C/100 | **Supported, not isolated** |
| Zoom: high Layout / UpdateLayoutTree vs pan (C/75) | **Confirmed** (manual trace) |
| Pan: paint/segment-density trend (T1/T4/T2) | **Supported, not isolated** |
| Pan: low Layout in trace windows | **Confirmed** (manual trace) |
| Per-handle zoom prop causal share | **Unresolved** |
| Long-task JSON in headless | **Unresolved / unreliable** |
| rAF wait = rendering time | **Rejected as interpretation** (C2d.1) |
| Desktop Chrome trace ≡ headless primary JSON | **Incompatible** environments |

---

## 13. D5d.0 roadmap alignment (remaining before D report)

| Area | Status |
| --- | --- |
| Node core / TransactionManager | Done |
| Benchmark Center | Accepted |
| C2d.1 viewport / geometry | Accepted (`2294929…`) |
| C2d.2 reactive / render + manual traces | **Accepted** (this report) |
| Browser DevTools traces T1–T4 | **Done** (external analysis) |
| P3/P4 Node vs browser preview parity | Open |
| Block drag / resize / port attribution | Open |
| C2e pointer gestures | Authorized (after C2d.3 accept) |
| D5d.0-D synthesis | Open |

---

## 14. Browser trace investigation (automated)

**Automated layout/paint trace:** **not collected** in this package. Manual traces T1–T4 recorded by user (§20).

---

## 20. Manual DevTools traces (T1–T4) — external analysis

**Environment:** production `vite preview`, **desktop Chrome**, undocked DevTools Performance.  
**Method (user):** renderer main thread, interval from **first to last `FireAnimationFrame`** after benchmark-start click; **excludes** initial synchronous click handler.  
**Inventory (event counts in profile files):** T1 134 637 · T2 111 589 · T3 156 219 · T4 94 505.

**Not** a new quantitative baseline; qualitative attribution only. Pan profiles contain **123** rAF callbacks vs canonical **40** bench steps; Zoom **63** vs **20** — window includes extra benchmark phases (no operation markers).

### Initial benchmark click (excluded from analysis window)

| Recipe | Click handler (ms) |
| --- | ---: |
| T1 C/50 Pan | 381.3 |
| T2 C/75 Pan | 1301.2 |
| T3 C/75 Zoom | 1333.3 |
| T4 C/100 Pan | 1237.2 |

Large-recipe **load/install/mount** synchronous work grows with diagram size — separate future topic (init attribution), not pan/zoom step cost.

### Analysis window and rAF spacing

| Metric | T1 C/50 Pan | T2 C/75 Pan | T3 C/75 Zoom | T4 C/100 Pan |
| --- | ---: | ---: | ---: | ---: |
| Analysis window (ms) | 1758.5 | 4349.4 | 4588.0 | 2991.1 |
| FireAnimationFrame count | 123 | 123 | 63 | 123 |
| Median callback interval (ms) | 12.38 | 33.41 | 70.04 | 21.87 |

### Cumulative event durations in window (ms) — overlapping, **do not sum**

| Event | T1 | T2 | T3 | T4 |
| --- | ---: | ---: | ---: | ---: |
| FireAnimationFrame | 835.9 | 2885.6 | 1893.8 | 1755.8 |
| PrePaint | 187.5 | 488.4 | 365.3 | 414.4 |
| Paint | 188.3 | 561.6 | 646.2 | 353.0 |
| Layerize | 171.8 | 299.0 | 160.1 | 282.3 |
| Commit | 61.0 | 192.3 | 320.2 | 152.6 |
| **Layout** | **0.4** | **5.5** | **832.1** | **19.2** |
| Layout event count | 1 | 3 | **61** | 3 |
| UpdateLayoutTree | 11.4 | 27.7 | **507.3** | 34.5 |
| Minor GC | 34.3 | 117.6 | 64.9 | 60.4 |
| Major GC | 17.5 | 29.1 | 28.1 | 20.4 |

**Key trace finding:** C/75 **Zoom** shows **~150×** higher summed Layout ms and **61** layout events vs **3** on C/75 **Pan**, consistent with zoom-dependent **BlockNode** dimension/handle updates (§8). Causal share per UI element **not isolated**.

### Paint normalized by rAF count in window (ms / callback)

| Test | Segments | Paint total | ÷ callbacks | ms/callback |
| --- | ---: | ---: | ---: | ---: |
| T1 C/50 Pan | 375 | 188.3 | 123 | 1.53 |
| T2 C/75 Pan | 1125 | 561.6 | 123 | 4.57 |
| T4 C/100 Pan | 550 | 353.0 | 123 | 2.87 |

Order **C/50 < C/100 < C/75** supports segment-density **correlation** for pan paint; **not** a controlled single-variable proof. T3 zoom: 646.2 / 63 ≈ **10.26** ms/callback.

### Hypothesis update (H1–H6)

| Id | Verdict after traces |
| --- | --- |
| H1 | **Confirmed** zoom fan-out; avoidability **open** |
| H2 | Instrumented computeds **not observed**; SVG DOM/paint **not disproven** |
| H3 | Vue Flow **unresolved** |
| H4 | **Confirmed** material layout/paint differences; zoom layout spike at C/75 |
| H5 | **Confirmed** pan vs zoom structure |
| H6 | GC present; **not** dominant in these windows |

### Unresolved manual issues

- **Invalid SVG path** console errors observed during manual testing (2) — **not investigated or fixed** in C2d.2.
- Raw `.json` trace files retained by user; repository has **analysis summaries only**.

---

## 21. C2d.3 proposed scope (planning — not authorized)

**Package:** editing-operation attribution (investigation only).

| Operation | Focus |
| --- | --- |
| Block drag | Preview vs commit; `refreshAll` / segment counts; browser vs Node P3 |
| Block resize | Same + handle-driven geometry |
| Port drag | Local geometry + component updates |
| Matrix | Reuse C recipes; subset sizes (e.g. 25, 50, 75); production primary + diagnostic |
| Boundaries | Align Node `moveBlock`/TransactionManager (P3) with browser preview path (P4) |
| Correctness | Document/hash/history invariants per op |
| Gestures | **No** C2e pointer harness yet — document gap vs API bench |
| Deliverable | `d5d0c2d3-editing-operation-attribution.md` + new JSON artifact |

**Explicitly out of scope until D5d.0-D:** optimisations, generator changes, architecture replace (SVG→Canvas).

---

## 15. Instrumentation overhead

Render counters run only in **diagnostic** pass. Primary timings should be compared to C2d.1 JSON (`d5d0c2d1-viewport-2026-11-29.json`), not interleaved A/B in one session.

Pan C/75 primary median ~1161 ms (C2d.1) vs ~1073 ms (C2d.2) — session variance, not a claimed improvement.

---

## 16. Comparability

| Artifact | Comparable to C2d.2? |
| --- | --- |
| Pre-v2 pan/zoom | **No** |
| C2d.1 `viewport-timing-v1` | **Yes** (same path + pacing; primary wall times) |
| C2c exploratory dev (2 samples) | **Informational only** |

---

## 17. Prioritised optimisation targets (future — not implemented)

1. **Zoom:** reduce per-step block fan-out / layout from screen-constant UI (§8, §20 T3) — **high** priority candidate.
2. **Pan at high segment count:** reduce SVG **paint** under transform (T2 vs T1/T4) — **medium**; no Canvas/WebGL replacement without further evidence.
3. **Benchmark / recipe init:** long Run click handler (§20) — **medium** (load/mount, not gesture).
4. **Vue Flow publish loop** — **medium**, needs design review.
5. **Do not optimise geometry refresh for pan/zoom** — **ruled out** by measurement.
6. **Viewport culling / LOD** — **open**, not justified yet.

---

## 18. Verification

`npm run check`, `selfcheck`, `bench:correctness`, `verify:bpsk2-ref` — pass after C2d.2 changes.

Benchmark Center UI layout unchanged; `c2d2=auto` autostart only.

---

## 19. Changed files (C2d.2 — uncommitted)

| File |
| --- |
| `src/core/renderPipelineInstrumentation.ts` |
| `src/core/benchInstrumentation.ts` |
| `src/view/FlowBridge.vue`, `DiagramStage.vue`, `BlockNode.vue` |
| `src/bench/browserAdapter.ts`, `browserRunner.ts`, `definitions.ts`, `profiles.ts`, `c2d2Autobench.ts` |
| `src/view/benchmark/BenchmarkCenterView.vue` |
| `scripts/d5d0c2d2-render-pipeline.ts`, `package.json` |
| `benchmark-results/d5d0c2d2-render-pipeline-2026-11-29.json` |