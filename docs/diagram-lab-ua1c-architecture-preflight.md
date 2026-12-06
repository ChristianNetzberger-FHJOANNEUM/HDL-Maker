# Diagram-Lab — UA1c Appearance: Architecture Preflight

**Status:** Preflight + **implementation status** (UA1c.1–UA1c.2 accepted on `main`; see §15–§16). **Not pushed** unless separately noted in acceptance docs.

**Baseline (original preflight, UA1b.4):**

| Item | Value |
| --- | --- |
| Branch | `main` |
| Original preflight HEAD | `6228ee7` (UA1b.4) |
| `DiagramStage.vue` (at original preflight) | ~10 436 lines |

**Parent context:** UA1b.4 **ACCEPTED**; quantitative architecture observation (DiagramStage growth, parallel selection/gesture paths) recorded for **UA1e** — **no** general DiagramStage refactoring in UA1c.

**Vision alignment (documentation only):** [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md), [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) (§5.3 Signal & Event Runtime), [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md) (programmatic edits / command facade — future). UA1c delivers **static semantic appearance** with a paint layer that can later consume computed values — not a property engine, keyframes, or signal runtime.

---

## 0. Confirmed functional scope (stakeholder)

Capabilities by object kind (✓ = in UA1c; — = out of scope for that kind):

| Property | Block | GraphicPath (open) | GraphicPath (closed) | Freehand stroke |
| --- | --- | --- | --- | --- |
| Line colour | ✓ (existing) | ✓ | ✓ | ✓ |
| Line width | ✓ (existing) | ✓ | ✓ | ✓ (brush `size`) |
| Line opacity | ✓ (existing) | ✓ | ✓ | ✓ |
| Stroke pattern (dash) | ✓ (`StrokePattern`) | ✓ (reuse) | ✓ (reuse) | — |
| Fill colour | ✓ (existing) | — | ✓ | — |
| Fill opacity | ✓ (existing) | — | ✓ | — |
| No fill / transparent fill | ✓ (`fillTransparent`) | — | ✓ | — |
| Start marker | — | ✓ | — | — |
| End marker | — | ✓ | — | — |

**Blocks:** Retain all existing appearance behaviour; adopt shared paint/inspector pieces only where cost-effective.

**Freehand strokes:** `Stroke.size` is a **brush parameter** for `perfect-freehand`, not SVG `stroke-width`. Opacity applies to the **filled ink contour**. No dash or arrow markers on strokes. Pressure samples and point coordinates stay immutable under appearance-only edits.

**Graphic paths:** Persisted defaults and backward compatibility must be preserved. **Stage must render the same effective appearance as export** (see §1 critical finding).

---

## 1. Repository-based current-state analysis

### 1.1 Document model (`diagram-lab/src/core/document.ts`)

| Type | Appearance fields | Notes |
| --- | --- | --- |
| `BlockStyle` | `fill`, `fillTransparent`, `fillOpacity`, `stroke`, `strokeOpacity`, `strokeWidth`, `strokePattern`, `text` | Mature; `StrokePattern = 'solid' \| 'dashed' \| 'dotted' \| 'none'` |
| `GraphicPathStyle` | `stroke`, `strokeWidth`, `strokeOpacity`, `fill`, `fillOpacity` | No dash, markers, or explicit “no fill” flag yet |
| `Stroke` | `color`, `size`; optional `locked` | No `opacity` field yet; ink model |
| `DiagramPresentation` | `arrowheadDefault`, `portMarkerVisibility` | Sheet-level; **not** graphic-path defaults |

Parsing (`parseDocument`) accepts unknown graphic path / stroke JSON as-is; missing fields remain omitted.

### 1.2 Defaults and normalization

| Module | Role |
| --- | --- |
| `graphicPathDefaults.ts` | `DEFAULT_GRAPHIC_PATH_STYLE` (`#243140`, `1.4`, opacity `1`); `normalizeGraphicPathStyle()` |
| `commands.addGraphicPath` | Seeds `style: { ...DEFAULT_GRAPHIC_PATH_STYLE }` on create |
| `blockStylePaint.ts` | `closedBodyPaintFromStyle`, `strokeDasharray()`, `cssColorWithAlpha`, `clampOpacity` |

### 1.3 Rendering and export (divergence — **critical**)

