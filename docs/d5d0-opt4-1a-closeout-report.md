# D5d.0-OPT-4.1a — Final acceptance and Git checkpoint

**Date:** 1 Dec 2026  
**Baseline:** OPT-4.0 functional freeze @ `6e38e06`  
**Package:** OPT-4.1a — closure-local baseline restoration (block move / group move preview path only)

---

## 1. User acceptance

| Item | Result |
| --- | --- |
| Manual LA1–LA13 | **13/13 PASS** |
| Reported functional defects | **0** |
| Quality gates (automated) | **4/4 PASS** (see §8) |

**Subjective performance** (ordinal, not benchmark):

| Diagram | OPT-3.2 | OPT-4.1a |
| --- | --- | --- |
| C25 | Slightly delayed | Fluid |
| C50 | Slightly delayed | Slightly delayed |
| C75 | Clearly delayed | Clearly delayed |
| C100 | Barely usable | Barely usable |

Interpretation: C25 improvement matches expectation after removing per-preview active-sheet `structuredClone`. C50–C100 remain dominated by **full-sheet presentation** (`rebindAfterProject`, `flowNodes`, `wires`, `labels`). No quantitative speedup claim.

---

## 2. Architectural improvements (4.1a)

| Layer | Before (block drag) | After (4.1a) |
| --- | --- | --- |
| Preview baseline restore | `structuredClone` entire active sheet + project graph replace | In-place **mutation hull** field restore from frozen gesture baseline |
| Active document clones / preview | 1 per preview | **0** (block move with moved-id context) |
| Geometry refresh closure | ~15 segments (C/75, 1 block) | Unchanged (OPT-3.2) |
| Presentation invalidation | Full sheet | **Unchanged** (OPT-4.1b) |
| Preview invariant \(S_k = F(S_0, \Delta_k)\) | Yes (Fix2) | Preserved |

Unchanged gestures (still full sheet clone restore): resize, port drag, shift+duplicate, topology-changing edits.

---

## 3. Technical evidence — mutation hull and identity (C/75 reference)

