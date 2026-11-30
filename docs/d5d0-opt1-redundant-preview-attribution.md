# Pkg-OPT-1 — Redundant preview attribution

**Status:** **ACCEPTED** (30 Nov 2026) — attribution complete; resize dedup implemented in separate micro-fix (review).  
**Commit:** `D5d.0-OPT-1 redundant preview attribution accepted`.  
**Parent:** OPT-0 ACCEPTED · D5d.0-D `6f28d99…`.  
**Diagnostic artifact:** `diagram-lab/benchmark-results/d5d0opt1-preview-diagnostic-2026-11-30.json` (from `scripts/d5d0opt1-preview-diagnostic.ts`, ~3 min, not committed).

---

## 1. Objective

Explain C2e diagnostic preview counts vs requested Playwright moves, without assuming duplicate DOM handlers.

---

## 2. Measurement layers (definitions)

| Layer | C2e / OPT-1 | Notes |
| --- | --- | --- |
| **Playwright** | Loop iterations (`pointerMoves`) | Requested moves |
| **DOM delivery** | `window` capture-phase `pointermove` count (OPT-1 only) | Not measured in frozen C2e JSON |
| **Product handlers** | `onResizeMove`, `onPortMove`, Vue Flow `onDrag` | One canonical handler per gesture type per path |
| **Preview engine** | `gesturePreviewCalls` = `recordGesturePreviewCall()` in `edits().preview` | One increment per `edits().preview` completion |

`delivered = requested` in C2e JSON is **not** DOM delivery.

---

## 3. Static code-path map

### 3.1 Block drag (≈1:1)

```
Playwright drag on Vue Flow node
  → @node-drag (Vue Flow)
  → onDrag (DiagramStage.vue)
  → edits().preview (moveBlock / duplicateBlocks)
  → recordGesturePreviewCall()
  → TransactionManager.preview + rebindAfterProject
```

Single preview entry per Vue Flow drag event. C2e ~59–60 previews / 60 moves consistent with occasional coalescing.

### 3.2 Resize (≈2:1 — **confirmed redundant**)

**Two parallel routes into the same handler:**

```
BlockNode.vue: resize handle @pointermove (with pointer capture)
  → onHandleMove → emit('resizeMove')
  → DiagramStage @resize-move="onResizeMove"

AND

DiagramStage onResizeStart:
  → window.addEventListener('pointermove', onResizeMove)
```

Both invoke **`onResizeMove`** → **`edits().preview`** → full baseline restore + `refreshAll` + rebind.

`BlockNode` comment: window listener is fallback when capture is unavailable — **both are active** when capture succeeds (Playwright path).

**Classification:** **Confirmed redundant work** (same geometry input processed twice per pointer move when capture is active).

### 3.3 Port drag

```
BlockNode / port @pointerdown
  → onPortDown
  → window.addEventListener('pointermove', onPortMove)  (only path)

onPortMove → edits().preview (placePort | placeGuidedPort)
```

No second `@port-move` emitter analogous to resize. **No duplicate listener registration** in static analysis.

---

## 4. Minimal diagnostic (30 Nov 2026)

Recipe **C/25**, then **C/75** port; instrumentation on; DOM counter reset at `pointerdown`.

| Gesture | Recipe | Playwright steps | DOM `pointermove` (after down) | `gesturePreviewCalls` | Previews / DOM pm | Previews / step |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Resize | C/25 | 40 | 40 | **80** | **2.00** | **2.00** |
| Port | C/25 | 30 | 60 | **30** | 0.50 | **1.00** |
| Port | C/75 | 30 | 90 | **30** | 0.33 | **1.00** |

**Resize:** DOM pm ≈ steps; **exactly 2 previews per DOM pointermove** → dual handler, not double Playwright dispatch.

**Port:** **1 preview per Playwright step** in live run. DOM delivers **more** pointer events than Playwright steps (2× at C/25, 3× at C/75 load) without increasing preview count → extra events do not all reach productive `onPortMove` + preview (timing/coalescing/dispatch).

**Frozen C2e JSON (C/25 port diagnostic):** often **60 previews / 30 steps** — **not reproduced** in OPT-1 (30/30). C/75 frozen **30/30** matches OPT-1.

| Source | Port previews : steps (C/25) | Port (C/75) |
| --- | --- | --- |
| Frozen C2e JSON | ~2:1 | ~1:1 |
| OPT-1 re-measure | **1:1** | **1:1** |

**Classification for historical C/25 port 2:1:** **Unresolved / benchmark artifact** for preview counter vs steps (timing wall JSON still valid; do not use C/25 port preview ratio alone for sizing). Prefer OPT-1 and C/75 for port preview semantics.

---

## 5. Findings by hypothesis

