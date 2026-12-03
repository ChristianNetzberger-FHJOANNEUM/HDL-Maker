# Diagram Lab — G1/G2 Group/Ungroup Acceptance

**Status:** **Functionally accepted** (G1/G2 + Fix1 + Fix2 + Fix3). Local production checkpoint committed — **no push.**  
**Original manual record (G1/G2):** 24 pass / 1 fail / 2 open / 1 not testable — **preserved below**; failures/open items **resolved** via Fix1–Fix3.  
**Fix1 manual record:** 14/15 pass — Fix1-F09 (context Duplicate on group) **closed in Fix2**.  
**Fix2 manual record:** 4/4 pass.  
**Fix3 manual record:** 5/5 pass — zero failures, zero open.  
**Baseline parent:** `f279f35` (UR0 docs); prior: `6167c11` (H1a), `c11da92` (G0).  
**Related:** [diagram-lab-group-ungroup-architecture.md](diagram-lab-group-ungroup-architecture.md), [diagram-lab-universal-design-reuse-and-macro-library-architecture.md](diagram-lab-universal-design-reuse-and-macro-library-architecture.md), [diagram-lab-mixed-selection-architecture.md](diagram-lab-mixed-selection-architecture.md), [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md).

---

## 0. Final acceptance summary (2026-03-06)

| Phase | Manual result | Notes |
|-------|---------------|--------|
| G1/G2 initial | 24/28 | Historical record unchanged |
| Fix1 | 14/15 | M03/M04 mixed selection N/A (S1/S2 deferred) |
| Fix2 | 4/4 | Context-menu Duplicate on persistent groups |
| Fix3 | 5/5 | Junction stub geometry + source immutability |
| **Remaining manual failures** | **0** | |

### Resolution of original G1/G2 gaps (via fixes)

| Original item | Resolution |
|---------------|------------|
| G1-7b internal wire/junction deformation on partial move | **Fix1** — topology-aware rigid island translate |
| G2 duplicate dropping branched junction internals | **Fix1** — `duplicateBlocks` → canonical `captureFragment` + `pasteFragment` |
| Fix1-F09 context Duplicate on one group member | **Fix2** — `applyBlockContextSelection` |
| Junction→Free stub overlap; Ext→W1 reshaped after duplicate | **Fix3** — free-end Δ on paste; scoped segment refresh |

### Architectural principles established (carry forward)

One canonical **fragment pipeline**; **topology-aware** transformation closure; distinct **selection** vs **group membership** vs **transformation closure**; **shared command eligibility**; **source immutability**; **locality of changes**; **scoped geometry refresh** after paste; **transactional Undo/Redo**.

---

## 1. Loading the fixture

1. Open Diagram Lab (dev or preview build).
2. Toolbar **Sheets and fixtures** → **G1/G2 sample** (`data-load-g1g2`).
3. Root sheet contains:
   - **Graphical** group (`GfxA`, `GfxB`) — no wires.
   - **Wired** group (`W1`, `W2`) — internal junction branch, stub, net name label, external feed from `Ext`.
   - **U1** — hierarchical `Counter` instance (H1a interoperability).

Programmatic entry: `g1g2AcceptanceProject()` in `diagram-lab/src/core/g1g2Acceptance.ts`.

---

## 2. Manual acceptance checklist (original G1/G2)

| # | Check | Pass |
|---|--------|------|
| G1-1 | Click `W1` → entire **Wired** group selected; dashed `[data-group-outline]` visible | ✓ |
| G1-2 | **Alt+click** `W1` → only `W1` selected; group intact | ✓ |
| G1-3 | **Shift+click** adds/removes members; partial group expands to full group on marquee/click policy | ✓ |
| G1-4 | Toolbar / context menu **Group** with ≥2 eligible blocks | ✓ |
| G1-5 | **Ungroup** with one member selected (whole group) — no need to select every block | ✓ |
| G1-6 | Group inspector: name + member count (`data-group-inspector`) | ✓ |
| G1-7a | Move: **electrical** connectivity preserved | ✓ |
| G1-7b | Move: **relative internal wire/junction geometry** rigid under uniform Δ | ✓ (Fix1) |
| G1-8 | Undo/Redo **Group** / **Ungroup** / **Rename group** | ✓ |
| G1-9 | Save project, reload — groups preserved | ✓ |
| G2-1 | **Duplicate** wired group — new ids; edit copy does not affect original | ✓ |
| G2-2 | **Shift+drag** duplicate on full group — duplicate keeps group membership | ✓ |
| G2-3 | Copy/Paste group selection — paste offset; group metadata when capture matches | ✓ |
| G2-4 | Delete group member — singleton groups pruned; no orphan `blockIds` | ✓ |
| G2-5 | **Make Hierarchy** on grouped selection — existing H1a rules; ungroup ≠ flatten | ✓ |
| G2-6 | Branched net with junction survives copy/paste within wired group | ✓ (Fix1/Fix3) |

