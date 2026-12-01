# D5d.0-OPT-4.1b-V — Bounded browser and reactive publication verification

**Date:** 1 Dec 2026  
**Code baseline:** uncommitted OPT-4.1b on `main` (parent checkpoint `202919c`)  
**Scope:** Verification only — no new production features, no commit.

---

## 1. Executive result

| Area | Result |
| --- | --- |
| Automated C/75 single-block pointer (10 steps) | **PASS** |
| Junction 5-block fixture — single-block drag | **PASS** (scoped path) |
| Junction 5-block — full/partial group in **4.1b-V script** | **Automation gap** (deferred to `verify:opt40a-group-pointer`) |
| `verify:opt40a-group-pointer` on **current build** | **PASS** (geometry + partial cases) |
| Headless gates (`check`, `selfcheck`, `bench:correctness`, `bpsk2-ref`) | **PASS** |
| Manual RP1–RP14 | **14/14 PASS** (user acceptance, closeout) |
| `verify:opt41b-group-scoped-pointer` | **PASS** (partial + full scoped evidence) |

**Closeout verdict:** Functional acceptance **yes**; subjective performance **unchanged** vs OPT-4.1a (see closeout report). **BlockNode** breadth on C/75 remains a measurement target for OPT-4.1c.1, not a functional defect.

---

## 2. Artefacts

| File | Purpose |
| --- | --- |
| [`d5d0opt41b-browser-reactive-verify-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41b-browser-reactive-verify-2026-12-01.json) | C/75 + fixture counters, DOM probes |
| [`d5d0opt41b-group-scoped-pointer-verify-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41b-group-scoped-pointer-verify-2026-12-01.json) | Partial (2) + full (5) scoped publication mid-gesture (`pass=true`) |
| [`d5d0opt40a-group-pointer-verify-2026-12-01-opt41b-build.json`](../diagram-lab/benchmark-results/d5d0opt40a-group-pointer-verify-2026-12-01-opt41b-build.json) | OPT-4.0a geometry/partial on 4.1b build |
| Frozen OPT-4.0 / 4.1a artifacts | Unchanged |

Run: `npm run verify:opt41b-browser` (after `npm run build`).

---

## 3. Browser functional checks (automated)

### 3.1 C/75 single-block (10 preview steps)

| Check | Result |
| --- | --- |
| `data-scopedPresentation=1` during drag | true all steps |
| `rebindAfterProjectCalls` during previews | **0** |
| `skippedFullRebindCalls` == `gesturePreviewCalls` | 11 / 11 |
| `presentationCacheCaptures` | **1** |
| Mid-drag model ↔ Vue Flow transform (block 0) | position advances; `translate(...)` on moved block |
| Unaffected block 1 model coords stable in samples | yes |
| Pointer hold (digest stable) | true |
| Commit `verifyBlockDrag` | ok |
| Gesture wall time (informal) | ~8.2 s (10 steps, headless; not paced benchmark) |

### 3.2 Junction fixture — single block

- Scoped publication: 8 previews, 8 skipped rebinds, 1 cache capture.
- `blockNodeUpdateCalls`: 27 over 8 steps (~3.4/step on 5-block sheet — **not** compared to OPT-4.1a).

### 3.3 Group scoped publication (closeout)

`npm run verify:opt41b-group-scoped-pointer` (OPT-4.0a pointer flows + presentation counters):

| Scenario | Mid-gesture `scoped` | `rebindAfterProject` in preview | `scopedPublicationCalls` |
| --- | --- | --- | --- |
| Partial (blocks 2+4, **marquee** subset) | true | 0 | 10 |
| Full five-block marquee + drag | true | 0 | 12 |

**Automation note:** `selectBlocksByIndices` + Playwright mouse drag does **not** enter Vue Flow `onDragStart` (no `groupDragOrigin`); it exercised a **legacy sheet-local** path with 12× `rebindAfterProject` during preview — **not** representative of real UI selection. Partial closeout evidence uses **marquee** selection (same as full group).

The abbreviated group branches inside `d5d0opt41b-browser-verify.ts` remain optional; closeout group evidence is the dedicated scoped-pointer script above.

### 3.4 Cancel

- Esc during fixture single drag restores block home: **true**.

---

## 4. Reactive publication (measured behaviour)

### 4.1 What works (A)

