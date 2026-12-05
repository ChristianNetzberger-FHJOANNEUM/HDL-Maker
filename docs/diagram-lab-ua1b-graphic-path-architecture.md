# UA1b.0 — Graphic path architecture and integration review

**Status:** **UA1b.3 accepted** (Dec 2026) — graphic paths from draw through object operations (Fix1/Fix2). Checkpoint parent `9ccf754c1914b26bc3360203bda473adc130123a`.  
**Next:** **UA1c** appearance (UA1b.4 freehand object editing **ACCEPTED** — see [ua1b.4-acceptance.md](diagram-lab-ua1b.4-acceptance.md)).

**Strategic intent:** Introduce **editable graphical lines, open polylines, and closed polygons** as one shared **graphic path** geometry type — efficient scientific illustration, not a general vector editor. Reuse the existing editor architecture; do **not** add a parallel canvas or editing engine.

**Related:** [diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md), [diagram-lab-ua1a-fix2-freehand-deferred.md](diagram-lab-ua1a-fix2-freehand-deferred.md), [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md), [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md), [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md), [adr-diagram-geometry-routing-style.md](adr-diagram-geometry-routing-style.md), [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md).

**Note on naming:** Older deferred-work docs (F2-07) used “UA1b” for **freehand ink editing**. The **current** user roadmap assigns **UA1b** to **graphic paths** and defers mixed freehand editing to **UA1e**. This review follows the **graphic-path** definition only.

---

## 1. Current source architecture (confirmed findings)

### 1.1 Canonical document model

| Artifact | Location | Role |
| --- | --- | --- |
| `DiagramDocument` | `diagram-lab/src/core/document.ts` | Single sheet model: blocks, symbols, assets, ports, nets, junctions, segments, labels, strokes, groups, optional `presentation`, `extensions`, `extra`. |
| `SCHEMA_VERSION` | `document.ts` (`1`) | **Strict:** `parseDocument` rejects unknown `schemaVersion`; new top-level arrays require a **version bump** and `KNOWN_KEYS` / `serialize` updates. |
| `Segment` | `document.ts` | Electrical polyline: `netId`, `points`, `start`/`end` `Endpoint`, `routed`, optional `arrowheads`. |
| `Stroke` | `document.ts` | Freehand ink: `points` with **pressure**, `color`, `size` (brush width). |
| `Block` + `BlockGroup` | `document.ts`, `edit.ts` | Blocks carry `x,y,width,height`, optional `diagramRole: 'decorative'`, `renderLayer`, `style`, `locked`. Groups are **block-id lists only** — no geometry. |
| `SymbolShape` | `document.ts` | **Symbol-local** primitives (`line`, `polygon`, `rect`, …) inside definitions — not sheet-level paths. |
| Project envelope | `core/component.ts` | Multi-sheet projects; transactions bind via `TransactionManager` in `DiagramStage.vue`. |

**Confirmed gap:** There is **no** sheet-level decorative polyline type. UA0 matrix still correctly marks “graphical line/poly (non-net)” as **N**.

### 1.2 Functional wires (electrical)

| Concern | Location |
| --- | --- |
| Snap / connectivity hits | `core/nets.ts` — `snapTarget`, `probeWire`, `commitWire`, junction/port/free endpoints |
| Drawing state machine | `core/wiretool.ts` — `WireDraft`, `wireClick`, `undoWireStep`, `finishFree`; **orthogonal** elbow policy |
| Stage integration | `DiagramStage.vue` — `wireDraft`, `resolveWirePointerHit`, `applyWirePointerHit`, `acceptWire` → `edits().execute` + `commitWire` |
| Presentation | `diagramPresentationBuild.ts` — wire polylines, arrowheads, hit strokes |
| Export | `export/sheetSvgExport.ts` — `<polyline class="wire">`, junctions, theme stroke |

Wires **always** create or attach to `netId` and participate in connectivity rules. Graphic paths must **not** call these code paths.

### 1.3 Freehand ink (`Stroke`)

| Concern | Location |
| --- | --- |
| Create | `DiagramStage.vue` — tool `freehand`, `perfect-freehand` `getStroke`, `drawing` ref, pointer capture |
| Persist | `commands.ts` — `addStroke` / `removeStroke` via `edits().execute` (EditSession, not always labeled project transaction) |
| Select | `selectedStroke` ref; `selectStroke`; mutual exclusion with blocks / wires / ports |
| Convert to wire | `orthogonalize.ts` + `commands.adoptWire` — **creates electrical segment**, preview-only until confirm |
| Render | Stage SVG `.ink` paths; export `emitInkStrokes` + `export/inkOutline.ts` (filled outline, not stroke polyline) |
| Bounds | `export/exportBounds.ts` includes stroke points; **`contentBounds` in `navigate.ts` does not** (viewport framing gap) |

Ink is **pressure-based**, **filled**, and **not** vertex-editable today. Status after draw: “Convert does not create a net until you confirm.”

### 1.4 Decorative blocks and artwork (UA1a)