| Hypothesis | Resize | Port |
| --- | --- | --- |
| Multiple DOM events per Playwright step | Observed DOM ≥ steps; not cause of resize 2× previews | Yes (DOM > steps) |
| Multiple handler invocations (duplicate registration) | **Yes** (window + BlockNode emit) | **No** (single window listener) |
| Multiple `edits().preview` in one handler | No (one call) | No |
| Duplicate listener registration | No (intentional dual route) | No |
| Distinct necessary operations | No — same `setBlockFields` | N/A |
| Instrumentation double count | No (single hook) | C2e C/25 60 vs OPT-1 30 **unresolved** |
| Benchmark driver | Playwright steps ≠ DOM pm | Same |

---

## 6. C/75 vs C/50 port preview ratio (frozen C2e)

Frozen C2e shows **30 previews / 30 steps** at C/75 and **~60 / 30** at C/25–C/50.

OPT-1: **previews track Playwright steps (1:1)** at both C/25 and C/75; DOM pointer event fan-out **increases with cost/load** (60 vs 90 DOM pm) without increasing previews.

**Interpretation:** C/75 vs C/50 difference in **frozen preview tables** is **not** explained by a separate product code path; it aligns with **measurement/session divergence** on C/25–50 port preview counters and/or **slower delivery coalescing preview execution to one per step**. Mechanism for frozen 60 not re-proven — treat as **low confidence** without JSON re-parse or selective re-sample.

---

## 7. Recommendation

### 7.1 Resize — smallest canonical correction (proposal only)

**Change:** Route resize move through **one** path only:

- **Preferred:** Keep `window` listeners (pointer capture fallback parity with port drag); remove `@resize-move` emit from `BlockNode` handle **or** stop registering window listener when capture is active.
- **Alternative:** Remove window listener when `onHandleMove` fires (invert fallback).

**Why redundant:** Two calls to `onResizeMove` apply the same `resizeBox` / `setBlockFields` preview pipeline (full baseline parse + `refreshAll` + rebind) per physical move.

**Semantics:** Should preserve geometry if one event stream is kept; **must** verify pointer capture loss fallback and `resizeEnd`/`resizeCancel` cleanup.

**Regressions before fix:** Existing `bench:correctness` resize positive; add **pointer resize smoke** (Escape/capture optional, see OPT-0 gates).

**Benchmark subset:** OPT-1 diagnostic resize counters (1 sample) + C2d.3 browser resize 10-step C/25/C/75.

**No speedup claim** until measured; expect up to **~2×** resize preview work reduction if duplicate is removed (upper bound, not validated).

### 7.2 Port — no fix from OPT-1

**Close OPT-1 product fix for port** at current evidence: no duplicate handler; **1 preview per step** in OPT-1.

Re-open only if OPT-2 tracing shows extra `edits().preview` or frozen C/25 port 2:1 is reproduced.

### 7.3 Next authorized work

1. **Optional micro-fix package** (resize dedup only) — separate authorization, not OPT-2 architecture.
2. **OPT-2** gesture baseline — remains primary architectural track per D5d.0-D.

**Follow-up:** Resize-Dedup Micro-Fix — `docs/d5d0-opt1-resize-dedup-micro-fix.md` (implemented, await acceptance).

---

## 8. Regression tests required (for resize dedup, when authorized)

| Area | Existing | Add |
| --- | --- | --- |
| Resize geometry | C2a positive | — |
| One history per gesture | C2a TM | Pointer resize smoke |
| Escape / capture | Gap | Targeted before coalescing packages |
| BPSK | verify | — |

---

## 9. Instrumentation equivalence

`gesturePreviewCalls` counts only `edits().preview` in `DiagramStage` edit session (same counter for block/resize/port). **Not** comparable to `refreshAllCalls` (port sample may show fewer refresh peaks when placement short-circuits).

`rebindAfterProjectCalls` ≈ `gesturePreviewCalls + 1` typical (commit rebind).

---

## 10. Runtime

| Step | Duration |
| --- | ---: |
| OPT-1 diagnostic script | ~3 min |
| Regressions (`check`, `selfcheck`, `correctness`, `bpsk2-ref`) | ~2 min |

No full C2e rerun.

---

## 11. Risks / open items

| Item | Status |
| --- | --- |
| Resize dedup breaks capture fallback | Test on real browser + Playwright |
| Frozen C2e port 60 vs OPT-1 30 | Unresolved — do not rely on C/25 port preview ratio |
| Port DOM fan-out under load | Informational only |
| Removing resize route without Escape tests | Defer fix until pointer regression exists or accept risk for micro-package |

---

## 12. Changed files (this deliverable)

| File | Status |
| --- | --- |
| `docs/d5d0-opt1-redundant-preview-attribution.md` | Created (this doc, uncommitted) |
| `diagram-lab/scripts/d5d0opt1-preview-diagnostic.ts` | Created (uncommitted) |
| `diagram-lab/benchmark-results/d5d0opt1-preview-diagnostic-2026-11-30.json` | Written (uncommitted) |
| `docs/d5d0-opt0-optimization-baseline.md` | ACCEPTED text (Phase A commit) |

No product source changes.