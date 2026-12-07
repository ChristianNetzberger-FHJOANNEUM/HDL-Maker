# Diagram Lab — Wire Appearance Architecture Investigation

**Status:** Architecture investigation (2026-12-07). **Not** an implementation authorization. **No** schema change, **no** product code in this slice.

**Trigger:** Manual UA1c.3b.6 — functional wires expose **no** editable stroke colour, width, opacity, or pattern in the inspector (only net identity, labels, segment arrowhead override).

**Related:** [UA1c appearance stability review](diagram-lab-ua1c-appearance-stability-review.md), [UA1e universal selection review](diagram-lab-ua1e-universal-selection-architecture-review.md), [path marker architecture](diagram-lab-path-marker-architecture.md), [parametric / presentation vision](diagram-lab-parametric-graphics-and-presentation-vision.md).

---

## C1 — IST model (repository-backed)

### Types and persistence

| Layer | Type | Appearance-relevant fields | Persistent? |
| --- | --- | --- | --- |
| Logical | `Net` | `id`, `name`, optional `signal` | **Yes** — identity only |
| Geometry | `Segment` | `points`, `start`, `end`, `netId`, `routed` | **Yes** |
| Presentation override | `Segment.arrowheads?` | inherit / none / automatic / start / end / both | **Yes** — direction markers, not stroke paint |
| Annotation | `Label` on segment anchor | `text`, `role`, `displayText`, `visible`, format | **Yes** — text, not wire stroke |
| Junction | `Junction` | position + `netId` | **Yes** — no style |

**No** `Segment.style`, `Net.wireStyle`, or per-net colour in `document.ts`.

### IST attribute matrix

Legend: **M** = in canonical model, **P** = persistent, **I** = inspector editable, **S** = stage, **X** = SVG export.

| Attribute | M | Scope | P | I | S | X | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stroke colour | — | global theme | — | — | CSS `.wire` | `PRESENTATION_THEME.wireStroke` | Not instance |
| Stroke width | — | global theme | — | — | CSS | theme constant | Selected wire uses `.wire.selected` (wider blue) — **interaction chrome**, not persisted |
| Stroke pattern | — | — | — | — | solid only | solid only | No dash API on segments |
| Stroke opacity | — | — | — | — | implicit 1 | implicit 1 | — |
| Start/end markers | partial | segment | arrowheads enum | **yes** | derived markers | export markers | Signal-direction semantics (A2-P5c) |
| Marker fill colour | — | theme | — | — | `.wire-arrow-fill` | theme | Tied to theme, not segment |
| Net name | yes | net | yes | **yes** | labels | labels | Logical rename ≠ appearance |
| Wire labels | yes | label | yes | **yes** | yes | yes | Text objects on wire |
| Visibility | yes | label `visible` | yes | partial | yes | yes | Per label, not wire polyline |
| Bus width / annotation | — | — | — | — | — | — | Future (path-marker docs) |
| Junction paint | — | theme | — | — | CSS | theme | — |
| Port marker visibility | diagram | diagram setting | yes | diagram inspector | yes | yes | Not wire stroke |

**Conclusion:** Colour, width, pattern, and opacity for **functional wire polylines** are **global presentation** (CSS + `PRESENTATION_THEME`), not canonical instance attributes. Manual observation is **correct**.

### Stage vs export

- **Stage:** `buildAllWires` → `<polyline class="wire">` with theme from `style.css` (`#243140`, width 1.4; selected override `#1d6fd6`).
- **Export:** `sheetSvgExport.ts` inlines `stroke` / `stroke-width` from `PRESENTATION_THEME` — no read of segment-level style.
- **Parity:** Both use the same theme constants; neither reads per-segment paint today.

### Wire inspector (`DiagramStage.vue`)

Shown when `selectedNet && !activePort && !oneBlock`:

- Net **name**, segment **arrowheads** override, **label** editing, collision hints.
- **No** appearance controls (contrast: `BlockAppearancePanel`, `GraphicPathAppearancePanel`, `StrokeAppearancePanel`).

### Selection and lock

- **Net/segment selection:** `selectedSegment`, `selectedNet` — orthogonal to block/path/stroke sets (`selected`, `selectedGraphicPathIds`, `selectedStrokeIds`).
- **Lock:** Block/graphic path/stroke locks affect **those** kinds; wire editing is connectivity + labels, not appearance lock policy.
- **Clipboard:** `clipboardFragment` captures blocks/paths/strokes/wires per existing fragment rules — **no** wire stroke to copy.

### HDL designer import

Wire geometry and nets deserialize into `Segment` / `Net`; no imported per-wire stroke fields in schema — import cannot restore wire appearance that does not exist in the model.

---

## C2 — Semantic ownership (future, no schema decision)

Functional connectivity is **net-centric**; drawing is **segment-polylines** (several segments per net, junctions, fan-out).

| Candidate owner | Style identity survives… | Inheritance | Risk |
| --- | --- | --- | --- |
| **Net** | Net merge, rename (if keyed by net id) | All segments of net | Fan-out segments stay visually unified; segment split keeps net style |
| **Segment** | Segment split (if style copied), join (merge policy needed) | None to siblings | Per-branch colours; harder net-level consistency |
| **Diagram / sheet theme** | All edits | Global | No per-signal differentiation |
| **Transient presentation override** | Session / view only | N/A | Simulation highlight, didactic states — **not** in UA1c persistence model |

**Geometry events to plan for:** segment split/join, router `refreshAll`, net merge, copy/paste fragment, stub insertion, junction moves — any persistent style must define whether **id** or **netId** is the stable key.

**Arrowheads today:** segment-local override — precedent for **local** presentation on segments without changing `Net` identity.

---

## C3 — Reuse of UA1c infrastructure