*Historical count 24/28: one fail (G1-7b), two open (duplicate discoverability), one N/A (mixed marquee) — addressed in Fix packages.*

---

## 3. Selection semantics (G1)

| Gesture | Behavior |
|---------|----------|
| Click group member | Select **full** group (`primaryGroupForBlock`). |
| **Alt+click** member | Select **single** block (edit member without dissolving group). |
| **Shift+click** | Toggle member; then `expandSelectionToCompleteGroups`. |
| Marquee | Partial group membership expands to complete groups. |
| Locked blocks | Ignored unless Alt (consistent with block policy). |
| Mixed grouped/ungrouped | Marquee/shift expansion only completes **partial** groups already touched. |

No nested groups in G1/G2.

---

## 4. Implementation report

### 4.1 Reused functions and models

- **Model:** `BlockGroup`, `DiagramDocument.groups` (unchanged schema).
- **Core:** `groupBlocks`, `ungroup`, `duplicateGroup`, `duplicateBlocks`, `deleteBlocks`, `captureFragment`, `pasteFragment`, `moveBlocksGroup`, `snapBlocks`, `pruneSingletonGroups`.
- **Groups helpers:** `diagram-lab/src/core/groups.ts`.
- **Geometry:** `translateBranchedWiresForUniformGroup`, `refreshDocumentSegmentsById` (Fix3).
- **UI:** Vue Flow drag gesture, `TransactionManager` / `executeSheetTransaction`, multi-block preview.

### 4.2 Production files (this package)

| File | Role |
|------|------|
| `src/core/groups.ts` | Selection/group helpers |
| `src/core/g1g2Acceptance.ts` | Acceptance fixture |
| `src/core/g1g2Fix1Fixture.ts` | Fix1 branched island |
| `src/core/edit.ts` | Fragment junction closure; paste remap; duplicate via fragment; scoped refresh |
| `src/core/geometry.ts` | Fix1 movement; Fix3 `refreshDocumentSegmentsById` |
| `src/core/project.ts` | `g1g2AcceptanceProject` export |
| `src/view/DiagramStage.vue` | G1 UX, Fix2 context selection, duplicate surfaces |
| `src/style.css` | Group outline |
| `src/core/selfcheck.ts` | G1/G2 + Fix1–Fix3 regressions |
| `src/core/opt4aSubsetSelfcheck.ts`, `opt41aSelfcheck.ts` | OPT4 partial-move geometry invariants |
| `scripts/d5d0-g1g2-group-workflow-check.ts` | Browser gate (selection, context Duplicate) |
| `scripts/run-g12-closeout-regression-matrix.ps1` | Closeout runner |

### 4.3 Copy and reference semantics

- **Groups:** copy/duplicate/paste assign **new** group and block ids; membership is independent.
- **componentId:** retained on paste/duplicate (ML1/FC1 import rules deferred).
- **Clipboard:** single `captureFragment` / `pasteFragment` engine.

### 4.4 Fragment completeness (post Fix1–Fix3)

| Topic | Status |
|-------|--------|
| Junctions in capture/paste | **Complete** for group closure |
| `duplicateBlocks` | **Uses canonical fragment** — junction islands included |
| Junction→Free stubs | **Fix3** — free-end Δ + scoped refresh |
| Strokes / artwork | **Not captured** |
| `ensureNetByName` on stubs | **Unchanged** — FC1/ML1 |
| External connections on duplicate | **Source immutability** — originals not refreshed |

### 4.5 Regression integrity (final closeout)

