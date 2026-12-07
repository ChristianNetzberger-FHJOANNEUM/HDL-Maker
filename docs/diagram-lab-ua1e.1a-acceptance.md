# Diagram Lab — UA1e.1a Canonical Selection Foundation

**Status:** **PENDING** — awaiting manual user acceptance (M-e1.1a) and review of this report.  
**Preflight:** [UA1e.1 architecture preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) (OD-1–OD-7 binding).  
**Baseline product parent:** `6c4231b`. **Docs:** `b0aa8da` (preflight + this report, initial).  
**Product:** uncommitted UA1e.1a slice (no product commit until acceptance). **No push.**

---

## 1. Architecture decisions and docs checkpoint

| Item | State |
| --- | --- |
| OD-1–OD-7 | Binding in preflight (Variant B, W-S1, interaction domain rules) |
| UA1e.1b scope | Mixed-type **additive** Shift/Alt click — **e1.1b only** (preflight D10) |
| Supplements accepted | `customRef` mutation unity; `selectionDomain` interaction context when canonical empty |

---

## 2. Canonical selection owner

| Property | Value |
| --- | --- |
| **Owner** | `canonicalSelection: Ref<ObjectRef[]>` in `DiagramStage.vue` via `createUniversalSelectionOwner()` |
| **Identity** | `kind` + `id` (`universalSelection.refKey`) |
| **Order** | First-occurrence order; deduped |
| **Persistence** | View state only — not in diagram JSON; selection changes do not create document history |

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

| Operation | API / route |
| --- | --- |
| Set selection | `setRefs`, `setCanonical`, homogeneous `.value = new Set(ids)` on legacy refs |
| Add | `addRefs`, `addCanonical`, `mergeHomogeneousKindIds` + assign |
| Toggle | `toggleRef`, `toggleCanonical` |
| Remove / clear | `removeRefs`, `removeKind`, `clearRefs`, `clearCanonical` |
| Prune | `pruneRefs`, `pruneForSheet`, sheet normalize helpers |
| Derived views | `derivedLegacyViews`, `idsOfKind`, `legacySelectionDomain` (non-empty canonical only) |

---

## 5. Legacy owners and mutation paths

### Inventory (`DiagramStage.vue`)

| Pattern | Count | Canonical route |
| --- | ---: | --- |
| `selected*.value = new Set(...)` | ~60 | `customRef` setter → `setHomogeneousKindIds` |
| Copy-on-write then assign | 6 | Setter on assign |
| In-place `.add/.delete/.clear` on `.value` | **0** | — |
| Mutable Set passed to core | **0** | Reads use copies / spread |

### Legacy owner table (e1.1a)

| Surface | Mutable? | Writer | Cutover |
| --- | --- | --- | --- |
| `canonicalSelection` | **Yes (canonical)** | All homogeneous legacy assignments | Retained |
| `selected` / `selectedGraphicPathIds` / `selectedStrokeIds` | **Derived** | Setter only | Remove **e1.1g** |
| `selectionDomain` | **Interaction context** | Stage, Esc, normalize; sync from canonical **if nonempty** | Remove **e1.1g** |

---

## 6. Removed states

None in e1.1a (**e1.1g** deletes independent mutable triple-owner + `selectionDomain`).

---

## 7. Adapters and derived views

- `legacyIdSetRef` ×3 (block / graphic path / stroke id sets).
- `revision` bump on `watch(canonical)` for cross-kind UI coherence.
- C2E: `getCanonicalSelectionRefs`, `legacySelectionMirrorsCanonical`, `interactionSelectionDomain`, `selectionMutationProbe`.
- Bench `setSelectedBlockIds` clears derived path/stroke ids (homogeneous bench API).

---

## 8. Capability / permission

`selectionCapabilities.ts`: `capabilityForKind`, `permissionForRef`, `refsPermittedForOperation`, `hasIncompatibleKindsForOperation`. Lock policy unchanged from UA1c (move/resize/nudge/delete on unlocked only; appearance on selected locked; copy/duplicate on locked sources).

