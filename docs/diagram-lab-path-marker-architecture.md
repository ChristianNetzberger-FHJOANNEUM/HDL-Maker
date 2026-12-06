# Diagram-Lab — Generalized Path Marker Architecture

**Status:** Architecture **finalized**; **UA1c.3a ACCEPTED** (2026-12-06) — manual **M3a 12/12**, regression **21/21** — see [diagram-lab-ua1c.3a-acceptance.md](diagram-lab-ua1c.3a-acceptance.md). **§30–§31** (marker anchors, line trimming, D2 Fix2). **No** line-trimming implementation. **Not pushed** unless separately approved.

**Baseline:** UA1c.2 **ACCEPTED** (`882064a`); **UA1c.3.0 ACCEPTED** (`c080e9c`); **UA1c.3a ACCEPTED** (product commit on `main`, parent `7fec7a9` docs / `c080e9c` code line). **Parent:** [diagram-lab-ua1c-architecture-preflight.md](diagram-lab-ua1c-architecture-preflight.md) (D1–D8, **D2/D7** markers), [diagram-lab-ua1c.3-architecture-preflight.md](diagram-lab-ua1c.3-architecture-preflight.md) (D9–D12), [ua1c.3.0-acceptance.md](diagram-lab-ua1c.3.0-acceptance.md).

**Stakeholder (2026-12-06):** **PM-6 / Stage B** befürwortet für UA1c.3a-Zielumfang; **finale Implementierungsfreigabe** erst nach Abschluss dieser Architekturklärung.

**Scope (UA1c.3a delivery):** Open **GraphicPath** start/end markers as **path-bound shape instances**. **P5c wire arrowheads** stay unchanged until a separate freigabe.

**Long-term (HDL-Maker):** The same **path presentation** stack (marker catalog, placement, paint resolution, bounds, stage + export) should serve **functional wires** without merging `GraphicPath` and `Segment` semantics. This document now covers that reuse path; see **§16–§24**.

---

## 1. Problem statement

Scientific and technical diagrams need symbols anchored to path ends (arrows, circles, diamonds, bars) that **follow geometry automatically** — move, resize, copy, export, undo — without separate free-floating objects.

SVG provides native `<marker>` + `marker-start` / `marker-end` (and `marker-mid`). The product should treat an **arrow as one built-in marker shape**, not a permanent `none | arrow` enum locked to UA1c.3a.

---

## 2. Repository inventory (HEAD `882064a` + UA1c.3.0 working tree)

| Area | Today | Relevance |
| --- | --- | --- |
| `GraphicPathStyle` (`document.ts`) | stroke/fill/opacity/pattern — **no** marker fields | Greenfield for **manual** path markers |
| `GraphicPath` rendering (stage) | `<polyline>` / `<polygon>` + `linePaintPresentation` | Add `marker-start` / `marker-end` attrs + `<defs>` |
| `linePaintFromGraphicPath` (`graphicPathPaint.ts`) | `LinePaint` = stroke/fill/dash — **no** marker URLs yet | Future: optional marker attrs or parallel `PathPaint` |
| `emitGraphicPaths` (`sheetSvgExport.ts`) | Same paint attrs, no markers | Mirror stage; extend `<defs>` |
| `Segment` (`document.ts`) | `points`, `netId`, endpoints, optional `arrowheads` override | **Geometry host** for wires; no generic marker instances |
| `Net` | `id`, `name`, optional `signal?: Record<string, unknown>` | Extension bag only — **no** bus-width interpretation in diagram-lab |
| `Port` / `ComponentPort` | Sheet `Port` (position, `direction`, `interfacePortId`); project `ComponentPort` = **`id` + `name` only** | Direction drives P5c; **no** VHDL datatype / vector width on port today |
| `DiagramPresentation` | `arrowheadDefault`, `portMarkerVisibility` | Sheet defaults for **P5c**, not graphic paths |
| `wireArrowheads.ts` | Derives `markerStart`/`markerEnd` booleans from net topology + overrides | **Separate** semantic layer; comment: derived only, no geometry mutation |
| `buildWireForSegment` (`diagramPresentationBuild.ts`) | `WirePresentation` with boolean markers + polyline | Future **wire adapter** input to shared marker core |
| Wire stage / export | Fixed `dl-arrow-*` defs; theme fill on wires | Duplicate of export inline markers — **candidate** for catalog unification (later) |
| `Label` + `LabelAnchor` (`segment`) | `edge`, `distance`, optional `shift` on a **segment** | Precedent for **along-wire placement** (name labels); not reused for markers yet |
| `paintBounds` (`graphicPathGeometry.ts`) | Geometry ± half `strokeWidth` | Must add **marker extent** padding (D1 bounds) |
| `computeSheetExportBounds` | Uses `graphicPathPaintBounds` | Extend for marker overflow |
| Symbols / `ImageAsset` | Block symbol geometry; raster assets | Future **shape library** anchor — not UA1c.3a |
| Appearance inspector | `useAppearanceNumericGesture`, discrete selects | Numeric **size**; shape pickers later |
| VHDL / HDL in repo | `ComponentImplementation.extra` (opaque); selfchecks use `kind: 'vhdl'` strings | **No** parsed `std_logic_vector` width in diagram-lab model today |

**Conclusion:** No graphic-path marker debt exists yet — the right moment to introduce a **shape catalog + instance** model instead of hard-coded arrows only. Functional wires already prove **endpoint markers** via SVG, but **semantic** flow arrows (P5c) are a **derived policy**, not appearance — bus-width markers will need a **third category** (§18).

---

## 3. Conceptual model

### 3.1 Marker definition (reusable)

Declarative, not persisted per path (built-ins) or referenced by id (future assets):

| Field | Role |
| --- | --- |
| `shapeId` | Stable built-in key (e.g. `arrowFilled`) |
| `viewBox` | Local marker coordinate system |
| `refX`, `refY` | Attachment on path (tip at path end) |
| `markerWidth`, `markerHeight` | Nominal size (scaled per instance) |
| `orient` policy | `auto` / `auto-start-reverse` (SVG) |
| `content` | SVG subtree template (`<path>`, `<circle>`, …) |
| `inheritPaint` | `fill`/`stroke` use `currentColor` vs fixed |
| `openOutline` | If true, needs **visual** line shorten (stroke overlay), not geometry edit |

### 3.2 Marker instance (per path end)

