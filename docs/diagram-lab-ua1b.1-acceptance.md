# UA1b.1 — Graphic path draw (line / polyline / polygon)

**Status:** **User accepted 2026-12-04** — UA1b.1 + Fix1 **35/35 PASS**, Fix1 retest **13/13 PASS**, 0 FAIL, 0 OPEN. **Git checkpoint pending / complete per closeout run.** **No push.**

## Consolidated final acceptance (2026-12-04)

| Area | Result |
| --- | --- |
| A — Drawing graphic paths | 8/8 |
| B — Drawing gestures & transactions | 6/6 |
| C — Selection | 6/6 |
| D — Integration & layer | 6/6 |
| E — Persistence, Fit View & export | 9/9 |
| **Total** | **35/35 PASS** |

Fix1 targeted retest (F1-01–F1-13): **13/13 PASS**, 0 FAIL, 0 OPEN. No new defects reported in retest.

The retest matrix confirms Fix1 corrections and closes previously open checks; it does not add to the 35-count as a separate product acceptance total.

## Original manual acceptance (preserved, 2026-12-04)

| Area | Pass | Fail | Open |
| --- | ---: | ---: | ---: |
| A — Drawing | 5 | 3 | 0 |
| B — Gestures & transactions | 5 | 1 | 0 |
| C — Selection | 5 | 1 | 0 |
| D — Integration & layer | 6 | 0 | 0 |
| E — Persistence & export | 6 | 0 | 3 |
| **Total** | **27** | **5** | **3** |

**Record:** 27 PASS / 5 FAIL / 3 OPEN (35 tests).

## Scope-adjusted interpretation (preserved, pre–Fix1 closeout)

| Item | Adjustment |
| --- | --- |
| A01–A03 | Single defect **F01** — line-mode ghost preview |
| B06 | **F02** — unfinished draft visible after sheet navigation |
| C01 | Reclassify **PASS** — blue highlight confirms selection; geometry edit is **UA1b.2** |
| E02 | Reopen **OPEN** — Fit View control not located during original session |
| E03–E05 | Remain **OPEN** until Fit View verified |

**Provisional adjusted totals (before Fix1 retest):** 27 PASS / 4 FAIL / 4 OPEN.

## UA1b.1-Fix1 — confirmed resolutions

| ID | Root cause | Fix |
| --- | --- | --- |
| **F01** | `graphicPathPreviewPoints` excluded the cursor when `draft.mode === 'line'`, so only one vertex was rendered until the second click; visible preview then intercepted pointer hits off the Vue Flow pane. | Include cursor for all modes; set `graphicPathCursor` on first vertex placement. Preview stroke uses `pointer-events: none`; stage canvas routing includes `svg.world` (non-owned hits) so clicks along the ghost line still commit vertices. |
| **F02** | `graphicPathDraft` was not cleared in `clearUiGestureState` / `cancelActiveDocumentGesture` `hadUi`, so navigation left a component-local draft bound to the new `doc`. | Clear draft on gesture cancel; track `graphicPathDraftDocumentId` and reject commit when active sheet differs. |
| **Fit View** | `fitToken` → Vue Flow `fitView()` frames **blocks only**. Content framing uses `contentBounds` + `frame` → `fitBounds` (includes graphic paths). No toolbar control existed in the original session. | **Fit view** button in navigate toolbar (`data-fit-content-view`) → `fitContentViewport()`. E02–E05 verified in Fix1 retest. |
| **Reference fixture** | Only three example paths in the artwork reference builder. | Full UA1b.1 matrix in `ua1aArtworkReferenceFixture`; materialized JSON via `npm run materialize:ua1a-reference`; SVG export parity checked in retest. |

## C01 — selection vs editing (UA1b.1 scope)

| Operation | UA1b.1 |
| --- | --- |
| Click → highlight | Yes |
| Delete / Undo | Yes |
| Move, vertices, resize, clipboard | **UA1b.2 / UA1b.3** |
| Freehand edit | **UA1e** |

