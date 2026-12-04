# D5e — Native SVG export architecture (D5e.0)

**Status:** D5e.0 accepted; **D5e.1-Fix2 visually accepted** (user, Dec 2025); **D5e.1-Fix3 implemented** (artwork + ink + diagnostics; Fix3 visual pending user). D5e.2 UI and D5e.3 PLD republication **not** authorized.  
**Trigger:** [DLP1](../../_PLD/docs/dlp1-diagram-publishing-pilot.md) failed — PLD/Quarto path works; Diagram Lab export does not.  
**Roadmap id:** D5e in [diagram-editor-roadmap.md](diagram-editor-roadmap.md) (unchanged; stages below refine delivery).

## 1. Problem statement

Portable publication (PLD, Quarto, `embed-resources`, figure cross-refs) is **verified** at commit `eb2695b`.  
Reliable **diagram → SVG** is **missing**. The DLP1 Playwright + `foreignObject` pilot must **not** be repaired as a product path.

## 2. DLP1 failure — verified root causes

Evidence: `_PLD/RTC-Pilot/diagrams/bpsk-sender.svg`, `dist/diagram-demo.html`, `diagram-lab/scripts/d5e-pilot-export-sheet-svg.ts`, Playwright compare (`diagram-lab/scripts/dlp1-render-compare.ts` → `_PLD/RTC-Pilot/diagrams/dlp1-render-compare.json`).

### 2.1 Primary — `foreignObject` + `<img>` (Quarto path)

| Observation | Cause |
| --- | --- |
| Missing block symbols in Quarto HTML | Quarto inlines SVG as `data:image/svg+xml;base64` on **`<img>`**. Chromium **does not paint `foreignObject` HTML** inside SVG used as an image (security model). DLP1 puts **all Vue Flow blocks** inside one `foreignObject`. |
| PLD figure chrome OK | Quarto/Markdown numbering is independent of SVG paint. |

Playwright check (base64 `<img>`, same as Quarto): `vueFlowNodes: 0`, `symbolNodes: 0` inside the document (content is rasterized without FO).

### 2.2 Secondary — CSS-dependent geometry (standalone SVG)

| Observation | Cause |
| --- | --- |
| Fragmentary / missing wires | Exported `polyline` elements use `class="wire"` **without** `stroke` attributes. Standalone SVG has **no** `style.css`; computed stroke is **`none`** (verified: `wireComputedStroke: "none"`). |
| Partial math visible | MathJax output is **inline `<svg>`** inside labels/blocks — does not depend on external CSS. |
| Dark grey fragments | Default/exported `#243140` appears in **arrow markers** (`wire-arrow-fill`) and would appear on wires if strokes applied; hit-target polylines were also exported until partial fix. |

### 2.3 Tertiary — hybrid coordinate pipeline (pilot exporter)

| Observation | Cause |
| --- | --- |
| Clipping / excessive whitespace | `contentBounds()` viewBox combined with **viewport `transform` on wire layer** and **nested viewport transform inside `foreignObject`** duplicates pan/zoom semantics. Block DOM measured **~1020px** wide inside **630** diagram-unit viewBox (`dlp1-render-compare.json`). |
| Misaligned layers | Blocks (flow/HTML) and wires (`svg.world`) share editor viewport in live app, but serialization splits them into FO + transformed `<g>` with different CSS/HTML rules. |

### 2.4 Ruled out

| Hypothesis | Result |
| --- | --- |
| Quarto corrupts XML | Embedded payload validates; same structure as file SVG. |
| MathJax broken in export | Math fragments present in file (41 `data-mml-node` occurrences). |

### 2.5 Rendering comparison summary

| Context | Blocks | Wires (styled) | Suitable for PLD `<img>` |
| --- | --- | --- | --- |
| Diagram Lab editor | Yes | Yes (CSS) | N/A |
| Standalone `bpsk-sender.svg` (document) | FO renders | **No** (no CSS) | N/A |
| SVG via `<img>` / Quarto | **No** (FO) | **No** (no stroke attr) | **No** |