Persisted on open paths only (`closed === false` for UA1c.3a).

**Minimal UA1c.3a model (recommended):**

```ts
/** Built-in catalog key; omitted end ≡ none */
export type PathMarkerShapeId =
  | 'none'
  | 'arrowFilled'
  | 'arrowOpen'
  | 'circle'
  | 'circleFilled'
  | 'square'
  | 'squareFilled'
  | 'diamond'
  | 'diamondFilled'
  | 'bar'

export type PathMarkerSizeMode = 'absolute' | 'strokeRelative'

export type PathMarkerInstance = {
  shape: PathMarkerShapeId
  /** Default: strokeRelative × k or absolute diagram units — TBD default constants */
  size?: number
  sizeMode?: PathMarkerSizeMode
}

// On GraphicPath (open only) or nested in style:
// markerStart?: PathMarkerInstance | null
// markerEnd?: PathMarkerInstance | null
```

**Deferred fields** (architecture reserve only): `orientation: fixed`, `rotation`, `offset`, `colorMode`, `color`, `opacity` override, `shapeRef` → asset.

Start and end are **independent** instances (shape + size each).

### 3.3 Future full `PathMarker` (not UA1c.3a)

Stakeholder sketch (`shapeRef`, `colorMode`, `offset`, …) maps cleanly onto instance + definition split once asset library exists.

---

## 4. Rendering strategy comparison

### Variant A — Native SVG markers (recommended)

Polyline/path elements carry `marker-start="url(#id)"` / `marker-end`; defs hold one `<marker>` per **(shapeId, effectivePaintHash, sizeMode, sizeBucket)** or per shape with `currentColor` inheritance.

| Criterion | Assessment |
| --- | --- |
| Implementation effort | **Low** — wires already emit markers in `sheetSvgExport.ts` |
| Geometric coupling | **Native** — `orient="auto"`, `orient="auto-start-reverse"` |
| Stage/export parity | **Same attributes** on stage SVG and export |
| Appearance inheritance | **`currentColor`** on marker content + path `stroke` = effective line colour (D2) |
| `vector-effect: non-scaling-stroke` | Keep on path; **`markerUnits`** `strokeWidth` vs `userSpaceOnUse` for size modes |
| Bounds | Must compute marker tip extent; export viewBox padding |
| Hit testing | Unchanged — still polyline corridor; markers non-interactive (UA1c.3a) |
| Many instances | Browser/SVG engines handle defs reuse (D7) |
| Mid/repeat markers | `marker-mid` possible later; repeat along path = **custom** (§11) |
| Custom SVG assets | Embed asset subtree inside `<marker>` — later |

### Variant B — Explicit transformed instances

Compute tangent at end, emit `<g transform="translate rotate scale">` + shape.

| Criterion | Assessment |
| --- | --- |
| Effort | **Higher** — duplicate SVG marker math in TS |
| Coupling | Manual tangent on polylines (segment direction) |
| Curves | Harder when Bézier paths arrive |
| Benefit | Pixel control for open outlines |

### Variant C — Hybrid (target architecture)

Native SVG for **endpoint** slots; **explicit** transformed shapes for **mid-path** and **parametric** slots — same catalog definitions, different emitters.

**Recommendation:** Persist and plan around **Variant C conceptually**; **implement in UA1c.3a** only the **native endpoint backend** plus catalog/placement/core that do not assume native-only persistence.

---

## 4.1 Definition layer vs rendering backends (not bound to native SVG)

The **persistent model** and **shape catalog** must not encode “SVG `<marker>` only”. Split responsibilities:

| Layer | Contents | UA1c.3a |
| --- | --- | --- |
| **Marker definition** | `shapeId`, viewBox, anchor (`refX`/`refY`), bounds, inheritPaint, static geometry (or future param schema) | Built-in catalog module |
| **Marker instance** | `shape`, `size`, `sizeMode`, per end | `PathMarkerInstance` on `GraphicPathStyle` |
| **Placement** | `pathStart` / `pathEnd` / future `normalizedLength` | Start/end only |
| **Resolved slot** | definition + placement + effective paint + numeric params | Built inside adapter |
| **Rendering backend** | Maps slots → SVG output | **Native** `marker-start`/`marker-end` for endpoints |

```mermaid
flowchart LR
  DEF[Marker definitions]
  INST[Instances + placement]
  RES[Resolved marker slots]
  NAT[Backend: native SVG marker]
  EXP[Backend: explicit g transform]
  DEF --> RES
  INST --> RES
  RES --> NAT
  RES --> EXP
```

| Backend | When | Reuses definitions? |
| --- | --- | --- |
| **Native SVG marker** | `placement` is `pathStart` or `pathEnd` | Yes — geometry inside `<marker>` |
| **Explicit instance** | `normalizedLength`, parametric text, repeat | Yes — same paths/primitives in a `<g transform="…">` |
| **Parametric** | Bus-width text from resolver | Definition template + **resolved string** at emit time (explicit backend) |

Functional wires later: **Wire adapter** produces the same `ResolvedMarkerSlot[]` from `Segment` + semantic policies; P5c remains a **policy** that fills endpoint slots with `arrowFilled` without storing shapes on `Segment`.

---

## 5. Built-in shape catalog

Single module (e.g. `core/pathMarkerCatalog.ts`) exports declarative entries; **one** emitter builds `<marker>` XML and resolves `url(#id)`.

Adding a shape ≈ **new catalog row** (path `d` or primitives), not new render/edit code.

| Shape | Notes |
| --- | --- |
| `arrowFilled` / `arrowOpen` | Wire arrow path as reference |
| `circle` / `circleFilled` | `refX` at centre; open circle may need **stroke line shorten** |
| `square` / `squareFilled` | Axis-aligned in marker viewBox |
| `diamond` / `diamondFilled` | UML-style |
| `bar` | Perpendicular tick; `orient="auto"` |

**Open vs filled appearance:** Open shapes use `stroke="currentColor"` + optional `fill="none"`; filled use `fill="currentColor"`. **Line cap:** shorten visible stroke at end (`stroke-dashoffset` / overlay / marker `refX` tuning) so open circle is not obliterated by path — **no** change to `GraphicPath.points`.

---

## 6. Size and orientation

### 6.1 Size modes (staged)

