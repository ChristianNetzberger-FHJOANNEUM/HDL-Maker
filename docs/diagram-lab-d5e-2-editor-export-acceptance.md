# D5e.2 — Editor SVG export acceptance

**Status:** **User acceptance complete** (Dec 2025). Automated closeout **E2-09** and **E2-12** passed in Cursor verification.  
**Git:** Local checkpoint `feat(diagram-lab): expose native SVG sheet export in the editor` is **pending** (shares `DiagramStage.vue` with unaccepted UA1a — see UA1a completion report).

**Distinction:** D5e.1 limited closeout (`454d854`) · D5e.2 editor export · Fix3 artwork completeness (full **manual** visual acceptance still pending).

## Implementation summary

- Toolbar **Export sheet as SVG** (`data-action="export-svg"`) in Save/Load group.
- Uses `exportSheetSvg(doc, project, …)` — no second engine.
- Exports **active sheet** (`doc` + hierarchy navigation), full sheet, not selection.
- Background: **white** default; **Shift+click** → transparent.
- Filename: `{project name} {sheet tab label}.svg` (sanitized).
- Download via existing blob download helper (`image/svg+xml`).
- No undo step; verifies serialize before/after unchanged.
- Export **warnings** (`diagnostics`) shown in status bar (same filter as `severity === 'warning'`).

## Acceptance matrix

| ID | Criterion | Result | Kind |
| --- | --- | --- | --- |
| E2-01 | Discoverable | **PASS** | User |
| E2-02 | BPSK Sender | **PASS** | User |
| E2-03 | BPSK Full | **PASS** | User |
| E2-04 | Child sheet | **PASS** | User |
| E2-05 | Viewport independent | **PASS** | User |
| E2-06 | White background | **PASS** | User |
| E2-07 | Transparent | **PASS** | User |
| E2-08 | Filename | **PASS** | User |
| E2-09 | Diagnostics | **PASS** | Automated |
| E2-10 | No doc mutation | **PASS** | User |
| E2-11 | Browser open | **PASS** | User |
| E2-12 | Regression gates | **PASS** | Automated |
| E2-13 | Editor workflows | **PASS** | User |

### E2-09 (automated)

- Fixture: `diagram-lab/fixtures/d5e-e2/missing-artwork-asset.diagram.json` — decorative block references `ast_does_not_exist`.
- `runD5eSelfcheck`: export emits exactly one `missing-image-asset` warning; export does not mutate the document.
- Editor parity: `exportActiveSheetSvg` surfaces the same warning diagnostics in the status bar.

### E2-12 (automated)

- `npm run check` — pass  
- `npm run selfcheck` — pass (includes D5e + E2-09 + UA1a headless checks)  
- `npm run verify:d5e` — pass  
- `npm run verify:d5e-visual` — pass (including negative gates)

## Out of scope (D5e.2)

Selection-only export, PNG/PDF, clipboard SVG, export settings dialog, PLD integration (D5e.3).