| Surface | Graphic paths | Freehand strokes |
| --- | --- | --- |
| **Stage** (`DiagramStage.vue` ~9206–9238) | `<polyline>` / `<polygon>` with classes `graphic-path` / `graphic-path-hit`; **no** `:stroke` / `:stroke-width` from `path.style` | `<path :d="outline(...)">` class `ink`; **fill from CSS** (`.ink { fill: #2c3a4a }`), not `stroke.color` |
| **CSS** (`style.css`) | `.graphic-path` hard-codes stroke `#243140`, width `1.4`; `.graphic-path.selected` overrides to selection chrome | `.ink.selected` overrides fill to selection blue |
| **Export** (`sheetSvgExport.ts`) | `normalizeGraphicPathStyle` → inline `stroke`, `stroke-width`, `stroke-opacity`; closed paths still `fill="none"` today | `inkStrokePath()` → `fill` from `stroke.color` |

**Conclusion:** Persisted `GraphicPathStyle` is honored in **export** and in **geometry** (`graphicPathGeometry.paintBounds`, hit tolerance via `normalizeGraphicPathStyle`), but the **editor canvas ignores instance style** and uses theme CSS. Freehand stroke **colour** is persisted but stage paint ignores it (export does not). UA1c must unify **effective paint** for stage + export before adding new fields.

**Duplication:** Ink outline logic exists twice — `DiagramStage.outline()` and `export/inkOutline.ts` (same `getStroke` options). UA1c should route both through one helper and add opacity there.

### 1.4 Editing and commands

| Operation | Blocks | Graphic paths | Strokes |
| --- | --- | --- | --- |
| Style mutation API | `edit.setBlockStyle` / `resetBlockStyle` | **None** (only geometry snapshots) | **None** (geometry via `applyStrokeSnapshot`; preserves `color`/`size`) |
| Inspector | Full block style panel (~lines 10011–10098 in `DiagramStage.vue`) | Metadata + lock only (`graphicPathInspector`) | Metadata + lock + brush readout (`strokeInspector`) |
| Multi-select | Appearance UI only when `oneBlock` (`selected.size === 1`) | Object ops support multi-select; no appearance UI | Object ops support multi-select; no appearance UI |
| Clipboard / duplicate | Blocks carry `style` in fragment | `captureGraphicPathFragment` deep-copies `style` | `captureStrokeFragment` copies `color`, `size` |
| Lock | Geometry edits blocked when `locked` | Same | Same |

**Lock vs appearance:** Today lock gates **geometry** gestures (move, resize, vertex edit). Appearance edits on locked instances are **undefined** — recommend UA1c policy: **allow** appearance changes on locked objects (aligns with “adjust style without moving”), but disable controls only when **no editable targets** in selection (all locked + policy TBD for batch). **Open decision** (§12).

### 1.5 Transaction and preview infrastructure

| Layer | Mechanism | Used for appearance today? |
| --- | --- | --- |
| `EditSession` (`session.ts`) | `begin` → repeated `preview` (restore from gesture baseline) → `commit` / `cancel` | **Gestures** (drag, resize, nudge) — **not** block appearance |
| `TransactionManager` (`transaction.ts`) + `projectSheetAdapter` in `DiagramStage.vue` | Project-level gesture + `transact(label, …)` | Block appearance uses `transactBlockAppearance` → **immediate `transact`**, one undo step per control commit |
| Helpers | `beginSheetLocalDocumentGesture`, `commitDocumentGesture`, `cancelActiveDocumentGesture` | Block/path/stroke **geometry** |

Block appearance controls use **`@change`** on `<input type="number">` and `<input type="color">` — **no range sliders** in the codebase today. UA1c introduces continuous controls; the existing gesture/`preview`/`commit` pattern is the **intended** reuse path (see §4).

### 1.6 Wires and markers (reference only)

- Wire arrowheads: derived presentation (`wireArrowheads.ts`), SVG `<marker id="dl-arrow-start|end">` in `DiagramStage.vue` with class `.wire-arrow-fill` (`#243140`).
- Segment overrides: inspector on selected **segment**, not UA1c graphic-path scope.
- **UA1c graphic-path markers** should be **persistent** on `GraphicPath` / `GraphicPathStyle`, independent of electrical wire semantics.

