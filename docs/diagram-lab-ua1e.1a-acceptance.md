# Diagram Lab — UA1e.1a Canonical Selection Foundation

**Status:** **PENDING** — awaiting manual user acceptance (M-e1.1a).  
**Preflight:** [UA1e.1 architecture preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) (OD-1–OD-7 + supplementary interaction-domain / mutation notes accepted).  
**Baseline:** `6c4231b`. **No product commit.** **No push.**

---

## 1. Architecture decisions and docs checkpoint

| Item | State |
| --- | --- |
| OD-1–OD-7 | Binding in preflight (Variant B, W-S1, interaction domain rules) |
| UA1e.1b scope | Mixed-type **additive** Shift/Alt click — **e1.1b only** (preflight D10 updated) |
| Docs checkpoint | `diagram-lab-ua1e.1-universal-selection-architecture-preflight.md` updated (local; docs commit optional per user) |

---

## 2. Canonical selection owner

| Property | Value |
| --- | --- |
| **Owner** | `canonicalSelection: Ref<ObjectRef[]>` in `DiagramStage.vue` via `createUniversalSelectionOwner()` |
| **Identity** | `kind` + `id` (`universalSelection.refKey`) |
| **Order** | First-occurrence order; deduped |
| **Persistence** | View state only — not in diagram JSON |

---

## 3. Module structure

| Module | Role | ~LOC |
| --- | --- | ---: |
| `src/core/universalSelection.ts` | Pure ops: set/add/toggle/remove/prune/homogeneous kinds, derived views | 109 |
| `src/core/selectionCapabilities.ts` | Capability vs permission (lock policy) | 83 |
| `src/view/universalSelectionOwner.ts` | Canonical ref + `customRef` legacy id sets | 119 |
| `src/export/ua1e1UniversalSelectionSelfcheck.ts` | Selfcheck | 85 |
| `scripts/d5d0-ua1e1-universal-selection-smoke.ts` | Gate 29 | 161 |
| `DiagramStage.vue` | Wiring, probes, bench hooks | +~60 Δ |
| `c2eBenchDriver.ts` / `browserAdapter.ts` | Driver introspection | +~50 Δ |

---

## 4. Selection operations (canonical API)

| Operation | Implementation |
| --- | --- |
| Set homogeneous ids | `setHomogeneousKindIds` / legacy `.value = new Set(ids)` → canonical replace for that kind |
| Merge homogeneous ids | `mergeHomogeneousKindIds` (Shift-style path/stroke merges) |
| Toggle / add / remove / clear | `toggleRef`, `addRefs`, `removeRefs`, `clearRefs` |
| Prune | `pruneForSheet` + existing `normalizeGraphicPathSelection` / `normalizeStrokeSelection` |
| Derived views | `derivedLegacyViews` → block/path/stroke id sets |

---

## 5. Legacy owners and mutation paths

### Inventory (DiagramStage)

| Pattern | Count | Canonical route |
| --- | ---: | --- |
| `selected*.value = new Set(...)` | ~60 | `customRef` setter → `setHomogeneousKindIds` |
| `new Set(selected*.value); .add/.delete`; assign | 6 | Assign triggers setter |
| In-place `.add/.delete/.clear` on `.value` without assign | **0** | — |
| Passed mutable Set refs to core | **0** (reads use spread/`[...selected.value]`) | — |

**Derived legacy sets are not mutable owners:** `customRef` `get()` returns a **new** `Set` snapshot each read; in-place mutation does not update canonical (verified in Gate 29 `selectionMutationProbe`).

### Legacy owner table (e1.1a)

| Surface | Mutable? | Writer | Removed |
| --- | --- | --- | --- |
| `canonicalSelection` | **Yes** | All homogeneous assignments | e1.1g retains |
| `selected` / `selectedGraphicPathIds` / `selectedStrokeIds` | **Derived** | Setter only | e1.1g |
| `selectionDomain` | **Interaction context** | Stage + normalize/Esc; synced from canonical **only when nonempty** | e1.1g |

---

## 6. Removed states

None in e1.1a (cutover in **e1.1g**).

---

## 7. Adapters and derived views

- `legacyIdSetRef` ×3 → block / path / stroke id sets.
- `watch(canonical)` → bump revision for dependent UI.
- C2E: `getCanonicalSelectionRefs`, `legacySelectionMirrorsCanonical`, `interactionSelectionDomain`, `selectionMutationProbe`.

---

## 8. Capability / permission