## 3. Target architecture (native D5e)

```
DiagramProject / DiagramDocument (canonical JSON)
        │
        ▼
Shared presentation semantics (existing TS)
  • diagramPresentationBuild — wires, labels, flow node descriptors
  • geometry — portAnchor, labelPlacement, fitSymbolShapes, contentBounds
  • wireArrowheads — segmentArrowMarkers, buildNetArrowAnalyses
  • arrangement — paintZIndex, sortedBlockIdsForPaint, renderLayer
  • blockStylePaint — closedBodyPaintFromStyle
  • mathRender — renderMathCached / rewriteSvgIds
  • formattedTextRender — layout → SVG `<g>` fragments
  • assets — assetDataUrl (base64 data: URIs)
        │
        ▼
D5e SVG serializer (new, headless, no Vue/DOM)
  • Single root <svg>, one user space (diagram coordinates)
  • Inline presentation attributes (stroke, fill, opacity, dasharray)
  • Embedded <image href="data:..."> for raster/SVG assets
  • Nested MathJax SVG fragments (already id-prefixed)
  • Defs: arrow markers (duplicated or namespaced per export)
  • viewBox from export bounds (padding, optional background rect)
        │
        ├──────────────┬──────────────┐
        ▼              ▼              ▼
     Editor        D5e file      DLP2 viewer
   (Vue paint)    export.svg    (Vue read-only)
```

**Non-goals:** Playwright, `foreignObject`, live DOM clone, second document model, duplicated wire routing or arrowhead rules.

## 4. Reusable inventory (source inspection)

### 4.1 Model & I/O (Vue-independent)

| Module | Functions / types | Role |
| --- | --- | --- |
| `src/core/project.ts` | `parseProject`, `serializeProject` | Project load |
| `src/core/component.ts` | `documentById`, hierarchy | Sheets |
| `src/core/document.ts` | `DiagramDocument`, `BlockStyle`, assets | Canonical model |
| `src/core/navigate.ts` | `contentBounds` | Framing (extend for export padding) |
| `src/core/edit.ts` | `blockTextFormat` | Label format dispatch |

### 4.2 Geometry & layout (Vue-independent)

| Module | Functions | Role |
| --- | --- | --- |
| `src/core/geometry.ts` | `portAnchor`, `fitSymbolShapes`, `labelPlacement`, `radialLeadSegment` | Symbol layout |
| `src/core/arrangement.ts` | `sortedBlockIdsForPaint`, `paintZIndex`, `renderLayer` | Z-order / backgrounds |
| `src/core/wireArrowheads.ts` | `buildNetArrowAnalyses`, `segmentArrowMarkers` | Markers |
| `src/core/nets.ts` | `labelText`, `labelTextFormat`, `isNameLabel` | Label source text |
| `src/core/textTypography.ts` | `wireLabelAnchorDx`, `labelDisplayTextAlign` | Label anchor |
| `src/core/blockStylePaint.ts` | `closedBodyPaintFromStyle`, `strokeDasharray` | Fill/stroke attrs |

### 4.3 Text & math (Vue-independent; async init for MathJax)

| Module | Functions | Role |
| --- | --- | --- |
| `src/core/mathRender.ts` | `renderMathCached`, `rewriteSvgIds` | LaTeX → SVG |
| `src/core/formattedTextRender.ts` | layout → `FormattedTextResult.svg` | Markdown/prose |
| `src/core/formattedTextParse.ts` | parse pipelines | Input |

### 4.4 Presentation builders (Vue-independent)

| Module | Functions | Role |
| --- | --- | --- |
| `src/view/diagramPresentationBuild.ts` | `buildAllWires`, `buildAllLabels`, `buildFlowNodeForBlock`, `buildAllFlowNodes` | **Primary D5e input** |