| Concern | Location |
| --- | --- |
| Import | `core/importArtwork.ts` → decorative symbol instance |
| Clipboard | `edit.ts` — `captureFragment` / `pasteFragment` (**blocks + electrical topology only**) |
| Group move/resize | `edit.ts`, `groups.ts` — `boundsOfBlocks`, `moveBlocksGroup`, Fix2 group resize on **blocks** |
| Layers | `sortedBlockIdsForPaint`, `setBlockRenderLayer` — **blocks only** |
| Export | `symbolFaceSvg.ts` — line/polygon **inside** symbol instances |

A straight line implemented as a **block** would be a heavyweight workaround (bbox, aspect resize, no natural polyline editing).

### 1.5 Geometry and math utilities (reusable)

| Function / area | File | Safe for graphic paths? |
| --- | --- | --- |
| `polylineLength`, `pointOnEdge` | `geometry.ts` | **Yes** — pure polyline math |
| `orthogonalTo`, waypoint refresh | `geometry.ts` | **Wire routing** — not for arbitrary-angle graphic paths |
| `distanceToSegment` | `SymbolEditor.vue` (local) | **Candidate to extract** for stroke/path hit-test |
| `gridSnapPoint`, `snapValue` | `DiagramStage.vue` | **Yes** — for placement snapping **without** `snapTarget` |
| `snapTarget` | `nets.ts` | **No** for graphic draw — imports port/junction/net semantics |

### 1.6 Gestures, selection, transactions

| Pattern | Confirmed behavior |
| --- | --- |
| Tool modes | `select`, `pan`, `wire`, `freehand`, `port` — `chooseEditorTool` in `DiagramStage.vue` |
| Exclusive selection refs | `selected` (blocks), `selectedPort`, `selectedSegment`, `selectedStroke` — clearing one clears others |
| Marquee | `onStagePointerDown/Move/Up` — **blocks only**; ignores `.ink`, wires, labels |
| Block drag | Vue Flow `node-drag-start` + `drag` ref + `beginSheetLocalDocumentGesture` + scoped presentation (UA1a-Fix2) |
| Project undo | `executeSheetTransaction(label, apply)` → `TransactionManager` when project open |
| Local sheet undo | `EditSession` via `edits().execute` / `preview` — used for wires, strokes, many gestures |
| Lock | `block.locked` — Alt+click pick locked block; locked blocks excluded from marquee |

`DiagramStage.vue` is ~8k lines — new tools should prefer **core modules** (like `wiretool.ts`) over inline growth.

### 1.7 Presentation and export pipeline

| Stage | Mechanism |
| --- | --- |
| Editor paint order | World SVG under Vue Flow; blocks as nodes; wires/labels/ink in sheet SVG |
| Presentation build | `diagramPresentationBuild.ts` — blocks, wires, labels; **no strokes/paths** |
| D5e export | `exportSheetSvg` — resolve presentations, `computeSheetExportBounds`, emit wires, blocks, labels, **ink** |
| Theme defaults | `export/presentationTheme.ts` — wire stroke width/color; ink fill from stroke color |
| Points helper | `exportBounds.pointsAttr` — shared for SVG `points=""` |

Editor and exporter **already share** document coordinates for wires and ink; graphic paths should follow the same rule: **one canonical vertex list**, two emitters (DOM/SVG string).

### 1.8 Serialization and validation

- Round-trip today: `serialize` / `parseDocument` with typed arrays; unknown top-level keys → `extra`.
- Adding `graphicPaths[]` requires **`SCHEMA_VERSION = 2`** (or negotiated bump), parser normalization, and selfcheck fixtures — **not** parking in `extensions` for a first-class authoring type.
- No automated JSON schema beyond selfchecks and fixture projects.

### 1.9 Regression and reference fixtures

| Asset | Purpose |
| --- | --- |
| `fixtures/artwork-reference/` | Extended incrementally per UA1b–UA1e (`README.md`) |
| `ua1a*Selfcheck.ts` | Pattern for headless acceptance |
| `d5d0-g1g2-group-workflow-check.ts` | Browser gate pattern |

---

## 2. Identified reusable capabilities

1. **Polyline math** — `polylineLength`, `pointOnEdge` (`geometry.ts`).
2. **Snap grid** — `gridSnapPoint` / `snapValue` with user prefs (`snapEnabled`, `snapSpacing`) — use for graphic vertices **only**, not `snapTarget`.
3. **Transaction patterns** — `executeSheetTransaction` for labeled undo; `edits().preview` for live draw preview (wires, bends, block drag).
4. **Selection exclusivity pattern** — parallel `selectedGraphicPathId` ref alongside existing refs.
5. **SVG emission patterns** — `symbolFaceSvg` line/polygon; wire `<polyline>` + wide hit stroke; ink filled path (different).
6. **Export bounds** — `includePoint` / `computeSheetExportBounds` extension for path vertices + stroke width padding.
7. **Delete / keyboard** — `removeSelection` pattern extended for path id.
8. **Lock semantics** — mirror `block.locked` on path records.
9. **Render layer concept** — reuse `RenderLayer` enum on paths (same sort key strategy as blocks, or shared sort helper).
10. **Tool toolbar shell** — existing tool buttons and `chooseEditorTool`.