- **`triggerRef` on shallow caches** after in-place patch: Vue Flow node `transform` tracks canonical `block.x/y` during scoped C/75 drag.
- **Stable presentation record refs** (headless + browser model): unaffected block model coords unchanged; scoped path skips full `rebindAfterProject`.
- **No partial patched state exposure at rebind boundary:** publish runs after synchronous `TransactionManager.preview` (same turn as today).

### 4.2 What is still global (B)

**C/75 single-block gesture (instrumented):**

| Metric | Count (≈11 previews) |
| --- | ---: |
| `projectPreviewActiveDocumentClones` | 0 |
| `projectPreviewClosureLocalRestores` | 11 |
| `refreshSegmentCalls` | 165 (~15/preview) |
| `workingLookupBuilds` | 11 (full sheet) |
| `buildNetArrowAnalysesCalls` | 11 (full sheet **per scoped publish**) |
| `flowNodesFullEvaluations` | 2 (capture + commit path) |
| `scopedFlowNodesEvalBypass` | 11 |
| `flowNodePatches` | 11 |
| `wirePatches` / `labelPatches` | 165 / 165 (15 closure × 11) |
| `blockNodeUpdateCalls` | **160** (~14.5/preview) |

**Interpretation:** Presentation **records** are patched locally, but **`BlockNode` still updates broadly** — likely stage root attrs (`blockPositions`, `pinKey`, …), wire/label SVG lists, and/or Vue Flow parent updates. **Stable refs alone do not prove local component updates** (per OPT-4.1b-V §4).

### 4.3 Gesture phase costs (C) — informational

| Phase | Observation |
| --- | --- |
| Gesture start | First preview triggers **one** full `*Full` capture (flow/wire/label) + `presentationCacheCaptures: 1`; user-perceived start delay **not measured** in this package |
| Preview | No full rebind; scoped publish per step |
| Commit | Full `rebindAfterProject` + history entry (expected) |

No claim vs OPT-4.1a wall-clock (no paired paced run).

---

## 5. `buildNetArrowAnalyses` investigation (no implementation)

For ordinary block translation without topology edits:

| Input | Used in `analyzeNet` / `segmentArrowMarkers`? |
| --- | --- |
| Net membership (`segment.netId`) | Yes — grouping |
| Port directions (`resolvePortDirection`) | Yes — driver/receiver roles |
| Segment endpoints (port vs free) | Yes — stub rules |
| Block `x/y`, segment `points` | **No** in analysis map; geometry only affects **where** arrows draw |

**Conclusion:** Semantic receiver sets are **unchanged** across block-drag previews on a fixed topology. Current code still **rebuilds** the full map each scoped publish (11× on C/75 gesture). Safe reuse across a gesture is **plausible** but **not implemented**; measure share in OPT-4.1c before optimizing.

---

## 6. Cache lifecycle

| Event | Behaviour |
| --- | --- |
| First block-placement preview | Capture clones + `data-scopedPresentation=1` |
| Subsequent previews | Patch only; bypass `flowNodesFull` |
| `rebindAfterProject` / navigation | `clearScopedPresentation`, dataset cleared |
| Cancel / commit | Full rebind on commit; cancel uses model restore then rebind via existing adapter |

No stale scoped cache observed in automated cancel test.

---

## 7. Known limitations / defects

1. **Driver-only multi-select + mouse drag** does not trigger scoped block-placement preview; use marquee or real pointer selection in automation.
2. **BlockNode updates** remain high on C/75 despite scoped publication — primary follow-up for OPT-4.1c / further publication work.
3. **Working lookup** and **net arrow analysis** remain O(sheet) per preview.
4. Browser artifacts timestamp **2026-12-01**; post-closeout commit records 4.1b hash.

---

## 8. Quality gates (re-run with instrumentation changes)

| Gate | Result |
| --- | --- |
| `npm run check` | PASS |
| `npm run selfcheck` | PASS |
| `npm run bench:correctness` | PASS (earlier in 4.1b implementation) |
| `npm run verify:bpsk2-ref` | PASS (earlier) |

---

## 9. Handoff

See [`d5d0-opt4-1b-closeout-report.md`](d5d0-opt4-1b-closeout-report.md) §6 — **OPT-4.1c.1** performance attribution before further optimization.

See also [`d5d0-opt4-1b-local-reactive-publication.md`](d5d0-opt4-1b-local-reactive-publication.md).