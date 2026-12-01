# D5d.0-OPT-4.1c.3-A — Semantic net arrow reuse

**Status:** **Closed / accepted** — manual **14/14**; Fix1-V complete — see [closeout](d5d0-opt4-1c3-a-closeout-report.md).  
**Diagnostic baseline commit:** `851061a`  
**Frozen OPT-4.1b baseline (C75 steady, OPT-4.1c.2):** sync **65.6 ms**, net arrow phase **49.4 ms**, paced wall **334 ms**

---

## 1. Objective

Eliminate redundant **full-sheet** `buildNetArrowAnalyses` during steady-state **ordinary block translation** previews on the OPT-4.1b scoped path, without changing arrow semantics or geometry-derived marker orientation.

---

## 2. Semantic dependencies (source-backed)

`buildNetArrowAnalyses` / `analyzeNet` depend on:

| Dependency | Changes during pure block translation? |
| --- | --- |
| `segment.netId`, port/junction/free endpoints on segments | No |
| `resolvePortDirection(doc, portId)` | No |
| `diagram.presentation.arrowheadDefault` | No |
| `segment.arrowheads` overrides | No |
| Segment point coordinates | **No** (not read for semantic classification) |
| Receiver keys (`segmentId:start\|end`) | Stable ids; semantic receiver **set** unchanged |

Arrow **geometry** (`segmentArrowMarkers` → marker start/end on wires) still uses **current** segment endpoints and points via `buildWireForSegment` — only the semantic `NetArrowAnalysis` map is reused.

---

## 3. Architecture

| Piece | Role |
| --- | --- |
| `gestureSemanticNetArrow.ts` | Gesture-local cache of `Map<segmentId, NetArrowAnalysis>` |
| `beginGestureSemanticNetArrow` | One canonical `buildNetArrowAnalyses` at `beginGestureGeometryContext` |
| `netArrowAnalysesForOrdinaryBlockPlacementPreview` | Steady path: O(1) cache return when `blockPlacementPreviewMovedIds` is set |
| `scopedPresentationPublish` | Calls reuse helper inside existing `presentation.netArrow` timing phase |
| `buildNetArrowAnalyses` | Unchanged canonical algorithm; still used for init, fallback, tests, full wire builds |

**No** second semantic model, **no** persistent cross-gesture cache, **no** stale document references — cache cleared in `clearGestureGeometryContext`.

Invalidation: cache miss when semantic fingerprint changes (arrow settings / directions / overrides) or after gesture end.

---

## 4. Correctness

- Headless: `runOpt41c3aSelfcheck` in `selfcheck` (translation vectors, reversal, zero displacement, partial two-block move, oracle parity, marker parity on sample segment).
- Gates: `npm run check`, `selfcheck`, `bench:correctness`, `verify:bpsk2-ref` — **pass** (closeout).

### Browser verification

| Case | Script | Result (closeout) |
| --- | --- | --- |
| C75 single-block scoped drag | `scripts/d5d0opt41b-browser-verify.ts` | **pass**; `zeroUncaughtPageErrors: true` |
| Partial (2) + full (5) group scoped | `scripts/d5d0opt41b-group-scoped-pointer-verify.ts` | **pass** (`pass: true`, 2026-12-01); partial path **intermittently flaky** in automation — see closeout §5 |

---

## 5. Performance (matched harness)

Re-run: `npm run bench:opt41c1-attribution` after implementation.

**Representative S1 run (measured run index 2, steady steps 2–10):**

| Metric | Pre (4.1c.2 baseline) | Post (4.1c.3-A, this build) |
| --- | ---: | ---: |
| Full `buildNetArrowAnalyses` calls (steady) | 9 / gesture | **0** |
| `semanticNetArrow.reuseCalls` (steady) | — | **9** |
| `presentation.netArrow` phase median (steady) | ~49 ms | **~0.05 ms** (instrumented) |
| `preview.syncTotal` median (steady) | ~65 ms | **~16 ms** (steady steps 2–10, same artifact) |

Artifact: `diagram-lab/benchmark-results/d5d0opt41c1-performance-attribution-2026-12-01.json`.

**Note:** First preview init (`presentation.capture` ~1.25 s) unchanged — **OPT-4.1c.3-B**. Paced / rAF interval unchanged — **OPT-4.1c.3-C**.

---

## 6. Manual acceptance and subjective performance

- **OPT-4.1c.3-A-Fix1:** **14/14 PASS** (no recurrence of critical drag regression).
- Subjective (Topology C, seed 1): **C100** and **C200** improved vs OPT-4.1b (ordinal only — see closeout table). C75 still **clearly delayed**; overall R10 target not met.

---

## 7. Changed files

- `src/core/gestureSemanticNetArrow.ts` (new)
- `src/core/gestureGeometryContext.ts`
- `src/core/opt41c3aSelfcheck.ts` (new)
- `src/core/selfcheck.ts`
- `src/view/scopedPresentationPublish.ts`
- `src/bench/opt41c1Attribution.ts` (semantic counters)
- `scripts/d5d0opt41b-browser-verify.ts` (`zeroUncaughtPageErrors`)

---

## 8. Fix1 — `buildNetArrowAnalyses is not defined` (2026-12-01)

### Root cause (confirmed)

During OPT-4.1c.3-A the import in `scopedPresentationPublish.ts` was switched from `buildNetArrowAnalyses` to `netArrowAnalysesForOrdinaryBlockPlacementPreview`, while at least one intermediate revision (or hot-reloaded bundle) still invoked bare **`buildNetArrowAnalyses(ctx.doc)`** inside the `presentation.netArrow` timing callback — with **no import**. That yields exactly the reported `ReferenceError` on every `onDrag` / `onDragStop` preview.

Current source uses only `netArrowAnalysesForOrdinaryBlockPlacementPreview(..., { ordinaryBlockPlacementPreview: true })` with a proper import.

### Why quality gates did not catch the user’s dev session

| Hypothesis | Assessment |
| --- | --- |
| `vue-tsc` does not type-check `scopedPresentationPublish.ts` | **Refuted** — file is under `src/` and included |
| Gates run on a **fixed** tree, dev had **stale/partial HMR** | **Likely** — Vite can serve a mix after import/body edits |
| Browser verify used **fresh `npm run build` + preview**, not port 5174 dev | **Confirmed** — verify script spawns `vite preview` on built `dist` |
| No `pageerror` assertion in browser scripts | **Was true** — **fixed**: `zeroUncaughtPageErrors` in `d5d0opt41b-browser-verify.ts` |
| Benchmark instrumentation changes branch | **No** — same publish path; only timers differ |

### Fix1 hardening

- Removed `gestureGeometryContext` ↔ `gestureSemanticNetArrow` import cycle (reuse gated by explicit `ordinaryBlockPlacementPreview: true` from scoped publish only).
- Added **`publishScopedBlockPlacementPreview` smoke** in `runOpt41c3aSelfcheck` (would throw on ReferenceError).
- Re-ran all four gates + fresh production build + browser verify — **pass**, `consolePageErrors: []`.

**Operational:** restart `vite` dev server (hard refresh) after pulling Fix1 if dev was open during the broken intermediate revision.

---

## 9. Roadmap

| Package | Status |
| --- | --- |
| OPT-4.1c.3-A | **Accepted** — [closeout](d5d0-opt4-1c3-a-closeout-report.md) |
| OPT-4.1c.3-B Presentation capture | **Next** |
| OPT-4.1c.3-C Deferred / rendering | Planned |
| OPT-4.1d Performance acceptance | Open |