| Mode | Behaviour |
| --- | --- |
| **strokeRelative** (default) | `markerUnits="strokeWidth"` + `markerWidth`/`markerHeight` scale with effective stroke (matches wire arrows today) |
| **absolute** (Stage C) | `markerUnits="userSpaceOnUse"` + `size` in diagram units; stable under zoom |

Independent **start** and **end** `size` / `sizeMode`.

Numeric sizes reuse **`useAppearanceNumericGesture`** (UA1c.3.0) in inspector. Per-end **`sizeMode`** independent (start stroke-relative, end absolute, etc.).

### 6.1.1 Stage C — absolute vs stroke-relative (repository-grounded)

SVG maps modes to `markerUnits="userSpaceOnUse"` vs `markerUnits="strokeWidth"`. Implementation touches **def emission**, **bounds**, and **tests** more than the catalog itself.

| Interaction | strokeRelative (`strokeWidth`) | absolute (`userSpaceOnUse`) |
| --- | --- | --- |
| **Line width edit** | Marker visually scales with `stroke-width` value | Marker size unchanged |
| **Stage zoom** | Path uses `vector-effect: non-scaling-stroke` (stage + export for graphic paths); marker behaviour must match **WYSIWYG** export | Marker extent in **diagram units** scales with zoom like geometry |
| **Path resize** | Unchanged relative appearance | Anchor at tip; size constant in world units |
| **Paint bounds** | Pad by `size × strokeWidth × shapeFactor` | Pad by `size` directly in world units |
| **Def dedup key (PM-5)** | `(shapeId, strokeRelative, sizeQ, …)` | `(shapeId, absolute, sizeQ, …)` |

**Incremental effort vs Stage B only** (order of magnitude, graphic paths, native endpoint backend):

| Area | LOC | Notes |
| --- | ---: | --- |
| Schema / normalize defaults | ~15 | `sizeMode?` already in conceptual model |
| Def emitter (two `markerUnits` branches) | ~35 | Shared catalog; branch per slot |
| `paintBounds` / export bounds | ~45 | Per-end mode may differ — max of start/end padding |
| Inspector (shared or per-end size mode) | ~45 | Reuse numeric gesture; discrete `appearanceDiscrete` for mode |
| Selfcheck / smoke (both modes, export attrs) | ~70 | Headless assert `markerUnits` + bounds min growth |
| **Stage C Δ total** | **~+100–150** product, **~+70** tests | |

**Regressions risk:** **Low–medium** — no schema migration if `sizeMode` omitted ≡ `strokeRelative`; main risk is **incorrect bounds** when modes differ per end under `non-scaling-stroke`. Mitigate with export snapshot tests (existing `idPrefix` pattern in `exportSheetSvg`).

**Recommendation:** **Include Stage C in UA1c.3a** together with Stage B — marginal cost is modest and avoids a second bounds/dedup pass; persisted `PathMarkerInstance` already carries `sizeMode`.

### 6.2 Orientation

| Case | Approach |
| --- | --- |
| Open path start | First segment direction; `orient="auto-start-reverse"` |
| Open path end | Last segment; `orient="auto"` |
| Polyline | Segment-based (same as today’s wire tangents at endpoints) |
| Zero-length / duplicate points | Suppress marker or use last non-degenerate segment |
| Reversed point order | Markers follow stored geometry (start = points[0]) |
| Future curves | Tangent from curve evaluation — catalog unchanged |

**Reserved:** fixed angle, extra rotation, offset along normal — not persisted in UA1c.3a.

---

## 7. Appearance inheritance (D2)

**Default (binding):** Marker uses **effective** line `stroke` and `stroke-opacity` from `linePaintFromGraphicPath` / live preview (same as path).

Implementation sketch:

- Path element: resolved `stroke` + `stroke-opacity`.
- Marker def content: `fill="currentColor"` and/or `stroke="currentColor"`.
- Opacity: path `stroke-opacity` applies; optional future per-marker opacity override.

**Multi-colour SVG assets (Stage D):** `colorMode: preserveIntrinsic` — strip `currentColor` overrides.

---

## 8. Shape library and SVG assets (deferred)

Long-term:

```
ShapeDefinition (builtin | assetRef)
    ├── ShapeInstance  (free block-like object)     — UA1e / library
    └── PathMarkerInstance (path-bound)           — UA1c.3a built-ins only
```

Reuse symbol/asset pipelines (`SymbolDefinition`, `ImageAsset`) **after** security subset (no script, no external URLs), viewBox normalization, anchor point, id namespacing (D7, D5e embed).

**UA1c.3a:** built-in catalog only — **no** user SVG import.

---

## 9. Path object lifecycle (D1, D8 bounds)

Markers are **appearance** of the path, not separate selectable objects.

| Operation | Behaviour |
| --- | --- |
| Move / resize / vertex edit | Geometry changes → markers follow via SVG |
| Copy / paste / duplicate / Shift+drag | `markerStart`/`markerEnd` in style or path fields copy with path |
| Undo / redo | Standard sheet `transact` / gesture |
| Lock (D1) | Geometry locked; **marker shape/size editable** like stroke |
| Reset appearance | Reset markers to type defaults with stroke defaults |
| Multi-appearance (UA1c.3b) | Batch `setGraphicPathStyle` marker fields |
| Delete path | Markers go with path |

**Bounds:** Extend `paintBounds` / export bounds with marker AABB per end (shape-specific refX + size). **Interaction** bounds unchanged unless we later expose marker hits (out of scope).

---

## 10. Inspector (UA1c.3a)

Compact section on **open** `GraphicPathAppearancePanel`:

| Control | Type |
| --- | --- |
| Start shape | `<select>` or icon grid (phase 2) |
| Start size | numeric + mode toggle (phase C: mode) |
| End shape |同上 |
| End size |同上 |

Reuse `appearanceDiscrete` for shape changes; `useAppearanceNumericGesture` for sizes.

**Closed paths:** hide markers (or disable — open paths only).

---

## 11. Future extensions (conceptual only)

| Feature | Mechanism |
| --- | --- |
| `marker-mid` | Native on polylines at interior vertices |
| Repeat along length | Custom — not SVG standard |
| Normalized position `t ∈ [0,1]` | Custom placement engine |
| Animation / signals | Parametric layer on marker instance fields |

---

## 12. Implementation stages — effort and recommendation

Estimates for **open GraphicPaths** only; physical LOC order-of-magnitude; assumes **native SVG (Variant A)**.

