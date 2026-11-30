# D5d.0-OPT-2.2-M8 — Canonical block translation (same-owner wires)

**Status:** **ACCEPTED** — manual **5/5**; automated **PASS**. Commit **pending** (with M8 package §closeout).  
**Fixture:** `diagram-lab/fixtures/reference/my-test1-m8-hierarchical-boundary.json`  
**G3 fixture:** `my-test1.json` — unchanged.

---

## 1. Manual acceptance — 5/5 PASS (user)

| R | Criterion | Result |
| --- | --- | --- |
| R1 | Original M8 defect | **PASS** |
| R2 | Repeated translation | **PASS** |
| R3 | G3 regression | **PASS** |
| R4 | Escape / Undo / Redo | **PASS** |
| R5 | Mixed gestures | **PASS** |

---

## 2. Root cause (confirmed)

G3 added rigid translation only in `moveBlocksGroup` when **N>1** (`size === 1` delegated to `moveBlock`).  
`moveBlock` used `refreshAll` → `pinTerminal` without rigid translate of fixed interior points on **same-block** manual Port↔Port loops.

**Not** hierarchy-specific; **not** OPT-2.2 regression.

---

## 3. Implementation

| File | Change |
| --- | --- |
| `core/geometry.ts` | **`applyBlockPlacements(doc, placements)`** — canonical N≥1 |
| | `moveBlock` / `moveBlocksGroup` → thin wrappers |
| | Removed cardinality-one bypass |
| `bench/correctnessFixtures.ts` | M8 ids + `loadMyTest1M8Project()` |
| `bench/correctnessHarness.ts` | `positive/m8-same-owner-child-boundary` |
| `core/gestureBaselineSelfcheck.ts` | M8 polyline checks |

### Algorithm

1. Capture port anchors; record block positions before move.  
2. Apply all placements (skip locked).  
3. `translateAttachedStubsByPortDeltas` (stubs **once**).  
4. For each manual Port↔Port with both port owners ∈ placement set: if **equal** Δ on both owners → `translateSegmentGeometry` (fixed flags kept).  
5. **One** `refreshAll`.

### Endpoint rules

| Case | Behaviour |
| --- | --- |
| Same block, both ports moved together | Rigid (M8) |
| Distinct blocks, same Δ (group drag) | Rigid (G3) |
| Unequal Δ on two moved blocks | No rigid wire; `refreshAll` rubber-band |
| Only one endpoint’s block moved | Partial semantics (G3 harness) |

---

## 4. Fixture coordinates (Δx=−40, Δy=−20)

**Before** (block 70,50):

```json
[{"x":150,"y":102.5},{"x":230,"y":102.5,"fixed":true},{"x":230,"y":210,"fixed":true},{"x":50,"y":210,"fixed":true},{"x":50,"y":102.5,"fixed":true},{"x":70,"y":102.5}]
```

**After (expected & actual):**

```json
[{"x":110,"y":82.5},{"x":190,"y":82.5,"fixed":true},{"x":190,"y":190,"fixed":true},{"x":10,"y":190,"fixed":true},{"x":10,"y":82.5,"fixed":true},{"x":30,"y":82.5}]
```

**Block:** (30, 30).

---

## 5. `refreshAll` count

**1** per `moveBlock` / `moveBlocksGroup` call (unchanged count; semantics fixed).

---

## 6. Automated regression

| Test | Result |
| --- | --- |
| `positive/m8-same-owner-child-boundary` | **PASS** |
| G3 cases | **PASS** |
| `selfcheck` M8 lines | **PASS** |
| C2a total | **13+4 PASS** |

---

## 7. Relationship to G3

G3 was **incomplete** for N=1 and same-owner wires. M8 **completes** canonical placement without separate product entry points.

---

## 8. Limitations

- Unequal per-block Δ in one placement map: no full rigid translate on interconnecting wires (by design).  
- OPT-3: still full `refreshAll` on active sheet per step.

---

## 9. Proposed commit

`D5d.0-M8 canonical single and multi-block translation` — after OPT-2.2 commit (see [`d5d0-opt22-opt-closeout-report.md`](d5d0-opt22-opt-closeout-report.md)).