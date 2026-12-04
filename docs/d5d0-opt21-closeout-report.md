# D5d.0 — OPT-2.1 + G3 closeout report (commit authorization pending)

**Date:** 30 Nov 2026  
**Base commit:** `2f0ded9` (Resize-Dedup accepted)  
**Commits:** OPT-2.1 **`f04f325`**, G3 **`9898054`** (local, no push).  
**Status:** Manual acceptance **complete**. Automated gates **PASS**.

---

## 1. Acceptance summary

| Package | Manual | Automated | Performance (structural) |
| --- | --- | --- | --- |
| **OPT-2.1** sheet-local block drag | Criteria satisfied (user + G3 R1–R7 covers product flows) | PASS | Hierarchical structural PASS; single-sheet Node goal not met |
| **G3** fixed waypoint group translate | **7/7 PASS** (R1–R7) | **16/16** C2a | `refreshAll` 3→1 on `my-test1` group Δ (instrumented) |

**G6 / Undo-Redo:** Closed via **G3 R5** (manual) + C2a `fixed-bend-undo-redo` + TM selfcheck.

---

## 2. Regression gates (combined working tree, closeout run)

| Gate | Result |
| --- | --- |
| `npm run check` | **PASS** |
| `npm run selfcheck` | **PASS** (incl. OPT-2.1 + G3 blocks) |
| `npm run bench:correctness` | **PASS** — 12 positive + 4 negative |
| `npm run verify:bpsk2-ref` | **PASS** |

Frozen artifacts (`d5d0c2e-pointer-gesture-2026-11-29.json`, BPSK refs): **untouched**.

---

## 3. G3 technical closeout

**Full report:** [`d5d0-opt21-g3-fixed-waypoint-group-translate.md`](d5d0-opt21-g3-fixed-waypoint-group-translate.md)

### 3.1 Implementation confirmed

| Question | Answer |
| --- | --- |
| Atomic group translation? | **Yes** — `moveBlocksGroup()` in `geometry.ts` |
| Product path? | **Yes** — `DiagramStage` group drag preview + multi-block nudge |
| Before (fixture `seg_442bf12a02f0`) | `(510,890 fixed)`, `(510,1155 fixed)` after broken group move |
| After | `(410,930 fixed)`, `(410,1195 fixed)` — exact expected polyline |
| `fixed` semantics | Protection from auto-normalisation, **not** world lock; rigid translate when both endpoint blocks in group |

### 3.2 `refreshAll()` reduction (G3 only, instrumented)

| Path | Calls per one group Δ on `my-test1` (3 blocks) |
| --- | ---: |
| Legacy: 3× `moveBlock` | **3** |
| `moveBlocksGroup` | **1** |

G3 does **not** reduce OPT-2.1 baseline restore cost. Single-block drag still **1× `refreshAll`** per preview step.

### 3.3 Automated regression

- `positive/g3-my-test1-group-translate` — exact coordinates  
- `positive/g3-partial-single-block` — partial endpoint semantics preserved  
- `positive/fixed-bend-translate` — centroid rigid translation via group API  
- TM sheet-local + `moveBlocksGroup` in `gestureBaselineSelfcheck`  
- Fixture: `diagram-lab/fixtures/reference/my-test1.json` (unchanged bytes vs user export)

### 3.4 Manual acceptance (user)

| R | Result |
| --- | --- |
| R1 Original U-wire | **PASS** |
| R2 Partial selection | **PASS** |
| R3 Repeated translation | **PASS** |
| R4 Escape | **PASS** |
| R5 Undo / Redo | **PASS** |
| R6 Shift-duplicate | **PASS** |
| R7 Hierarchy | **PASS** |

---

## 4. OPT-2.1 final performance verification

**Full report:** [`d5d0-opt2-1-sheet-local-baseline-implementation.md`](d5d0-opt2-1-sheet-local-baseline-implementation.md)

### 4.1 Measurement timeline