| Stage | Deliverable | Core | UI | Stage Δ | Tests | Risk | Avoids later |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| **A** | Start/end **filled arrow** only; inherit colour/opacity; export defs (D7) | ~140 | ~60 | ~40 | ~180 | Low | — |
| **B** | **Generalized catalog** (~8–10 built-ins); independent start/end shape + size; bounds padding | +120 | +70 | +30 | +120 | Low–med | Re-modeling enum |
| **C** | **absolute** vs **strokeRelative** size modes | +50 | +40 | +15 | +60 | Med | Size migration |
| **D** | User **SVG/asset** `shapeRef` | +350+ | +80 | +50 | +200 | High | Duplicate libraries |

**Regression (each stage):** extend `ua1c2AppearanceSelfcheck` serialize; `pathMarkerSelfcheck` paint/defs; `d5d0-ua1c3a-path-marker-smoke.ts` (stage + export parity); keep UA1c **18/19** gates green.

**Manual:** start/end/both/none; colour/opacity; short segment; copy/paste; undo; export WYSIWYG; locked path (D1).

### Stakeholder alignment (PM-6)

**Stage B** is **approved as the UA1c.3a target** (multiple built-ins, independent start/end shape and size, declarative catalog, `PathMarkerInstance` model, shared stage/export infra, semantics-neutral core §21 Option B).

### Recommendation for UA1c.3a **implementierungsfreigabe** scope (2026-12-06)

Deliver **one slice** before **UA1c.3b**:

| In scope | Out of scope |
| --- | --- |
| **Stage B** + **Stage C** (both size modes, independent per end) | **Stage D** user SVG assets |
| Semantics-neutral **core** + GraphicPath adapter | P5c wire migration, bus-width markers |
| Native SVG **endpoint** backend only | Explicit mid-path / parametric **rendering** (planned §4.1) |
| D2 colour/opacity inheritance + D7 export `idPrefix` | Property engine, marker selection handles |

**Order-of-magnitude product LOC (B+C+core):** ~**400–500** core+adapter+UI, ~**200–250** tests (vs ~**140** for arrow-only Stage A).

Split delivery unchanged after 3a: **UA1c.3b** multi-appearance.

---

## 13. Open decisions (before UA1c.3a implementation)

| ID | Question | Lean |
| --- | --- | --- |
| PM-1 | Persist on `GraphicPath` top-level vs `GraphicPathStyle` | **Style** (appearance with stroke) |
| PM-2 | Default size constants per shape | Catalog metadata |
| PM-3 | `markerUnits` default | `strokeWidth` (wire parity) |
| PM-4 | Open-circle line shorten | **Lean: Option B** — presentation stroke trim + catalog metadata; ref-only insufficient (§30) |
| PM-5 | Def dedup key | `(shapeId, markerUnits, sizeQuantized)` + `currentColor` |
| PM-6 | Stage B in UA1c.3a vs arrow-only MVP | **DECIDED: Stage B** (stakeholder 2026-12-06) |
| PM-12 | Stage C in same slice as B | **Recommended: yes** (§6.1.1 — low incremental cost) |
| PM-7 … PM-11 | Shared core, HDL placement, mid-path | See **§24** |

---

## 14. Explicitly out of scope (UA1c.3a implementation)

P5c **migration** to the new catalog; closed-path markers; custom SVG markers; bus-width / parametric text markers; HDL datatype fields; property engine; separate marker selection; geometry mutation for placement; marker-mid/repeat along length; animation.

**Still in scope for this planning doc:** shared-core **design** and wire **reuse path** (§16–§24).

---

## 15. Summary (graphic-path slice)

Native **SVG markers** + a **declarative built-in shape catalog** give stage/export parity, D2 inheritance, and minimal `DiagramStage` growth. The repository already implements the pattern for **wires**; graphic paths add paint-resolved colours and `non-scaling-stroke`. **Generalizing beyond arrows in UA1c.3a (Stage B)** is low marginal cost if the persistent model is `PathMarkerInstance`, not a fixed arrow enum — aligns with the stakeholder **Path Markers** vision and later shape-library unification.

---

## 16. Binding principle — separate semantics, shared presentation

| Layer | GraphicPath | Functional wire (`Segment` + net) |
| --- | --- | --- |
| **Semantic model** | Decorative geometry on the sheet | `netId`, endpoints, routing, electrical identity |
| **Must not merge** | — | `GraphicPath` ↔ `Segment` types stay distinct |
| **May share** | Marker **definitions**, SVG **defs** emission, tangent math, paint/bounds helpers, export id prefixing (D7) |

```mermaid
flowchart TB
  subgraph semantic [Semantic hosts unchanged]
    GP[GraphicPath + style]
    SEG[Segment + Net + Port]
  end
  subgraph derive [Derived presentation inputs]
    AD_G[GraphicPath adapter]
    AD_W[Wire adapter future]
  end
  subgraph core [Shared path presentation core]
    GEO[Resolved polyline geometry]
    PAINT[Effective line paint]
    PL[Marker placement]
    CAT[Marker catalog / defs]
    OUT[LinePaint + marker URLs or explicit instances]
  end
  subgraph render [Render surfaces]
    ST[DiagramStage]
    EX[SVG export]
  end
  GP --> AD_G
  SEG --> AD_W
  AD_G --> GEO
  AD_W --> GEO
  AD_G --> PAINT
  AD_W --> PAINT
  GEO --> PL
  PAINT --> CAT
  PL --> CAT
  CAT --> OUT
  OUT --> ST
  OUT --> EX
```

The core consumes **only** resolved geometry, effective stroke appearance, and a list of **marker slots** (each slot: definition ref + placement + instance params). It does **not** read `netId`, port direction, or VHDL.

---

## 17. Three marker categories (manual, derived semantic, parametric)

| Category | Example | Persisted where | Marker core input |
| --- | --- | --- | --- |
| **A — Manual graphic** | Arrow, circle, diamond on a **GraphicPath** | `GraphicPathStyle` (`markerStart` / `markerEnd`) | Instance from style |
| **B — Derived semantic (P5c)** | Flow arrow toward input port | `Segment.arrowheads`, `DiagramPresentation.arrowheadDefault`, port `direction` via `wireArrowheads.ts` | **Derived** booleans → map to catalog `arrowFilled` at endpoints (**later** adapter; **not** UA1c.3a) |
| **C — Derived semantic (HDL)** | Bus width `32` or `DATA_WIDTH` | **Canonical width** from port/net/HDL binding (future); **not** duplicated in appearance | Parametric definition + **text from resolver**; placement may be presentation-only |

