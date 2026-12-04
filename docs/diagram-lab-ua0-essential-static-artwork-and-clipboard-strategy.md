# UA0.1 — Essential Static Artwork, Clipboard, and Export Co-Development Strategy

**Assignment:** D5e / Unified Authoring — investigation and planning only (Dec 2025).  
**Status:** Planning deliverable. **No** implementation, **no** Git commit/push.  
**Preserves:** BPSK references, D5e.1 export foundation, PLD checkpoint `eb2695b`, accepted editor workflows (copy/paste fragments, wires, hierarchy).

**Related:** [diagram-lab-d5e-native-svg-export-architecture.md](diagram-lab-d5e-native-svg-export-architecture.md), [diagram-lab-d5e-fix3-acceptance.md](diagram-lab-d5e-fix3-acceptance.md), [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md), [adr-diagram-geometry-routing-style.md](adr-diagram-geometry-routing-style.md), [diagram-editor-roadmap.md](diagram-editor-roadmap.md), [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md), [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md).

---

## 1. Strategic decision (confirmed by user)

The **native SVG export subset** (BPSK, math, symbols, wires, layers, embedded images, ink in D5e.1-Fix3) is sufficient to treat **D5e export infrastructure** as established for that subset.

**Next focus:** complete **essential static artwork authoring** on the main Diagram Lab canvas, with **incremental vertical slices** — each slice includes model → editor → persistence → **native SVG export verification** → acceptance.

**Not:** finishing the exporter ahead of editor capabilities, or a second asset/clipboard pipeline.

**Preferred product milestone:** open diagram → **Ctrl+V** image → mathematical textbox → freehand + graphical primitives → save → **export standalone SVG** from the editor (D5e.2).

---

## 2. Source-based capability matrix

Legend: **Y** = present and used in product path; **P** = partial / workaround; **N** = missing or wrong surface; **—** = not applicable.

| Category | Model | Editor render | Authoring UI | Persistence | D5e export |
| --- | --- | --- | --- | --- | --- |
| **Functional wire** (`Segment` + `netId`) | Y | Y (world SVG) | Wire tool | Y | Y |
| **Freehand ink** (`Stroke`) | Y | Y (`.ink`) | Freehand tool | Y | Y (D5e.1-Fix3) |
| **Block + symbol face** (rect/ellipse/line/polygon/text/image shapes) | Y | Y (`SymbolFace`) | Palette + resize | Y | Y (`symbolFaceSvg`) |
| **Decorative block** (`diagramRole`, `renderLayer`, `BlockStyle`) | Y | Y | Properties / P6b | Y | Y (paint order + `emitPlainBlockRect` / symbol styles) |
| **Block display text** (plain/md/latex) | Y | Y (HTML overlay) | Properties panel | Y | Y (MathJax/formatted hosts) |
| **Wire/net labels** | Y | Y | Label gestures | Y | Y |
| **Image asset** (`ImageAsset` base64) | Y | Y (`<image>` in symbol) | **P** — symbol editor + library pictures only | Y | Y (`data:` href) |
| **PNG/JPEG/WebP/SVG import** | Y (`inspectImageBytes`) | Y once asset exists | **Y** — UA1a main sheet paste/drop/file (`importArtworkToSheet`) | Y | Y |
| **Sheet clipboard (fragments)** | Y (`Fragment`) | — | Ctrl+C/V + OS MIME (UA1a-Fix1) | — | N/A |
| **OS clipboard (bitmap/SVG/text)** | Y on main stage | — | **Y** — UA1a / Fix1 precedence | — | — |
| **Independent textbox** | Y | Y | `sym_textbox` + `displayText`; `BlockStyle` (UA1a-Fix2) | Y | Y as block caption + styles |
| **Document JSON without project envelope** | Y | Y | Load wraps `createProject` (UA1a-Fix2 F2-06) | Y | Y |
| **Freehand ink edit (select/transform)** | Y (`Stroke`) | Y create only | **N** — UA1b–c roadmap | Y | Y export only today |
| **Graphical line/poly (non-net)** | N | N | — | — | N |
| **Rectangle / ellipse / roundrect** | Y (library symbols) | Y | Palette (`lib_general`) | Y | Y |
| **Open polyline (decorative)** | N | N | — | — | N |
| **Closed polygon (decorative)** | Y (symbol shape only) | Y | Symbol editor / embedded symbols | Y | Y |
| **Per-wire style** (color, dash, arrows) | N | CSS transient | — | N | Theme defaults only |
| **Graphical polyline markers** | N | N | — | — | N |
| **Arrowheads on nets** | Y (presentation default) | Y | Sheet presentation prefs | Y | Y (markers) |
| **Grouping / lock / layers** | Y | Y | Toolbar / props | Y | Y (block order) |
| **Editor “Export SVG”** | — | — | **N** (CLI/scripts only) | — | API exists |
| **Drag-and-drop file onto sheet** | N | — | **N** (symbol sidebar only) | — | — |

