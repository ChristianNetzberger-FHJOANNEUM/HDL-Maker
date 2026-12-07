# Diagram Lab — UA1e.1a Canonical Selection Foundation

**Status:** **ACCEPTED** — 2026-12-07 (M-e1.1a + Fix-1 manual **11/11**; automated Gates **1–29** fresh PASS).  
**Preflight:** [UA1e.1 architecture preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) (OD-1–OD-7 binding).  
**UA1e.1b preflight:** [diagram-lab-ua1e.1b-architecture-preflight.md](diagram-lab-ua1e.1b-architecture-preflight.md).  
**Baseline product parent:** `6c4231b`. **Docs:** `b0aa8da`, `d0424a2`, this report (final).  
**Product checkpoint:** see §19 (local commit). **No push.**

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
| `scripts/d5d0-ua1e1-universal-selection-smoke.ts` | Gate 29 foundation + Fix 1 N/D/M-a10 | ~600 |
| `DiagramStage.vue` | Canonical owner + Fix 1 keyboard/delete | +105 Δ lines vs `6c4231b` |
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

## 10–12. LOC balance (measured vs `6c4231b`)

| Category | Added | Removed | Net |
| --- | ---: | ---: | ---: |
| `universalSelection.ts` | 109 | 0 | 109 |
| `selectionCapabilities.ts` | 83 | 0 | 83 |
| `universalSelectionOwner.ts` | 119 | 0 | 119 |
| `ua1e1UniversalSelectionSelfcheck.ts` | 85 | 0 | 85 |
| `DiagramStage.vue` | 116 | 10 | **+105** |
| `BlockNode.vue` | 0 | 10 | −10 |
| `browserAdapter.ts` + `c2eBenchDriver.ts` | 56 | 0 | 56 |
| `selfcheck.ts` hook | 3 | 0 | 3 |
| **Product total** | **~571** | **~20** | **~551** |
| **Fix 1 only (Δ on foundation)** | **~45** | **~10** | **~35** (stage `onKey` block nudge, `removeSelection` unlocked blocks, bench `editorKeyDown`) |
| **Test** (`d5d0-ua1e1…` + selfcheck) | **~685** | 0 | **685** (Gate 29 script **600** LOC; selfcheck **85** LOC) |

**Stage:** `DiagramStage.vue` **10 322** lines vs **10 217** at `6c4231b` (+105). Net Stage reduction still expected after **e1.1g**.

---

## 13. State variables

| Variable | e1.1a change |
| --- | --- |
| `canonicalSelection` | **Added** (canonical owner) |
| `selected`, `selectedGraphicPathIds`, `selectedStrokeIds` | Independent `ref<Set>` → **derived** `customRef` |
| `selectionDomain` | Documented as **interaction context**, not ownership |

---

## 14. UA1e.1a Fix 1 — user interaction defects (same slice, separate root causes)

**Status:** **ACCEPTED** — manual Fix-1 matrix **11/11 PASS** (2026-12-07). Both defects closed (separate root causes).

### 14.1 M-a11 — block nudge after click-selection (FAIL)

| Item | Finding |
| --- | --- |
| **Symptom** | After normal click-select on an unlocked block, arrow keys do not nudge until the same block was moved once by pointer drag; repeats per block after selection switch (not one global focus miss). |
| **Repro path** | `onNodeClick` → `focusDiagramSurface()` (`.stage` tabindex); block nudge lived on `BlockNode` `@keydown` (`.block` tabindex). Focus leaves the block; window `onKey` had stroke/path nudge only, no homogeneous block branch. After drag, focus/keyboard path differed so nudge appeared to work. |
| **Not root cause** | Canonical `customRef`, legacy mirror, or empty `selectionDomain` — Gate 29 probes and `selectedBlockCount` / `getCanonicalSelectionRefs` stayed consistent with legacy sets. |
| **Prior checkpoint** | Same focus + routing split present at product checkpoint **`25b1c4e`** (behavioural regression predates UA1e.1a canonical work). |
| **Fix (bounded)** | `DiagramStage.vue`: block arrow handling in window `onKey` when Select tool, homogeneous block selection, no stroke/path selection; `onNudge` uses `unlockedBlockIds` only. Removed duplicate `BlockNode` `@keydown` nudge. `typingTarget` guard unchanged. No drag init, no extra selection owner, no new keyboard engine. |