**Bus width rule (binding):** For `data : std_logic_vector(31 downto 0)`, the displayed **32** must come from the **same** semantic source that drives HDL generation (port type, net attribute, or elaborated generic) — **not** from an independent numeric field in `GraphicPathStyle` or per-segment appearance. Acceptable **graphic-only** persistence without touching HDL:

- whether a bus marker is shown;
- **where** along the wire it sits (normalized length, segment anchor, side offset);
- size / readability overrides that do not change logical width.

Changing the VHDL port definition should **re-resolve** marker text on next presentation build — no manual resync.

**Repository today:** `ComponentPort` has **no** datatype; `Net.signal` is an unstructured optional record copied in hierarchy — **no** consumer computes bit width. Bus-width markers are **vision-aligned** but require a **future HDL/port typing slice** before category C can be implemented.

---

## 18. Marker assignment on functional nets (conceptual)

Responsibility split (no redundant bit width on each segment):

| Level | Semantic | Presentation |
| --- | --- | --- |
| **Port** (logical / interface) | Direction, datatype, vector bounds, inversion flags | Port marker dots (existing P7a), future inversion glyph **near** port |
| **Net** | Signal name, identity, **resolved** bus width / symbolic width | Inherited label text (`Label` name role); future **width value** for parametric markers |
| **Segment** | Polyline geometry, routing mode | Local overrides for **flow arrows** (`arrowheads`) only today |
| **Derived presentation** | — | List of marker **slots** (definition + placement + resolved params) emitted per segment or per connected group |

**Branched nets:** P5c already analyses the **full net id** (`buildNetArrowAnalyses`) while drawing per **segment**. Bus-width placement should likely attach to a **segment + normalized `t`** (or label-like `edge`/`distance`) so split/merge preserves position on the remaining polyline where possible — analogous to `Label.anchor.kind === 'segment'`, not a second copy of width on every segment.

**Stubs, junctions, hierarchy, copy/paste:** Marker **semantics** travel with nets/ports/HDL; **placement** records must remap segment ids on duplicate like labels do. Details are an open design for category C (§24).

---

## 19. Generalized placement (beyond SVG `marker-mid`)

| Placement kind | SVG native | Shared TS placement (recommended for arbitrary positions) |
| --- | --- | --- |
| Start / end | `marker-start` / `marker-end` | Tangent at first/last non-degenerate segment |
| Interior vertex | `marker-mid` | Vertex index |
| **Normalized length** `t ∈ [0,1]` | **Not** native | Point + tangent along polyline arc length — **required for bus-width** |
| Repeat / spacing | **Not** native | Custom — future |

For **UA1c.3a**, only **start/end** need implementation. The core API should still accept a **placement discriminant** so GraphicPaths and wires share one module when **t-along-path** arrives:

```ts
type PathMarkerPlacement =
  | { kind: 'pathStart' }
  | { kind: 'pathEnd' }
  | { kind: 'vertex'; index: number }
  | { kind: 'normalizedLength'; t: number } // future
```

**Variant note:** Native SVG markers cover start/end efficiently; **normalized-length** markers will likely use **explicit** `<g transform="…">` (or a hybrid: native endpoints + explicit mid). One **placement function** (`pointAndTangentAt(polyline, placement)`) serves both GraphicPaths and wire segments.

---

## 20. Parametric marker definitions (future, no engine in UA1c.3a)

Conceptual **bus-width** built-in (not implemented):

- Static geometry: diagonal slash + text box frame.
- **Parameters:** `{ widthText: string }` resolved upstream (e.g. `"32"`, `"DATA_WIDTH"`).
- Rules: text readable (min font / auto scale), inherit stroke colour for slash, optional independent text colour later.

No new property engine or text layout engine in UA1c.3a — only **reserve** `shapeId` namespace and parametric defs in the catalog type (`ParametricMarkerDef` vs `StaticMarkerDef`).

---

## 21. UA1c.3a implementation strategies (GraphicPath vs shared core)

| Option | UA1c.3a deliverable | Extra core LOC (est.) | Wire-ready without refactor? | Risk |
| --- | --- | ---: | --- | --- |
| **A — GraphicPath-only** | Markers inlined in graphic-path paint + export | 0 | **No** — second system likely for wires | Low short-term |
| **B — Neutral core + GraphicPath adapter** (recommended) | `pathMarkerCatalog`, `pathMarkerDefs`, `resolveEndpointMarkers(polyline, paint, instances)` used only from graphic paths | **+50–90** | **Yes** — wire adapter adds later | Low |
| **C — Core + migrate P5c in same slice** | B + replace boolean wire arrows with catalog | **+200–350** | Yes immediately | **High** — behaviour regression on nets |

**Recommendation:** **Option B** for UA1c.3a. Extract wire arrow **geometry** into the catalog as `arrowFilled` (single source for path `d`), but **leave** `wireArrowheads.ts` and `WirePresentation` booleans **unchanged** until a dedicated **wire path-marker** slice (after graphic-path acceptance).

**`LinePaint` evolution:** Preflight **D8** already lists marker URLs on centreline paint. Either extend `LinePaint` with optional `markerStart`/`markerEnd` refs, or return a small `PathLinePresentation { paint, markers }` from a shared builder — avoid GraphicPath-only parallel types.

---

## 22. Effort deltas including shared core (Stage B baseline)

Estimates from §12, adjusted for **Option B**:

| Item | A (path-only) | **B (neutral core)** |
| --- | ---: | ---: |
| Core modules (catalog + defs + placement start/end) | folded into GP | **~120–160** |
| GraphicPath adapter + persist + bounds | ~180 | ~140 |
| UI (Stage B inspector) | ~70 | ~70 |
| Tests | ~120 | ~140 |
| **Later wire adapter** (not 3a) | rewrite ~150+ | **~80–120** incremental |

Marginal **+50–90** LOC in UA1c.3a buys **avoided duplicate** marker defs (stage vs export vs future wires) and a single tangent/bounds implementation.

---

## 23. Regression and acceptance (extended vision)

**UA1c.3a (unchanged):** graphic-path markers only; P5c selfchecks untouched.

**Future wire-marker slice:** parity tests against current P5c arrow pixels; bus-width golden tests after HDL resolver exists.