### 1.7 Tests and gates (existing)

- `selfcheck.ts` aggregates module selfchecks; UA1b graphic path / stroke ops have dedicated export modules.
- Smokes: `d5d0-ua1b4-stroke-ops-smoke.ts`, etc.; `verify:d5e` pipeline for SVG export.
- No automated test today asserts **stage SVG attributes** vs export for graphic-path style (gap for UA1c).

---

## 2. Proposed data model extensions (backward compatible)

**Principle:** Extend persisted types **incrementally**; do not introduce a universal `Appearance` mega-schema in UA1c.

### 2.1 `GraphicPathStyle` (additive)

| Field | Type | Default / omit behaviour |
| --- | --- | --- |
| `strokePattern` | `StrokePattern` (reuse from `document.ts`) | Omit ≡ `solid` |
| `fillTransparent` | `boolean` | Omit ≡ false; when true, closed path paints no fill (distinct from omitting `fill`) |
| `markerStart` | `'none' \| 'arrow'` (minimal enum) | Omit ≡ `none` |
| `markerEnd` | `'none' \| 'arrow'` | Omit ≡ `none` |

Existing fields unchanged. Older files without new keys parse unchanged.

**Closed-path fill:** Today export forces `fill="none"` even for `closed: true`. UA1c implements fill paint when `closed` and not `fillTransparent`, using `fill` / `fillOpacity` (reuse `cssColorWithAlpha` patterns from blocks).

**Open paths:** Ignore fill fields in paint resolver (or treat as no fill); markers only on open polylines per scope table.

### 2.2 `Stroke` (additive)

| Field | Type | Default |
| --- | --- | --- |
| `opacity` | `number` (0…1) | Omit ≡ `1` |

Do **not** rename `color` / `size` in UA1c (clipboard and snapshots already use them). `StrokeSnapshot` in `strokeObjectEdit.ts` should carry `opacity` when added so geometry gestures preserve it.

### 2.3 `BlockStyle`

No required schema change for UA1c. Optional internal mapping to shared paint types only.

### 2.4 Marker library (minimal)

Single arrow glyph (same geometry as wire markers, or shared path data). No marker asset library. Future: extend enum (`'triangle'`, …) without breaking `'none' \| 'arrow'`.

---

## 3. Shared paint resolution and renderer integration

### 3.1 Conceptual model (non-normative)

```
Persisted fields (per type)
        ↓ adapters
Effective paint DTOs (line paint vs ink paint)
        ↓
Stage SVG attrs / CSS    &&    Export SVG strings
```

Two **effective** shapes (do not force one DTO):

1. **`LinePaint`** — centreline primitives (`polyline` / `polygon`): stroke colour, width, opacity, dasharray, fill (+ fill opacity), marker start/end URLs, `vector-effect: non-scaling-stroke`.
2. **`InkPaint`** — filled path from `inkStrokePath(points, brushSize)`: fill colour with alpha; **no** stroke-width semantics on the polyline.

### 3.2 Proposed modules (names indicative)

| Module | Responsibility |
| --- | --- |
| `graphicPathDefaults.ts` | Keep; extend `normalizeGraphicPathStyle` → full line paint inputs or move to |
| `graphicPathPaint.ts` (new) | `linePaintFromGraphicPath(path): LinePaint`; marker URL ids; dash via `strokeDasharray` from `blockStylePaint` |
| `strokeInkPaint.ts` (new) or extend `inkOutline.ts` | `inkPaintFromStroke(stroke): { d, fill }`; centralize `getStroke` options; apply opacity to fill |
| `blockStylePaint.ts` | Unchanged externally; remain source for dash + alpha helpers |

**Selection / hover chrome:** Continue to override via CSS classes (`.graphic-path.selected`, `.ink.selected`) or dedicated overlay attributes that **do not** write back to document. Persisted paint resolved first; selection state is a view concern.

### 3.3 Stage integration (`DiagramStage.vue`)