Used headless today: `src/core/opt41bSelfcheck.ts`, `src/core/opt41c3aSelfcheck.ts`.

### 4.5 Coupled to Vue / DOM (must extract or invoke via thin adapter)

| Module | Coupling | D5e approach |
| --- | --- | --- |
| `src/view/DiagramStage.vue` | Wires/labels template, CSS classes | Replace with serializer loops |
| `src/view/BlockNode.vue` | Block chrome, display offsets | Serializer composes groups per block |
| `src/view/SymbolFace.vue` | Shape → SVG elements | **Extract** `emitSymbolFaceSvg(...)` shared with editor |
| `@vue-flow/core` | Node positioning | Use `block.x/y/width/height` from model only |
| `src/style.css` | Wire/block colours | Duplicate **constants** or small `presentationTheme.ts` for export |

### 4.6 Not yet available

- Sheet-level SVG emitter.
- Shared `emitSymbolFaceSvg` / `emitWireSvg` / `emitLabelSvg` modules.
- Export bounds helper (content + labels + free wire ends + stroke width padding).

## 5. Native exporter requirements (product)

Matches user brief; implementation checklist for D5e.1+:

- Headless TypeScript from `DiagramDocument` + cached math/formatted maps.
- Standalone SVG XML; **no** `foreignObject`, **no** external CSS/JS/images.
- Inline strokes/fills; `vector-effect` optional for wires if keeping non-scaling stroke semantics.
- Layer order: `background` decorative → normal blocks → wires → labels (match `arrangement.ts`).
- Respect `presentation.portMarkerVisibility`, `diagramRole`, `locked` decorations.
- Math + Markdown via existing render caches (sync path in export after warm cache).
- `viewBox` includes negative coordinates; configurable padding; white or transparent background.
- No undo / no model mutation.

## 6. Shared presentation — minimal split

**Justified:** D5e and DLP2 need the same semantics the editor already builds via `diagramPresentationBuild.ts`.

**Proposed modules (names tentative):**

| Module | Responsibility |
| --- | --- |
| `presentationTheme.ts` | Wire/junction/arrow colours, default stroke widths |
| `symbolFaceSvg.ts` | Shapes, leads, embedded images, pins (export: hide hits) |
| `sheetSvgExport.ts` | Orchestration, bounds, defs, XML serialisation |
| `DiagramViewerShell.vue` (DLP2) | Reuse builders + optional SVG preview path |

**Not justified:** New intermediate “scene graph” IR — use existing presentation types + direct SVG write.

## 7. Staged implementation (D5e.0 – D5e.3)

Aligned with [diagram-editor-roadmap.md](diagram-editor-roadmap.md) **D5e**:

| Stage | Id | Deliverable |
| --- | --- | --- |
| **D5e.0** | Architecture | **This document** + DLP1 failure record + regression plan. |
| **D5e.1** | Native sheet SVG | `exportSheetSvg(doc, project, options)` CLI/script; BPSK sender + full reference fixtures; structural + **visual** browser checks. |
| **D5e.2** | Product integration | Diagram Lab menu action (filename, padding, background, port markers, grid omission). |
| **D5e.3** | Publication verify | Regenerate PLD `bpsk-sender.svg`; re-run DLP1 acceptance; replace pilot script. |

**DLP1 re-open:** After D5e.3 only (user direction).

## 8. Regression strategy

### Fixtures

| Fixture | Path | Covers |
| --- | --- | --- |
| BPSK TX | `docs/examples/a2-bpsk-demonstrator-2-sender.diagram.json` | Math wires, mixer, frames, markdown |
| BPSK full | `docs/examples/a2-bpsk-demonstrator-2-full.diagram.json` | Hierarchy-ready sheet, many labels |
| Signal/general refs | Built-in sample projects in selfcheck | Embedded PNG/SVG assets |

Additional synthetic sheets: negative coords, dashed frames, hidden port markers, empty sheet.

### Gates