**Future semantic markers:** changing mock port type updates marker text without editing segment appearance fields.

---

## 24. Open decisions (shared infrastructure)

| ID | Question | Lean |
| --- | --- | --- |
| PM-7 | UA1c.3a marker module layout | **`core/pathMarkers/`** — catalog, placement, defs emit |
| PM-8 | Persist graphic markers on `GraphicPathStyle` vs path top-level | **Style** (§13 PM-1) |
| PM-9 | Where to store bus-width **placement** later | Presentation overlay or extend `Label`-like anchor **type** — **not** `Segment` bit width |
| PM-10 | Single source for wire arrow geometry | Catalog `arrowFilled` shared with graphic paths when P5c migrates |
| PM-11 | Explicit vs native for `normalizedLength` | **Explicit** `<g>` for mid-path; native for endpoints |

---

## 25. Summary (HDL-Maker + UA1c.3a)

**GraphicPaths** and **functional wires** should share **path presentation** infrastructure while **semantic models stay split**. UA1c.3a should implement **manual** endpoint markers via a **semantics-neutral core (§21 Option B)**, **Stage B** built-ins, and **Stage C** size modes; **native SVG** is an **endpoint backend only** (§4.1). **P5c** and **bus-width** remain **planned adapters** without wire migration in 3a.

---

## 26. Ergänzungsauftrag — explicit answers (repository-verified)

| Question | Answer |
| --- | --- |
| **What can be semantics-neutral?** | Shape **catalog** (geometry, anchor, bounds); **placement** math (`pointAndTangentAt`); **def/slot resolution**; **paint/bounds** padding; **SVG emit** with `idPrefix` (D7). Not neutral: P5c net analysis, future HDL width resolver. |
| **Reusable wire-arrowhead code?** | **Not** `buildNetArrowAnalyses` / `segmentArrowMarkers` as marker core — they are **electrical policy**. **Reusable:** endpoint tangent direction (last/first segment), export **marker def XML pattern** (`sheetSvgExport.ts` lines 226–239), `buildWireForSegment` as future **adapter host** (`WirePresentation` polyline + flags). |
| **Actual wire/segment/net/port models?** | `Segment`: geometry + `netId` + `arrowheads?` override. `Net`: `name`, optional opaque `signal`. `Port`: sheet position + `direction?` + `interfacePortId?`. `ComponentPort`: **name + id only**. `DiagramPresentation`: `arrowheadDefault`, `portMarkerVisibility`. |
| **HDL types / bus width in model?** | **No** parsed vector width in diagram-lab. VHDL lives in `ComponentImplementation.extra` (opaque). `Net.signal` copied in hierarchy but **unused** for bit width. Import metadata for `std_logic_vector` **not** wired to presentation. |
| **Bus-width semantic vs graphic level?** | **Semantic:** port/net/HDL typing (future) — single source for value `32` or `DATA_WIDTH`. **Graphic:** show/hide, **placement** (segment + `t` or label-like anchor), size/readability — **not** a second stored width on `Segment`. |
| **Wire integration without core rework?** | Add **wire adapter**: `segment` + optional policies → `ResolvedMarkerSlot[]`; call same catalog + native endpoint emitter; leave P5c booleans until migration slice. Category C adds **resolver → parametric slots** on explicit backend only. |

---

## 27. D2 — colour, opacity, export, multiple embeds

**Stage rule (binding):** Markers inherit **effective** stroke colour and opacity from the path’s resolved paint (including live opacity preview on stage).

**Mechanism (UA1c.3a):**

1. Polyline carries literal `stroke="${resolved}"` and optional `stroke-opacity`.
2. Marker definition content uses `fill="currentColor"` / `stroke="currentColor"` (open shapes).
3. SVG applies `currentColor` from the **painted element** to markers referenced via `url(#…)`.

**Export / embed (verified patterns in repo):**

- `exportSheetSvg` accepts **`idPrefix`** (default `dlEx`); stage embed uses `dlEx${createId('ex')}` — **collision-free** across multiple diagrams on one page when prefixes differ (D7).
- Graphic-path export emits **resolved** stroke attributes (not CSS classes) — same approach as today’s `emitGraphicPaths` (`sheetSvgExport.ts`).
- Wire export currently uses **fixed theme fill** on arrow defs (`PRESENTATION_THEME.arrowFill`), **not** `currentColor` — graphic-path markers should **not** copy that; they follow **D2** like path stroke.

**Opacity edge cases:** Values `< 1` on the polyline affect marker inheritance via `currentColor` + `stroke-opacity`; live preview must pass the **same** resolved paint into marker def selection or use defs keyed by effective opacity bucket (PM-5).

**Tests to add in UA1c.3a:** export SVG contains `marker-start`/`marker-end` with prefixed ids; marker `fill`/`stroke` uses `currentColor`; coloured path + 50 % opacity snapshot; two exports with different `idPrefix` — no id clash.

---

## 28. Wiederverwendung für Wires (summary table)

| Capability | GraphicPath UA1c.3a | Functional wire (later) |
| --- | --- | --- |
| Manual shape markers | **Yes** — persisted on style | Optional — only if product adds decorative overrides |
| P5c flow arrows | N/A | Keep policy; **migrate** to catalog slots later |
| Bus-width parametric | N/A | **Derived** text; explicit backend; placement record |
| Shared catalog | **Yes** | **Yes** |
| Shared placement at endpoints | **Yes** | **Yes** |
| Native SVG at endpoints | **Yes** | **Yes** (when adapter lands) |

---

## 29. Final status and open items

| Item | Status |
| --- | --- |
| UA1c.3.0 numeric controls | **ACCEPTED** (`c080e9c`) |
| PM-6 Stage B | **Delivered** (inspector + stage wiring) |
| PM-12 Stage C | **Delivered** (semantics-neutral `pathMarkers/*` core) |
| UA1c.3a manual M3a | **ACCEPTED** — 12/12 (2026-12-06) |
| UA1c.3a Fix1 (missing controls) | **Process** — stale dev + Gate 20 workflow; no product patch |
| UA1c.3a Fix2 (D2 paint) | **Delivered** — `markerPaint.ts`; Gate 21 |
| PM-4 line trimming | **Future** — architecture §30; not an acceptance defect |
| PM-13 marker opacity (D2) | **Closed** — Fix2 §31.4–31.6 |
| PM-1, PM-9, PM-10 | Still open — see §13, §24 (long-term wire/bus reuse) |