---

## 3. Identified gaps

| Gap | Impact |
| --- | --- |
| No `GraphicPath` (or equivalent) in `DiagramDocument` | Cannot persist sheet primitives |
| No graphic draw tool / draft state | No authoring |
| No hit-test for thin polylines in sheet SVG | Cannot select lines |
| Marquee ignores non-block geometry | Paths not multi-selected |
| `Fragment` omits strokes and paths | No clipboard copy/paste of artwork lines |
| `BlockGroup` is block-only | Group move/resize of path + block deferred (UA1e) |
| `contentBounds` omits strokes/paths | “Fit view” may clip artwork |
| No vertex handles / edit gestures | UA1b.2 work |
| No `GraphicPathStyle` persistence | UA1c (defaults OK for UA1b minimal) |
| No shared `distanceToSegment` in core | Duplication risk |
| Schema version 1 lock | Bump required for new array |

---

## 4. Model alternatives (evaluated)

### A. New top-level `graphicPaths: GraphicPath[]` (recommended)

**Shape (conceptual):**

```text
GraphicPath {
  id: string
  closed: boolean                    // false = open polyline; true = polygon
  points: Point[]                    // local vertices, ≥ 2
  x, y: number                       // placement origin (world)
  locked?: boolean
  renderLayer?: RenderLayer
  stackOrder?: number                // tie-break within layer (mirror block zIndex pattern)
  style?: GraphicPathStyle           // UA1b: optional minimal; UA1c expands
}

GraphicPathStyle {                    // UA1b minimum for coherent render/export
  stroke?: string
  strokeWidth?: number
  strokeOpacity?: number
  fill?: string                      // meaningful when closed === true
  fillOpacity?: number
}
```

**Line (2 vertices)** and **polyline** and **polygon** are one type; `closed` + vertex count distinguish cases.

| Pros | Cons |
| --- | --- |
| Clear electrical separation (no `netId`) | Schema bump + migration story |
| Matches ADR “graphic polyline” category | New selection/gesture/export surfaces |
| Aligns with path/motion vision (stable id, local points + placement) | Layer sort must be defined vs blocks |
| Straight segments sufficient for v1 | |

### B. Reuse `Segment` with sentinel `netId` / decorative flag

| Pros | Cons |
| --- | --- |
| Reuses wire renderer | **Violates** electrical semantics; risks nets/junctions/labels |
| | Router, probe, export arrows pollute graphic lines |
| | **Rejected** |

### C. Reuse `Stroke` with mode flag

| Pros | Cons |
| --- | --- |
| Array already exists | Pressure model wrong; filled ink export wrong for `<line>`/`<polyline>` |
| | Conflates freehand with CAD-like paths |
| | **Rejected** for UA1b (keep ink separate per ADR) |

### D. One-point decorative `Block` + symbol line shape

| Pros | Cons |
| --- | --- |
| Reuses block selection/clipboard partially | Awkward for multi-segment polylines spanning canvas |
| | Resize/group semantics wrong |
| | **Rejected** as primary model |

### E. Park records in `extensions.graphicPaths` without schema bump

| Pros | Cons |
| --- | --- |
| Avoids version integer change briefly | Poor validation; easy to lose on strict parse tools |
| | **Rejected** for production authoring |

---

## 5. Recommended minimal architecture

### 5.1 Canonical model

Adopt **Alternative A** with:

- **Identity:** `createId('gph')` (prefix illustrative).
- **Geometry:** ordered `points` in **local** coordinates; world vertex = `(x + points[i].x, y + points[i].y)`.
- **Topology:** `closed: boolean`; validation — **line:** 2 distinct vertices; **open polyline:** ≥2 distinct; **closed polygon:** ≥3 non-collinear; no duplicate closing vertex stored.
- **Semantics:** **never** reference `netId`, `Endpoint`, `Port`, or `Junction`.
- **Appearance:** optional `style`; when omitted, use **diagram defaults** (new optional fields in `DiagramPresentation` or theme-only for UA1b.1 — see open decision §13).
- **Participation:** `renderLayer` + `stackOrder` for paint/export order among paths; interaction with block layers via unified sort function (UA1b.1 may paint paths in a dedicated SVG group **above** wires, **below** or **above** blocks per product decision — default: same world SVG as wires, layer tag `data-layer="graphic"`).

**Future transform field:** omit in UA1b; placement `(x,y)` + local vertices enable later affine without schema break if transform is added as optional `transform?: Affine2D` per path vision docs.

### 5.2 Electrical semantics (hard rules)

Graphic path code paths must **not**:

- Call `snapTarget` / `probeWire` / `commitWire` / `adoptWire`.
- Create `Net`, `Junction`, or `Segment` records.
- Attach labels with `anchor.kind === 'segment'` unless explicitly designing graphic labels later (out of UA1b scope).

**Allowed reuse:** `gridSnapPoint`, distance-to-segment hit tests, `polylineLength`, export point lists, generic `executeSheetTransaction` / `movePoints` helpers.

### 5.3 Drawing vs wire drawing

Introduce **`core/graphicPathTool.ts`** (name TBD) analogous to `wiretool.ts` but:

- **Arbitrary straight segments** between clicks (no `orthogonalTo` unless user enables orthogonal mode later).
- Finish: double-click, Enter, or close polygon (click first vertex / dedicated action).
- Undo last vertex: Backspace (mirror `undoWireStep`).
- Cancel: Esc.
- Preview: transient polyline in world SVG (like wire preview / ink `drawing`).

**Snap policy:** `gridSnapPoint` only; optional angle snapping is **UA1c+** / optional enhancer, not required for UA1b.

### 5.4 Geometry vs paint vs interaction bounds (approved)

| Bounds | Use | Alters canonical geometry? |
| --- | --- | --- |
| **Geometry** | Path length, motion paths, export vertices | — (may be zero width/height) |
| **Paint** | `contentBounds`, export viewBox padding | No |
| **Interaction** | Hit corridors, handle frames (UA1b.2) | **Never** |

**Hit testing (UA1b.1):** extra tolerance \(r_{\mathrm{world}} = r_{\mathrm{screen}} / z\) with \(r_{\mathrm{screen}} \approx 16\) px, plus half persisted stroke width; **closing segment** included for closed paths. Hit geometry is editor-only.

**Resize (UA1b.2 — planned):** **free X/Y** default; optional proportional (editor convention); stroke width unchanged during geometric resize; zero-thickness lines handled explicitly — **not** uniform-first.

---

## 6. Selection and gesture integration strategy

### 6.1 Selection state

Add `selectedGraphicPathId: ref<string | null>` (or `selectedGraphicPaths: Set<string>` if multi-select required in UA1b.3 — **start single-select** in UA1b.1).

Extend `removeSelection`, marquee clear, block/wire/stroke focus handlers to clear path selection symmetrically.

### 6.2 Tools

| Tool | UA1b package |
| --- | --- |
| `graphic-line` / `graphic-path` with mode toggle (line / polyline / polygon) | UA1b.1 |
| Select + vertex handles | UA1b.2 |
| Existing `wire` / `freehand` unchanged | — |

Use **one** draft state machine parameterised by `closed` and `maxVertices` (2 for line mode).

### 6.3 Gestures (mapping to intended capabilities)

| Capability | Integration approach |
| --- | --- |
| Draw line / poly / polygon | New tool + `graphicPathTool` draft + `edits().execute` on commit |
| Preview segment | `preview` ref or `edits().preview` on draft points |
| Finish / cancel | Pointer up / dbl-click / Esc — mirror wire freehand patterns |
| Remove last vertex | Backspace on draft |
| Select path | Hit-test on pick corridor; set `selectedGraphicPathId` |
| Move vertex | UA1b.2 — pointer drag on handle; `beginDocumentGesture` + preview |
| Insert/delete vertex | UA1b.2 — click edge / context or modifier+click |
| Move whole path | UA1b.2 — drag body (not on vertex); update `x,y` or translate all world points via placement |
| Resize whole path | UA1b.2 — bbox handles; **free X/Y default**, optional proportional |
| Delete | Existing Delete key → `removeGraphicPath` |
| Lock | UA1b.3 — inspector toggle → `executeSheetTransaction` |

### 6.4 Snapping and grid

Reuse `activeSnapEnabled()` / `activeSnapSpacing()` from `DiagramStage.vue` for graphic vertices. Wires retain connectivity snap; graphic tool **never** calls `snapTarget`.

---

## 7. Transaction and clipboard integration strategy

### 7.1 Transactions

| Operation | Recommended pipeline |
| --- | --- |
| Create / delete path | `executeSheetTransaction('Draw graphic path', …)` when project present; fall back to `edits().execute` pattern consistent with strokes |
| Move / edit vertices | `beginDocumentGesture` + `commitDocumentGesture` (same as bends/spans) **or** single transaction per gesture end — **prefer gesture pipeline** for live preview |
| Undo/redo | Must appear in project history when project open (UA1a-Fix2 precedent) |

### 7.2 Clipboard (UA1b.3 — not UA1b.1)

`Fragment` today:

```text
blocks, ports, nets, junctions, segments, labels, group
```

**UA1b.3 (planned):** **path-only** multi-select, **path-only** `Fragment` extension, duplicate, lock — **no** mixed path+block clipboard.

**UA1e:** mixed selection, mixed clipboard, mixed groups, freehand editing.

**Do not** extend `BlockGroup.blockIds` in UA1b.

---

## 8. Presentation and SVG export strategy

### 8.1 Editor rendering