1. **XML** — `ET.parse` (existing PLD gate pattern).
2. **Structural** — element counts, viewBox finite, no `foreignObject`, wires have `stroke=`.
3. **Visual** — Playwright screenshot **standalone SVG document** + `<img data:`> + optional Quarto render; **pixel or perceptual diff** vs editor screenshot (same project, fit bounds).
4. **Quarto** — embed in `diagram-demo.qmd` (after D5e.3).

Passing XML + Quarto alone is **insufficient** (DLP1 proved this).

## 9. DLP2 relationship

Update: [diagram-lab-dlp2-viewer-proposal.md](diagram-lab-dlp2-viewer-proposal.md).

D5e serializer proves headless presentation parity. DLP2 should **reuse** `diagramPresentationBuild` + math/formatted caches; **not** embed full `DiagramStage`. Optional: viewer uses Canvas/SVG runtime mirroring serializer element order.

## 10. Risks and open questions

| Risk | Mitigation |
| --- | --- |
| MathJax bundle size in Node export CLI | Lazy init; reuse `mathRender` selfcheck pattern |
| `rewriteSvgIds` collisions on large sheets | Per-export prefix (already supported) |
| Symbol face extraction drift vs Vue | Single `symbolFaceSvg.ts` called from SymbolFace (thin) or golden tests |
| `vector-effect: non-scaling-stroke` in viewers vs export | Explicit export scale or bake stroke in user space |
| Hierarchy export scope | D5e.1 = **active sheet** only; project manifest in D5e.2+ |

**Open:** Whether Quarto should use `<img>` or **inline SVG** (object/embed) for interactive future — D5e SVG must work in **both**; native SVG without FO is required for `<img>`.

## 11. D5e.1 implementation (headless export)

### API

```ts
import { exportSheetSvg } from '../export/sheetSvgExport'

const result = await exportSheetSvg(doc, project, {
  padding: 20,
  background: 'white',
  idPrefix: 'dlEx',
})
```

CLI: `npm run export:d5e -- <project.json> <out.svg> [--document-id=<sheetId>]`.

`exportSheetSvg` returns `diagnostics: ExportDiagnostic[]` (warnings for missing assets, unsupported component implementations, hierarchical hints).

### Modules

| Module | Role |
| --- | --- |
| `export/sheetSvgExport.ts` | Orchestration |
| `export/symbolFaceSvg.ts` | Symbol geometry (parallel to `SymbolFace.vue`; thin shared wrapper deferred) |
| `export/presentationTheme.ts` | Inline colours / stroke widths |
| `export/exportPresentationCache.ts` | Math + markdown caches |
| `export/exportBounds.ts` | Export viewBox |
| `export/inkOutline.ts` | Freehand stroke paths (perfect-freehand) |
| `export/exportDiagnostics.ts` | Export warnings (no silent omission) |
| `export/d5eFix3ArtworkFixture.ts` | Fix3 artwork project builder |
| `export/d5eSelfcheck.ts` | Headless checks in `npm run selfcheck` |

### Export visibility policy

Publication export omits editor chrome, hit geometry, grid, and wire drafts. Port markers: `always` → all filled markers; `interactive` / `hidden` → none (labels and leads remain).

### Stroke scaling

Export **does not** use `vector-effect: non-scaling-stroke`; strokes scale with the SVG for publication resizing.

### Regression

| Gate | Command |
| --- | --- |
| Headless | `npm run selfcheck` |
| Structural | `npm run verify:d5e-structural` |
| Visual | `npm run verify:d5e-visual` — semantic SVG checks, DOM display visibility, rendered MathJax bbox limits, file-URL vs base64 `<img>` parity (Playwright only) |

Artifacts: `diagram-lab/export-artifacts/` (`a2-bpsk-sender-d5e.svg`, `a2-bpsk-full-d5e.svg`, `d5e-fix3-artwork-d5e.svg`, `d5e-*.png`).

