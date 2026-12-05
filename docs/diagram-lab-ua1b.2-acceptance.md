# UA1b.2 — Graphic path geometry editing (acceptance)

**Parent checkpoint:** `e84be07ee5208c4ffb828593eec9ee81bc1f2941` (UA1b.1 + Fix1)  
**Final status:** **ACCEPTED** — UA1b.2 + Fix1 + Fix2 (user sign-off)

---

## Final consolidated acceptance

| Result | Count |
| --- | --- |
| **PASS** | **64 / 64** |
| **FAIL** | **0** |
| **OPEN** | **0** |

All originally reported defects resolved. Previously open manual tests (F07, J05 / F1-G02, F1-G03) completed via Fix1/Fix2 retests. Integrated reference-project editing (**F2-11**) and SVG export after edit (**F2-12**) accepted.

### Historical acceptance rounds (preserved)

| Round | PASS | FAIL | OPEN |
| --- | --- | --- | --- |
| UA1b.2 (initial) | 57/64 | 5 | 2 |
| UA1b.2-Fix1 | 33/36 | 1 | 2 |
| UA1b.2-Fix2 | 12/12 | 0 | 0 |

---

## 1. Initial manual acceptance (preserved)

| Result | Count |
| --- | --- |
| **PASS** | **57 / 64** |
| **FAIL** | **5** |
| **OPEN** | **2** |

| Area | Score |
| --- | --- |
| A Move | 5/5 |
| B Vertex move | 6/6 |
| C Insert | 5/5 |
| D Delete | 6/6 |
| E Resize | 8/10 |
| F Special cases | 4/7 |
| G Gestures / cancel | 6/6 |
| H Undo/Redo | 7/7 |
| I Integration | 6/7 |
| J Persist / export | 4/5 |

### Failed tests (initial)

| ID | Issue | Resolution |
| --- | --- | --- |
| **E08** | Rectangle corner resize handles blocked | Fix1 — object/vertex editing states |
| **E09** | Triangle resize handles blocked | Fix1 |
| **F01** | Horizontal line resize blocked | Fix1 |
| **F02** | Vertical line resize blocked | Fix1 |
| **I04** | Freehand preview / commit regression | Fix1 — stage pointer routing |

### Open tests (initial)

| ID | Resolution |
| --- | --- |
| **F07** | Passed in Fix1 retest (200% zoom) |
| **J05** | Passed in Fix2 (F2-11, F2-12) |

### Additional investigation (initial)

| ID | Observation | Resolution |
| --- | --- | --- |
| **B06** | Vertex dragged onto another appeared to remove a vertex | Fix1 — `validateVertexMove` |

---

## 2. Fix1 manual acceptance (preserved)

| Result | Count |
| --- | --- |
| **PASS** | **33 / 36** |
| **FAIL** | **1** |
| **OPEN** | **2** |

| ID | Issue | Resolution |
| --- | --- | --- |
| **F1-B06** | Shift corner resize jumped to square | Fix2 — `resizeBoxProportional` |
| **F1-G02** | Reference project editing | Fix2 F2-11 |
| **F1-G03** | Reference SVG export after edit | Fix2 F2-12 |

---

## 3. Fix2 manual acceptance (final)

| Result | Count |
| --- | --- |
| **PASS** | **12 / 12** |
| **FAIL** | **0** |
| **OPEN** | **0** |

| ID | Criterion | Result |
| --- | --- | --- |
| F2-01 | Landscape rectangle enlargement | PASS |
| F2-02 | Landscape rectangle reduction | PASS |
| F2-03 | Portrait proportional resize | PASS |
| F2-04 | Four corners + fixed anchors | PASS |
| F2-05 | Concave polygon proportional | PASS |
| F2-06 | Diagonal line proportional | PASS |
| F2-07 | Dynamic Shift switching | PASS |
| F2-08 | Free X/Y resize | PASS |
| F2-09 | Undo/Redo + Esc | PASS |
| F2-10 | Block/image/group resize regression | PASS |
| F2-11 | Artwork reference integrated editing | PASS |
| F2-12 | Save/Reopen + SVG export | PASS |

---

## 4. Interaction model (accepted)

### Two editing states (Select tool)

| State | UI | Actions |
| --- | --- | --- |
| **Object** (default) | Dashed bounds + square resize hits | Move stroke, resize (Shift = **proportional aspect**), delete path |
| **Vertex** | Round vertex hits | Vertex move/insert/delete |

**Switching:** **Obj** / **Vtx** toolbar; **Tab**; dbl-click insert → vertex mode; **Esc** (no gesture) → object mode. Not serialized.

### Future (documentation only)

**Selection cycling** for overlapping objects — UA1e+; see architecture doc.

---

## 5. Root causes (summary)

| Fix | Defect | Cause |
| --- | --- | --- |
| Fix1 | E08/E09/F01/F02 | Overlapping vertex + resize hits |
| Fix1 | B06 | Silent dedup via `canonicalizeGraphicPathFromWorld` on vertex drag |
| Fix1 | I04 | Stage capture did not forward ink `pointermove` / `pointerup` |
| Fix2 | F1-B06 / E04 | `resizeBoxUniform` (square w=h) used instead of aspect-ratio scaling |

**Square-constrained resize** (`resizeBoxUniform`) remains for circles/blocks; graphic paths use **`resizeBoxProportional`** when Shift is held.

---

## 6. Reference project

| Item | Path |
| --- | --- |
| Canonical reference | `diagram-lab/fixtures/artwork-reference/ua1a-artwork-reference.diagram.json` |
| D5e SVG (materialize) | `diagram-lab/export-artifacts/ua1a-artwork-reference-d5e.svg` |
| Regenerate | `npm run materialize:ua1a-reference` (in `diagram-lab`) |
| Optional local workcopy (not in git) | `ua1b2-editing-workcopy.diagram.json` — for manual edits only |

---

## 7. Automated regression gates (final)

Nine gates — all **PASS** at checkpoint (pre-commit run):

| # | Gate |
| --- | --- |
| 1 | `npm run check` |
| 2 | `npm run selfcheck` |
| 3 | `npm run build` |
| 4 | `npm run verify:d5e` |
| 5 | `npm run verify:d5e-visual` (+ negative) |
| 6 | `npx tsx scripts/d5d0-ua1b-graphic-path-smoke.ts` |
| 7 | `npx tsx scripts/d5d0-ua1b2-graphic-path-edit-smoke.ts` |
| 8 | `npx tsx scripts/d5d0-freehand-regression.ts` |
| 9 | `npx tsx scripts/d5d0-g1g2-group-workflow-check.ts` |

---

## 8. Accepted scope

Whole-path move; vertex move/insert/delete; free X/Y resize; arbitrary-aspect proportional resize; baseline gestures; Shift modifier; object/vertex modes; topology validation; undo/redo; sheet isolation; degenerate H/V paths; freehand regression fix; persistence, Fit View, SVG export; tests and docs.

**Deferred:** UA1b.3 (multi-select, clipboard, duplicate, lock); UA1e (freehand edit, mixed ops); selection cycling (architecture only).

---

## 9. Completion checklist

- [x] Initial 57/64 documented
- [x] Fix1 33/36 documented
- [x] Fix2 12/12 documented
- [x] Consolidated 64/64 ACCEPTED
- [x] Automated gates (9/9)
- [x] Local Git checkpoint authorized