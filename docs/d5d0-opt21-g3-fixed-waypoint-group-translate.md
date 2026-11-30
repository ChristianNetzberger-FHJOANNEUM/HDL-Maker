# G3 — Fixed waypoint rigid group translation (micro-fix)

**Status:** **ACCEPTED** — manual **7/7**, automated **PASS** (30 Nov 2026). Commit **pending**.  
**Fixture:** `diagram-lab/fixtures/reference/my-test1.json` (unchanged reference copy).  
**Closeout:** [`d5d0-opt21-closeout-report.md`](d5d0-opt21-closeout-report.md)

---

## 1. Root cause

Group drag called **`moveBlock` N times** → **N× `refreshAll`**. Manual `Port↔Port` wires with interior **`fixed: true`** were re-anchored via `pinTerminal` without rigid translation of fixed interior **x** (pre-existing at `2f0ded9`, not OPT-2.1).

---

## 2. Canonical `Waypoint.fixed`

| Situation | Behavior |
| --- | --- |
| Auto normalisation | Preserve fixed points |
| Both endpoint blocks in same group move | **Rigid translate entire polyline** (flags kept) |
| Single-block / partial move | Existing `pinTerminal` semantics |
| Stubs | `translateAttachedStubsByPortDeltas` (unchanged) |

`fixed` ≠ world-coordinate lock.

---

## 3. Implementation — atomic group translation **confirmed**

**API:** `moveBlocksGroup(doc, placements: Map<blockId, {x,y}>)`

1. Apply all block positions.  
2. Stub port deltas.  
3. For each **manual** `Port↔Port` segment with **both** ports on moved blocks: **`translateSegmentGeometry(dx, dy)`** once.  
4. **Single** `refreshAll`.

| File | Role |
| --- | --- |
| `core/geometry.ts` | `moveBlocksGroup` |
| `view/DiagramStage.vue` | Group drag preview, multi-block nudge |
| `bench/correctnessHarness.ts` | G3 + strengthened `fixed-bend-translate` |
| `bench/correctnessFixtures.ts` | `loadMyTest1Project`, constants |
| `core/gestureBaselineSelfcheck.ts` | TM + `moveBlocksGroup` |
| `docs/diagram-lab-pilot-a2-p5c-fix-terminal-geometry.md` | Policy note |

Single-block drag: **`moveBlock`** (unchanged).

---

## 4. Fixture coordinates (Δx = −100, Δy = +40, three root blocks)

**Before fix:**

```json
[{"x":1040,"y":930},{"x":510,"y":930,"fixed":true},{"x":510,"y":1195,"fixed":true},{"x":990,"y":1195}]
```

**After fix (expected and actual):**

```json
[{"x":1040,"y":930},{"x":410,"y":930,"fixed":true},{"x":410,"y":1195,"fixed":true},{"x":990,"y":1195}]
```

Control `seg_dc1369eccc14` — **PASS**. Child `doc_b783aec91bd7` serialize — **PASS**.

---

## 5. Automated regression — PASS (closeout)

| Case | Result |
| --- | --- |
| `positive/g3-my-test1-group-translate` | PASS |
| `positive/g3-partial-single-block` | PASS |
| `positive/fixed-bend-translate` | PASS (centroid) |
| C2a total | 16/16 |
| `selfcheck`, `check`, `verify:bpsk2-ref` | PASS |

---

## 6. `refreshAll()` counts (instrumented, `my-test1`)

| Path | Calls per group Δ |
| --- | ---: |
| 3× `moveBlock` (legacy) | **3** |
| `moveBlocksGroup` | **1** |

Browser not instrumented in this closeout; product path uses `moveBlocksGroup` on group drag.

---

## 7. OPT-2.1 isolation — PASS

Sheet-local TM preview + `moveBlocksGroup`: child doc unchanged; no full-project parse per preview.

---

## 8. Manual acceptance — **7/7 PASS** (user)

| R | Item | Result |
| --- | --- | --- |
| R1 | Original U-wire rigid translation | **PASS** |
| R2 | Partial selection | **PASS** |
| R3 | Repeated translation | **PASS** |
| R4 | Escape | **PASS** |
| R5 | Undo / Redo (G6) | **PASS** |
| R6 | Shift-duplicate | **PASS** |
| R7 | Hierarchy | **PASS** |

No additional defects reported.

---

## 9. Limitations

- Rigid translate only when **both** port endpoints on blocks in the **same** `moveBlocksGroup` call.  
- Not OPT-3; not browser-measured refresh reduction claim beyond Node instrumentation above.

---

## 10. Proposed commit

`D5d.0-G3 fixed waypoint group translation` — **after** OPT-2.1 commit (see closeout report §6).