**Recipe:** C/75, seed 1, stubs, single-block drag (`block0`).  
**Artifact:** [`diagram-lab/benchmark-results/d5d0opt41a-c75-closure-evidence-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41a-c75-closure-evidence-2026-12-01.json) (3 previews).  
**Harness:** `npm run verify:opt41a-c75-evidence` + `runOpt41aSelfcheck` in `npm run selfcheck`.

### 3.1 Mutation hull size (by category)

| Category | Count | Notes |
| --- | ---: | --- |
| Blocks | **1** | Moved block only |
| Junctions | **0** | Stub topology; no junction endpoints in hull for this move |
| Segments | **15** | Equals `blockPlacementRefreshClosure` |
| Sheet totals | 75 / 1125 ports / 1125 segments | Hull ≪ sheet |

### 3.2 Clone and restoration instrumentation (3 previews)

| Metric | Value |
| --- | ---: |
| `projectPreviewClosureLocalRestores` | 3 |
| `projectPreviewActiveDocumentClones` | **0** |
| `projectPreviewClosureFieldsRestored` | 48 |
| `projectPreviewBaselineRestores` (full sheet) | 0 |

### 3.3 Identity preservation (same live `DiagramProject` instance)

Verified on the **live** project graph (not a separate `parseProject` copy):

| Check | Result |
| --- | --- |
| `DiagramProject` reference | Stable |
| Active `DiagramDocument` reference | Stable |
| Unrelated block (`block1`) object reference | Stable |
| Unrelated port on `block1` reference | Stable |
| Sample segment **outside** hull reference | Stable |
| Hull segment references | **Replaced** on restore via `structuredClone` into existing slots (expected; hull objects are reset each preview) |
| Inactive documents / shared symbols | Not part of hull; no clone path → references unchanged |

**Collection identity:** `blocks`, `ports`, `segments`, `junctions`, `labels` arrays on the active sheet keep the same array references; only hull element **slots** are rewritten.

**Raw vs reactive:** Headless path has no Vue proxy layer; browser `doc` ref still points at the same document object after closure preview (project ref stable).

Do **not** infer identity from a stable `project` reference alone; block/port/segment slot checks above are required.

### 3.4 Geometry and lookup costs (3 previews, headless)

| Metric | Value | Notes |
| --- | ---: | --- |
| `topologyIndexBuilds` | 1 | At gesture begin |
| `topologyIndexReuses` | 3 | Per preview |
| `workingLookupBuilds` | 3 | **Global per preview** (full sheet lookup) |
| `placementCalls` | 3 | |
| `refreshAllCalls` | **0** | OPT-3.2 preserved |
| `refreshSegmentCalls` | 45 | 15 × 3 (closure-sized) |
| `affectedClosureSegments` | 45 | Matches refresh |
| Additional label live-end refresh (full sheet) | **0** | OPT-3.2 policy retained |

**Remaining global operations (4.1a):**

- Full `buildGeometryWorkingLookup` per preview (sheet-wide indices).
- Browser: `rebindAfterProject()` after every preview (not measured headless; see §6).
- Full-sheet Vue computeds when `doc` / deps invalidate (`flowNodes`, `wires`, `labels`, `netArrowAnalyses`, derived epoch keys).

---

## 4. Transaction safety

Evidence reused from existing gates (no production scope expansion):

| Scenario | Evidence |
| --- | --- |
| Repeated displacement / trajectory \(A \to B \to A\) | `runOpt41aSelfcheck` serialization match vs full-clone path; OPT-4.0-A1-Fix2 harness in `opt4aSelfcheck` |
| Zero displacement | `opt4aSubsetSelfcheck` |
| Cancellation / interrupt | Closure cancel → `restoreActiveSheetInPlaceFromBaseline`; manual LA + gesture manager tests |
| Undo / Redo | `bench:correctness` + manual LA |
| Gesture history unchanged | Transaction manager; redo blocked while gesturing (D5b.4) |
| Partial group stationary blocks | `runOpt41aSelfcheck` junction fixture |

**Limitation (documented):** Hull segment **object** identity is not preserved across previews by design (in-place slot replace). Functional geometry and serialization invariants are what we assert.

---

## 5. Verification artifacts

| Artifact | Role |
| --- | --- |
| [`d5d0opt40a-group-pointer-verify-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt40a-group-pointer-verify-2026-12-01.json) | **OPT-4.0** canonical (timestamp `2026-12-01T09:43:53Z`, @ `6e38e06` behaviour) |
| [`d5d0opt40a-group-pointer-verify-2026-12-01-opt40-frozen.json`](../diagram-lab/benchmark-results/d5d0opt40a-group-pointer-verify-2026-12-01-opt40-frozen.json) | Frozen copy of OPT-4.0 evidence |
| [`d5d0opt40a-group-pointer-verify-2026-12-01-opt41a.json`](../diagram-lab/benchmark-results/d5d0opt40a-group-pointer-verify-2026-12-01-opt41a.json) | OPT-4.1a post-implementation pointer regression |
| [`d5d0opt41a-c75-closure-evidence-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41a-c75-closure-evidence-2026-12-01.json) | C/75 hull + instrumentation |

---

## 6. OPT-4.1b handoff (implementation not started)

### 6.1 `rebindAfterProject` today

[`DiagramStage.vue`](../diagram-lab/src/view/DiagramStage.vue) — `rebindAfterProject()`:

- Increments `recordRebindAfterProject()` (C2e instrumentation).
- Re-resolves hierarchy location, sets `doc.value` to the active sheet, filters selection to surviving block/port/segment ids, `refreshHistory()`, `syncNav()`.

**Block-drag preview path:** `projectSheetAdapter.preview` always calls `rebindAfterProject()` after `manager.preview`, even when OPT-4.1a keeps **`project` reference stable** (closure restore does not call `store.set`).

### 6.2 `flowNodes` construction and identity

`flowNodes` is a **full-sheet** `computed` over `doc.value.blocks` (paint order). Each evaluation builds **new** node descriptor objects for **every** block (ports nested per block). Dependency surface includes `selected`, `tool`, port geometry helpers, and display-text maps.

There is **no** stable node object identity across previews—Vue Flow receives a fresh derived array each invalidation.

### 6.3 Wire and label computeds

- **`wires`:** maps **all** `doc.value.segments`; depends on `netArrowAnalyses` and `wireArrowRenderEpoch` (all ports + all segment arrow overrides).
- **`labels`:** maps **all** `doc.value.labels` with runtime MathJax/markdown maps.
- Ancillary sheet-wide keys: `blockPositions`, `pinKey`, `anchors`, `bindings` — all join entire port/segment sets.

Any block coordinate change tends to invalidate the wide dependency graph, not just the moved closure.

### 6.4 Vue Flow / `BlockNode` update path

- Vue Flow `:nodes="flowNodes"` — full list diff/update per recompute.
- [`BlockNode.vue`](../diagram-lab/src/view/BlockNode.vue): `onUpdated` → `recordBlockNodeUpdate()` — counts component updates when parent props change.

### 6.5 Global reactive invalidation sources (preview)

1. `rebindAfterProject` → `doc.value = sheet` assignment (same ref but triggers downstream watchers).
2. Hull block field writes + segment `refreshSegment` mutations on `doc`.
3. Full-sheet computeds recomputing 75+ nodes, 1125 wires, 1125 labels on C/75.

### 6.6 Recommended minimal integration point for closure-local publication

**Primary hook:** `projectSheetAdapter.preview` in `DiagramStage.vue` (after successful `manager.preview`).

**Direction (4.1b):**

- When `setBlockPlacementPreviewMovedIds` is active and project/sheet identity is stable, **avoid** treating preview like a full project graph swap.
- Publish **presentation deltas** scoped to `computeBlockPlacementMutationHull` (+ dependent wire/label anchors), or incrementally patch `flowNodes`/`wires`/`labels` entries for affected ids only.
- Keep `rebindAfterProject` for commits, cancel, navigation, undo/redo, and non-block-move gestures.

**Correctness dependencies:**

- Model: closure restore → apply absolute placements must complete before presentation reads coordinates (current order preserved in `TransactionManager.preview`).
- UI: `doc.value` must remain the live mutated sheet; selection port ids must be revalidated when ports move (existing rebind filters).
- Do not skip full rebind until scoped publish proves equivalent for wire endpoints, junction markers, and label `labelPlacement` on the closure boundary.

---

## 7. Quality gates

| Gate | Result |
| --- | --- |
| `npm run check` | PASS |
| `npm run selfcheck` | PASS (includes `runOpt41aSelfcheck`) |
| `npm run bench:correctness` | PASS |
| `npm run verify:bpsk2-ref` | PASS |

Full performance benchmark suite **not** run (deferred to OPT-4.1c).

---

## 8. Implications for programme

| Step | Status |
| --- | --- |
| OPT-4.0 / 4.0-A / A3 | Accepted @ `6e38e06` |
| **OPT-4.1a** | **Accepted** — this closeout |
| OPT-4.1b local reactive publication | Next authorised package |
| OPT-4.1c quantitative C25/C50/C75 | After 4.1b |
| OPT-4.1d performance acceptance | After 4.1c |
| OPT-4.2 resize / port-drag migration | After publication pattern proven |

See also: [`d5d0-opt4-1a-local-baseline-restoration.md`](d5d0-opt4-1a-local-baseline-restoration.md), roadmap §17 in [`d5d0-opt4-0-local-preview-reactivity-architecture.md`](d5d0-opt4-0-local-preview-reactivity-architecture.md).

---

## 9. Scope compliance

No OPT-4.1b implementation, no resize/port-drag migration, no routing changes, no schema/dependency changes in this checkpoint.