- Bind graphic path elements: `:stroke`, `:stroke-width`, `:stroke-opacity`, `:stroke-dasharray`, `:fill`, `:fill-opacity`, `:marker-start`, `:marker-end` from `linePaintFromGraphicPath(gpath)`.
- Hit shapes: use same stroke width as paint (or `graphicHitStrokeWorld` + instance width) for consistent picking — today `graphicHitStrokeWorld` may be decoupled; align with `hitToleranceWorld(..., style.strokeWidth)`.
- Ink: `:fill` / `fill-opacity` from `inkPaintFromStroke`; keep `outline` path generation shared with export.
- **defs:** Either reuse wire marker defs with `currentColor` / `context-stroke` so marker colour follows line stroke, or scoped `<marker>` clones per distinct colour (performance trade-off — **open decision**).

### 3.4 Export integration (`sheetSvgExport.ts`)

- Refactor `emitGraphicPaths` to call the **same** `linePaintFromGraphicPath` as the stage.
- `emitInkStrokes`: use shared ink helper; emit `fill-opacity` when &lt; 1.
- Emit SVG markers in `<defs>` for paths that need arrows (export must be self-contained).

### 3.5 Bounds, hit-testing, export bounds

| Concern | Current | UA1c action |
| --- | --- | --- |
| `graphicPathGeometry.paintBounds` | Half stroke width from normalized style | Keep; extend if markers extend past polyline ends |
| `graphicPathAtPoint` | Uses `normalizeGraphicPathStyle` for half stroke | Keep consistent with painted width |
| `exportBounds.ts` strokes | Pad from sample points + `stroke.size` | Extend for opacity N/A; consider ink outline bbox for tight exports (optional improvement) |
| Markers | Not modeled | Add end padding (~marker `refX` in stroke-width units) to paint/export bounds for open paths with arrows |

---

## 4. Inspector components and transaction concept

### 4.1 UI decomposition (limit `DiagramStage.vue` growth)

Introduce focused Vue building blocks under e.g. `diagram-lab/src/view/appearance/`:

| Component / composable | Purpose |
| --- | --- |
| `AppearanceColorField.vue` | Color input + optional presets + custom hex |
| `AppearanceOpacityControl.vue` | 0–100 % — **range** + numeric field; gesture-aware |
| `AppearanceWidthControl.vue` | Line width (paths/blocks) vs brush size (strokes) — label varies |
| `AppearanceStrokePatternSelect.vue` | Maps to `StrokePattern` |
| `AppearanceFillSection.vue` | Colour, opacity, transparent checkbox |
| `AppearanceMarkerSelect.vue` | Start / end: None / Arrow |
| `useAppearanceGesture.ts` | Wrap `edits().begin()` / `preview()` / `commit()` / `cancel()` for slider drags |

**Shell:** `AppearanceInspectorPanel.vue` accepts a **capability descriptor** (which sections visible) and **binding callbacks** — not a universal property framework.

Example capability flags (conceptual):

```ts
type AppearanceInspectorCaps = {
  lineColor: boolean
  lineWidth: boolean // brush mode for ink
  lineOpacity: boolean
  strokePattern: boolean
  fill: boolean
  markers: boolean // start/end independently
  reset: boolean
}
```

Parent panels: `graphicPathInspector`, `strokeInspector`, block properties — pass caps + apply patch to selected ids.

### 4.2 Multi-selection (single category only)

| Domain | Selection state | UA1c behaviour |
| --- | --- | --- |
| Blocks | Currently appearance only for single block | **Recommend:** extend to multi-block same patch when all selected share editable targets |
| Graphic paths | Multi-select supported for geometry | Batch `setGraphicPathStyle` on all selected; show **Mixed** when values disagree |
| Strokes | Multi-select supported | Batch colour / size / opacity; mixed display |

**Mixed values:** Display empty / “Mixed” on colour pickers; opacity/width show blank or first value with indicator; applying a value sets all selected.

**No** cross-type (block + path) appearance in UA1c — deferred to UA1e.

### 4.3 Transaction semantics for continuous controls

**Pattern (mirror geometry gestures):**

1. `pointerdown` / `focus` on slider → `edits().begin()` (sheet-local OK for appearance-only).
2. `input` / `pointermove` → `edits().preview(draft => applyAppearancePatch(draft, ids, partial))`.
3. `pointerup` / `change` (commit) → `edits().commit()` → one undo step if document changed.
4. `keydown Escape` while gesturing → `edits().cancel()` restores baseline.

**Discrete controls** (dropdown pattern, colour final pick): single `transact` on commit still acceptable.

**Live preview:** Required during drag; achieved by preview restoring full sheet snapshot from gesture baseline (same as move/resize).