## Fit View — operating instructions

1. Open a sheet in Diagram Lab.
2. In the top toolbar, **Select and navigate** group (pointer and pan icons).
3. Click **Fit view** (outward corners icon, `data-fit-content-view`, tooltip *Fit view — show all diagram content*).
4. Implementation: `fitContentViewport()` in `diagram-lab/src/view/DiagramStage.vue` sets `frame` from `contentBounds()` in `diagram-lab/src/core/navigate.ts` (graphic path **paint** bounds included). `FlowBridge` applies `fitBounds`.
5. **No default keyboard shortcut** in UA1b.1.
6. Automatic fit on project/sheet open uses the same `frame` path when view memory is absent.

## Artwork reference project (UA1b paths)

| Artifact | Path |
| --- | --- |
| Project JSON | `diagram-lab/fixtures/artwork-reference/ua1a-artwork-reference.diagram.json` |
| SVG (regenerate) | `diagram-lab/export-artifacts/ua1a-artwork-reference-d5e.svg` via materialize script |
| Regenerate | `cd diagram-lab && npm run materialize:ua1a-reference` |

Fixture includes: horizontal / vertical / diagonal lines, open polyline, convex and concave polygons, negative coordinates, overlap with frame block and PNG artwork, wire crossing (non-connecting), ink stroke above graphic paths.

## Fix1 manual retest matrix (2026-12-04)

| ID | Check | Result |
| --- | --- | --- |
| F1-01 | Horizontal line with ghost preview | **PASS** |
| F1-02 | Vertical line with ghost preview | **PASS** |
| F1-03 | Diagonal line with ghost preview | **PASS** |
| F1-04 | Polyline & polygon preview unchanged | **PASS** |
| F1-05 | Unfinished draft on sheet tab switch | **PASS** |
| F1-06 | Unfinished draft on hierarchy navigation | **PASS** |
| F1-07 | Return to originating sheet (no draft restore) | **PASS** |
| F1-08 | Selection + Delete/Undo | **PASS** |
| F1-09 | Fit View path-only document | **PASS** |
| F1-10 | Fit View horizontal & vertical line | **PASS** |
| F1-11 | Fit View remote path | **PASS** |
| F1-12 | Fit View negative coordinates | **PASS** |
| F1-13 | Reference project + SVG | **PASS** |

## Automated regression (closeout)

| Gate | Command |
| --- | --- |
| Typecheck | `npm run check` |
| Unit selfcheck (UA1b geometry/commands) | `npm run selfcheck` |
| D5e structural | `npm run verify:d5e` |
| D5e visual + negative | `npm run verify:d5e-visual` |
| G1/G2 workflow | `npx tsx scripts/d5d0-g1g2-group-workflow-check.ts` |
| UA1b browser smoke (preview + sheet isolation) | `npx tsx scripts/d5d0-ua1b-graphic-path-smoke.ts` |

Record gate results in the Git closeout completion report for the checkpoint commit.

## Known limitations (planned scope, not acceptance defects)

- No vertex editing yet (**UA1b.2**).
- No whole-path movement or free X/Y resize yet (**UA1b.2**).
- No graphic path clipboard, duplicate, or lock controls yet (**UA1b.3**).
- No path multi-selection yet (**UA1b.3**).
- Minimal persistent appearance; no advanced styling UI (**UA1c**).
- Fixed cross-object paint ordering; no arbitrary path/block Z-order interleaving.
- Mixed-object operations and extended freehand editing deferred (**UA1e**).
- Transformations, effects, animation, and external parameter binding remain vision-only (see architecture and vision docs).
- Bench `fitViewport()` still fits Vue Flow nodes only; use toolbar **Fit view** or `fitContentViewport` for full content bounds.

## Related documentation

- Architecture: [diagram-lab-ua1b-graphic-path-architecture.md](diagram-lab-ua1b-graphic-path-architecture.md)
- Path / animation vision: [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md)