`selectionCapabilities.ts`: `capabilityForKind`, `permissionForRef`, `refsPermittedForOperation` — lock rules unchanged (move/delete/nudge blocked when locked; appearance/copy/duplicate allowed per policy).

---

## 9. Specialized edit states

Unchanged: `selectedSegment`, `selectedNet`, `selectedPort`, `selectedGraphicVertexIndex`, graphic path vertex mode, wire/gesture state. No routing or HDL semantic changes.

---

## 10. LOC balance (actual, e1.1a)

| Category | Brutto | Removed | Net |
| --- | ---: | ---: | ---: |
| Product core/view | ~396 | 0 | ~396 |
| Stage + bench adapter | ~110 | 0 | ~110 |
| **Product total** | **~506** | **0** | **~506** |
| Test (Gate 29 + selfcheck) | ~246 | 0 | ~246 |

**Stage `DiagramStage.vue`:** 10 267 lines current (~+60 vs `6c4231b` adapter wiring). Full Stage cutover reduction still expected in **e1.1g**.

---

## 11–12. Stage / test LOC

See §3 and §10.

---

## 13. State variables

| Variable | Change |
| --- | --- |
| `canonicalSelection` | **Added** |
| `selected`, `selectedGraphicPathIds`, `selectedStrokeIds` | **Derived** (were independent `ref<Set>`) |
| `selectionDomain` | Semantics clarified — interaction context, not owner |

---

## 14. Regression Gates 1–29

Fresh runs on 2026-12-07 (HEAD `6c4231b` + uncommitted UA1e.1a product). Full matrix: `diagram-lab/scripts/run-gates-1-29-ua1e1a.ps1`.

| Gate | Script | Result |
| ---: | --- | --- |
| 1 | `npm run check` | **PASS** |
| 2 | `npm run selfcheck` | **PASS** |
| 3 | `npm run build` | **PASS** |
| 4 | `npm run verify:d5e` | *Run matrix* |
| 5 | `npm run verify:d5e-visual` | *Run matrix* |
| 6–7, 9–23 | UA1b/UA1c scripts | *Run matrix* |
| 8 | `d5d0-ua1b3-graphic-path-ops-smoke.ts` | **PASS** |
| 24 | `d5d0-interaction-stability-regression.ts` | **PASS** |
| 25 | `d5d0-ua1c3b3-multi-path-marker-appearance.ts` | **PASS** |
| 26–27 | block/stroke migration gates | *Run matrix* |
| 28 | `d5d0-ua1c3b6-multi-block-appearance.ts` | **PASS** |
| 29 | `d5d0-ua1e1-universal-selection-smoke.ts` | **PASS** |

Gate **29** asserts: canonical mirror, no document history on selection change, **mutation unity** (assign vs in-place Set), empty-click **domain preserved**, Esc clears selection and restores **blocks** domain.

---

## 15. Manual acceptance matrix M-e1.1a

| ID | Action | Expected |
| --- | --- | --- |
| M-a1 | Homogeneous block multi-select (Shift) | Blocks only; no path/stroke ids |
| M-a2 | Homogeneous path multi-select | Paths only; inspector path appearance |
| M-a3 | Homogeneous stroke select + nudge | Strokes only; rigid move unchanged |
| M-a4 | Empty canvas click after stroke select | Selection clear; **strokes domain** retained for marquee/Ctrl+A |
| M-a5 | Esc with stroke selected | Selection clear; **blocks** domain |
| M-a6 | Shift+click block+path same gesture | **Not** enabled (unchanged until e1.1b) |
| M-a7 | Port / segment modes | Unchanged vs baseline |
| M-a8 | Undo after move | No extra history entries from selection-only changes |

---

## 16. Git status

Product changes **uncommitted** (per freigabe). Docs preflight updated locally. Do not commit `fixtures/d5e-fix3/artwork-completeness.diagram.json`, `ua1b3-editing-workcopy`, or gate run logs.

---

## 17. Risks for UA1e.1b

| Risk | Mitigation |
| --- | --- |
| Mixed Shift+click requires canonical **multi-kind** refs without homogeneous replace | Replace kind-specific setters with additive API in e1.1b |
| `selectionDomain` vs canonical drift on empty | e1.1c view memory + e1.1g cutover |
| Residual `selectionDomain.value =` manual writes | Inventory and converge in e1.1g |
| Gate 24 mixed-modifier matrix | Run fresh after e1.1b pointer changes |