**Project mode:** Use `projectSheetAdapter.preview/commit` — appearance gesture need not use `previewRestore: 'sheet-local'` unless performance requires it (appearance touches one sheet only — sheet-local is attractive).

**Blocks:** Optionally **migrate** block appearance sliders to gesture pattern when extracting shared controls — avoids double behaviour; can remain discrete for UA1c minimum if block controls stay `@change`-only.

### 4.4 Edit API (proposed)

| Function | Location | Notes |
| --- | --- | --- |
| `setGraphicPathStyle(doc, id, patch)` | `edit.ts` | Merge semantics like `setBlockStyle` |
| `setGraphicPathsStyle(doc, ids, patch)` | `edit.ts` or `arrangement.ts` | Multi-select batch |
| `resetGraphicPathStyle(doc, id)` | `edit.ts` | Clear optional style overrides; revert to defaults for unset fields |
| `setStrokeAppearance(doc, id, patch)` | `edit.ts` | `color`, `size`, `opacity` only |
| `setStrokesAppearance(doc, ids, patch)` | batch variant | |

Undo labels: e.g. `'Path appearance'`, `'Stroke appearance'`.

---

## 5. Planned file list (implementation phase — not executed in preflight)

| Action | Path |
| --- | --- |
| Add | `diagram-lab/src/core/graphicPathPaint.ts` |
| Add / extend | `diagram-lab/src/export/inkOutline.ts` (+ opacity; shared constants) |
| Add | `diagram-lab/src/core/strokeInkPaint.ts` (if not folded into inkOutline) |
| Modify | `diagram-lab/src/core/document.ts` (types only) |
| Modify | `diagram-lab/src/core/graphicPathDefaults.ts` |
| Modify | `diagram-lab/src/core/edit.ts` |
| Modify | `diagram-lab/src/core/graphicPathGeometry.ts` (bounds + markers) |
| Modify | `diagram-lab/src/core/strokeObjectEdit.ts` (`StrokeSnapshot` + opacity) |
| Modify | `diagram-lab/src/export/sheetSvgExport.ts` |
| Modify | `diagram-lab/src/export/exportBounds.ts` (marker padding) |
| Add | `diagram-lab/src/view/appearance/*.vue` (+ composable) |
| Modify | `diagram-lab/src/view/DiagramStage.vue` (wire paint attrs, embed inspectors) |
| Modify | `diagram-lab/src/style.css` (reduce hard-coded path/ink colours where replaced by attrs) |
| Add | `diagram-lab/src/export/ua1cAppearanceSelfcheck.ts` |
| Add | `diagram-lab/scripts/d5d0-ua1c-appearance-smoke.ts` |
| Add | `diagram-lab/fixtures/ua1c/appearance.diagram.json` |
| Add | `docs/diagram-lab-ua1c-acceptance.md` (at implementation time) |
| Modify | `docs/diagram-lab-ua1b-graphic-path-architecture.md` (UA1c status cross-ref when done) |

**Optional (block refactor):** Thin wrappers so block panel uses shared appearance components without changing `BlockStyle` semantics.

---

## 6. Productive code volume estimate

Rough order-of-magnitude at preflight time (not independently measured lines of existing appearance code).

| Area | Estimated new/changed LOC |
| --- | --- |
| Core paint + style edit APIs | 220–380 |
| Geometry/bounds/marker helpers | 80–140 |
| Export alignment | 60–100 |
| Appearance Vue components + composable | 350–550 |
| `DiagramStage.vue` integration (net) | **+120–280** after extraction (see §7) |
| Selfcheck + smoke + fixture | 180–280 |
| Docs (acceptance) | separate |

**Total product** (excl. docs): ~1 000–1 700 LOC touched/added; core productive ~400–650.

---

## 7. Expected net growth of `DiagramStage.vue`

| Scenario | Net Δ lines |
| --- | --- |
| **Without** component extraction (copy block controls × 2) | **+400–650** (high risk) |
| **With** shared `appearance/` components (recommended) | **+120–280** (template bindings, gesture hooks, marker `<defs>`) |
| **With** extraction **and** migrating block style markup to shared components | **+50–200** |

Preflight **recommends** extraction to stay below ~10 700 lines total and to avoid a third parallel colour/opacity implementation.

