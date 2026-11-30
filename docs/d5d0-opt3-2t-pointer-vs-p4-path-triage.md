# D5d.0-OPT-3.2-T — Pointer versus P4 execution-path triage

**Status:** Diagnostic package complete (no product fix, no commit).  
**Artifact:** [`diagram-lab/benchmark-results/d5d0opt32t-pointer-p4-triage-2026-11-30.json`](../diagram-lab/benchmark-results/d5d0opt32t-pointer-p4-triage-2026-11-30.json)  
**Driver:** `diagram-lab/scripts/d5d0opt32t-pointer-p4-triage.ts`  
**In-browser phases:** `?benchmark&opt32t=auto` (`opt32tAutobench.ts`)  
**Prior checkpoint:** [OPT-3.2-D](d5d0-opt3-2d-browser-bottleneck-attribution.md)

---

## 1. Executive summary

The numeric identity **40 × (1125 + 15) = 45 600** from OPT-3.2-D is **reproduced and explained**, but **not** as `refreshAll` plus incremental closure.

| Mechanism | Classification |
| --- | --- |
| **15** `refreshSegment` per preview | **Confirmed** — `geom:closure` via OPT-3.2 `refreshSegmentsById` / `applyBlockPlacements` |
| **1125** extra `refreshSegment` per Vue reactive pass | **Confirmed** — `geom:liveEnds` via `labelPlacement` → `segmentWithLiveEnds` in the `labels` computed |
| `refreshAll()` on the pointer path | **Not observed** (`refreshAllCalls: 0` in all OPT-3.2-T phases) |
| Product bypasses incremental placement | **Not observed** — same closure counts as sync P4 |
| P4 sync benchmark omits Vue scheduling | **Confirmed** — tight preview loop without interleaved `nextTick`/rAF pays almost no `geom:liveEnds` cost |

**Interpretation:** Pointer drag and paced previews pay **canonical incremental placement (15)** plus **full-sheet incidental geometry refresh driven by wire-name label layout** (1125 labels on C/75 stubs fixture). That explains wall-clock stickiness and the refresh counter gap versus sync P4; it is not evidence of a second placement refresh mode in the product.

---

## 2. Source-level call chains

### Path A — Programmatic P4 (Benchmark Center / `browserAdapter`)

```
runPreviewLoop / measureBlockDragPreview
  → beginBenchGesture (sheet-local TM begin)
  → ctx.edits().preview
       → projectSheetAdapter.preview (DiagramStage)
            → recordGesturePreviewCall()
            → TransactionManager.preview
                 → restoreProjectForSheetLocalPreview (sheet structuredClone)
                 → apply closure: moveBlock(draft, …)
                      → applyBlockPlacements
                           → refreshSegmentsById (geom:closure)
            → rebindAfterProject() → doc.value = live sheet
  → (sync loop: no await between previews → labels computed usually not interleaved)
```

### Path B — Product pointer block drag

```
Vue Flow @node-drag-start → beginSheetLocalDocumentGesture()
Vue Flow @node-drag (per move)
  → edits().preview (same TM + projectSheetAdapter chain as Path A)
       → moveBlocksGroup(draft, placements)  // equivalent to moveBlock for one block
  → rebindAfterProject() after each preview
  → Vue scheduler runs (flowNodes, wires, labels, BlockNode, …)
       → labels computed
            → labelPlacement(doc, label.id) for each label
                 → segmentWithLiveEnds → refreshSegment (geom:liveEnds)
```

**Shared canonical geometry:** Both paths use `TransactionManager.preview` + `applyBlockPlacements` / `moveBlocksGroup`. No separate benchmark geometry implementation.

---

## 3. Build and fixture fingerprints

| Field | Value |
| --- | --- |
| Git HEAD (capture) | `2f23f73` (dirty working tree with uncommitted OPT-3.2) |
| Recipe | C / 75 / seed 1 / simple / stubs |
| Generator version | `d5d0a-5` |
| Blocks / ports / segments | 75 / 1125 / 1125 |
| Wire-name labels | **1125** (one per segment — `benchgen.ts` loop over `doc.segments`) |