- Emit in world SVG (same layer stack as wires) with classes e.g. `.graphic-path`, `.graphic-path.hit`, `.graphic-path.selected`.
- Open: `<polyline>` or `<path d="M… L…">`; closed: `<polygon>` or closed `<path>`.
- Vertex handles: transient overlays only when selected (UA1b.2).
- Selection outline: optional bbox rectangle with ε thickness.

### 8.2 Export (`sheetSvgExport.ts`)

Add `emitGraphicPaths(doc)`:

- Map each path to SVG with **same** world coordinates as editor.
- Stroke from `effectiveGraphicPathStyle(path, doc.presentation, theme)`.
- Closed paths: optional fill (even transparent) for future UA1c.
- Group under `<g data-layer="graphic">`.
- **No** editor handles, selection, or hit geometry in export.

### 8.3 Shared evaluation

Introduce small pure module e.g. `core/graphicPathGeometry.ts`:

- `worldVertices(path) → Point[]`
- `geometryBounds` / `paintBounds` / interaction helpers — **no ε in geometry**
- `distanceToPath(worldPoint, path) → number`

Used by hit-test, export bounds, and future motion-path evaluation.

### 8.4 UA1b minimum appearance

| Property | UA1b |
| --- | --- |
| Stroke color | Theme default (wire-adjacent neutral) |
| Stroke width | Theme default (1–2 px) |
| Fill (closed) | None or transparent |
| Dash / arrows | **UA1c** |
| Per-path inspector | **UA1c** (unless one color field needed for acceptance — avoid) |

---

## 9. UA1b vs UA1c / UA1e scope boundaries

| Topic | UA1b | UA1c | UA1e |
| --- | --- | --- | --- |
| Graphic path model + straight segments | **Yes** | | |
| Draw line / poly / polygon | **Yes** | | |
| Select, move, resize path; vertex edit | **Yes** (split packages) | | |
| Persist, undo, save/reopen, SVG export | **Yes** | | |
| Stroke/fill/arrow/dash UI | Minimal defaults | **Yes** | |
| Clipboard / duplicate / lock | **Yes** (late UA1b) | | |
| Freehand ink select/transform | | | **Yes** |
| Mixed block + path groups | | | **Yes** |
| Affine transform matrix per path | | Vision | **Maybe** |
| Animation / motion paths | | Vision | Later |

---

## 10. Future compatibility assessment

| Future capability | UA1b decision that helps |
| --- | --- |
| Motion path reuse | Stable `id`; local `points` + placement; `polylineLength` → arc-length later |
| Tangent at `u` | Straight segments: tangent piecewise constant |
| Clipping / mask | Closed paths share polygon representation |
| Progressive reveal | Ordered vertices / edge index semantics |
| Affine transform | Local coordinates + optional future `transform` field |
| Keyframes / runtime | No animation fields in UA1b; evaluator stays separate per ADR animation |

**Avoid in UA1b:** baking world vertices only with no placement origin (harder to transform later); merging graphic and wire types; storing SVG path `d` strings as canonical (loses editability).

---

## 11. GraphicPath vs Stroke (comparison)

| Aspect | `Stroke` (ink) | `GraphicPath` (proposed) |
| --- | --- | --- |
| Purpose | Sketch / freehand | Precise polylines / polygons |
| Points | Pressure samples | Exact vertices |
| Edit | Select only; convert→wire | Full vertex + transform edit |
| Render | Filled outline (`inkOutline`) | Stroked line/polyline/polygon |
| Export | Filled `<path>` | SVG line/poly primitives |
| Electrical | Optional **convert** to wire | **Must not** connect to nets |
| UA1 package | Create only (UA1a) | UA1b |

**UA1b.0:** **No** stroke migration. **UA1e:** optional shared **hit-test** and **bounds** helpers only.

**Narrow shared foundation justified in UA1b.1:** extract `distanceToSegment` (+ optional polyline hit) to `geometry.ts` for SymbolEditor and graphic paths.

---

## 12. Proposed implementation packages

Packages align with user **planning** UA1b.1–UA1b.3; exact naming open for sign-off.

### UA1b.1 — First graphic paths (vertical slice)

**Scope:** Model + schema bump; draw line/polyline/polygon; select path (hit corridor); persist; basic SVG export; artwork reference fixture entries; selfcheck.

| Area | Changes (anticipated) |
| --- | --- |
| Model | `document.ts`, `serialize`/`parse`, `commands` or `edit` helpers |
| Tool | `graphicPathTool.ts`, `DiagramStage.vue` tool + draft UI |
| Render | World SVG group in `DiagramStage.vue` |
| Export | `sheetSvgExport.ts`, `exportBounds.ts`, `contentBounds` optional |
| Tests | `ua1bGraphicPathSelfcheck.ts`, extend `ua1aArtworkReferenceFixture` materializer |

**Reuses:** grid snap, transaction execute, theme, `pointsAttr`.

**Excludes:** vertex handles, clipboard, lock UI, group integration, style inspector.

