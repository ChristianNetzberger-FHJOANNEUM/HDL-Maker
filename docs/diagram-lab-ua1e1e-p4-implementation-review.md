# UA1e.1e P4 — Implementation Review (Mixed Shift+Drag Duplicate)

**Baseline:** `8c5290a`  
**Status:** **ACCEPTED** (manual 33/33 + automated closure regression)  
**Authorization:** Composition of universal duplicate + universal mixed move (D1–D7).

---

## 1. Reuse of existing core operations

| Layer | Reused from UA1e.1 / P1–P3 | P4 extension |
| --- | --- | --- |
| Fragment | `captureSelectionFragment`, `pasteFragment`, `unlockFreshInstances`, `refsFromCreatedIds` | `pasteFragmentWithIdentity`, `removeFragmentPasteInstances` (preview rebuild) |
| Geometry | `captureMixedMoveBaselines`, `applyMixedMoveFromBaselines`, `effectivePointerMoveDelta`, `movableUnionTopLeft` | `applyMixedShiftDragDuplicatePreview` / `Commit` |
| Gesture / TM | `mixedBodyDrag`, `beginSheetLocalDocumentGesture`, `cancelActiveDocumentGesture`, pending threshold | `mode: 'move' \| 'duplicate'`, `beginMixedBodyDuplicateDrag`, Fix-2 pending flag, Fix-3 hierarchy arbitration |
| Selection | `applyCanonicalObjectRefs`, `applyCanonicalObjectClick`, `hasPhysicalDocumentGesture` | Copy selection after first preview frame; suppress selection-watch cancel |
| Connectivity | UA1e.1d fragment closure + P3 `moveBlocksGroup` on move leg | No new closure rules |
| Delete / history | Universal delete patterns, single `transact` on commit | One undo step for all copies |

**No second** duplicate, geometry, connectivity, selection, or history engine.

---

## 2. New coordination logic (actual)

1. **Intent freeze** at pointerdown: Shift → duplicate pending; threshold → duplicate+move preview vs click-only pending.
2. **Preview loop:** remove prior paste instances → `pasteFragmentWithIdentity` → unlock → baseline B → rigid move from pointer delta vs `(dx₀,dy₀)`.
3. **Commit:** one transact applying duplicate geometry + connectivity leg; selection → created refs.
4. **Cancel:** TM baseline restore + pending cleanup + source selection restore.
5. **Fix 1:** ensure DOM/node rows do not alias duplicate preview ids (geometry vs chrome split).
6. **Fix 2:** `additiveSelectionOnPointerDown` prevents pointerup from re-applying canonical click on same target.
7. **Fix 3:** diagram/other blocks use mixed-kind handler only when Shift/Alt; hierarchy dblclick gated; optional time suppress for rapid modifier clicks.

---

## 3. Fix RCA (condensed)

### Fix 1 — Geometry / presentation

Duplicate preview re-paste could leave **multiple Vue Flow rows** bound to overlapping identity → inspector/chrome tracked wrong object. **Fix:** remove fragment instances before re-paste; stable id maps; tests in Fix-1 pack/user-path.

### Fix 2 — Additive Shift+click

`mixedKindClickPending` applied canonical click on **pointerdown** (pre-add for duplicate) and again on **pointerup** → third object toggled off. Alt+Shift bypassed pending. **Fix:** flag down-path selection; skip up-path click when set. Gate 30 mixed-triple timeout was same defect.

### Fix 3 — Hierarchy vs mixed selection (U1)

`onBlockBodyPointerDown` for `diagram|other` **returned early** without `handleMixedKindObjectPointerDown` when Shift/Alt; `onNodeDoubleClick` ignored modifiers. **Pre-existing** hierarchy early-return at `8c5290a`; exposed after Fix-2 paths. **Fix:** modifier-only mixed handler; dblclick guards; preserve parent mixed snapshot on hierarchy navigation.

---