---

## 30. Marker anchors and line trimming (architecture supplement)

### 30.1 User observation (manual M3a)

For **open** markers (e.g. `circle`), the **visible stroke** often runs through the marker interior to the **geometric path vertex**. For many diagrams the **hollow interior** should stay free of centreline paint. This is a **presentation** issue, not a request to move `GraphicPath.points`.

### 30.2 Geometric endpoint vs visible line end

| Concept | Meaning | Persisted? |
| --- | --- | --- |
| **Geometric endpoint** | Last/first vertex in `GraphicPath.points` (+ placement) | **Yes** — canonical model |
| **Marker anchor** | Point in marker local space (`refX`/`refY`) aligned to that vertex by SVG | Catalog metadata |
| **Visible line end** | Where the **stroke** should stop for WYSIWYG | **Presentation only** (unless user later opts into geometry edit — out of scope) |

Native SVG `<marker>` placement uses the vertex as-is; it does **not** shorten the polyline stroke. **refX/refY** move the **marker symbol** relative to the vertex; they do **not** remove stroke pixels inside the symbol.

```mermaid
flowchart LR
  GEO[Canonical polyline vertices]
  TRIM[Optional presentation trim]
  STROKE[Visible stroke polyline]
  MKR[Marker defs at vertices]
  GEO --> TRIM
  TRIM --> STROKE
  GEO --> MKR
```

### 30.3 Current built-in anchors (repository: `pathMarkers/catalog.ts`)

All catalog entries today share **`refX = 6`, `refY = 3`** in a **`0 0 6 6`** viewBox (arrow-**tip** convention). Example **open circle**: geometry centre `(3, 3)`, radius `2.6`; anchor at `(6, 3)` is the **viewBox +X edge**, not the circle centre.

| Shape class | Anchor intent today | Line through interior? |
| --- | --- | --- |
| `arrowFilled` / `arrowOpen` | Tip at path end | Usually acceptable (filled tip hides join) |
| `circle` / `square` / `diamond` **open** | Tip-aligned ref | **Yes** — stroke crosses hollow interior |
| **Filled** variants | Tip-aligned ref | Often acceptable (fill covers join) |
| `bar` / `barDouble` | Tick on path | Stroke may cross bar; often desired |

**Conclusion:** Shared arrow-style **ref** is wrong for **hollow** shapes if the product goal is a clear interior. **Anchor policy should be shape-specific** in the catalog (e.g. open circle: ref on **outer tangential** point along path axis; filled circle: ref at centre or outer edge per art direction).

### 30.4 Option A — Adjust native SVG reference points only

| Aspect | Assessment |
| --- | --- |
| Effort | **Low** (~catalog constants, docs, bounds tweak) |
| Canonical geometry | Unchanged |
| Open hollow shapes | **Insufficient** — stroke still drawn to vertex through marker |
| Filled markers | **Often sufficient** with tip/center ref |
| Stage/export | Same attrs; no new pipeline |

**Use A** for: aligning **filled** arrows/circles; fine-tuning **where** the symbol sits on the vertex.

**Do not rely on A alone** for hollow markers.

### 30.5 Option B — Presentation-only stroke shortening (recommended lean)

| Aspect | Assessment |
| --- | --- |
| Idea | Compute `trimStart` / `trimEnd` per end from catalog + instance **size** + **sizeMode** + tangent; emit **shorter** point lists for **stroke** only (stage + `emitGraphicPaths`) |
| Canonical model | **Unchanged** — hit tests, vertex edit, export **geometry** bounds base unchanged (overflow padding still uses marker extent) |
| Declarative hook | Catalog field e.g. `lineTrim: { mode: 'none' \| 'toMarkerHull', insetDiagramUnits?: number }` or per-shape **trim radius factor** × resolved marker world radius |
| Effort | **Medium** — ~**80–120** product LOC shared helper + stage/export call sites; ~**40–80** tests (short segment, both size modes, export parity) |
| Risk | **Medium** — trim exceeds half segment; colinear degenerate ends; **dash pattern** endpoint shifts; start+end overlap on very short paths |

**Not** a general trimming engine in UA1c.3a supplement sense: a **single shared function** `trimPolylineEndsForMarkers(vertices, markers, paint)` used by both render paths.

### 30.6 Option C — Masking / placement for custom assets (later)

| Mechanism | Role |
| --- | --- |
| `clipPath` on marker content | Clips **marker** drawing, not host stroke |
| Split stroke into gap + segments | Heavy; complicates dash and export |
| Explicit transformed marker instances (Variant B/C §4) | Full control for user SVG assets |
| White/matte backing behind open shapes | **Rejected** — breaks transparency and D2 on non-white sheets |

Reserve **C** for **Stage D** assets and mid-path markers; not required for built-in open circles.

### 30.7 Open vs filled markers

| Type | Trim need | Anchor typical |
| --- | --- | --- |
| Open outline (`fill="none"`, `stroke="currentColor"`) | **High** | Outer hull along tangent |
| Filled (`fill="currentColor"`) | **Low–medium** | Tip or centre; optional small trim to avoid halo |
| Open arrow | **Low** | Tip ref |

Trim metadata should be **per catalog row**, not per instance.

### 30.8 Absolute vs stroke-relative size modes

| Mode | Marker world size | Trim distance |
| --- | --- | --- |
| `strokeRelative` | Scales with `strokeWidth` (`markerUnits="strokeWidth"`) | Trim should scale **with same effective radius** used for bounds (`bounds.ts`) |
| `absolute` | Diagram units (`userSpaceOnUse"`) | Trim in **world units** from resolved `markerWidth`/`markerHeight` |

Trim must use the **same resolved dimensions** as `resolvedMarkerDimensions` in `presentation.ts` to keep stage/export WYSIWYG.

### 30.9 Non-scaling stroke, zoom, dashed lines

| Topic | Behaviour today | Trim / opacity interaction |
| --- | --- | --- |
| **`vector-effect: non-scaling-stroke`** | On graphic path centreline (stage + export) | Screen stroke width constant; marker **`userSpaceOnUse`** grows with zoom; **`strokeWidth`** mode markers scale with width value — trim must use **world** radii, not CSS pixels |
| **Zoom** | Canvas scale | Markers and trim in **document space** — consistent with export |
| **Dashed stroke** | `stroke-dasharray` on full polyline | Shortening changes arc length → **dash phase** at ends may shift; markers at vertices still **solid** (SVG default) — visual mismatch possible at 50 % opacity + dash (see §31) |