**Manual acceptance (draft):**

| ID | Test |
| --- | --- |
| GP01 | Draw 45° two-point line; persists after save/reopen |
| GP02 | Open polyline ≥3 vertices; undo last vertex while drawing |
| GP03 | Closed triangle polygon |
| GP04 | Esc cancels draft without document change |
| GP05 | Select path; Delete removes |
| GP06 | Export SVG contains matching line/poly without editor handles |

### UA1b.2 — Geometry editing

**Scope:** Vertex handles; move vertex; insert/delete; move whole path; uniform bbox resize; zero-thickness hit/marquee rules.

**Dependencies:** UA1b.1.

**Automated:** selfcheck for vertex move + bounds; optional Playwright pick on reference fixture.

**Manual:** GP07–GP12 (vertex drag, insert, delete, whole-path move, resize, H/V line select).

### UA1b.3 — Object operations

**Scope:** `executeSheetTransaction` for all mutations; lock/unlock; duplicate; extend `Fragment` for path-only and path+block selection (block-only fragment unchanged); undo/redo labels.

**Dependencies:** UA1b.2.

**Excludes:** BlockGroup membership for paths; mixed group resize.

**Manual:** GP13–GP18 (clipboard, duplicate, lock, undo/redo matrix).

### UA1b — Overall acceptance

- Artwork Reference Project signed visually + D5e export gate on fixture.
- Local git checkpoint (separate approval).

---

## 13. Risks, unresolved decisions, complexity

### Risks

| Risk | Mitigation |
| --- | --- |
| `DiagramStage.vue` complexity | Extract tool logic to `core/`; thin event wiring in Vue |
| Accidental electrical coupling | Code review gate: graphic modules must not import `commitWire` |
| Layer ordering ambiguity | Document default paint order; single `sortedPaintItems(doc)` helper |
| Schema migration | Bump version; provide empty `graphicPaths: []` default; selfcheck round-trip |
| Thin-line UX | Hit corridor + bbox ε documented in manual tests |

### Unresolved decisions (need product sign-off before UA1b.1)

1. **Schema version** integer for `graphicPaths` (recommend `2`).
2. **Default paint order** vs blocks/wires/ink.
3. **Whether UA1b.1** uses theme-only style or persists minimal `style` on each path.
4. **Tool UX:** one toolbar tool with modes vs three tools.
5. **Polygon close gesture:** click first vertex vs explicit “Close path” action.
6. **Multi-select paths** in UA1b.1 or defer to UA1b.3.

### Complexity estimate (engineering judgment)

| Package | Relative effort |
| --- | --- |
| UA1b.1 | **Medium** — schema + tool + render + export |
| UA1b.2 | **Medium–High** — gestures + hit tests + edge cases |
| UA1b.3 | **Medium** — fragment extension + transaction parity |
| **Total UA1b** | **~1.5–2× UA1a vertical slice** (smaller surface than UA1a+Fix2, but touches stage gestures heavily) |

---

## 14. Proposed automated regression matrix (summary)

| Gate | Content |
| --- | --- |
| `ua1bGraphicPathSelfcheck` | Parse/serialize round-trip; worldVertices; bounds ε; add/remove path |
| `selfcheck.ts` hook | Invoke UA1b selfcheck in main gate |
| `verify:d5e` extension (optional) | Export artwork-reference fixture with paths; structural check for `<polyline>` / `<polygon>` |
| Browser (optional UA1b.2+) | C2E draw + select smoke on reference project |

---

## 15. Proposed manual acceptance matrix (consolidated)

| ID | Area | Criterion |
| --- | --- | --- |
| GP01–GP06 | Draw / persist / export | UA1b.1 |
| GP07–GP12 | Vertex / move / resize | UA1b.2 |
| GP13–GP18 | Clipboard / lock / undo | UA1b.3 |
| GP19 | Regression | UA1a artwork + wires unchanged on same sheet |
| GP20 | Reference project | Artwork reference documents all primitive variants |

---

## 16. Architecture vision cross-check (documentation only)

Reviewed vision docs **do not** describe implemented graphic paths. They **do** prescribe:

- Separate geometry / style / transform ([diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md)).
- Stable ids and local coordinates ([diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md)).
- ADR layer split: graphic polyline as future connector type sharing math, not nets ([adr-diagram-geometry-routing-style.md](adr-diagram-geometry-routing-style.md)).

UA1b.0 recommendations are **consistent** with those visions without implementing transforms or animation.

---

## 17. Deliverable conclusion

**Smallest coherent extension:** a new **`GraphicPath`** sheet primitive array, authored by a **dedicated draw tool** using **grid snap only**, rendered and exported as SVG polylines/polygons, integrated into **selection and transactions** via existing `DiagramStage` patterns — **not** via wires, blocks, or ink.

**Next step after user review:** authorize **UA1b.1** implementation with resolved open decisions (§13) and updated artwork-reference fixture plan.

---

## 18. UA1b.1 implementation notes (confirmed in code)