---

## 8. Risks and likely regressions

| Risk | Mitigation |
| --- | --- |
| Stage/export drift after fix | Single `linePaintFromGraphicPath`; selfcheck compares export SVG attrs to resolver output |
| Selection chrome vs document stroke | Keep selection overrides in CSS/classes only |
| Marker colour ≠ line colour | `currentColor` markers or per-colour defs; test coloured paths with arrows |
| Marker bounds clipping in export | Pad bounds; `overflow="visible"` on markers |
| Brush size change without geometry undo semantics | Appearance `size` change does not move samples; outline recomputed from same points |
| Opacity on ink + selection highlight | Selection fill override must compose visually (e.g. still show selected hue) |
| Multi-select partial lock | Define policy: skip locked ids in batch vs block all edits |
| `perfect-freehand` perf on slider drag | Preview throttling if needed; same as geometry drag frequency |
| D5e SVG visual regression | Run `verify:d5e` / visual suite; graphic-path-only docs may change stroke attrs on stage, not necessarily export files |
| Schema creep | Additive fields only; no `schemaVersion` bump unless explicitly decided |

---

## 9. Suggested implementation phases

Subdivision keeps the **stage/export correctness fix** early and delivers incremental acceptance.

### Phase UA1c.1 — Paint parity and core APIs (foundation)

- Implement `linePaintFromGraphicPath` + stage bindings (fix persisted style not shown).
- Implement ink paint from `stroke.color` + shared outline helper.
- `setGraphicPathStyle` / `setStrokeAppearance` + selfcheck for round-trip serialize.
- Export uses shared resolvers.
- **Exit:** Saved paths and strokes look identical in editor and SVG export for colour/width/opacity.

### Phase UA1c.2 — Inspector MVP

- Shared appearance components; path + stroke inspectors wired.
- Closed-path fill + transparent fill.
- `StrokePattern` on graphic paths.
- Discrete undo steps + gesture undo for sliders.
- **Exit:** Manual matrix §10.2 paths/strokes PASS.

### Phase UA1c.3 — Markers and multi-object appearance

- Start/end arrow markers on open graphic paths (persistent).
- Export bounds + hit-test padding for markers.
- Multi-select mixed-value appearance.
- Optional: block panel adopts shared widgets (no behaviour change).
- **Exit:** Marker scenarios PASS; acceptance doc complete.
- **Note:** Before implementation, a **small architecture review** of continuous appearance controls (opacity vs width duplication) is recommended — see [UA1c.2 acceptance §8](diagram-lab-ua1c.2-acceptance.md).

### Phase UA1c.4 — Drawing appearance presets (**proposed**, not approved)

- Separate **Drawing appearance** (defaults for the next created object) from **Object appearance** (selected instance; document history).
- Tool-active inspector shows drawing presets where applicable (freehand, line/poly tools, later text UA1d).
- New objects copy preset at creation; preset edits do not mutate existing objects; object edits do not auto-sync presets.
- Live draw preview uses drawing preset; object creation + attributes = one undo step; preset-only changes are not document undo.
- Reuse existing appearance widgets; optional later: “use selection for drawing”.
- **Exit:** Manual matrix for freehand + at least one graphic-path create tool; no regression to UA1c.2 object inspector.
- **Note:** UA1c.2 scope is **post-hoc** object appearance only; draw-time defaults are a **new** requirement (UA1c.4), not a UA1c.2 defect.

**Alternative:** Combine 1+2 if team prefers single delivery; phase 1 is still the **first merge slice** recommended for the critical bug.

---

## 10. Regression tests and manual acceptance

### 10.1 Automated (proposed)

| Gate | Content |
| --- | --- |
| `ua1cAppearanceSelfcheck` | Style merge; serialize/parse; paint resolver equality; ink opacity; dash mapping; marker fields; clipboard fragment preserves style/opacity |
| Wire into `selfcheck.ts` | Register module |
| `d5d0-ua1c-appearance-smoke.ts` | Headless or DOM script: load fixture, apply patches, assert SVG snippet |
| Existing suite | `npm run check`, `selfcheck`, `build`, `verify:d5e`, ua1b* smokes, ua1b4-stroke-ops |

### 10.2 Manual acceptance matrix (compact)

