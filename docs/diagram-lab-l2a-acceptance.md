# Diagram Lab — L2a Static Scientific SVG Artwork

**Baseline:** L1a commit `e0dd741`.  
**Status:** Technical implementation largely complete — **user acceptance pending** (authoring UX superseded by [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md)).  
**Policy:** No further expansion of the sidebar `SymbolEditor.vue`; preserve L2a model, assets, and library revision plumbing for UA/WS.  
**Pilot fixture:** `diagram-lab/audit-evidence/oscillator-waveform-matplotlib.svg` (generated with Matplotlib).

---

## Authoring workflow (canonical)

1. Place and configure a **Generic block** (ports, size, fill, Markdown/LaTeX caption).
2. **Save block as library symbol** → **My Library**.
3. In the palette, click **Edit** on the symbol (opens an isolated **library draft** — the sheet is unchanged).
4. In the **Symbol Editor** (tool **Select**): **Add image** or drag/drop the SVG file (e.g. Matplotlib export). Caption preview (Markdown/LaTeX/plain) overlays the symbol for WYSIWYG positioning.
5. Click the artwork to select it; drag to move or drag the blue **corner handles** to resize (`Preserve aspect ratio` on by default).
6. Or edit numeric **Artwork properties** (X, Y, Width, Height) in the inspector.
6. Click **Save to library** (publishes a **revision** when the symbol id already exists in My Library).
7. **Close symbol** → drag symbol from palette onto the sheet.
8. **Export library** / **Import library** for cross-browser portability.
9. Save diagram JSON; reopen without the original `.svg` file on disk.

**Notes:** **Publish revision** remains available and matches **Save to library** for existing user-library symbols. Diagram instances already placed keep their embedded revision until an explicit instance update.

---

## Automated gates

| Gate | Command |
| --- | --- |
| Selfcheck (incl. L2a-01…L2a-06, L2a-A1…A4, L2a-F4…F6, L2a-S2) | `npm run selfcheck` in `diagram-lab/` |
| Typecheck + build | `npm run build` |
| L2a SVG library (browser) | `npm run build && tsx scripts/d5d0-l2a-svg-library-roundtrip-check.ts` |
| L2a-Fix2 symbol lifecycle (browser) | `npm run build && tsx scripts/d5d0-l2a-symbol-edit-lifecycle-check.ts` |
| L1a regressions | `tsx scripts/d5d0-l1a-*-check.ts` |
| W1 / INT-1 | `tsx scripts/d5d0-w1-stub-continuation-check.ts`, `d5d0-int1-svg-console-check.ts` |

---

## Manual protocol (L2a-01 … L2a-16)

| ID | Step | Pass criteria |
| --- | --- | --- |
| L2a-01 | Import valid scientific SVG (Matplotlib fixture) | Accepted; editor preview visible |
| L2a-02 | Waveform appearance | Recognizable cosine/trace |
| L2a-03 | Aspect ratio and transparency | No stretched/clipped clipping; background transparent where expected |
| L2a-04 | Artwork + block text coexist | Caption/name still visible |
| L2a-05 | Ports and symbol size | Connectors unchanged |
| L2a-06 | Save to library | Revision published; status confirms |
| L2a-07 | Place from palette | Instance shows artwork |
| L2a-08 | Two instances | Independent blocks, shared def until embed |
| L2a-09 | Wire to port | Wire attaches; no artwork ports created |
| L2a-10 | Reload app | Library + artwork persist (IndexedDB) |
| L2a-11 | Export/import library (other browser) | SVG asset + symbol intact |
| L2a-12 | Diagram save/reopen | Embedded assets render |
| L2a-13 | Open diagram without library file or original SVG | Embedded copy sufficient |
| L2a-14 | Cancel failed import | No orphan assets (reject malicious SVG) |
| L2a-15 | Publish revision vs placed instances | Old instances unchanged |
| L2a-16 | Browser console | No uncaught errors in workflow |

Security cases (script, external href, ENTITY): covered primarily by selfcheck (`L2a-S2`, existing D3d SVG tests).

---

## Architectural decisions (L2a)

| Topic | Decision |
| --- | --- |
| Artwork model | Existing `ImageAsset` + `shape.kind === 'image'` |
| Matplotlib DOCTYPE | Accepted at import; **stripped** from stored bytes; `<!ENTITY` still **rejected** |
| Library update | `publishSymbolRevision` via **Save to library** when symbol id exists |
| Block→library export | `normalizeSymbolBodyRect` maps generic-block inset rect to full symbol bounds (ports stay on outer box); **skipped** when `image` artwork is present |
| Library palette edit | `librarySymbolEditDraft` + scratch `EditSession` — no adopt into `doc.symbols` until save |
| Editor interaction | `pointer-events` on images in Symbol Editor; corner resize handles for box artwork; read-only caption overlay via shared text renderers |
| Sanitization | No relaxation of script/handler/external URL rules |

### Geometry note (block selection vs visible body)

The built-in **Generic block** uses an **inset** background rect (10,10,140,60) inside a 160×80 symbol while **ports** anchor to the **outer** symbol box. That made the blue Vue Flow selection outline, visible green fill, and port positions look inconsistent until export normalization. New **Save block as library symbol** exports call `normalizeSymbolBodyRect`. Symbols saved before this fix may still show the inset pattern until edited or re-saved.

**Display text** on the sheet is still rendered in the block overlay (not inside `SymbolFace`). The **Symbol Editor** now shows a read-only caption overlay using the same renderers so artwork can be aligned against the intended presentation.

**Placement after a library revision:** A diagram that already embeds an older revision **rejects** a second palette place when the library body differs or the library `revision` is newer than the embedded copy. Place the updated revision on a fresh sheet or after reload, or use explicit instance update when available.

---

## Known limitations

- Symbol Editor is the import surface (no separate palette import).
- SVG drawn as rasterized/embedded image, not editable paths.
- Very large Matplotlib SVGs may hit `ASSET_MAX_BYTES` (1.5 MB).
- Palette preview omits full MathJax (L1a limitation).

---

## Unsupported SVG features (documented)

- Scripts, event handlers, foreignObject/embed/object/iframes.
- External URLs (`href`, `xlink:href`, `url()` not starting with `#` or `data:`).
- `<!ENTITY` declarations.
- MIME/type mismatch (e.g. PNG bytes named `.svg`).