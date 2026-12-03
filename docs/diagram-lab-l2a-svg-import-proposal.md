# Diagram Lab — L2a Static SVG Artwork (Implementation Proposal)

**Status:** **Implemented** (2026-12-02) — manual acceptance per [diagram-lab-l2a-acceptance.md](diagram-lab-l2a-acceptance.md).  
**Prerequisite:** L1a accepted (persistent user library, portable JSON).  
**Related:** [adr-universal-symbol-artwork-and-asset-architecture.md](adr-universal-symbol-artwork-and-asset-architecture.md), [diagram-lab-l0-symbol-library-architecture.md](diagram-lab-l0-symbol-library-architecture.md), D3d (embedded assets).

---

## 1. Goal

Smallest vertical slice to place **scientific SVG graphics** inside **library symbols** and keep them portable across diagrams, library export/import, and browsers — **without** Python/JavaScript execution in the browser.

**Pilot motif:** Oscillator block whose face includes a **Matplotlib-generated sine-wave SVG** (external file), alongside existing vector fill, Markdown/LaTeX caption, and ports from L1a.

---

## 2. Existing reuse (verified in repo)

| Capability | Location | L2a use |
| --- | --- | --- |
| `ImageAsset` + base64 embed, checksum dedup | `assets.ts`, `document.ts` | Store imported SVG bytes |
| MIME whitelist `image/svg+xml` | `library.ts`, `assets.ts` | Same as PNG path |
| SVG hardening (reject script, foreignObject, …) | `assets.ts` `inspect` / audit | **Mandatory** on every import |
| `shape.kind === 'image'` in `SymbolDefinition` | `document.ts`, `fitSymbolShapes` | Position artwork in symbol local coords |
| Symbol Editor image file input | `SymbolEditor.vue` `onImageFile` | **Primary** authoring path for L2a |
| `transferAssets` on library place / export | `library.ts`, `symbols.ts` | Portability with user library |
| `instanceDefaults` + palette preview | L1a | Oscillator shell unchanged; artwork in def |
| `exportBlockAsLibrarySymbol` | `libraryExport.ts` | **Out of scope** for L2a slice (editor import first) |
| Selfcheck image + library embed tests | `selfcheck.ts` | Extend, not replace |

**Gap for L2a product slice:** workflow documentation, acceptance tests from **palette/library** (not only Symbol Editor bench), and optional **drag-drop / explicit “Import SVG into symbol”** UX if Symbol Editor path is too hidden for course authors.

---

## 3. Proposed L2a scope (smallest useful)

### In scope (L2a)

| ID | Deliverable |
| --- | --- |
| L2a-01 | Author imports SVG via Symbol Editor into active symbol; image shape visible on sheet when placed |
| L2a-02 | Symbol saved to **My Library** retains `ImageAsset` through IndexedDB round-trip |
| L2a-03 | Library JSON export/import (another browser) retains SVG asset and category metadata (L1a merge) |
| L2a-04 | Diagram JSON save/load embeds symbol + assets (no external library required) |
| L2a-05 | Rejected SVG (oversize, script, invalid XML) shows user-visible error; document unchanged |
| L2a-06 | W1 + INT-1 + L1a regression gates unchanged (exit 0) |

### Explicitly out of scope (defer L2b/L2c/FA1)

- Raster photo import polish (exists technically; separate acceptance pack).
- Library Manager, batch asset tools, ZIP sidecars.
- SVG → editable vector primitives conversion.
- Live Matplotlib / Pyodide generation inside the editor.
- Automatic SVG fetch from arbitrary URLs (remote provider).
- D5e SVG export of full diagrams.

---

## 4. Pilot workflow (manual acceptance sketch)

1. Generate `sine-wave.svg` offline (e.g. Matplotlib `savefig` with tight bbox).  
2. Open Symbol Editor on oscillator symbol (or create symbol, add image shape).  
3. Import SVG; adjust image slot position/scale; save symbol to **My Library**.  
4. Place on sheet; verify waveform visible with L1a presentation (fill, caption).  
5. Export library → import in Chrome → place again.  
6. Save diagram JSON → load in fresh session.

---

## 5. Automated verification (proposal)

| Gate | Approach |
| --- | --- |
| Unit | Extend selfcheck: library round-trip with small fixture SVG (already partially covered) |
| Browser | New `d5d0-l2a-svg-library-roundtrip-check.ts`: import fixture lib JSON with embedded SVG, palette place, DOM `<image>` or rasterized href present |
| Fixture | Commit tiny public-domain or generated SVG under `diagram-lab/audit-evidence/` |

---

## 6. Architectural constraints

- One canonical `SymbolDefinition` / `ImageAsset` model — no parallel artwork store.
- Sanitization rules **must not** be relaxed for “scientific” SVG.
- Remote library loading (future) remains **read-only assets**; **no script execution** from library JSON.
- Purely graphical symbols remain valid with **zero** simulation fields.

---

## 7. Risks

| Risk | Mitigation |
| --- | --- |
| Large SVGs blow JSON size | Enforce existing `ASSET_MAX_BYTES` / edge limits |
| Authors use Symbol Editor only | Document path; consider L2a.1 palette shortcut later |
| Palette preview omits full MathJax | Known L1a limitation; do not block L2a |

---

## 8. Milestone suggestion

| Step | Content |
| --- | --- |
| **L2a** | SVG in library symbols (this doc) |
| **L2b** | Raster import UX + photo acceptance |
| **L2c** | Artwork positioning guides, aspect lock polish on instances |
| **A3** | Communication systems symbol pilot library (uses L2a assets) |

---

## 9. Decision requested

Approve L2a scope as above and authorize implementation (single PR-sized slice) after L1a checkpoint commit.