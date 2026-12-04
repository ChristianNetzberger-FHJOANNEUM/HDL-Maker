# UA1a-Fix2 — Acceptance

**Status:** **Accepted 2026-12-04** — UA1a+Fix2 functionally complete and checkpointed locally on `main` (see git log). **No push.**

**UA1a matrix:** **33/33 PASS** (2026-12-04) — [diagram-lab-ua1a-acceptance.md](diagram-lab-ua1a-acceptance.md).

---

## Final consolidated acceptance (2026-12-04)

Historical slices overlap in coverage; later runs supersede open items only where explicitly re-tested.

| Milestone | Result | Notes |
| --- | --- | --- |
| **Original UA1a** | **33/33 PASS** | Artwork import, clipboard, textboxes, persist/export |
| **Clipboard / context re-test** | **6/6 PASS** | C07/C08 on `prj_test4` project wrap |
| **Fix2 lock / persist** | **5/5 PASS** | Includes A05 after F2-01 |
| **Fix2 group resize** | **9/9 PASS** | B01–B09 after Fix2-Fix1 |
| **Fix2 textbox styling** | **11/11 PASS** | C02/C07/C09/C10/C11 + continuous opacity |
| **Fix2 group drag** | **4/4 PASS** | R01a–d after Fix2-Fix2 |
| **Continuous border opacity** | **2/2 PASS** | C02a + C02b (undo/redo, persist, export) |
| **Textbox resize regression** | **6/6 PASS** | R02a–f including R02b vertical edge |
| **Fix2-Fix2 focused re-test** | **12/12 PASS** | Final slice; 0 FAIL, 0 OPEN |
| **Automated regression gates** | **PASS** | check, selfcheck, D5e, D5e visual + negative |
| **G1/G2 browser workflow** | **PASS ×3** | Mid-drag group preview + outline/handles/context |

**Fix2 cumulative manual focus (after corrections):** **25/25 PASS** across lock, group resize, textbox styling/transactions, group drag, opacity, and resize regressions (counts de-duplicate IDs that appear in multiple historical matrices).

No additional defects reported at final sign-off.

---

## Targeted re-acceptance (6/6 PASS, 2026-12-04)

Project: `C:\Users\net\Downloads\prj_test4.json` (user file **unchanged**).

| ID | Criterion | Result |
| --- | --- | --- |
| C07a | Inspector → Inspector clipboard | **PASS** |
| C07b | Inspector → canvas paste | **PASS** |
| C08a | Block context menu | **PASS** |
| C08b | Group context menu | **PASS** |
| C08c | Paste copy again | **PASS** |
| C08d | Make Hierarchy | **PASS** |

---

## Fix2 focused user matrix (initial, before Fix2-Fix1)

| Area | Pass | Fail | Open |
| --- | ---: | ---: | ---: |
| **A — Lock/unlock** | 4 | 0 | 1 (A05) |
| **B — Group resize** | 3 | 3 (B01, B02, B04) | 3 |
| **C — Textbox styling** | 7 | 2 (C02, C07) | 2 (+ C09) |

Prior milestones unchanged at that time: **UA1a 33/33**, **C07/C08 re-test 6/6**.

### Confirmed root causes (Fix2-Fix1)

| Test | Root cause |
| --- | --- |
| **B01–B04** | Formal group resize reused **per-block** handles via `uniformAspectResizeAnchorId` (first sorted id). **All-unconstrained** groups returned **no** anchor → **no handles** (B04 regression). Handles were never placed on **`boundsOfBlocks`**. |
| **C02** | `strokeOpacity: 0` did not set `hideStroke`; `bodyStroke` could still feed SymbolFace when stroke should be invisible. |
| **C07** | Plain display SVG used `currentColor` only; caption cache ignored `block.style.text`; export cache omitted text colour. |

### Fix2-Fix1 correction summary

- **`groupResizeMode`**: `uniform` \| `free` \| `disabled` from **all** members; SVG **`[data-group-resize-handle]`** on group bounds; **suppress** member handles when `groupMatchingSelection`.
- **`applyFreeGroupResize`** for functional-only groups; **`applyUniformGroupResize`** from **group bounds** (not primary block).
- **C02/C07**: `closedBodyPaintFromStyle` + `BlockNode.bodyStroke`; plain text `color` through editor watch, `formattedTextRender`, `exportPresentationCache`.

Automated: `ua1aFix2Fix1Selfcheck`; G1/G2 browser gate counts group handles.

### Fix2-Fix1 re-acceptance (14 / 15)

| Area | Result |
| --- | --- |
| A05 | PASS |
| B01–B09 | all PASS |
| C02 | FAIL (opacity binary) |
| C07, C09, C10, C11 | PASS |

Additional defects (recorded separately): **R01** group drag live preview; **R02** textbox forced square.

### Confirmed root causes (Fix2-Fix2)