| ID | Scenario | Domain |
| --- | --- | --- |
| A1 | Open path: change stroke colour → visible on stage + export | Path |
| A2 | Open path: width + opacity sliders; **each completed slider gesture** is one undo step (UA1c.2) | Path |
| A3 | Closed path: fill colour + fill opacity + no fill | Path |
| A4 | Open path: dashed / dotted pattern matches block semantics | Path |
| A5 | Open path: start arrow only / end arrow only / both / none | Path |
| A6 | Multi-path selection: mixed width → set width applies to all | Path |
| S1 | Stroke: colour matches stage + export | Stroke |
| S2 | Brush size changes contour, samples unchanged, undo once | Stroke |
| S3 | Stroke opacity on full ink silhouette | Stroke |
| S4 | Locked stroke: appearance editable, geometry still blocked | Stroke |
| B1 | Block appearance unchanged (smoke existing block style cases) | Block |
| P1 | Save/reload preserves all new fields | All |
| P2 | Copy/paste / duplicate preserves appearance | Path/stroke |
| P3 | Cancel mid-slider restores pre-drag state | Path/stroke |

---

## 11. Explicit out of scope (UA1c)

- Property engine, property registry, or universal capability framework
- Keyframes, animation playback, signal/event runtime
- Gradients, image fills, pattern fills beyond solid
- Freehand dash or arrow markers
- Wire/net colour, segment appearance extensions
- Mixed block + path + stroke selection (UA1e)
- General `DiagramStage` gesture/selection refactor (UA1e)
- Marker icon library beyond minimal arrow
- Schema version migration beyond additive optional fields
- Pushing git commits (until separately authorized)

---

## 12. Architecture decisions (binding — 2026-12-05)

| # | Decision |
| --- | --- |
| **D1** | **Lock = geometry/delete/wire guard only.** Appearance edits allowed on deliberately selected locked objects; batch appearance includes locked ids. Alt+click policy unchanged. Width/brush changes may change paint bounds, not sample coordinates. |
| **D2** | Markers inherit **effective line colour and line opacity**. Choose `context-stroke` / `currentColor` vs explicit defs based on **stage + standalone SVG + HTML/Quarto embed** compatibility — no editor-only CSS markers. |
| **D3** | **Multi-block appearance** in **UA1c.3** if low-risk; not in UA1c.1. |
| **D4** | **Reset** restores type **appearance defaults** only; geometry, samples, pressure, ids, layer, lock unchanged; one undo step per reset. |
| **D5** | **Closed paths default to no fill** (backward compatible with today’s export `fill="none"`). Omitted fill fields must **not** imply filled polygons. Disabling fill **retains** last fill colour for re-enable. Do **not** treat absent `fillTransparent` as “apply fill”. |
| **D6** | **Sheet-local gesture** + existing project history for sliders; live preview; **one undo per completed interaction** (two slider gestures ⇒ two undo steps); Escape cancels; no new history stack. |
| **D7** | **Reuse marker defs** with identical effective properties; collision-safe ids in export; no asset registry in UA1c. |
| **D8** | Shared inspector components **usable by blocks**; migrate block controls only where local and low-risk; **no** mandatory full block-inspector rewrite in UA1c. |

### Additional binding conditions

- **Selection chrome:** Persisted appearance remains visible when selected — **no** blue CSS override on stroke/fill preview. Use handles, frames, overlays. Transparent objects remain pickable via interaction geometry.
- **Bounds:** Keep **geometry**, **paint**, and **interaction** bounds distinct; appearance must not alter geometric samples.

---

## 13. Alternatives and scope precision notes

1. **Unified `OutlineStyle` type alias** shared by `GraphicPathStyle` and subset of `BlockStyle` — reduces adapter code but touches serialization docs; **defer** type alias; use adapters only in UA1c.

2. **Immediate UA1c.0 hotfix** (stage-only graphic path attrs) without full inspector — valid micro-milestone; still fits Phase 1 above.

3. **Stroke opacity via premultiplied `color` alpha** instead of separate field — rejected: breaks hex picker UX and parametric future property paths (`appearance.opacity`).

4. **Arrow markers only in export, not stage** — rejected: contradicts WYSIWYG and scientific authoring goals.

---

## 14. Preflight conclusion