### Layer parity (editor vs export)

| Surface | Order (bottom → top) |
| --- | --- |
| **Editor** | Vue Flow blocks (`z-index: 1`) → world SVG (`z-index: 2`): wires → **graphic paths** → ink |
| **D5e export** | `data-layer="blocks"` → `data-layer="wires"` (+junctions, labels) → `data-layer="graphic"` → ink |

Graphic paths therefore paint **above functional blocks** in the editor (world SVG overlays nodes) and **above wires** in both editor and export. **Per-path `renderLayer` vs blocks** is not fully interleaved in UA1b.1 — overlap acceptance uses reference-fixture examples; block foreground/background vs path is a known limitation until a unified paint list (no scene-graph rewrite).

### Delivered in UA1b.1

- `GraphicPath` model, schema **v2** parse/serialize with **v1 upgrade**
- Tools: Path + Line / Poly / Polygon modes; grid snap only
- `executeSheetTransaction` for create/delete; undo/redo via project history
- `contentBounds` + export bounds include **paint** extents
- `ua1bGraphicPathSelfcheck`; browser smoke `d5d0-ua1b-graphic-path-smoke.ts`
- Artwork reference fixture extended (re-materialize required)

### Out of scope (UA1b.1)

- UA1b.2 vertex edit / resize; UA1b.3 clipboard; mixed UA1e operations; style inspector (UA1c)

---

## 19. UA1b.2 implementation notes (geometry editing)

### Interaction

- Editing is in **Select** tool only (`graphicPathEditUi` overlay).
- **Round** vertex handles (`.graphic-vertex-hit` / `.graphic-vertex-handle`); **square** resize handles (`.graphic-path-resize-handle` with `.graphic-path-resize-hit` targets).
- Vertex hit circles are rendered **after** resize hits so corners remain usable.
- Whole-path drag uses **placement translation**; vertex drag uses **`moveVertexWorld`**; resize uses **baseline world vertices** + `canonicalizeGraphicPathFromWorld` (no stored matrix).

### Bounds

- **`geometryBounds`** — canonical extents (may be zero width/height).
- **`interactionBoundsBox`** — minimum world size for resize UI only.
- **`paintBounds`** — export / Fit View (unchanged from UA1b.1).

### Tests

| Gate | Content |
| --- | --- |
| `ua1b2GraphicPathEditSelfcheck` | Move, vertex, insert, delete rejection, H-line resize, save/export |
| `d5d0-ua1b2-graphic-path-edit-smoke.ts` | Browser move, vertex, resize, Esc, delete, undo |

See [diagram-lab-ua1b.2-acceptance.md](diagram-lab-ua1b.2-acceptance.md) for manual matrix.

### UA1b.2-Fix1 — object vs vertex editing

Overlapping resize and vertex handles at corners and line endpoints blocked resize (E08/E09/F01/F02). **Fix1** splits **Select** into two transient UI states:

| State | Overlay | Operations |
| --- | --- | --- |
| **Object** (default on path select) | Dashed frame + square resize hits | Move stroke, resize, delete path |
| **Vertex** | Round vertex hits only | Move / insert / delete vertices, move stroke |

Switching: toolbar **Obj** / **Vtx**, **Tab** (when a path is selected), double-click insert → vertex mode; **Esc** (no active gesture) → object mode. Not serialized; no history entry.

**Vertex topology:** `validateVertexMove` rejects coincidences; no silent `removeConsecutiveDuplicates` during vertex drag (B06).

**Freehand regression (I04):** stage pointer capture for canvas drawing must forward `pointermove` / `pointerup` to ink handlers while `drawing` is active.

### UA1b.2-Fix2 — proportional vs square resize

Graphic path **Shift+resize** uses `resizeBoxProportional` (w′/h′ = w₀/h₀). Do **not** use `resizeBoxUniform` for paths — that helper is square-only (w′ = h′) for circles and legacy uniform block chrome.

### Future: selection cycling (documentation only — UA1e+)

For overlapping **objects** (blocks, images, paths, wires), repeated clicks at the same screen position could cycle eligible hits in deterministic paint order. This is **object selection**, not operation choice on one selected path. Cross-ref UA1e mixed selection / layer policy. Not implemented in UA1b.2-Fix1.

### UA1b.3 — object operations (implemented)

| Area | Implementation |
| --- | --- |
| Multi-select | `selectedGraphicPathIds` + `selectionDomain`; Shift+click toggle; marquee when domain is `graphicPaths` |
| Collective move/resize | `graphicPathCollectiveEdit.ts`; multi pathIds on body/resize gestures |
| Clipboard | `Fragment.graphicPaths?`; `captureGraphicPathFragment`; empty `blocks[]` path-only fragments |
| Duplicate | `duplicateGraphicPaths`; Ctrl/Cmd+D; Shift+drag (no move → toggle on shift+click) |
| Lock | `setGraphicPathsLocked`; toolbar checkbox; missing `locked` → unlocked on load |
| Nudge | Arrow keys when path selection active (diagram surface, not text fields) |