| When | What changed | Node P3 measured? | Browser P4 measured? |
| --- | --- | --- | --- |
| 29 Nov (frozen) | `parseProject` per preview | Yes — `d5d0c2d3-editing-2026-11-29.json` | Yes — same artifact |
| 30 Nov probe | Sheet-local + `parseProject` baseline removed on P3 path | Yes — `d5d0opt21-c2d3-node-subset-2026-11-30.json` |
| After G3 | `moveBlocksGroup` (geometry only) | **Not re-run** — G3 does not alter TM baseline path |
| Browser post OPT-2.1 | Sheet-local + rebind | **Not re-run** in this closeout (see §4.3) |

### 4.2 Node P3 — `blockDragPreview` ms/step (60 steps, single-block, sheet-local)

| Recipe | Before (29 Nov, full parse preview) | After OPT-2.1 probe | Δ |
| --- | ---: | ---: | ---: |
| C/25 | 2.02 | 2.39 | +18 % |
| C/50 | 2.58 | 2.95 | +15 % |
| C/75 | 6.81 | 8.27 | **+21 %** |

**Why C/75 regressed on Node P3 (single sheet):**

1. **`begin`:** one `captureGestureBaseline` = full `parseProject` + freeze (paid once per gesture, amortised over 60 steps in batch but adds fixed overhead).  
2. **Each preview:** `structuredClone` of **entire** only document (same order of work as parse for single-doc projects).  
3. **Unchanged:** `moveBlock` + `refreshAll` per step (dominant at C/75).

**Phase split (C/75, order of magnitude):** baseline restore ~tens of % of P3 step; geometry refresh remainder — identical bottleneck class to pre-OPT-2; **hierarchical** projects benefit from inactive-sheet alias (§4.4).

**Verdict:** Single-sheet Node **development goal not met**; **structural acceptance met** (no full-project parse per preview). Browser wall time dominated by rebind (OPT-4), not this delta.

### 4.3 Browser P4 — reference only (pre OPT-2.1)

Frozen C2d.3 browser primary (`2026-11-29`), **full `parseProject` baseline** era:

| Recipe | P4 ms/step (median) | Node P3 ms/step (same day) | P4/P3 ratio |
| --- | ---: | ---: | ---: |
| C/25 | 16.45 | 2.02 | ~8× |
| C/50 | 25.57 | 2.58 | ~10× |
| C/75 | 96.35 | 6.81 | ~14× |

**Post OPT-2.1 browser:** Not remeasured here — expect sheet-local to remove parse cost from TM slice; **rebind + Vue** still dominates P4. Recommend optional **spot-check** after commit (C/75, 10 preview steps), not full C2d.3 rerun.

**G3 browser impact:** Group drag may reduce `refreshAll` calls per preview step (3→1 when N blocks move); not quantified in browser in this closeout.

### 4.4 Hierarchical structural counters (OPT-2.1)

20-doc fixture (1× active C/50 + 19× inactive C/50):

| Metric | Full parse baseline | Sheet-local preview |
| --- | ---: | ---: |
| Baseline restore (isolated) | ~86 ms | ~2.4 ms |
| Inactive deep clones / preview | all docs | **0** |
| `projectPreviewBaselineRestores` / preview | 1 | **0** |

### 4.5 Instrumentation counters (sheet-local block drag, diagnostic)

Per preview: `projectPreviewSheetLocalRestores` +1, `projectPreviewActiveDocumentClones` +1, `projectPreviewInactiveDocumentAliases` += (N−1) inactive docs.

---

## 5. OPT-2.1 isolation after G3

| Invariant | Status |
| --- | --- |
| Active sheet only mutated | **PASS** |
| Baseline immutable during gesture | **PASS** |
| Inactive sheets not deep-cloned | **PASS** |
| Child doc on hierarchical fixture | **PASS** |
| G3 uses same preview entry (`moveBlocksGroup` inside sheet apply) | **No conflict** |

---

## 6. Proposed two-commit split

### Commit 1 — `D5d.0-OPT-2.1 sheet-local gesture baseline`

**Purpose:** Sheet-local TM baseline; block drag only; no G3 geometry.