UA1c is architecturally feasible without a mega-schema by introducing a **shared paint resolution layer** and **reusable inspector widgets**, while respecting the **ink vs centreline** distinction for freehand strokes. The highest-priority technical debt is **editor/export parity for existing `GraphicPathStyle` and stroke colour** — implementing new appearance fields before fixing that would compound confusion.

Existing **gesture preview / commit** infrastructure in `EditSession` and project `TransactionManager` is a suitable model for slider-driven appearance edits (one undo step per completed interaction).

**Next step:** UA1c.1–**UA1c.3a** **ACCEPTED** — **UA1c.3b** multi-appearance (preflight TBD). **UA1c.4** remains proposed only.

---

## 15. UA1c.1 implementation status

| Item | Status |
| --- | --- |
| Phase | **ACCEPTED** — manual 7/7 + Fix1 5/5; regression 13/13 ([ua1c.1-acceptance.md](diagram-lab-ua1c.1-acceptance.md)) |
| `graphicPathPaint.ts`, `strokeInkPaint.ts`, `core/inkOutline.ts` | Added |
| Stage binds persisted path/stroke paint | Done |
| Selection CSS colour override removed (paths/ink) | Done |
| `setGraphicPathStyle`, `setStrokeAppearance`, `resetStrokeAppearance` | Done |
| Stroke `opacity?` field | Done |
| Paste/duplicate/copy opacity | Done (Fix1: fragment spread + snapshot guards) |
| `DiagramStage.vue` net growth vs `6228ee7` | **+22** lines (closeout measurement) |

## 16. UA1c.2 implementation status

| Item | Status |
| --- | --- |
| Phase | **ACCEPTED** — manual **M1–M8: 8/8** + Fix6-N **6/6**; regression **18/18** ([ua1c.2-acceptance.md](diagram-lab-ua1c.2-acceptance.md), 2026-12-06) |
| `view/appearance/*`, path + stroke inspectors | Done |
| Live opacity (stroke, fill, ink) + discrete width/colour | Done (Fix1–Fix6) |
| Locked selection chrome (frame, no handles) | Done (Fix5) |
| `DiagramStage.vue` net vs `6382c17` | **+265** lines (10 187 physical lines at accept) |
| Appearance UI (new) | **~845** lines |
| UA1c.4 drawing presets | **Not implemented** — proposed in §9 only |

## 17. UA1c.3.0 implementation status

| Item | Status |
| --- | --- |
| Phase | **ACCEPTED** — manual **8/8**, regression **19/19** ([ua1c.3.0-acceptance.md](diagram-lab-ua1c.3.0-acceptance.md), 2026-12-06) |
| Checkpoint | `c080e9c` (not pushed) |
| UA1c.3a markers | **ACCEPTED** — see [ua1c.3a-acceptance.md](diagram-lab-ua1c.3a-acceptance.md), [path-marker-architecture.md](diagram-lab-path-marker-architecture.md) |

## 18. UA1c.3a implementation status

| Item | Status |
| --- | --- |
| Phase | **ACCEPTED** — manual **M3a 12/12**; Fix2 **7/7**; regression **21/21** ([ua1c.3a-acceptance.md](diagram-lab-ua1c.3a-acceptance.md), 2026-12-06) |
| Checkpoint | `feat(diagram-lab): UA1c.3a generalized path markers with shared appearance resolution` (parent `7fec7a9`, 2026-12-06) |
| `core/pathMarkers/*` (catalog, presentation, normalize, bounds, markerPaint) | Done |
| `AppearancePathMarkersSection.vue` + panel host | Done |
| D1 locked paths, D2 paint (Fix2), D7 stage/export plan | Done |
| Fix1 | Gate 20 workflow + dev hygiene — **no** Stage LOC |
| `DiagramStage.vue` net vs `7fec7a9` | **+34** lines (10 229 physical) |
| New product LOC (approx.) | **~799** (669 new files + 130 net on touched files) |
| Line trimming §30 | **Not implemented** — documented future work |
| UA1c.3b multi-appearance | **Not started** |

*Preflight originally generated at HEAD `6228ee7`; §12 updated after stakeholder sign-off; §15 after UA1c.1 ACCEPTED; §16 after UA1c.2 ACCEPTED; §17 after UA1c.3.0 ACCEPTED; §18 after UA1c.3a ACCEPTED.*