### 14.2 Locked block delete — M-a9 companion (Fix 1)

| Item | Finding |
| --- | --- |
| **Symptom** | Delete with a locked block in selection removed locked blocks (unlike paths/strokes). |
| **Root cause** | `removeSelection()` called `deleteBlocks(draft, ids)` with **all** selected block ids; path/stroke branches already used `unlockedGraphicPathIds` / `unlockedStrokeIds`. **Independent** of M-a11 (keyboard/focus vs delete policy). |
| **Baseline `25b1c4e`** | **Same defect** — `if (ids.length > 0) deleteBlocks(draft, ids)` with full id list (product regression predating UA1e.1a; not introduced by canonical migration). |
| **Fix (bounded)** | `removeSelection()` deletes `unlockedBlockIds(ids)` only; locked ids remain selected; status when nothing deletable matches path/stroke semantics. |

### 14.3 Manual Fix-1 acceptance (2026-12-07)

| ID | Result |
| --- | --- |
| F1 Block nudge after click | **PASS** |
| F2 Selection switch A→B→A | **PASS** |
| F3 Multi-block nudge | **PASS** |
| F4 Inspector keyboard focus | **PASS** |
| F5 Nudge undo/redo | **PASS** |
| F6 Locked block delete + nudge | **PASS** |
| F7 Locked block with wiring | **PASS** |
| F8 Locked/unlocked multi-selection | **PASS** |
| F9 Locked graphic path | **PASS** |
| F10 Locked freehand stroke | **PASS** |
| F11 Unlock then delete | **PASS** |

**11/11 PASS, 0 FAIL, 0 N/A.** Original M-e1.1a **eight** manual rows remain valid; consolidated **10/10** prüfbare foundation rows **PASS**; **M-a10** manual **N/A** (automated replacement §19.4).

### 14.4 Gate 29 — Fix 1 automation

Extended `d5d0-ua1e1-universal-selection-smoke.ts`: real pointer block pick (`nodeDragCenter` + mouse down/up), keyboard via bench `editorKeyDown` → product `onKey`; two **non-overlapping** blocks in fixture. **N1–N11** nudge/selection; **D1–D5** delete policy; **M-a10** appearance-gesture cancel (§19.4).

### 14.5 Fix 1 regression

**Command:** `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-gates-1-29-ua1e1a.ps1` (from `diagram-lab/`).  
**Result (2026-12-07, post–Fix 1 + closure tests):** **29/29 PASS**, **0 FAIL**.

---

## 15. Regression Gates 1–29

### User verification (2026-12-07)

**Command:** `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-gates-1-29-ua1e1a.ps1` (from `diagram-lab/`).  
**Result:** **29/29 PASS**, **0 FAIL** — initial foundation run (post-Playwright Chromium install); **repeated after Fix 1** (§14.4).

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

## 16. Manual acceptance matrix M-e1.1a

| ID | Result | Notes |
| --- | --- | --- |
| **M-a1**–**M-a8** | **PASS** (user, 2026-12-07) | Original eight rows — unchanged |
| **M-a9** | **PASS** | Fix-1 F6/F8 + Gate 29 D1–D2 |
| **M-a10** | **N/A** (manual) | **Automated:** Gate 29 `runM10AppearanceGestureCancel` + Gate **27–28** (see §19.4) |
| **M-a11**–**M-a15** | **PASS** | Fix-1 matrix F1–F11 / N11 |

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
| **M-a10** | Block + appearance gesture | Start appearance drag; change selection | Gesture cancels per UA1c rules (no stale preview) — **automated** |
| **M-a11** | Two unlocked blocks, Select tool | Click-select block **without** prior drag; ArrowRight/Left/Up/Down | Immediate 20 px nudge; geometry rigid; undo one step per nudge |
| **M-a12** | Locked + unlocked on sheet | Multi-select or Alt+click locked; **Delete** | Locked remain; unlocked removed; no history when only locked would delete |
| **M-a13** | Two blocks | Click A → nudge; click B → nudge | Only the clicked block moves each time |
| **M-a14** | Block selected | Focus inspector block name; Arrow keys | Caret moves; block does not nudge |
| **M-a15** | N11 scenario | A: drag then nudge; B: click only then nudge; A: click only then nudge | Nudge works on every selection change without drag prerequisite on B/A |