Single-path **Obj/Vtx** (UA1b.2) unchanged when `selectedGraphicPathIds.size === 1`. Multi-select hides vertex overlays.

Tests: `ua1b3GraphicPathSelfcheck`, `d5d0-ua1b3-graphic-path-ops-smoke.ts`. Manual matrix: [diagram-lab-ua1b.3-acceptance.md](diagram-lab-ua1b.3-acceptance.md). First manual acceptance: **44/63 PASS**, 7 FAIL, 12 OPEN (preserved in acceptance doc).

### UA1b.3-Fix1 — manual acceptance corrections (implemented, no commit)

| Area | Fix |
| --- | --- |
| Shift+drag duplicate | Path-hit pointer capture; duplicate all deliberately selected paths (incl. locked source); align with block Ctrl/Cmd+D |
| Vertex regression | `focusGraphicPathSelection(..., preserveEditMode)` on vertex pointer-down |
| Lock UX | Properties `data-graphic-path-inspector`; context-menu Lock/Unlock |
| Artwork resize (I02) | Single preserve-aspect block resize → `resizeBoxProportional` (not `resizeBoxUniform`) |
| Tests | Extended selfcheck + UA1b.3 smoke (shift+drag dup, vtx click mode, inspector) |

**Temporary exclusions (unchanged):** mixed block+path selection; persistent path groups — **UA1e**. Future groups: evolve `BlockGroup` toward typed `ObjectRef[]` membership (example in acceptance §11), not parallel `GraphicPathGroup`.

### UA1b.3-Fix2 — Shift+drag duplication (block-aligned, no commit)

**Root cause:** Fix1 used a separate two-phase shift gesture and snapped world deltas at threshold; combined with collective **north** resize handles drawn above path hits, Shift+LMB on a stroke often started resize (or a no-move “toggle”) instead of duplicate. Late-Shift during an ordinary move was not an acceptable substitute for Shift-before-drag.

**Correction (parity with block `onDragStart`):** On path stroke pointer-down with Shift, call `beginGraphicPathBodyDrag(..., 'duplicate')` immediately without changing selection; use unsnapped `clientToWorld` for threshold and preview; on pointer-up without `duplicateDragMoved`, `toggleGraphicPathInSelection` (Shift+click). Window listeners use `{ capture: true }` for body/vertex/resize. When a collective edge handle and stroke overlap, stroke wins for move/duplicate except **Shift+corner** handles (proportional resize). Late-Shift upgrade in body-move removed.

**Smoke:** `d5d0-ua1b3-graphic-path-ops-smoke.ts` — keyboard Shift down, LMB on path body, drag past threshold, assert live duplicate count, undo; multi-select includes undo between cases. Requires `npm run build` before preview.

### UA1b.4 — Freehand object editing

**Status:** **ACCEPTED** — [diagram-lab-ua1b.4-acceptance.md](diagram-lab-ua1b.4-acceptance.md) (Fix A/B/C, 11/11 regression).

| Area | Scope |
| --- | --- |
| Whole-stroke move | Placement / rigid translate of sample points |
| Resize | Free X/Y + Shift proportional (reuse collective bbox / gesture baseline) |
| Clipboard | Extend `Fragment` or parallel stroke payload in same pipeline |
| Duplicate | Ctrl/Cmd+D + Shift+drag (stroke-only multi-select) |
| Multi-select | Stroke-only domain (no mixed ink/block until UA1e) |
| Lock / nudge / delete | Same conventions as GraphicPath (20-world nudge) |
| Undo / persistence / SVG | Existing stroke model; no per-sample vertex UI |

Preserve stroke order and pressure samples; scale geometry only (stroke width / pressure metadata unchanged, aligned with GraphicPath resize policy).

**UA1e** remains: mixed-object selection, grouping, freehand sample editing.

### Post–UA1b.3 roadmap (user plan)

| Step | Milestone |
| --- | --- |
| Done | UA1a artwork import; UA1b.1 draw; UA1b.2 geometry edit; **UA1b.3 + Fix1 + Fix2** object ops (accepted) |
| Done | **UA1b.4** — freehand object editing (**ACCEPTED**) |
| Next | **UA1c** — appearance; then **UA1d** text; **UA1e** universal selection/groups |
| Later | **D5e** SVG acceptance; **D5e.3 / DLP1** publication |
| Optional | Aspect-ratio unlock; affine transforms ([graphic-transform vision](diagram-lab-graphic-transform-and-effects-vision.md)) |
| Proposal | Project-wide **Ctrl/Cmd+Shift+L** lock toggle — not implemented |

**UA1b.4 testing:** prefer full automated regression in CI/agent runs; user manual acceptance on representative flows only.

Long-term **parametric appearance, property descriptors, animation as parameter interpolation**, and **generator modules** (CAD, sim bindings) are vision-only: [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md). UA1c should persist stroke/fill as **semantic** document fields, not scattered presentation-only CSS.