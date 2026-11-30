# D5d.0-OPT-2.1 — Sheet-local gesture baseline (block drag)

**Status:** **ACCEPTED** — manual + structural (30 Nov 2026). Commits **pending authorization**.  
**Parent:** OPT-2 Rev. 2; base `2f0ded9`.  
**G3:** Accepted separately — see [`d5d0-opt21-g3-fixed-waypoint-group-translate.md`](d5d0-opt21-g3-fixed-waypoint-group-translate.md) and [`d5d0-opt21-closeout-report.md`](d5d0-opt21-closeout-report.md).

---

## 1. Mutation closure (block drag)

| Domain | Block move / duplicate drag |
| --- | --- |
| Active `DiagramDocument` | **Mutates** |
| Other `documents[]` | **Read-only** (alias baseline) |
| `components[]`, project meta | **Untouched** |

Sheet-local: `beginDocumentGesture({ previewRestore: 'sheet-local' })` on block drag (incl. shift-duplicate). Other gestures: full-project preview restore unchanged.

---

## 2. State ownership

| Artefact | Role |
| --- | --- |
| `gesture.baseline` string | Commit compare |
| `GestureBaselineHandle` | Parsed once at `begin` |
| Inactive docs | Frozen baseline **references** |
| Active doc | `structuredClone` per preview |

Modules: `gestureBaseline.ts`, `transaction.ts`, `editingInstrumentation.ts`, `DiagramStage.vue`, `nodeMeasure.ts`, `gestureBaselineSelfcheck.ts`.

---

## 3. Structural acceptance (mandatory) — PASS

| Criterion | Result |
| --- | --- |
| Zero full-project `parseProject` per sheet-local preview | **PASS** |
| Zero inactive-sheet deep clones | **PASS** |
| One active document clone per preview | **PASS** |
| Inactive serialize unchanged (hierarchical fixture) | **PASS** |

---

## 4. Manual acceptance — PASS

| # | Criterion | Result |
| --- | --- | --- |
| Block drag / bench fluidity | User (via G3 session) |
| Shift+duplicate | **R6 PASS** |
| Escape | **R4 PASS** |
| Undo/Redo (**G6**) | **R5 PASS** |
| Hierarchical child sheet | **R7 PASS** |
| Resize/port (unmigrated path) | User — unchanged full-restore |

**G3 manual R1–R7** covers product group drag, partial selection, escape, undo, duplicate, hierarchy on `my-test1.json`.

---

## 5. Automated regression — PASS

| Suite | Result |
| --- | --- |
| `gestureBaselineSelfcheck` | PASS |
| C2a harness | **16/16** (incl. G3 cases — see G3 doc) |
| P3 `bench:correctness` parity | PASS |
| Gates: check, selfcheck, verify:bpsk2-ref | PASS (closeout run) |

---

## 6. Performance — Node P3 (single-block, sheet-local)

**Artifact:** `diagram-lab/benchmark-results/d5d0opt21-c2d3-node-subset-2026-11-30.json`  
**Protocol:** C2d.3 P3, 60 steps, cancel batch; **before** = `d5d0c2d3-editing-2026-11-29.json` (full parse per preview).  
**G3:** Does not change these numbers (same TM preview path for single-block programmatic drag).

| Recipe | Before ms/step | After ms/step | Δ |
| --- | ---: | ---: | ---: |
| C/25 | 2.02 | 2.39 | +18 % |
| C/50 | 2.58 | 2.95 | +15 % |
| C/75 | 6.81 | 8.27 | +21 % |

### 6.1 Why C/75 single-sheet regressed

| Cost bucket | Effect |
| --- | --- |
| **`begin`** | One `captureGestureBaseline` (full parse + freeze) |
| **Each preview** | `structuredClone` of whole only sheet ≈ same order as `parseProject` |
| **Unchanged** | `moveBlock` + `refreshAll` per step |
| **Not measured in P3** | `rebindAfterProject` (browser only) |

**Development goal** (faster single-sheet Node P3): **not met**. **Structural goal** (no full-project parse per preview; hierarchical scale): **met** (§7).

### 6.2 Phase attribution (conceptual, C/75)

| Phase | Dominance |
| --- | --- |
| Baseline restore (sheet-local clone) | Large share of Node P3 step |
| `moveBlock` + `refreshAll` | Remainder — OPT-3 target |
| `begin` amortised | Small per-step but non-zero |
| Browser `rebind` | Not in P3 |

---

## 7. Hierarchical scaling — PASS (development goal)

20 documents, 1× active C/50 + 19× inactive C/50:

| Metric | Full parse | Sheet-local |
| --- | ---: | ---: |
| Isolated baseline restore | ~86 ms | ~2.4 ms |
| Inactive clones per preview | N−1 full | **0** |

---

## 8. Browser P4 (reference — pre OPT-2.1)

Frozen `d5d0c2d3-editing-2026-11-29.json` browser primary, **parseProject baseline era**:

| Recipe | P4 ms/step | Node P3 ms/step |
| --- | ---: | ---: |
| C/25 | 16.45 | 2.02 |
| C/50 | 25.57 | 2.58 |
| C/75 | 96.35 | 6.81 |

**Post OPT-2.1 browser:** Not remeasured in closeout — TM parse removed; P4 still includes rebind/Vue. Optional post-commit spot-check recommended, not full C2d.3.

**G3 browser:** May reduce `refreshAll` per group-preview step (see G3 doc); not measured in browser here.

---

## 9. G3 relationship

Pre-existing geometry defect; **not** caused by sheet-local baseline. Fixed by **`moveBlocksGroup`** in separate commit. Product group drag uses sheet-local TM + atomic geometry.

---

## 10. Rollback

Revert OPT-2.1 commit; G3 revert separately if needed.

---

## 11. Next

**OPT-2.2** (resize/port sheet-local) — see `d5d0-opt2-2-resize-port-baseline-migration.md` → OPT-3 → OPT-4.

## 12. Phase A commits

| Package | Hash |
| --- | --- |
| OPT-2.1 | `f04f325` |
| G3 | `9898054` |