---

## 9. Specialized edit states

Unchanged: `selectedSegment`, `selectedNet` (computed), `selectedPort`, `selectedGraphicVertexIndex`, `graphicPathEditMode`, wire/port/gesture transients. No wire-routing or HDL semantic changes.

---

## 10–12. LOC balance

| Category | Brutto | Removed | Net |
| --- | ---: | ---: | ---: |
| Product core/view | ~396 | 0 | ~396 |
| Stage + bench | ~110 | 0 | ~110 |
| **Product total** | **~506** | **0** | **~506** |
| Test (Gate 29 + selfcheck) | ~246 | 0 | ~246 |

**Stage:** `DiagramStage.vue` ≈10 267 lines (+~60 vs `6c4231b` wiring). Net Stage reduction expected after **e1.1g** adapter removal.

---

## 13. State variables

| Variable | e1.1a change |
| --- | --- |
| `canonicalSelection` | **Added** (canonical owner) |
| `selected`, `selectedGraphicPathIds`, `selectedStrokeIds` | Independent `ref<Set>` → **derived** `customRef` |
| `selectionDomain` | Documented as **interaction context**, not ownership |

---

## 14. Regression Gates 1–29

### User verification (2026-12-07)

**Command:** `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-gates-1-29-ua1e1a.ps1` (from `diagram-lab/`).  
**Result:** **29/29 PASS**, **0 FAIL** — one complete fresh run on uncommitted UA1e.1a product (post-Playwright Chromium install).

| Highlight | Result |
| --- | --- |
| Gate **24** Interaction stability | **PASS** |
| Gate **29** Universal selection foundation | **PASS** |
| Gate **4** D5e structural (`verify:d5e`) | **PASS** |
| Gate **5** Visual + embed parity | **PASS** — **0** differing pixels of **477 900**; negative visual tests **PASS** |

### Prior infrastructure note (Category C)

Earlier Gate **5** / agent aborts without product code changes classified as **C — infrastructure** (missing Playwright browser components). Resolved by local Playwright install; **no product fix** required.

### Maintenance (non-blocking)

| Signal | Classification | Action in UA1e.1a |
| --- | --- | --- |
| Vite chunk-size / `INEFFECTIVE_DYNAMIC_IMPORT` warnings on `npm run build` | Maintenance | **None** — documented only |
| Node **DEP0190** (`spawn` with `shell: true`) from preview harness / gate scripts | Maintenance | **None** — documented only |
| `npm warn Unknown env config "devdir"` | Environment | **None** |

Re-run gates only if UA1e.1a product code changes.

### Gate index

| Gate | Script | Result |
| ---: | --- | --- |
| 1 | `npm run check` | **PASS** |
| 2 | `npm run selfcheck` | **PASS** |
| 3 | `npm run build` | **PASS** |
| 4 | `npm run verify:d5e` | **PASS** |
| 5 | `npm run verify:d5e-visual` | **PASS** |
| 6 | `d5d0-ua1b-graphic-path-smoke.ts` | **PASS** |
| 7 | `d5d0-ua1b2-graphic-path-edit-smoke.ts` | **PASS** |
| 8 | `d5d0-ua1b3-graphic-path-ops-smoke.ts` | **PASS** |
| 9 | `d5d0-ua1b4-stroke-ops-smoke.ts` | **PASS** |
| 10 | `d5d0-freehand-regression.ts` | **PASS** |
| 11 | `d5d0-g1g2-group-workflow-check.ts` | **PASS** |
| 12 | `d5d0-ua1c1-appearance-smoke.ts` | **PASS** |
| 13 | `d5d0-ua1c1-stroke-opacity-clipboard-regression.ts` | **PASS** |
| 14 | `d5d0-ua1c2-appearance-inspector-smoke.ts` | **PASS** |
| 15 | `d5d0-ua1c2-appearance-pointer-regression.ts` | **PASS** |
| 16 | `d5d0-ua1c2-opacity-commit-regression.ts` | **PASS** |
| 17 | `d5d0-ua1c2-width-commit-regression.ts` | **PASS** |
| 18 | `d5d0-ua1c2-fix5-regression.ts` | **PASS** |
| 19 | `d5d0-ua1c3.0-appearance-numeric-lifecycle.ts` | **PASS** |
| 20 | `d5d0-ua1c3a-path-marker-smoke.ts` | **PASS** |
| 21 | `d5d0-ua1c3a-path-marker-d2-regression.ts` | **PASS** |
| 22 | `d5d0-ua1c3b1-multi-path-line-appearance.ts` | **PASS** |
| 23 | `d5d0-ua1c3b2-multi-path-fill-appearance.ts` | **PASS** |
| 24 | `d5d0-interaction-stability-regression.ts` | **PASS** |
| 25 | `d5d0-ua1c3b3-multi-path-marker-appearance.ts` | **PASS** |
| 26 | `d5d0-ua1c3b4-multi-stroke-appearance.ts` | **PASS** |
| 27 | `d5d0-ua1c3b5-block-appearance-migration.ts` | **PASS** |
| 28 | `d5d0-ua1c3b6-multi-block-appearance.ts` | **PASS** |
| 29 | `d5d0-ua1e1-universal-selection-smoke.ts` | **PASS** |