### 2.1 Key code anchors (verified)

| Concern | Location |
| --- | --- |
| In-memory copy/paste | `captureFragment` / `pasteFragment`; `DiagramStage` `clip` ref; Ctrl+C/V calls `paste()` only |
| OS image paste (symbol context) | `SymbolEditor.vue` `onPaste` / `onDrop` → `inspectImage` → `addImageAsset` |
| Asset pipeline | `core/assets.ts` (`inspectImageBytes`, `storeAsset`, sanitization for SVG) |
| Sheet primitives | No `ArtworkItem`; images only as `SymbolShape` on blocks |
| Electrical vs graphical | `Segment` always net-backed; `Stroke` separate; ADR layer split |
| Text layout | `formattedTextRender.ts` — **no** width-constrained reflow; soft breaks from source newlines only |
| Export | `export/sheetSvgExport.ts`, `d5eSelfcheck`, `verify:d5e*` |

### 2.2 D5e.1 acceptance state (for planning)

| Item | State |
| --- | --- |
| BPSK native SVG | Fix2 **user-accepted**; regression automated |
| Artwork completeness fixture | Fix3 implemented; **user visual pending** |
| D5e.1 git closeout | Pending user authorization |
| D5e.2 editor action | Not started |

---

## 3. Clipboard — investigation and proposal

### 3.1 Today

