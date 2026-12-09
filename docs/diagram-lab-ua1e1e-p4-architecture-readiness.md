# UA1e.1e — P4 Architecture Readiness (Mixed Shift+Drag Duplicate)

**Status:** **ACCEPTED** — P4 + Fix 1–3 complete; see [P4 closure report](diagram-lab-ua1e1e-p4-closure-report.md). P5 prep: [universal interaction readiness](diagram-lab-ua1e1e-p5-universal-interaction-readiness.md).  
**P3:** **ACCEPTED** — [P3 closure](diagram-lab-ua1e1e-p3-closure-report.md).  
**P5:** **Consolidation & Stability Review** (not Extended Transforms; no preset Restore Registry).

---

## 1. IST inventory

| Component | P4 role | Classification |
| --- | --- | --- |
| `planDuplicate` / `captureSelectionFragment` | Heterogeneous fragment capture + paste offset | **Reuse** (atomic duplicate body) |
| `unlockFreshInstances` | New instances unlocked | **Reuse** |
| `pasteFragment` / UA1e.1d connectivity closure | Internal/external wire remap | **Reuse** (no new closure rules) |
| `universalGeometryOperations` baselines + `applyMixedMoveFromBaselines` | Post-duplicate pointer move preview/commit | **Reuse** (target: duplicated refs only) |
| `effectivePointerMoveDelta` | Commit-only snap on move leg | **Reuse** |
| `mixedBodyDrag` | Homogeneous mixed **move** gesture owner | **Extend** (branch: shift = duplicate+move composite) |
| `blockDragMode` + Shift block duplicate | Homogeneous Shift+drag duplicate | **Reuse** (reference semantics) |
| `mixedBodyDrag` entry (`bodyDown`) | Currently **rejects** shift duplicate mode | **Gap** — P4 coordination |
| Shared TM / `beginSheetLocalDocumentGesture` | Single history step | **Reuse** |
| `cancelActiveDocumentGesture` + sheet baseline | Cancel teardown | **Extend** (duplicate preview instances removal) |
| `moveBlocksGroup` | Connectivity on move leg only | **Reuse** |

**Outside P4:** mixed resize, axis lock, motion constraints, object clipboard changes, new modifier keys.

---

## 2. Composition principle (F2)

P4 = **one transaction**: `planDuplicate` apply (preview IDs stable) + rigid move of **created** selection via existing mixed-move pipeline.

No second duplicate engine, geometry engine, connectivity engine, or history stack.

---

## 3. Binding semantics (F3) — locked

- Shift+Click = additive selection (unchanged).
- Shift+Drag = duplicate gesture (distinct from move); intent fixed for gesture duration.
- Duplicate includes **locked sources**; **new** instances **unlocked**; originals untouched.
- Commit selection = new instances only.
- Ctrl/Cmd+D semantics unchanged.
- **One** atomic document transaction; cancel drops all preview copies + restores full baseline.

---

## 4. Preview identity & transaction (F4)

| Question | Readiness direction |
| --- | --- |
| When are IDs created? | At duplicate **preview** apply (or first preview mutation), stable until commit/cancel |
| Port/segment/junction remap | Existing `pasteFragment` / fragment closure (UA1e.1d) |
| Move leg participants | `captureMixedMoveBaselines` on **created** refs only |
| Cancel | Remove created objects + restore selection/geometry from gesture baseline (extend Fix-1 sheet restore pattern) |
| History | Single `transact` on commit; preview does not push past stack |
| Chrome | Selection switches to duplicates after commit; preview shows both until commit per product policy (TBD in freigabe) |

**Open decision:** Whether originals stay selected during preview or duplicates are pre-selected — recommend **duplicates selected during drag** (matches homogeneous Shift+drag).

---

## 5. Connectivity (F5)

Reuse UA1e.1d fragment closure and P3 digests (`wiredGeometryDigest`, topology digests) on wired foundation fixture.

| Case | Expectation |
| --- | --- |
| Internal wires among copied blocks | Fragment closure |
| External wires | Existing duplicate rules (no new semantics) |
| Original topology | Unchanged |
| Move leg | Same `moveBlocksGroup` behaviour as P3 |

---

## 6. Gesture lifecycle (F6)

| Event | Homogeneous Shift+dup today | Mixed P4 intent |
| --- | --- | --- |
| Threshold | Block VF threshold | Reuse pending-click / mixed body threshold |
| Click w/o move | Selection only | No duplicate |
| Shift+move | Duplicate+drag | Same composition |
| Escape / pointer cancel / blur | Block duplicate cancel paths | Unified `cancelActiveDocumentGesture` |
| Sheet/project/selection change | Cancel | Same |
| vs mixed move | `mixedBodyDrag` without shift | **Shift gate** before starting move-only owner |

---

## 7. Reuse matrix (summary)

| | Move (P2) | Duplicate+move (P4) |
| --- | --- | --- |
| Fragment | — | `captureSelectionFragment` |
| Geometry | baselines apply | baselines on **new** refs |
| Connectivity | `moveBlocksGroup` | After duplicate + on move |
| Gesture owner | `mixedBodyDrag` | Extended owner or phased handoff |
| History | 1 step | 1 step |

---

## 8. Risks & decisions

| Risk | Mitigation |
| --- | --- |
| Preview ID churn | Single paste into draft per gesture |
| Partial connectivity on cancel | Full baseline restore + delete created set |
| Shift+click vs shift+drag race | Stable intent at pointerdown |
| Locked source in mixed set | `planDuplicate` includes locked refs by policy |

---

## 9. Bounded implementation proposal (when authorized)

1. Extend `mixedBodyDrag` (or adjacent) to detect shift duplicate **before** move-only capture.
2. Preview: duplicate apply → rebind selection to created refs → existing mixed move preview.
3. Commit: one `transact` wrapping duplicate+move apply.
4. Tests: headless fragment+connectivity pack extension + `/` user-path (mirror P3).
5. **No** HDL semantic changes.

Estimated product Δ: **small** (gesture orchestration + cancel cleanup); tests primary.

---

## 10. P4 acceptance matrix (automated — draft)

| ID | Requirement |
| --- | --- |
| P4-a1 | Shift+drag mixed duplicates all selected kinds |
| P4-a2 | Locked sources duplicated; new instances unlocked |
| P4-a3 | Originals unchanged (IDs, geometry, topology) |
| P4-a4 | Single history step |
| P4-a5 | Cancel removes copies + full restore |
| P4-a6 | Topology on originals unchanged (digest) |
| P4-a7 | Copied internal connectivity closed (digest) |
| P4-a8 | Move leg uses one `moveBlocksGroup` path (static + behavioural) |
| P4-a9 | Homogeneous block Shift+drag regression unchanged |

---

## 11. Manual matrix (draft)

| ID | Steps | Pass |
| --- | --- | --- |
| P4-m1 | Mixed selection + Shift+drag | Copies follow pointer; commit once |
| P4-m2 | Escape mid-drag | No copies remain |
| P4-m3 | Locked block in set | Copy unlocked; original fixed |

---

## STOP

**P4 READY FOR AUTHORIZATION** · **Not implemented**