Details: [diagram-lab-d5e-fix3-acceptance.md](diagram-lab-d5e-fix3-acceptance.md).

### D5e.1-Fix1 rendering (Dec 2025)

| Defect | Root cause | Fix |
| --- | --- | --- |
| Missing block display text / mixer `×` | Export painted display **under** `symbol-face` (editor uses `z-index: 1` on `.block-display`) | Paint symbol first, display last in `sheetSvgExport.ts` |
| Oversized MathJax glyphs | `nestSvgFragment` removed nested `<svg viewBox>` so path coordinates mapped 1:1 to diagram space | `embedHostSvg.ts` keeps host `<svg>` intact |
| Small arrowheads | Export used `markerUnits="userSpaceOnUse"` vs editor `strokeWidth` | Align marker units with `DiagramStage` |
| Serif text | No `font-family` in standalone SVG | Root + text `Segoe UI` via `presentationTheme` |

### D5e.1-Fix2 (alignment + harness integrity)

| Topic | Fix |
| --- | --- |
| Vertical block display too low | `blockHostCenterTranslateY`: centre ink bounds using layout `height` + `ascent` (nested host `svg y="-ascent"`) |
| 16×16 broken PNG “PASS” | `file://` inside `<img>` fails on Windows/Chromium; use **HTTP static server** for file-like embed + `img.decode()` + minimum natural dimensions before parity |
| False pixel parity | Parity only after both HTTP and base64 images validate; PNG IHDR min 120×60; `d5e-visual-negative.ts` |

Artifact names: `d5e-standalone-document.png`, `d5e-img-http.png`, `d5e-img-base64.png`, `d5e-editor-reference.png`.

**User acceptance:** Fix2 approved on BPSK sender/full (block text, math centering, embeds). See Fix3 acceptance doc for evidence list.

### D5e.1-Fix3 (export completeness)

| Topic | Implementation |
| --- | --- |
| PNG / JPEG / SVG / plot artwork | Validated via `fixtures/d5e-fix3` and reference `signalProject` / `generalProject` exports |
| Freehand ink | `data-layer="ink"` filled paths after wire layer |
| Negative bounds | Ink padding + negative block positions in Fix3 fixture |
| Child sheet | `--document-id=doc_d5e_fix3_child` |
| Media policy | Static vs DLP2 table in Fix3 acceptance doc (no new runtime) |

### Static vs interactive publication (policy)

PNG/JPEG and SVG artwork are embedded static assets in D5e export. Video, audio, animation, and webcam are **not** implemented in Diagram Lab; when they arrive, static export uses poster/placeholder representations and a future DLP2 viewer handles playback. Hierarchical components export **one selected sheet**; navigation is a viewer concern.

### Visual gate (why D5e.1 falsely “OK” before)

Early `verify:d5e-visual` only asserted `foreignObject === 0`, wire/block counts, and **successful screenshot I/O**. It did not compare pixels, verify display text in the DOM, or detect stripped-math patterns. Fix1 adds `d5eExportSemanticValidation.ts`, browser bbox checks, and `acceptance.passed` in `d5e-visual-report.json`.

### Known limitations

Per-segment wire dash/colour uses theme defaults; embedded SVG artwork stays inside `data:` `<image>` (not outer-DOM inlined); legacy document-only JSON not supported by CLI; `SymbolFace.vue` not yet calling `symbolFaceSvg.ts`; future media types diagnostic-only.

Deprecated: `scripts/d5e-pilot-export-sheet-svg.ts` until D5e.3.

## 12. Authorized next step

Await **user acceptance of D5e.1-Fix3** artwork captures, then D5e.1 git closeout (user authorization). Then authorize **D5e.2** editor export and **UA1** essential static artwork (clipboard-first per [diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md)). Incremental vertical slices include export verification per package; D5e-Closeout is integration acceptance, not first implementation of UA features. **DLP1 re-open** after D5e.3 only.