| ID | Root cause |
| --- | --- |
| **R01** | `publishBlockPlacementPresentationPreview` built scoped patches from **stale `doc.value`** before pinning the preview sheet from the transaction manager → only the Vue-Flow-dragged node moved visually. |
| **C02** | `bodyStroke` passed the **raw** stroke colour into SymbolFace, **overriding** `bodyPaint.stroke-opacity`; partial opacity was baked into rgba inconsistently. |
| **R02** | `sym_textbox` catalog entry carried **`resizeAspect: 'preserve'`** → `resizeBoxUniform` during single-block resize. |

### Fix2-Fix2 correction summary

- Pin `doc.value` to the preview sheet **before** scoped presentation publish (R01).
- `closedBodyPaintFromStyle`: full stroke colour + separate `strokeOpacity`; SymbolFace prefers `bodyPaint` over `bodyStroke` (C02).
- Remove `resizeAspect: 'preserve'` from **textbox** catalog only (R02).

Automated: `ua1aFix2Fix2Selfcheck`; G1/G2 mid-drag group preview step.

### Fix2-Fix2 user re-acceptance — interim (10 / 12)

| Area | Pass | Fail | Open |
| --- | ---: | ---: | ---: |
| **R01 — Group drag** | 4 | 0 | 0 |
| **C02 — Border opacity** | 1 | 0 | 1 (C02b) |
| **R02 — Textbox resize** | 5 | 0 | 1 (R02b) |

### Fix2-Fix2 user re-acceptance — final (12 / 12)

| ID | Result |
| --- | --- |
| R01a–R01d | **PASS** |
| C02a–C02b | **PASS** |
| R02a–R02f | **PASS** |

### G1/G2 automated regression — confirmed cause

**Symptom:** `waitForFunction(groupDragOrigin >= 2)` timed out in `d5d0-g1g2-group-workflow-check.ts` while manual R01 **PASS**.

**Cause (test harness, not product):** `nodeCenter(0)` on **GfxA** hit `.block-name.nodrag` → **name-drag** gesture without Vue Flow `node-drag-start`.

**Fix:** `C2eDriver.nodeDragCenter`; G1/G2 workflow uses `nodeDragCenter(0)`.

**Repeated runs:** **PASS ×3** (2026-12-04).

---

## Fix2 task status (final)

| ID | Topic | User status | Implementation |
| --- | --- | --- | --- |
| F2-01 | Lock/unlock undo/redo | **Accepted** | `commitBlockLocked` → `executeSheetTransaction`; `ua1aFix2Selfcheck` lock undo |
| F2-02 | Screenshot paste | **Accepted** | No code (prior resolution) |
| F2-03 | Proportional group / mixed resize | **Accepted** | `groupResizeMode`, group-bounds handles, free/uniform resize |
| F2-04 | Textbox styling + export | **Accepted** | `flushBody` + `transactBlockAppearance` + export parity |
| F2-05 | Inspector clipboard | **Accepted** | `isNativeClipboardTarget` + display-text selectors |
| F2-06 | Context menu (document load) | **Accepted** | `createProject` + `openInstalled`; relaxed `onBlockContext` |
| F2-07 | Freehand roadmap | Doc complete | [diagram-lab-ua1a-fix2-freehand-deferred.md](diagram-lab-ua1a-fix2-freehand-deferred.md) |

---

## F2-06 — Confirmed root cause and correction

### Confirmed (reproduced in code review + user project)

1. **`prj_test4.json` is a diagram document**, not a project envelope: top-level `blocks`, `symbols`, `assets`, …; **no** `rootDocumentId`, `documents`, or `components`.
2. **Load path:** `onFile` detected absence of `"rootDocumentId"`, called `storage.importText` then **`openDocument`**, which sets **`project.value = null`** and clears project transaction binding.
3. **Context menu:** `onBlockContext` **returned early** when `!project.value` (status: “Open as needs a project”), after `preventDefault` / `stopPropagation`. Block RMB never opened the menu; stage menu did not run on block targets.
4. **Contrast:** New project, BPSK, and other **project JSON** loads use `openInstalled` / `createProject` → `project` set → menus work.

### Not primary cause (hypotheses ruled out by acceptance)

- Corrupt symbols/assets in `prj_test4` (audit ok, 0 bad refs — see `scripts/analyze-prj-test4.ts`).
- Stale in-memory session only (failure survived dev restart; fixed by load semantics).
- Specific block/group payload triggering a template exception (no change to user file required for fix).

### Correction (permanent)

- Document JSON load: **`createProject(baseName, doc)` + `openInstalled`** (project transactions, navigation, history).
- **`onBlockContext`:** opens menu for any non-boundary block; project-only actions remain gated (`blockContextOpenLabel`, `v-if="project"` on hierarchy).
- **Regression:** `diagram-lab/fixtures/ua1a-fix2/document-only-context-menu.diagram.json` + `ua1aFix2Selfcheck` wrap/parse tests.

---

## F2-05 — Confirmed root cause and correction

### Confirmed

