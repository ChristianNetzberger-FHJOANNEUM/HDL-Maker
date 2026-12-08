# Diagram Lab — UA1e.1e Implementation Review

**Status:** **PENDING** — architecture **closed**, implementation **authorized**, no product checkpoint yet.  
**Baseline:** UA1e.1d **`45049c0`**.  
**Architecture closure docs:** preflight §14 + supplement §19 (commits through decision closure).  
**Product commit:** _none yet_. **Not pushed.**

---

## 1. Closed architecture decisions

All **OD-e1…OD-e15** and **OD-eS1…OD-eS4** binding per [preflight §14](diagram-lab-ua1e.1e-architecture-preflight.md):

- Common translation + snap anchor (union bbox top-left of **movable** set).  
- Capability vs permission split; all-locked duplicate allowed.  
- `universalGeometryOperations` + single mixed gesture owner.  
- Connectivity correct from **P1/P2**; P3 hardening only.  
- Shift+drag duplicate atomic; mixed resize/appearance blocked.

**STOP rule:** proven conflict with existing invariant → user query before continuing.

---

## 2. Implementation slices (authorized)

| Slice | Status | Notes |
| --- | --- | --- |
| **P1** | Not started | Coordinator + mixed nudge + connectivity |
| **P2** | Not started | Mixed pointer move + lifecycle |
| **P3** | Not started | Connectivity hardening regression |
| **P4** | Not started | Mixed shift+drag duplicate |
| **P5** | Not started | Consolidation + stability |

Per-slice logs (check, selfcheck, gates) → fill on implementation.

---

## 3. Planned modules (not yet in product)

| Module | Role |
| --- | --- |
| `universalGeometryOperations.ts` | Intent, participants, baseline, Δ, snap, per-kind apply |
| `DiagramStage.vue` | Mixed gesture owner; relax `mixedKindSelectionActive` blocks for authorized ops only |
| `selectionCapabilities.ts` | Mixed `move`/`nudge`/shift-dup **capability** |
| Gate 33 scripts + runners | See preflight §16 |

**Reuse:** `moveBlocksGroup`, `collectiveTranslateSnapshots`, stroke rigid translate, e1.1d fragment capture, gesture shell, `permissionForRef`.

---

## 4. Gesture ownership (target)

| Selection | Owner |
| --- | --- |
| Homogeneous blocks | Vue Flow (existing) |
| Mixed canonical | **Unified pointer pipeline** — VF drag disabled |

---

## 5. Snap semantics (binding)

Document implementation in P1: nudge step **20**; snap on → §14.1 anchor; pointer move → inventory + single baseline correction if any.

---

## 6. Lock / duplicate policy (binding)

See preflight §14.2. Implementation must allow all-locked shift+drag duplicate.

---

## 7. Connectivity evidence (to fill)

| Phase | Evidence |
| --- | --- |
| P1/P2 | Gate 33 wire cases + 32e digest patterns |
| P3 | G1/G2 + spatial probe extensions |

---

## 8. Atomicity / cancel (to fill)

Gate 33: G33-15…G33-16, G33-11; manual M-e12, M-e14, M-e27.

---

## 9. Gate 33 coverage matrix

See [acceptance §4](diagram-lab-ua1e.1e-acceptance.md) ↔ preflight G33-1…23.

---

## 10. LOC (to fill at checkpoint)

| Bucket | Lines |
| --- | ---: |
| Product coordinator | — |
| `DiagramStage.vue` Δ | — |
| Bench | — |
| Gate 33 scripts | — |

---

## 11. Risks (carried from preflight)

- Hybrid VF + pointer coordination (OD-e12).  
- Preview id stability for shift+drag duplicate.  
- Mixed pointer snap vs homogeneous unsnapped drag.  
- Performance: large selections + wire refresh.

---

## 12. Bench modularisation (UA1e.1g)

Unchanged — review deferred to e1.1g ([UA1e.1d §10](diagram-lab-ua1e.1d-implementation-review.md)).

---

## STOP

Implement per authorized slices. **No product commit** until [acceptance](diagram-lab-ua1e.1e-acceptance.md) manual PASS.