### 30.10 Short paths and overlapping start/end markers

| Case | Policy (to decide at implementation) |
| --- | --- |
| Trim start + trim end > segment length | **Suppress trim**, **suppress marker**, or **minimum segment** guard |
| Both ends same vertex | Degenerate path — suppress markers (existing tangent logic) |
| Overlapping marker hulls | Allow overlap; trim each end independently; optional **max trim = 45% segment** cap |

`bounds.ts` already pads paint bounds; interaction hit corridor stays on **full** geometry.

### 30.11 Shared presentation (stage + export)

Any trim belongs in **one module** (e.g. `pathMarkers/trim.ts` or extension of `presentation.ts`) consumed by:

- `DiagramStage.vue` polyline `:points` for stroke (not for vertex handles)
- `sheetSvgExport.ts` `emitGraphicPaths`

Marker **defs** stay centralized in `buildGraphicPathMarkerPlan` (unchanged contract).

### 30.12 Functional wires (later, semantics unchanged)

| Topic | Note |
| --- | --- |
| P5c arrows today | **Filled** — trim less critical |
| Migration to shared catalog | Reuse **trim helper** when open wire decorations appear |
| Net semantics | Trim is **presentation** on `WirePresentation` polyline only — **no** `Segment.points` mutation |
| Bus-width / parametric | Explicit backend; separate from endpoint trim |

### 30.13 Effort / risk summary

| Approach | Effort | Risk | Model change |
| --- | ---: | --- | --- |
| **A** ref only | S | Low | No |
| **B** presentation trim | M | Med | No |
| **C** masks / custom | L–XL | Med–high | Optional later |

**Recommendation:** Implement **shape-specific anchors (A)** together with **presentation trim (B)** for catalog rows marked `openOutline`; **no** background fill workaround.

---

## 31. D2 opacity — investigation (possible M3a acceptance finding)

### 31.1 Reported symptom

**Dashed** open polyline at **50 % line opacity**: markers in a user screenshot appear **noticeably darker** than the centreline.

### 31.2 Intended rule (binding, §27)

Markers inherit **effective** stroke **colour** and **opacity** from resolved path paint (`linePaintFromGraphicPath` / live preview).

### 31.3 Repository implementation (audit)

| Location | What it does |
| --- | --- |
| `graphicPathPaint.ts` | Sets `strokeOpacity` on path (e.g. `0.5`) |
| `linePaintPresentation` | Emits `stroke-opacity` on polyline when `< 1` |
| `pathMarkers/presentation.ts` | Marker def content: `fill="currentColor"` / `stroke="currentColor"` only — **no** `fill-opacity` / `stroke-opacity` on marker subtree |
| `defKey(…)` | Includes `stroke` and `strokeOpacity` in dedup key — **does not** bake alpha into def XML |
| Stage | `:stroke-opacity` on polyline; marker via `url(#…)` |
| `ua1c3aPathMarkerSelfcheck` | Asserts export `stroke-opacity="0.5"` on **path** only — **no** marker opacity assertion |

### 31.4 Confirmed root cause (UA1c.3a Fix2, 2026-12-06)

| Finding | Evidence |
| --- | --- |
| **H1 confirmed** | Marker catalog templates used `fill="currentColor"` / `stroke="currentColor"`. In SVG, **`currentColor` resolves from the CSS `color` property**, not from the referencing polyline’s **`stroke`**. The stage sheet theme therefore painted markers **default text colour** (dark blue), independent of path `stroke="#ff8800"`. |
| **Opacity** | Polyline carried `stroke-opacity`; marker subtree had **no** matching `fill-opacity` / `stroke-opacity`. Marker paints rendered at **effective 100 %** while the line was faded → **M3a-5 FAIL**. |
| **Dedup** | `defKey` already included `stroke` + `strokeOpacity`; sharing defs across paths was **not** the colour bug. |

**Fix2:** `paintMarkerCatalogContent()` in `pathMarkers/markerPaint.ts` — at def emission time, substitute explicit `stroke`/`fill` hex + optional opacity attributes (no `rgba` × opacity double apply). Stage and export both use `buildGraphicPathMarkerPlan` → **parity**. Live preview: `effectiveGraphicPathLinePaint` already feeds the plan → markers track opacity gesture without `DiagramStage` changes.

### 31.5 Verification checklist (manual / future gate)

1. Horizontal line, `circleFilled` both ends, opacity **50 %** — compare mid-line vs marker RGBA.  
2. Same with **solid** stroke — should match within tolerance.  
3. Repeat **dashed** vs **solid** at 50 %.  
4. Export SVG → rasterize or open in browser → same comparison.  
5. Optional: assert marker subtree inherits opacity or carries explicit `fill-opacity` / `stroke-opacity` in export DOM.

### 31.6 Fix2 implementation (UA1c.3a ACCEPTED)

Explicit paint substitution per dedup bucket (see §31.4). Gate **21** (`d5d0-ua1c3a-path-marker-d2-regression.ts`) asserts marker DOM attributes vs path colour/opacity, live preview, Esc, undo, export. Manual **M3a-5** and Fix2 matrix **7/7 PASS**.

**Trim (§30)** remains separate — not part of Fix2.

### 31.7 UA1c.3a Fix1 — inspector visibility (process)

| Item | Detail |
| --- | --- |
| Symptom | Path marker section missing in Appearance inspector on stale Vite dev session. |
| Cause | Panel SFC not in pre-3a commits; hot reload does not replace missing components. |
| Resolution | Gate **20** draw→select workflow; restart dev before manual M3a. **No** catalog/stage code change. |

---

## 32. Open decisions (supplement)

| ID | Question | Lean |
| --- | --- | --- |
| PM-4 | Line trimming delivery | **B** + shape-specific **A** anchors; catalog `openOutline` / trim metadata |
| PM-13 | D2 marker opacity parity | **Closed (Fix2)** — explicit def paint §31.4 |
| PM-14 | Trim vs dashed patterns | Document dash phase shift or freeze trim for dashed until patterned markers exist |

---

*Planning + supplement docs — UA1c.3a product checkpoint separate. P5c migration and HDL bus markers require additional freigaben. No commit of this doc without user approval.*