---

## 4. Phase-separated counters (C/75)

### 4.1 Sync P4 — 5 previews (`moveBlock`)

| Metric | Value |
| --- | ---: |
| `applyBlockPlacementsCalls` | 5 |
| `refreshSegmentCalls` | 75 |
| `geom:closure` | 75 |
| `geom:liveEnds` | 0 |
| `refreshAllCalls` | 0 |
| `gesturePreviewCalls` | 8 (cumulative session counter)* |

\*C2e counters are not reset between autobench sub-phases; use `applyBlockPlacementsCalls` / placement instrumentation for per-phase attribution.

### 4.2 P4 with Vue pacing — 5 previews (`nextTick` + rAF between steps)

| Metric | Value |
| --- | ---: |
| `applyBlockPlacementsCalls` | 5 |
| `refreshSegmentCalls` | **5700** |
| `geom:closure` | 75 |
| `geom:liveEnds` | **5625** (= 5 × 1125) |
| `refreshAllCalls` | 0 |

### 4.3 Pointer — 5 Playwright moves (drag phase only)

| Metric | Value |
| --- | ---: |
| `gesturePreviewCalls` | 4 |
| `applyBlockPlacementsCalls` | 4 |
| `refreshSegmentCalls` | **4560** |
| `geom:closure` | 60 (= 4 × 15) |
| `geom:liveEnds` | **4500** (= 4 × 1125) |

### 4.4 Pointer — 5 moves including commit settle

| `refreshSegmentCalls` | **5700** (75 closure + 5625 liveEnds — matches paced P4) |

### 4.5 Reconciling OPT-3.2-D 40-step row

OPT-3.2-D: 45 600 = **40 × (1125 + 15)** with `refreshAllCalls: 0`.

OPT-3.2-T proves the **1125** term is **`geom:liveEnds`**, not `geom:refreshAll`. Forty effective reactive cycles (previews + commit/rebind) × (15 + 1125) match the total without invoking `refreshAll()`.

---

## 5. Refresh call-site attribution (new instrumentation)

Diagnostic-only counters in `benchInstrumentation.ts`:

| Callsite | Meaning |
| --- | --- |
| `geom:refreshAll` | `refreshAll()` loop |
| `geom:closure` | `refreshSegmentsById` after block placement |
| `geom:liveEnds` | `segmentWithLiveEnds` (used by `labelPlacement`) |
| `geom:direct` | `refreshSegment` from `nets.ts` / `edit.ts` |

---

## 6. Required conclusions (checklist)

| ID | Explanation | Verdict |
| --- | --- | --- |
| A | Additional full `refreshAll` on pointer path | **Not observed** |
| B | Bypass incremental placement | **Not observed** |
| C | Watcher/rebind triggers full **placement** refresh | **Not observed**; rebind triggers **label** refresh |
| D | Multiple previews per pointer move | **Partially** — Vue Flow can coalesce; 5 moves → 4 counted previews in sample |
| E | Counters include non-preview phases | **Supported** — paced/sync attribution differs; settle adds one placement on commit |
| F | P4 omits product-relevant work | **Confirmed** — sync P4 omits interleaved `labels` computed cost |
| G | **1125 × `segmentWithLiveEnds` per rebind via wire labels** | **Confirmed** (root cause of 1125 term) |

---

## 7. Product versus benchmark classification

| Item | Classification |
| --- | --- |
| OPT-3.2 incremental placement on product path | **Confirmed effective** (15 closure segments) |
| OPT-3.2-D “near full-sheet refresh” reading | **Reclassified** — incidental label geometry, not placement `refreshAll` |
| Sync P4 ms/step as interactive predictor | **Not sufficient** — must include Vue-paced or pointer protocol |

---

## 8. Proposed minimal correction (not implemented)