| Module | Reuse for wire appearance | Constraint |
| --- | --- | --- |
| Shared appearance controls (colour, opacity, width, pattern) | **High (A)** | Wire inspector shell only |
| `appearanceGestureHost` + numeric lifecycle | **High (A)** | Wire-only patches should **not** call block `refreshAll` |
| `appearanceScalar` / mixed display | **High (A)** | Multi-segment or multi-net selection policy (homogeneous set) |
| `*AppearancePanel` pattern | **Medium** | New `WireAppearancePanel` or net-scoped panel |
| `graphicPathLineAppearance` / path markers | **Low–medium** | Paths ≠ wires; marker **paint** may share utilities; **not** convert wires to paths |
| Path marker catalog | **Partial** | Endpoint graphics; bus width = future |
| `setBlockStylesBatch` / deferred refresh pattern | **Pattern (A)** | e.g. `setNetPresentationStyle(doc, netIds, patch)` with explicit refresh policy |
| Appearance attribute sets (vision doc) | **Future** | Format painter — after instance wire styles exist |

**Explicit non-goals:** functional wires as graphic paths; net/VHDL semantics change.

---

## C4 — Future use cases (architecture only)

| Use case | Persistent appearance | Transient presentation |
| --- | --- | --- |
| Per-wire / per-net colour, width, pattern, opacity | **Yes** (schema TBD) | — |
| Bus width annotation | Likely **label** or dedicated bus glyph | — |
| HDL 0/1/U/Z states | — | Theme / overlay |
| Dynamic signal path highlight | — | Session / simulation layer |
| Didactic presentation states | Optional saved presets | View state |
| Format painter / appearance sets | After UA1c.4-style presets | — |
| D5e / DLP1 export | Must read same resolver as stage | Export parity required |

Separate **persistent instance style** from **runtime presentation overrides** (vision docs already distinguish layers).

---

## C5 — Roadmap variants

| Variant | Summary | Selection deps | Reuse | HDL risk | Parallel-structure risk | D5e impact |
| --- | --- | --- | --- | --- | --- | --- |
| **A — Wire before UA1e.1** | Schema + inspector on current domains | **High** — duplicate multi-net policy | Medium | Medium if refresh conflated with routing | **High** — fourth domain lingers | Export resolver must be extended early |
| **B — Wire after UA1e.1** | Typed multi-select first | **Lower** — US-06 capability intersection | **High** | Lower | **Lower** | Export follows unified adapter |
| **C — Own slice after UA1d / groups** | Text + groups first | Medium | High after UA1e | Low if scoped | Medium | Planned export pass |

**Recommendation (investigation only, no roadmap change):** **Variant B or C** — implement instance wire/net styles **after** UA1e.1 consolidates selection and inspector routing (US-01–US-07). Short-term **optional** investigation preflight (W1 vs W2) can run in parallel with UA1e planning; **not** before 3b.6 close.

**Schema preflight candidates (when authorized):** **W2 net-level stroke** for homogeneous nets; **W1 segment-level** if per-branch styling is a hard requirement — decide in dedicated wire-appearance preflight.

---

## M3b6-6 clarification

UA1c.3b.6 **batch block appearance** tests **wire route stability** when **blocks** change (Gate 27/28). It does **not** implement wire appearance authoring. Gate 28 core asserts topology, endpoints, polyline stability for opacity/width/pattern-only block batches and documents permitted polyline normalization on refresh-pflichtige fill batches.

---

## 10 — Layered wire paint architecture (accepted perspective)

**Status:** Combinable layers for **future** wire-appearance preflight — **not** a committed persistent schema. Roadmap: implement **after UA1e.1** (variant **B** accepted).

| Layer | Role | Persistent? | Precedence (conceptual) |
| --- | --- | --- | --- |
| **L0 — Presentation theme** | `PRESENTATION_THEME` / CSS `.wire` defaults | Sheet/diagram prefs | Lowest |
| **L1 — Net appearance** | Shared stroke for all segments of a logical net | Optional future `Net` or net-style resource | Overrides L0 |
| **L2 — Local overrides** | Per-segment or per-branch stroke (fan-out branches) | Optional future `Segment` patch | Overrides L1 for that geometry |
| **L3 — Transient presentation** | Simulation highlight, lesson step, 0/1/U/Z display | **Not** document undo | Overrides L0–L2 at render time only |

**Effective Wire Paint Resolver (target):**  
`resolveWirePaint(segmentId, context) → { stroke, width, pattern, opacity, markers }` used by **stage, export, and viewer** — same pattern as `closedBodyPaintFromStyle` for blocks.

**Stability questions for preflight (no W1/W2 decision here):**

| Event | Style identity |
| --- | --- |
| Segment split | Inherit L1; decide L2 copy vs inherit parent segment |
| Segment join | Merge policy for conflicting L2 |
| Net merge / split | L1 migration by `netId` |
| `refreshAll` / routing | Geometry changes; style keys (`segmentId` vs `netId`) must stay defined |
| Copy/paste fragment | Carry L2; remap ids; preserve L1 by net mapping |
| Bus annotation | Likely label or marker catalog extension — [path marker architecture](diagram-lab-path-marker-architecture.md) |

**Reuse:** Path **marker catalog** paint for endpoints; **appearance attribute sets** for net-level bundles; **presentation states** for L3 only ([appearance attribute sets vision](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md)).

**UA1e.1:** Universal selection may include **net** or **segment** refs for **functional** ops separately from graphic `ObjectRef` ([UA1e.1 preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) §D7).

---

## Summary

Functional wires are **logical HDL connectivity** with **themed** polylines. UA1c delivered appearance for **blocks, graphic paths, and freehand strokes**; **electrical wire stroke** remains a **future slice** after **UA1e.1**, using the layered model above in a dedicated wire-appearance preflight.