---

## 17. Closure evidence (Fix 1 + UA1e.1a)

### 17.1 Locked delete baseline `25b1c4e`

At **`25b1c4e`**, `removeSelection()` block branch used `deleteBlocks(draft, ids)` for **every** selected block id. Path/stroke branches already filtered locked instances. Classification: **pre-existing product bug**, not caused by UA1e.1a canonical owner.

### 17.2 Automated delete assertions DF1–DF9

| DF | Requirement | Automated coverage |
| --- | --- | --- |
| DF1 | Sole locked block — Delete key no-op | Gate 29 **D1** |
| DF2 | Sole locked block — no history | Gate 29 **D1** |
| DF3 | Mixed locked+unlocked — delete unlocked only | Gate 29 **D2** |
| DF4 | Mixed delete — one history step when unlocked removed | Gate 29 **D2** |
| DF5 | Sole locked graphic path — Delete no-op | Gate 29 **D3** (+ UA1b.3 policy docs) |
| DF6 | Sole locked stroke — Delete no-op | Gate 29 **D4** (+ UA1b.4 selfcheck) |
| DF7 | Homogeneous locked path/stroke multi-delete policy | Gates **8–9**, `ua1b3GraphicPathSelfcheck` / `ua1b4StrokeSelfcheck` |
| DF8 | Unlock then delete block | Gate 29 **D5** |
| DF9 | Keyboard + toolbar share `removeSelection()` | **D1–D5** use `editorKeyDown('Delete')`; toolbar `@click="removeSelection"` same function (`DiagramStage.vue`) |

### 17.3 Selection-based delete entry points

| Entry | Function | Lock-aware? |
| --- | --- | --- |
| Delete / Backspace | `onKey` → `removeSelection()` | **Yes** — `unlockedBlockIds` / `unlockedGraphicPathIds` / `unlockedStrokeIds` |
| Toolbar Delete | `removeSelection()` | **Yes** |
| Locked vertex delete | `removeSelection()` path branch | Locked path → early return |
| Segment delete | `deleteSegment` via `removeSelection` | Functional semantics (not lock) |
| Port delete | `deleteActivePort` / `deleteFocused` | Port/wire rules (`classifyPortDelete`) |
| Component tree Delete | `deleteFocused` → `removeComponent` | Project tree (out of universal selection) |

### 17.4 M-a10 automated replacement

| Source | What it proves |
| --- | --- |
| Gate 29 `runM10AppearanceGestureCancel` | Open **block fill-opacity** gesture (`history().gesturing`), live preview **without** history commit, **selection change** cancels gesture, **baseline fill opacity** restored, `gesturing` cleared |
| Gate **27** `d5d0-ua1c3b5-block-appearance-migration.ts` | Selection change during opacity drag — no commit (lines ~539–547) |
| Gate **28** `d5d0-ua1c3b6-multi-block-appearance.ts` | Esc during multi width preview — baseline restore + no history; selection change during fill drag (lines ~400–451) |

### 17.5 Regression (final)

**2026-12-07:** `run-gates-1-29-ua1e1a.ps1` — **29/29 PASS** after closure test additions.

---

## 18. Git status

| Area | State |
| --- | --- |
| Product checkpoint | **`17f3f69`** — `UA1e.1a: canonical selection foundation and Fix 1 interaction repairs.` |
| Parent | **`d0424a2`** (docs: gates 1–29 PASS) |
| Diff stat | **13 files**, **+1642 / −43** lines (product + Gate 29 + acceptance + UA1e.1b preflight) |
| Working tree | Clean for product paths; **not committed:** `fixtures/d5e-fix3/…`, `ua1b3-editing-workcopy`, `.worktrees/`, `.checkpoint-wip-3b3/` |
| Push | **None** (per acceptance) |

---

## 19. Risks for UA1e.1b

| Risk | Mitigation |
| --- | --- |
| Multi-kind canonical without homogeneous replace | Additive selection API; Gate 29 extension |
| Interaction domain vs empty canonical | e1.1c view memory; e1.1g removes parallel context |
| Gate 24 modifier matrix | Fresh run after mixed click lands |
| Inspector routing with mixed kinds | e1.1f appearance intersection only |