- Stage **Ctrl+C** publishes Diagram Lab fragments when blocks are selected (`stageCopyPublish` + `copy` handler).
- Inspector **Display text** is a `<textarea>`; when focus/`activeElement` was not treated as a native text target, **sheet copy could win** over the user’s text selection.

### Correction

- `isNativeClipboardTarget` checks **event target and `document.activeElement`**, including `[data-block-display-text]` and `[data-block-name]`.
- **No change** to accepted clipboard precedence on the main canvas (Fix1).

---

## F2-01 / F2-03 / F2-04 — Implementation notes

### F2-01

- Lock toggle uses labeled **`executeSheetTransaction`**, same pipeline as Group/Paste.

### F2-03 (updated Fix2-Fix1)

- Formal **group** selection: resize handles on **group bounding box**; member handles hidden until Alt+click single member.
- **Uniform** (any aspect-constrained member): four **corner** handles; scale from group bounds.
- **Free XY** (all members unconstrained): corner **and** edge handles; independent `sx`/`sy`.
- Ad-hoc multi-select (not a stored group): legacy single-anchor uniform resize unchanged.

### F2-04

- Editor: `symbolInstanceFlushBody` on textbox / port-less full rect.
- Inspector appearance: **`transactBlockAppearance`** → undo/redo via project transactions (fill, stroke, opacity, width, pattern, text colour, reset).
- Export: same flush-body rule in `sheetSvgExport.ts` so block `style` reaches `emitSymbolFaceSvg`.

---

## Changed files (Fix2 cumulative)

- `diagram-lab/src/view/DiagramStage.vue`
- `diagram-lab/src/view/BlockNode.vue`
- `diagram-lab/src/view/diagramPresentationBuild.ts`
- `diagram-lab/src/core/edit.ts`
- `diagram-lab/src/core/catalog.ts` (`sym_textbox` `resizeAspect`)
- `diagram-lab/src/core/symbolInstanceDefaults.ts` (`symbolInstanceFlushBody`)
- `diagram-lab/src/export/sheetSvgExport.ts`
- `diagram-lab/src/export/ua1aFix2Selfcheck.ts`, `ua1aFix2Fix1Selfcheck.ts`, `ua1aFix2Fix2Selfcheck.ts`
- `diagram-lab/fixtures/ua1a-fix2/*`
- `diagram-lab/src/core/selfcheck.ts`
- `diagram-lab/src/bench/c2eBenchDriver.ts` (`nodeDragCenter`)
- `diagram-lab/scripts/d5d0-g1g2-group-workflow-check.ts`
- `docs/diagram-lab-ua1a-acceptance.md`, `docs/diagram-lab-ua1a-fix2-*.md`, `docs/diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md` (matrix)

---

## Automated regressions

```text
cd diagram-lab
npm run check
npm run selfcheck
npm run verify:d5e
npm run verify:d5e-visual
npx tsx scripts/d5d0-g1g2-group-workflow-check.ts
```

Includes: UA1a + Fix1 + Fix2 selfchecks, group/hierarchy coverage inside `selfcheck`, D5e visual + negative gates, G1/G2 browser workflow.

**Gate results at checkpoint (2026-12-04):** all **PASS** (G1/G2 run once in checkpoint script; **PASS ×3** recorded during Fix2-Fix2 closeout).

---

## Focused manual re-acceptance (12 tests after Fix2-Fix2)

| ID | Focus |
| --- | --- |
| R01a–d | Group drag live preview (image / mixed / functional / undo-Esc) |
| C02a–b | Border opacity 0 / 25 / 50 / 75 / 100 % + persist/export |
| R02a–f | Textbox free XY resize + group + circle/image regression |

---

## Prior manual re-acceptance (15 tests after Fix2-Fix1)

| Area | IDs |
| --- | --- |
| Lock persist | A05 |
| Group resize (full B suite) | B01–B09 |
| Textbox fixes | C02, C07 |
| Textbox transactions | C09 |
| Persist + export | C10, C11 |

| ID | Steps |
| --- | --- |
| **B01** | Three-image group: handles on **outer** group box, not first image. |
| **B02** | Mixed image + block: dashed outline **and** group handles (4 corners if uniform). |
| **B04** | Functional-only group: **8** handles (free XY); resize all members together. |
| **C02** | Border **fully transparent**; fill/text unchanged; export matches. |
| **C07** | Text colour changes live, undo/redo, save/reopen, export. |

---

## Remaining limitations (non-blocking)

- Ad-hoc multi-select (non-group) uniform resize still uses **one member anchor** (lexicographic id), not a bbox overlay.
- Mixed uniform resize scales **block geometry**, not internal wire stubs inside functional blocks (decorative artwork path only in practice).
- Older benchmark scripts may still use **`nodeCenter`** for Playwright drags; named plain blocks need **`nodeDragCenter`** to avoid `.nodrag` name chrome.
- Freehand **editing** deferred to UA1b–UA1e (F2-07 doc only).
- General **transforms, effects, and animation** remain vision-only: [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md), [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md).