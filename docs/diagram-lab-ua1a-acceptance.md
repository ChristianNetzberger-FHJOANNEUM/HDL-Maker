# UA1a — Main canvas artwork import and clipboard

**Status:** **User accepted 2026-12-04** — manual matrix **33/33 PASS**, 0 failures. **UA1a+Fix2 checkpointed** on `main` (see [diagram-lab-ua1a-fix2-acceptance.md](diagram-lab-ua1a-fix2-acceptance.md)). **No push.**

## User acceptance record (2026-12-04)

| Area | Result |
| --- | --- |
| **A — Artwork import** | 5/5 |
| **B — Artwork editing** | 7/7 |
| **C — Clipboard ownership** | 11/11 |
| **D — Textboxes** | 3/3 |
| **E — Persistence & export** | 7/7 |
| **Total** | **33/33** |

Fix1 (clipboard ownership) and Fix2 items **C07/C08** were re-verified in a targeted session (**6/6 PASS**, including `C:\Users\net\Downloads\prj_test4.json`). See [diagram-lab-ua1a-fix2-acceptance.md](diagram-lab-ua1a-fix2-acceptance.md).

## Canonical pipeline

- **Operation:** `importArtworkToSheet(doc, bytes, filename, claimedType, at, …)` in `diagram-lab/src/core/importArtwork.ts`.
- **Entry points (all use the same function):**
  1. `window` `paste` when the symbol editor is closed (`onWindowPaste`).
  2. Toolbar **Import image** → file picker (`onArtworkFile`).
  3. Drag-and-drop image onto the main stage (`onStageDrop`).
- **Plain text:** `importPlainTextToSheet` → existing builtin `sym_textbox` via `placeLibrarySymbol` (decorative, `textFormat: 'plain'`).
- **Infrastructure reused:** `inspectImageBytes`, `addImageAsset` / checksum dedup, `defineSymbol` + `instantiateSymbol`, `executeSheetTransaction`, decorative `diagramRole`, `exportSheetSvg` (D5e).

## Placement and sizing policy

- Drop / paste anchor: **pointer position** (drop) or **viewport center** (paste / file import).
- Block origin: **centered** on anchor.
- Frame padding: `ARTWORK_FRAME_PAD` (8 px).
- Long edge capped at `ARTWORK_MAX_LONG_EDGE` (480 px); aspect ratio preserved (`resizeAspect: 'preserve'`, image shape `lockAspect: true`).
- One document-local symbol per distinct `assetId` (reused when inserting the same bytes again).

## Clipboard ownership (UA1a-Fix1 — main canvas)

**Most recent OS clipboard content wins.** Native Diagram Lab copy publishes the fragment to the OS clipboard (`application/vnd.diagram-lab.fragment+json` + `text/plain` marker). See `docs/diagram-lab-ua1a-fix1-clipboard.md`.

| Clipboard content | Paste action |
| --- | --- |
| Diagram Lab fragment (MIME or marker) | `pasteFragment` with offset stacking |
| OS image | `importArtworkToSheet` |
| Plain text (no fragment marker) | `importPlainTextToSheet` |
| Unrecognized / empty | Status message (no silent fallback) |

- **Symbol editor open:** stage handlers do not run.
- **Native fields:** native paste unchanged.
- **Ctrl+V / Ctrl+C:** `paste` / `copy` events (no duplicate `keydown` paste).
- **Context menu:** **Paste copy again** — in-memory offset stack only, not OS clipboard.

## Supported formats and limits

- **Import:** PNG, JPEG, static SVG (sanitized), WebP (same as asset inspector).
- **Clipboard:** depends on browser exposing image as `clipboardData` file/item; no extra permission prompt for Ctrl+V.
- **Not in UA1a:** rich HTML, Markdown/LaTeX interpretation from plain text, PowerPoint reconstruction.

## Artwork Reference Project

| Item | Path |
| --- | --- |
| Project JSON | `diagram-lab/fixtures/artwork-reference/ua1a-artwork-reference.diagram.json` |
| Regenerate | `cd diagram-lab && npx tsx scripts/ua1a-materialize-reference-project.ts` |
| SVG evidence (headless) | `diagram-lab/export-artifacts/ua1a-artwork-reference-d5e.svg` via `npm run export:d5e -- fixtures/artwork-reference/ua1a-artwork-reference.diagram.json export-artifacts/ua1a-artwork-reference-d5e.svg` |
| Open in editor | Diagram Lab → Load file → select project JSON above |

## Acceptance matrix (frozen user record)

| ID | Criterion | User result |
| --- | --- | --- |
| UA1a-01 | External PNG Ctrl+V | **PASS** |
| UA1a-02 | JPEG paste/import | **PASS** |
| UA1a-03 | SVG without rasterization | **PASS** (auto) |
| UA1a-04 | File import | **PASS** |
| UA1a-05 | Drag and drop | **PASS** |
| UA1a-06 | Visible placement | **PASS** (auto) |
| UA1a-07 | Select and move | **PASS** |
| UA1a-08 | Proportional resize | **PASS** |
| UA1a-09 | Independent instance sizes | **PASS** (auto) |
| UA1a-10 | Duplicate / internal copy-paste | **PASS** |
| UA1a-11 | Clipboard ownership (Fix1) | **PASS** |
| UA1a-12 | Text field paste unaffected | **PASS** |
| UA1a-13 | Plain text → textbox | **PASS** |
| UA1a-14 | Undo/redo | **PASS** |
| UA1a-15 | Delete one instance | **PASS** (auto) |
| UA1a-16 | Save/reopen | **PASS** |
| UA1a-17 | Asset dedup | **PASS** (auto) |
| UA1a-18 | No user library entries | **PASS** (auto) |
| UA1a-19 | Layer / lock | **PASS** |
| UA1a-20 | Standalone SVG export | **PASS** (auto) |
| UA1a-21 | Base64 embed | **PASS** (D5e) |
| UA1a-22 | Export without external files | **PASS** (auto) |
| UA1a-23 | Invalid asset safe fail | **PASS** (auto) |
| UA1a-24 | BPSK / editor regressions | **PASS** (auto) |
| UA1a-25 | Reference project editable | **PASS** |

## Known limitations (unchanged)

- Fragment paste does not duplicate assets; copied artwork blocks share document symbols/assets (existing fragment semantics).
- No editor screenshot golden for UA1a.

## Implementation references

- UA1a core: `importArtwork.ts`, `DiagramStage.vue`, `ua1aSelfcheck.ts`
- Fix1: `clipboardFragment.ts`, `docs/diagram-lab-ua1a-fix1-clipboard.md`
- Fix2: `docs/diagram-lab-ua1a-fix2-acceptance.md`