Detailed architecture review: **[OPT-3.2-L](d5d0-opt3-2l-label-geometry-hot-path.md)** (Alternatives A/B/C, regression scope, L-Fix proposal).

**Option 1 (label hot path):** use canonical `segment.points` when geometry is already resolved (Alternative A).  

**Option 2 (reactivity):** scoped label invalidation (OPT-4-aligned).  

**Option 3 (benchmark):** paced P4 checkpoint when correlating to R10.

No code change in OPT-3.2-T.

---

## 9. OPT-4 implications

| OPT-3.2-D finding | Still valid? |
| --- | --- |
| Global object identity replacement each preview | **Yes** |
| ~1 `rebindAfterProject` per preview | **Yes** |
| High `blockNodeUpdateCalls` on pointer path | **Yes** |

**New nuance:** A major share of **geometry CPU** on the pointer/paced path is **label-driven `segmentWithLiveEnds`**, not placement closure size. OPT-4 should treat **label/wire reactive subgraph** as co-equal with baseline clone and rebind, not only identity stability.

Stable references alone would not remove 1125 `liveEnds` calls if every rebind still recomputes all labels.

---

## 10. OPT-3.2 correctness review status

| Item | Status |
| --- | --- |
| Outside-closure differential | Documented in [OPT-3.2 implementation report](d5d0-opt3-2-incremental-block-translation.md) — closure match; known outside-closure normalisation |
| Test-only full refresh | `setBlockPlacementRefreshModeForTests` — **Confirmed** |
| Junction closure | **Confirmed** in GDI code; C/75 stubs recipe has no junction peers |
| Full-refresh idempotence | Bench C/25 probe — outside-closure diffs documented |

Manual 9/9 acceptance does not replace these technical items; none block the triage conclusion above.

---

## 11. Measurement limitations

- Headless Playwright pointer ≠ real GPU/input stack.
- C2e `gesturePreviewCalls` accumulates across autobench sub-runs unless reset.
- `geom:liveEnds` counts `refreshSegment` work, not isolated wall time.
- Stub recipe creates **one label per segment** — diagrams with fewer labels will show a smaller 1125-class multiplier.

---

## 12. Recommended sequence (unchanged in spirit, refined)

1. **Accept OPT-3.2-T** — no OPT-3.3/3.4 until reactive/label path is in the plan (not because placement is wrong).
2. **OPT-3.2 closeout** — optional micro-fix scoped to label placement hot path *or* defer to OPT-4 if architecture prefers single solution.
3. **OPT-4** — shared preview + reactivity + **scoped label/wire invalidation**.
4. Re-benchmark pointer vs **paced P4** after any fix.

---

## 13. Working tree inventory

| Path | Role |
| --- | --- |
| `diagram-lab/src/core/benchInstrumentation.ts` | Callsite counters |
| `diagram-lab/src/core/geometry.ts` | Callsite hooks + `applyBlockPlacements` counter |
| `diagram-lab/src/bench/opt32tAutobench.ts` | In-browser triage |
| `diagram-lab/scripts/d5d0opt32t-pointer-p4-triage.ts` | Driver |
| `diagram-lab/src/bench/c2eBenchDriver.ts` | Extended diagnostics export |
| `diagram-lab/src/view/benchmark/BenchmarkCenterView.vue` | `opt32t=auto` |
| `docs/d5d0-opt3-2t-pointer-vs-p4-path-triage.md` | This report |

*(Plus uncommitted OPT-3.2 / OPT-3.2-D assets listed in git status.)*

---

## 14. Unresolved questions

1. Wall-time fraction of `geom:liveEnds` vs baseline clone vs Vue Flow vs paint (needs profiler, not counters alone).
2. Whether production diagrams with sparse labels exhibit proportionally less sticky drag (fixture sensitivity).
3. Whether `labelPlacement` can be made correctness-preserving without per-segment `refreshSegment` on stubs (engineering review).