---

## 15. Manual acceptance matrix M-e1.1a

Use local dev or preview build of **uncommitted** UA1e.1a tree. Mark **PASS** / **FAIL** / **N/A**.

| ID | Setup | Steps | Pass criteria |
| --- | --- | --- | --- |
| **M-a1** | Project with ≥3 blocks | Select tool; Shift+click to add/remove blocks | Only blocks selected; multi-block inspector/appearance OK; no path/stroke handles |
| **M-a2** | `fixtures/ua1b3/graphic-path-ops` or drawn paths | Shift+click two paths | Path-only selection; path appearance panel; blocks not selected |
| **M-a3** | Sheet with freehand stroke(s) | Select stroke(s); Arrow keys nudge | Strokes move rigidly; undo one step; blocks/paths not selected |
| **M-a4** | Stroke selected (M-a3) | Click empty canvas (no drag marquee) | Selection empty; **Ctrl+A** still targets strokes (marquee domain); status/behaviour matches pre-change expectation |
| **M-a5** | Stroke selected | **Esc** | Selection cleared; subsequent empty marquee/Ctrl+A targets **blocks** domain |
| **M-a6** | Block + path on same sheet | Shift+click block then Shift+click path in one session | **No** mixed selection (second pick replaces domain per homogeneous rules); not e1.1b behaviour yet |
| **M-a7** | Wired diagram | Select wire segment / port | Segment/port inspectors unchanged; universal path/block selection does not break net semantics |
| **M-a8** | Block selected | Change selection only (click another block); open History | No new undo step for selection-only changes; move still one undo step |
| **M-a9** | Locked block | Alt+click locked block | Locked block enters selection per policy; move/delete still blocked |
| **M-a10** | Block + appearance gesture | Start appearance drag; change selection | Gesture cancels per UA1c rules (no stale preview) |

---

## 16. Git status

| Area | State |
| --- | --- |
| Docs | `b0aa8da` + pending update (this regression section) |
| UA1e.1a product | **Uncommitted** — `universalSelection*.ts`, `selectionCapabilities.ts`, `universalSelectionOwner.ts`, `DiagramStage.vue`, bench driver, Gate 29, selfcheck hook |
| Do not commit | `fixtures/d5e-fix3/artwork-completeness.diagram.json`, `ua1b3-editing-workcopy`, export artifacts, `.worktrees/` |

---

## 17. Risks for UA1e.1b

| Risk | Mitigation |
| --- | --- |
| Multi-kind canonical without homogeneous replace | Additive selection API; Gate 29 extension |
| Interaction domain vs empty canonical | e1.1c view memory; e1.1g removes parallel context |
| Gate 24 modifier matrix | Fresh run after mixed click lands |
| Inspector routing with mixed kinds | e1.1f appearance intersection only |