Executed against final production code (`run-g12-closeout-regression-matrix.ps1`):

| Gate | Result |
|------|--------|
| `npm run build` | PASS |
| `npm run selfcheck` | PASS (G1-G*, G2-G*, Fix1-M01/C06, Fix3-C01/F3-01…04, OPT4 subset) |
| `d5d0-g1g2-group-workflow-check.ts` | PASS (incl. Fix2 context Duplicate) |
| WS1 / H1a / INT-1 / L1a×3 / L2a×2 | PASS |
| W1 stub continuation | PASS; **lower-band inconclusive preserved** |

**OPT4.0:** Partial multi-block moves use **geometry invariants** (rigid internal points / feed junction Δ), not endpoint-only weakening.

**Fix3 automated coverage:** Selfcheck on `g1g2AcceptanceSheet` (stub offset, rigid move, `seg_ext` unchanged, paste equivalence). **Gap:** no dedicated browser assertion for junction-stub pixel geometry or F3-03 external wire — manual F3 + selfcheck cover the contract; G1/G2 browser script validates group Duplicate count only.

**Source immutability / scoped refresh:** `G1/G2-Fix3-F3-03` (selfcheck); implementation: `pasteFragment` → `refreshDocumentSegmentsById`.

### 4.6 Remaining limitations

- No nested groups, G3 resize/rotate, stroke members, macro library, mixed selection (S1/S2).
- Generic wire capture does not include strokes or wholly internal free–free segments without port/junction touch.
- `ensureNetByName` stub collision policy (FC1).
- W1 lower-band probe inconclusive (unchanged).

### 4.7 Recommended next packages

1. **PLD0** — portable HTML learning document pilot (authorized after this checkpoint).  
2. **S1/S2** — universal mixed selection (deferred from G1/G2).  
3. **FC1 / H1b / ML1** per roadmap.

---

## 5. Hierarchy interoperability (H1a)

Unchanged from G0/H1a acceptance: **Make Hierarchy** / flatten / make unique interact correctly with `BlockGroup` records.

---

## 6. Commands and `data-*` hooks

| Action | UI | Test hook |
|--------|-----|-----------|
| Group | Toolbar, context menu | `data-group-action="group"` |
| Ungroup | Toolbar, context menu | `data-group-action="ungroup"` |
| Duplicate | Toolbar, Ctrl/Cmd+D, context, shift-drag | `data-duplicate-selection`, `data-context-duplicate` |
| Outline | SVG overlay | `data-group-outline` |
| Inspector | Properties panel | `data-group-inspector` |
| Load fixture | Toolbar | `data-load-g1g2` |

---

## 7. G1/G2-Fix1 (topology movement, copy)

**Root cause:** Partial multi-block moves skipped rigid island translate; `duplicateBlocks` diverged from fragment pipeline.

**Fixes:** `translateBranchedWiresForUniformGroup` + junction BFS; `duplicateBlocks` → `captureFragment` + `pasteFragment`; Duplicate UI surfaces; `g1g2Fix1BranchedIslandSheet`.

**Manual:** 14/15 (M03/M04 N/A until S1/S2).

---

## 8. G1/G2-Fix2 (context-menu Duplicate)

**Root cause:** Context open collapsed group selection to one block.

**Manual F2-01…F2-04:** **4/4 PASS.**

---

## 9. G1/G2-Fix3 (Junction-attached stub & source immutability)

**Root cause:** Untranslated free endpoints on paste; `refreshAll` after paste mutated unrelated segments.

**Fix:** Free-end Δ in `mapFragmentEndpoint`; `refreshDocumentSegmentsById` for pasted segments only.

**Manual F3-01…F3-05:** **5/5 PASS.**

| ID | Result |
|----|--------|
| F3-01 | PASS — stub geometry preserved on duplicate |
| F3-02 | PASS — rigid stub translation on move |
| F3-03 | PASS — original + external connections unchanged |
| F3-04 | PASS — Copy/Paste, Duplicate, Shift+Drag equivalent |
| F3-05 | PASS — Undo/Redo and save/reload |

---

## 10. Production checkpoint

One consolidated local commit: **G1/G2 + Fix1 + Fix2 + Fix3** (code, tests, acceptance docs). **No push** until authorized.