- **Diagram Lab fragment clipboard** is an in-app `Fragment` buffer, not `navigator.clipboard`. Ctrl+V **never** reads OS clipboard on the main stage.
- **Symbol editor** (sidebar, frozen for UX) already pastes **image/* files** from `clipboardData.files` and drag-drop — same path as file picker (`inspectImage` → `addImageAsset` → shape).
- **Keyboard:** global `keydown` on `window` handles Ctrl+C/V for fragments; partial UI exclusion via context checks (e.g. symbol polygon tools, properties). **No** unified `clipboardService` or focus-aware routing for OS paste on the sheet.

### 3.2 Browser / MIME reality

Typical `clipboardData` on paste:

| Source | Often available | Notes |
| --- | --- | --- |
| Screenshot / Snipping Tool | `image/png` (file item) | Primary UA1a target |
| Matplotlib “copy” | `image/png`; sometimes SVG file | Fallback to bitmap acceptable |
| Browser image | `image/png` or `image/jpeg` | |
| SVG from app | `image/svg+xml` or text | Must use existing SVG sanitization |
| Plain text | `text/plain` | Default for text |
| Markdown/LaTeX | Usually **only** `text/plain` | Format is ambiguous without user intent |
| Diagram Lab copy | Today: in-memory only | Optional later: custom MIME JSON fragment |

**Policy (recommended):**  
- **Images:** accept any inspected `image/png`, `image/jpeg`, `image/webp`, `image/svg+xml`.  
- **Text:** default **plain** textbox (`sym_textbox` or future annotation) unless user explicitly chose “Paste as LaTeX/Markdown” or a **detectable** fragment marker exists (e.g. future `application/vnd.diagram-lab+json`).  
- **Do not** auto-promote arbitrary clipboard text to Markdown/LaTeX (user requirement).

### 3.3 Shared import pipeline (proposal)

Single core entry (names illustrative):

```text
importBinaryArtwork(doc, bytes, filename, claimedType, placementOptions) → Result<{ blockId | assetId }>
```

**Stages (existing pieces):**

1. **Detect / validate** — `inspectImageBytes` (size, MIME, SVG ENTITY/DOCTYPE rules).  
2. **Store asset** — `addImageAsset` / `storeAsset` (checksum dedup).  
3. **Place on sheet** — spike chooses representation (§4).  
4. **Select + one undo transaction** — `executeSheetTransaction`.

**Consumers:** clipboard paste, file import dialog, drag-and-drop (future), batch import deferred.

**Persistence rule:** only `ImageAsset.data` (base64) + metadata in project JSON — **no** `blob:` URLs, no file paths, no clipboard handles.

### 3.4 Clipboard integration plan (UA1a)

| Step | Work |
| --- | --- |
| 1 | `paste` event on diagram stage (capture phase), respect `INPUT`/`TEXTAREA`/`contenteditable` |
| 2 | `clipboardData.files` and `items` scan (image types first) |
| 3 | Fallback `text/plain` → plain textbox placement at cursor world point |
| 4 | Keep existing Ctrl+V fragment path when OS clipboard has no image and in-memory `clip` is set (**order policy:** prefer image if both? recommend **image wins** if clipboard contains image file) |
| 5 | Status bar diagnostics when clipboard empty or rejected |
| 6 | Export test in same package: paste → save → `exportSheetSvg` → structural + visual |

**Optional:** `navigator.clipboard.read()` for async Permission API — only if `clipboardData` insufficient; gate behind user gesture.

---

## 4. Essential Static Artwork — vocabulary vs implementation

### 4.1 Target vocabulary (user)

Line, open polyline, closed polygon, rectangle, rounded rectangle, ellipse, independent textbox, freehand, bitmap/SVG artwork.

### 4.2 Where each lives today

| Primitive | Canonical representation today | Gap |
| --- | --- | --- |
| Rectangle / roundrect / ellipse | Library symbol + block instance | Authoring is palette-first, not “draw on empty canvas” |
| Line / polygon | `SymbolShape` in **symbol** space | No sheet-level polyline entity |
| Textbox | `sym_textbox` block + `displayText` | Caption model; Properties-driven, not canvas text tool |
| Freehand | `doc.strokes` | OK |
| Image artwork | `SymbolShape` `image` + `ImageAsset` | No sheet paste; pictures library uses pre-baked symbols |
| **Graphical** line/poly | — | **New type or decorative polyline layer required** |

### 4.3 Model fork (unresolved — spike in UA1a)

Approved direction from [unified authoring §24](diagram-lab-unified-authoring-and-workspace-architecture.md): **prefer Artwork concept**, but **no new persistent type until decorative-block spike**.

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Decorative image block** | Reuses move/resize/undo/layers/export immediately | Awkward for polylines; one image per block |
| **B. `ArtworkItem` on `DiagramDocument`** | Clean loose images | New selection, hit-test, export loop |
| **C. Extend `Stroke` / new `GraphicPath`** | Natural for lines/polys | Must not create `netId`; export + editor tools |

**Recommendation for sequencing:**

- **UA1a:** Option **A** for **paste/import images** (fastest path to Ctrl+V milestone).  
- **UA1b:** Option **C** (or `GraphicPath[]` sibling to `strokes`) for **non-net** polylines/polygons — aligns with ADR semantics layer.  
- Revisit Option B if decorative blocks become too contorted for multi-image layouts.

### 4.4 Semantic separation (functional wire vs graphical polyline)

**Verified:** `Segment` always participates in `nets` / ports / junctions. `Stroke` has no net semantics.

**Rule for UA1b:** new graphical paths **must not** call `commitWire`, `linkPorts`, or allocate `netId`. They may share:

- SVG stroke attributes and marker defs (presentation + export)  
- Snap/grid helpers  
- Style structs patterned on `BlockStyle` / future `Segment.style` (ADR)

**Export:** render graphical paths in dedicated layer (order: background blocks → normal blocks → **graphic paths** → wires → labels → ink, exact order to match editor when implemented).

---

## 5. Independent textboxes (UA1d)

### 5.1 Today

- **Wire labels** (`doc.labels`) — plain/md/latex, anchored to segments; not independent positioning on empty canvas.  
- **Text box block** — `sym_textbox` + block-level `displayText` / `textFormat`; edited in Properties; moved as a block.  
- **Symbol labels** — plain text only in type; not full md/latex per label.

### 5.2 Minimum workflow (target)

Place textbox → edit multiline plain/md/latex → resize box → optional border/background → export matches editor.

### 5.3 Reuse strategy

- Keep **one** renderer pair: `formattedTextRender.ts`, `mathRender.ts`.  
- Extend layout with optional **`maxWidth`** for wrapping when box width set (new work; not present today).  
- Avoid second caption overlay system; prefer making textbox content **first-class** in model (either block `displayText` with resize-driven reflow, or `SymbolLabel`+`textFormat` migration per unified authoring §5.3).

---

## 6. Styling unification (UA1c)

| Property | Block / decorative | Symbol shapes | Wires | Strokes | Graphic paths (future) |
| --- | --- | --- | --- | --- | --- |
| Stroke color/width | `BlockStyle` | shape paint | CSS only | `Stroke.color/size` | TBD |
| Dash / dot | `strokePattern` | partial | CSS preview | — | share with export |
| Fill / opacity | Y | Y | — | fill ink | Y |
| Arrow markers | — | — | net arrows | — | manual start/end markers |
| Layer / lock | `renderLayer`, `locked` | via block | — | — | should match |

Export already maps `BlockStyle` for plain blocks and symbol faces; wires use theme until per-segment style exists (ADR).

---

## 7. Recommended package boundaries (reconciled with roadmap)

| ID | Scope | Export gate |
| --- | --- | --- |
| **D5e.1** | Export core, BPSK + Fix3 fixtures, regression harness | Closeout after Fix3 user acceptance |
| **D5e.2** | Editor menu/action: `exportSheetSvg` for active sheet, save dialog, no new engine | Same structural/visual scripts on exported file |
| **UA0.1** | This document + matrix | — |
| **UA1a** | Shared `importBinaryArtwork`; clipboard + file on **main sheet**; PNG/JPEG/SVG | Fixture sheet + `verify:d5e` slice |
| **UA1b** | Graphical line / open poly / closed polygon entities (non-net) | Export layer + bounds + visual |
| **UA1c** | Unified style UI + export parity for static artwork | Style matrix sheet |
| **UA1d** | Textbox workflow + wrapping spike | Text-heavy sheet SVG |
| **UA1e** | Integration: grouping, duplicate, properties polish, mixed diagrams | Artwork reference project (§8) |
| **D5e-Closeout** | Full static export acceptance across reference project | Not first implementation of UA features |
| **D5e.3** | PLD / Quarto | After authoring milestone |
| **Later** | HTML clipboard, PowerPoint, multimedia, DLP2 | Policy only |

### 7.1 Tension with workspace roadmap

[Unified authoring](diagram-lab-unified-authoring-and-workspace-architecture.md) approved **WS1 (tabs) before UA2** (symbol authoring tab). That remains valid for **multi-tab / symbol canvas** work.

**UA1a–e** can proceed **on the single active sheet** without WS2, with care:

- Paste/import hooks must be **tab-local** when WS1 lands.  
- Avoid more global singletons without `doc.id` keys.

**Suggested order:**

1. D5e.1 closeout (user).  
2. **D5e.2** (small, enables real authoring loop).  
3. **UA1a** clipboard/images (user priority).  
4. UA1b → UA1c → UA1d → UA1e.  
5. D5e-Closeout on Artwork Reference Project.  
6. D5e.3 PLD.

---

## 8. Permanent Artwork Reference Project (proposal)

Analogous to benchmark center + D5e fixtures: one **normal** project opened from the editor (toolbar or dev menu), manually curated, user-approved PNG/SVG baselines.

### 8.1 Six sheets (initial)

| Sheet | Purpose |
| --- | --- |
| **S1 — Basic shapes** | Rect, roundrect, ellipse, colours, opacity, dashed frames |
| **S2 — Lines & paths** | Graphical lines/polys (UA1b), arrow markers, overlap order |
| **S3 — Text** | Plain, md, inline/display LaTeX, alignment, offsets |
| **S4 — Assets** | PNG, JPEG, SVG, duplicated SVG instances (ID regression) |
| **S5 — Composition** | Mixed functional blocks + decorative + ink |
| **S6 — Stress** | Negative coords, sheet edge clipping, groups, locks |

Store under `diagram-lab/fixtures/artwork-reference/` (JSON + README). **User approves** editor screenshots per sheet; automation compares:

- Normalized editor screenshot (Playwright, existing harness patterns)  
- `exportSheetSvg` output → rasterized like `verify:d5e-visual`  
- Apply Fix1/Fix2 gates: decode images, reject 16×16 placeholders, semantic SVG checks, no false parity

**Do not** treat successful capture as pass without `acceptance.passed` criteria.

Extend later with hierarchy, multimedia posters, animation stills — new sheets, not new harness philosophy.

---

## 9. D5e.2 scope sketch (for planning only)

- Call existing `exportSheetSvg(activeDoc, project, options)`.  
- Filename default `{projectName}-{sheetName}.svg`.  
- Surface `result.diagnostics` in a non-blocking dialog or status strip.  
- No `foreignObject`, no DOM capture.  
- Optional: same command later for PLD (D5e.3).

---

## 10. Risks and open decisions

| Risk | Mitigation |
| --- | --- |
| Ctrl+V steals focus from Properties inputs | Same guard pattern as `SymbolEditor.onPaste`; central `isEditableTarget()` |
| Fragment paste vs OS paste conflict | OS image wins over stale in-memory clip; tests for both |
| Representation sprawl | **Option C** — see [diagram-lab-ua1a-artwork-architecture-decision.md](diagram-lab-ua1a-artwork-architecture-decision.md) |
| Graphical polylines vs wires confused in UI | Separate tool; distinct selection affordance; no port snap on graphic tool |
| Text wrap scope creep | Pilot `maxWidth` on one textbox path before full markdown typography |
| `DiagramStage` monolith | New logic in `core/importArtwork.ts`; thin handlers in view |
| Regression cost | Artwork reference project; incremental `verify:d5e` expansion per UA package |
| Async clipboard permissions | Defer; use `clipboardData` synchronously on paste event first |

**Decisions recorded (user, Dec 2025):**

1. **UA1a persistence:** shared artwork **editing abstraction**; images as **document-local decorative blocks** initially; `GraphicPath` in UA1b — **not** user library symbols on paste.  
2. **Text paste:** plain textbox by default; Markdown/LaTeX explicit only — **no** auto-classify dialog.  
3. **Order:** D5e.1 limited checkpoint → **D5e.2** → UA1a…  
4. WS1 tab locality when paste handlers land.

---

## 11. Acceptance criteria summary (per vertical slice)

Each UA package **done** when:

1. Feature works via normal editor UI on main sheet.  
2. Save/load round-trip preserves bytes and geometry.  
3. Undo/redo covers the operation.  
4. `exportSheetSvg` includes the new content with existing D5e gates green.  
5. Artwork reference sheet (or delta) updated; user signs visual baseline when automation insufficient.

---

## 12. Deliverables checklist (this assignment)

| Deliverable | Location |
| --- | --- |
| Capability matrix | §2 |
| Missing functionality & dependencies | §2, §4, §5 |
| Clipboard proposal | §3 |
| Essential artwork roadmap | §4, §7 |
| Package boundaries & acceptance | §7, §11 |
| Artwork reference project | §8 |
| Risks & sequencing | §10 |

**No code changes** in this assignment beyond documentation.