## 4. Coverage gap RCA (all three)

| Gap | Why automation missed it | Closure mitigation |
| --- | --- | --- |
| Fix 1 chrome | Headless pack asserted model; preview DOM row aliasing needed user-path / Fix-1 pack | Fix-1 pack + user-path + F1 manual |
| Fix 2 triple toggle | Gate 30 scenario matched user repro but timeout masked until harness + fix | Fix-2 user-path + F2 manual + Gate 30 PASS |
| Fix 3 hierarchy | Mixed tests used non-openable blocks; test28 hierarchy not in repo | Fix-3 foundation from wired-connectivity + F3 manual on `prj_test28.json` |

---

## 5–6. Manual and automated acceptance

- **Manual:** 33/33 PASS per user binding report (P4 12 + Fix 1–3 × 7).
- **Automated:** `check` / `selfcheck` / `build`; Gates **1–33** (segmented); dev + preview user-path bundles; P4 + Fix 1–3 packs — **all PASS** at closure. See [closure report](diagram-lab-ua1e1e-p4-closure-report.md).

---

## 7. Remaining coverage / lifecycle gaps

- Long-press / touch / pen: **undefined** (P5 D6).
- Ctrl+X cut: **not implemented** (P5 D7).
- Global cancel on sheet/project switch during mixed duplicate: inherited from P2/P3 — audit in P5 D8.
- Fix-3 `hierarchyNavSuppressUntil` wall-clock guard: candidate for state-based replacement in P5 D3 review.

---

## 8. Deviations from original P4 architecture decisions

| Original intent | Actual |
| --- | --- |
| Single gesture owner for mixed duplicate | **Honored** (`mixedBodyDrag`) |
| No duplicate engine | **Honored** (composition only) |
| Hierarchy navigation unchanged for plain dblclick | **Preserved**; modifier paths **added** (Fix 3) — slight broadening of pointerdown routing for openable blocks |
| Preview identity stable across frames | **Honored**; Fix 1 added remove-before-repaste |

---

## 9. LOC balance vs `8c5290a`

Measured on acceptance tree (tracked diff + new files staged for P4).

| Area | Δ lines (approx.) | Notes |
| --- | ---: | --- |
| **Product total (`diagram-lab/src`)** | **+360 / −42** | Net **~+318** |
| — `DiagramStage.vue` | +201 / −22 | Gesture, Fix 2–3 |
| — `universalObjectOperations.ts` | +92 / −0 | Mixed duplicate preview/commit |
| — `edit.ts` | +63 / −19 | Paste identity / remove instances |
| **Core modules (subset above)** | +155 / −19 | Excludes other src if any |
| **Bench / diagnose** | minimal | Smoke gate wiring only (`d5d0-ua1e1-universal-selection-smoke.ts` +4/−1) |
| **Tests & runners** | **~1,440** new LOC | 8× `d5d0-ua1e1e-p4*` + 6× `lib/ua1e1e*` + `ua1e1bShiftClickFoundation.ts`; ps1 gate/dev runners |
| **Documentation** | **~1,200** new LOC | P4 closure, fix RCA/manual matrices, architecture readiness update |

Cumulative product change is **composition-heavy in `DiagramStage.vue`**; core math lives in `universalObjectOperations.ts` (~92 lines added).

---

## 10. Test map

| ID | Evidence |
| --- | --- |
| P4 pack / user-path | `d5d0-ua1e1e-p4-mixed-duplicate-*.ts` |
| Fix 1 | `d5d0-ua1e1e-p4-fix1-*.ts` |
| Fix 2 | `d5d0-ua1e1e-p4-fix2-*.ts` + `ua1e1bShiftClickFoundation.ts` |
| Fix 3 | `d5d0-ua1e1e-p4-fix3-*.ts` + `ua1e1eP4Fix3Test28Foundation.ts` |
| Regression | Gates 1–33, `run-ua1e1e-dev-user-paths.ps1` |