| Include | Exclude |
| --- | --- |
| `src/core/gestureBaseline.ts` | `moveBlocksGroup` in `geometry.ts` |
| `src/core/transaction.ts` | G3 harness cases + `my-test1.json` |
| `src/core/editingInstrumentation.ts` | `moveBlocksGroup` in `DiagramStage` preview loop |
| `src/core/gestureBaselineSelfcheck.ts` (OPT-2.1 tests only)* | G3 section in selfcheck** |
| `src/bench/nodeMeasure.ts`, `engine.ts` | |
| `DiagramStage`: `beginDocumentGesture({ sheet-local })` | |
| Docs: `d5d0-opt2-gesture-baseline-architecture.md`, OPT-2.1 impl (sans G3 closeout) | |
| `tsconfig.json` `resolveJsonModule` only if needed for OPT-2.1 alone | |
| `d5d0opt21-c2d3-node-subset-2026-11-30.json` | |

\* **Practical note:** Current tree combines G3 tests in the same files. **Recommended:** apply Commit 1 from a patch that excludes G3 hunks, **or** accept Commit 1 = full OPT-2.1 code with Commit 2 empty if you prefer single functional commit — **preferred split below**.

**Preferred (sequential on current tree):**

1. **Commit 1:** All OPT-2.1 baseline files **including** `DiagramStage` sheet-local begin, **but** keep group preview as **sequential `moveBlock`** temporarily — *only if splitting history matters*.  
2. **Commit 2:** G3 geometry + `moveBlocksGroup` wiring + fixture + harness + docs.

**Current working tree (simpler for review):**

1. **Commit 1:** `gestureBaseline.*`, `transaction.ts`, `editingInstrumentation.ts`, `nodeMeasure.ts`, `engine.ts`, `DiagramStage` sheet-local **only** — *requires temporary revert of `moveBlocksGroup` calls for strict split*, **or**  
2. **Commit 1 + 2 as documented:**  
   - **Commit A:** OPT-2.1 architecture (list above minus geometry/harness/fixture/g3 doc)  
   - **Commit B:** `geometry.ts` `moveBlocksGroup`, remaining `DiagramStage`, `correctness*`, `fixtures/`, G3 docs, `p5c` note, G3 selfcheck lines

**Files unique to Commit B (reviewable):**

```
diagram-lab/src/core/geometry.ts          # moveBlocksGroup + helpers
diagram-lab/src/view/DiagramStage.vue     # moveBlocksGroup in drag/nudge (delta on top of sheet-local)
diagram-lab/src/bench/correctness*.ts
diagram-lab/fixtures/reference/my-test1.json
diagram-lab/src/core/gestureBaselineSelfcheck.ts  # G3 TM block (or entire file if Commit A omits it)
docs/d5d0-opt21-g3-fixed-waypoint-group-translate.md
docs/diagram-lab-pilot-a2-p5c-fix-terminal-geometry.md  # G3 paragraph
```

**Shared files (both concerns):** `DiagramStage.vue`, `gestureBaselineSelfcheck.ts`, `selfcheck.ts` — review as **Commit B** deltas if Commit A lands first.

---

## 7. Remaining limitations / next packages

| Item | Owner |
| --- | --- |
| Resize / port → sheet-local | OPT-2.2 (after commits) |
| Single-sheet preview speed | OPT-3 |
| Browser P4 post OPT-2.1 measurement | Optional spot-check |
| Incremental `refreshAll` | OPT-3 |
| `rebindAfterProject` | OPT-4 |

---

## 8. Authorization requested

1. **Two commits** as §6 (messages: `D5d.0-OPT-2.1 sheet-local gesture baseline` / `D5d.0-G3 fixed waypoint group translation`)  
2. **No push** until user directs  
3. Proceed **OPT-2.2** after commits on `main`

---

## 9. Document index

| Doc | Role |
| --- | --- |
| This file | Consolidated closeout |
| `d5d0-opt2-1-sheet-local-baseline-implementation.md` | OPT-2.1 technical + performance |
| `d5d0-opt21-g3-fixed-waypoint-group-translate.md` | G3 technical + 7/7 manual |
| `d5d0-opt2-gesture-baseline-architecture.md` | Accepted architecture |