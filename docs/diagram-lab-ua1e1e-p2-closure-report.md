# UA1e.1e — P2 Abschlussbericht (mixed pointer move)

**Date:** 2026-12-08  
**Slice:** P2 — universal **mixed pointer move** + Fix 1 (block body entry, atomic cancel)  
**Product baseline:** P1 checkpoint **`3362990`** · **P2 checkpoint:** *(this closure commit)* · **No push**

---

## Entscheidung

| Gate | Status |
| --- | --- |
| **P1** | **ACCEPTED** (`3362990`) |
| **P2** | **ACCEPTED** (manual 13/13 + Fix 1 10/10) |
| **P3** | **READINESS** — [diagram-lab-ua1e1e-p3-architecture-readiness.md](diagram-lab-ua1e1e-p3-architecture-readiness.md) |
| **P4–P5** | Not authorized |

---

## 1. Produktumfang

- Mixed **pointer move** for block + graphic path + stroke via **`mixedBodyDrag`** + `universalGeometryOperations` (baseline-relative preview, commit-only 2D snap).
- Shared connectivity: **`moveBlocksGroup`** per apply (same as P1 nudge).
- Fix 1: Vue Flow **selectable** mixed blocks (`mixed-body-move`), full sheet cancel restore, block-body pointer entry.

**Out of scope (unchanged):** mixed resize/appearance, Shift+drag duplicate (P4), axis lock, plugins.

---

## 2. Manuelle Abnahme

| Matrix | Result |
| --- | --- |
| Original P2 (m1–m13) | **13/13 PASS** (incl. m11/m12 after Fix 1) |
| Fix 1 (F1-m11…F1-reg, **F1-B2…B5**) | **10/10 PASS** |

---

## 3. RCA Fix 1

| FAIL | Cause | Fix |
| --- | --- | --- |
| **P2-m11** | VF `pointer-events: none` when mixed blocks not `draggable`/`selectable` | `selectable: true` + cursor class; capture `bodyDown` |
| **P2-m12** | `restoreActiveSheetInPlaceFromBaseline` omitted paths/strokes | Full `DiagramDocument` field restore |

---

## 4. Lifecycle coverage (closure check)

| Scenario | Product path | Mechanism | Automated | Restore / cleanup |
| --- | --- | --- | --- | --- |
| **Escape** | `onKey` → `cancelActiveDocumentGesture` | Shared TM/ES `cancel` + `stopMixedBodyGestures` | Fix1-B1 user-path | Full baseline; no history if noop |
| **Pointer cancel** | `onMixedBodyCancel` → `finishMixedBodyGesture(false)` | Same | Fix1-B1 (path drag) | Same |
| **Lost pointer capture** | Window listeners cleared on end/cancel | `stopMixedBodyGestures` releases capture | — | Document via `edits().cancel()` |
| **Window blur / hide** | `onWindowBlur` → `hasPhysicalDocumentGesture` | Shared cancel | Closure fix: **`mixedBodyDrag` in physical set** | Full sheet restore |
| **Sheet / hierarchy nav** | `showLocation` → `cancelActiveDocumentGesture` | Shared; selection from view memory | Hierarchy user-path (31) | No cross-sheet selection restore |
| **Project open / file load** | `rebindAfterProject`; load clears gesture | Shared | Gates 1–32 | History rebound |
| **Selection change** | `watch(selection)` → cancel if gesturing & !physical | Shared | Smoke / mixed paths | Cancel gesture |
| **Component unmount** | `onUnmounted` → `cancelActiveDocumentGesture` | Shared | — | Listeners removed |

**Note:** Gate **33** remains **P1+P2 partial** for full UA1e.1e slice matrix. Lifecycle rows B2–B4 (snap off-grid cancel, locked mix, per-body cancel) are **bench-light** — see Fix1 user-path + §14 implementation review.

---

## 5. Atomic sheet restoration (architecture, P5)

Fix 1 extended **explicit field list** in `restoreActiveSheetInPlaceFromBaseline`. **Not** schema-driven yet — future kinds need a **shared restore participant** ([supplement §14](diagram-lab-extensible-geometric-authoring-architecture-supplement.md)). No refactor in P2 closure.

---

## 6. Reuse balance

| Layer | Reused | Added |
| --- | --- | --- |
| P1 core | `movableUnionTopLeft`, `moveBlocksGroup`, `applyGeometryPlan`, transactions | `effectivePointerMoveDelta`, baselines apply |
| UI | Pending-click bridge, Fix-1 VF guards | `mixedBodyDrag`, selectable mixed nodes |
| Tests | Gate 30/33 smoke, mixed-move path | Fix1 user-path, bench cancel probe |

---

## 7. LOC vs `3362990` (working tree at closure)

| Area | Lines (approx.) |
| --- | ---: |
| Product (`diagram-lab/src`) | +270 |
| Tests/scripts | +400 |
| Docs (UA1e.1e closure) | +450 |

*(Excludes incidental D5e fixture churn if present locally.)*

---

## 8. Automatisierte Regression

| Step | Result |
| --- | --- |
| `npm run check` / `selfcheck` / `build` | PASS (closure run) |
| Gates 1–33 + dev/preview UA1e.1e user-paths | PASS |

---

## 9. Verbleibende Risiken

- Sheet restore still **enumerated** — new document arrays need explicit inclusion until P5 registry.
- Gate 33 does not exhaust all P2 lifecycle permutations (B2–B4 manual/bench-light).
- Preview infra flakes (retry documented in P1) — not product defects.

---

## 10. P3 readiness

See dedicated [P3 architecture readiness](diagram-lab-ua1e1e-p3-architecture-readiness.md). P2 already uses connectivity infrastructure; P3 = targeted hardening + gap closure.

---

## STOP

**P2 ACCEPTED** · **P3 prepared, not implemented** · **No push**