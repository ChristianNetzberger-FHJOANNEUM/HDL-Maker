# Diagram Lab — Wire Appearance Architecture Investigation

**Status:** Architecture investigation (2026-12-07). **Not** an implementation authorization.

**Trigger:** Manual UA1c.3b.6 review observed that **functional wires** in the inspector offer **no** editable stroke colour, width, or opacity — only net naming, labels, and segment arrowhead overrides.

---

## 1. Repository finding — manual observation confirmed

### 1.1 Wire inspector today (`DiagramStage.vue`)

When `selectedNet && !activePort && !oneBlock`:

| UI | Purpose | Appearance? |
| --- | --- | --- |
| Net name | Logical net identity | No |
| Segment arrowheads override | `Segment.arrowheads` | Presentation override, not colour |
| Wire labels (name/note) | `Label` on segment anchors | Text, not wire stroke |
| Arrowhead reset | Clear override | — |

**No** colour pickers, opacity sliders, or stroke width for wires.

### 1.2 Persistent model (`document.ts`)

`Segment` fields: `id`, `netId`, `points`, `start`, `end`, `routed`, optional `arrowheads`.

**There is no `Segment.style` or per-wire colour in the document schema.**

`Net` carries logical identity (name, etc.) — not presentation stroke.

### 1.3 Rendering and export

- Stage: `buildAllWires` / wire presentation uses **theme-derived** stroke (`wireArrowheads`, SVG classes).
- Export: `sheetSvgExport.ts` emits polylines with `PRESENTATION_THEME.wireStroke` and `wireStrokeWidth` (fixed theme constants).

**Instance-level wire appearance is not persisted or edited.**

### 1.4 Contrast with other object kinds

| Kind | Style storage | Inspector |
| --- | --- | --- |
| Block | `Block.style` (P3) | `BlockAppearancePanel` |
| Graphic path | `GraphicPath.style` | `GraphicPathAppearancePanel` |
| Freehand stroke | `Stroke.color/size/opacity` | `StrokeAppearancePanel` |
| **Wire segment** | **Theme only** | **Logical / arrowheads only** |

---

## 2. Why block appearance does not edit wires

Editing **block** appearance (UA1c.3b.5/3b.6) may call `refreshAll` for some patches, which **recomputes** segment geometry and can **normalize** polylines — but does **not** expose wire stroke attributes.

M3b6-6 (automated substitute) verifies **stability** of existing wires when **blocks** change — not wire appearance authoring.

---

## 3. Roadmap alignment (existing docs)

| Reference | Statement |
| --- | --- |
| [UA1c architecture preflight](diagram-lab-ua1c-architecture-preflight.md) | Graphic-path markers **persistent**; wire arrowheads **derived** today |
| [Path marker architecture](diagram-lab-path-marker-architecture.md) | Wire-marker migration, bus width — **future** |
| [UA1c.3b preflight](diagram-lab-ua1c.3b-architecture-preflight.md) | Wire-marker migration **out of scope** for 3b |
| [Parametric / presentation vision](diagram-lab-parametric-graphics-and-presentation-vision.md) | Appearance vs presentation layers separate |

**UA1c chapter** delivered **closed-body** and **path/stroke** appearance infrastructure. **Electrical wire stroke** was never in UA1c.3b scope.

---

## 4. Architectural options (investigation only)

| Option | Sketch | Pros | Cons |
| --- | --- | --- | --- |
| **W1 — Per-segment style** | `Segment.style?: WireStyle` patch | Matches blocks/paths pattern | Many segments per net; consistency rules |
| **W2 — Per-net style** | `Net.wireStyle?` inherited by segments | One edit per logical net | Multi-segment nets share one stroke |
| **W3 — Presentation theme override** | Sheet-level wire theme only | Small schema | Not per-net/per-segment |
| **W4 — Reuse path marker stack** | Unified endpoint markers + stroke along path | Reuse UA1c.3a paint | Large migration; signal semantics |

**Recommended preflight direction (when authorized):** Start with **W2 (net-level)** or **W1 (segment-level)** using the **same** `appearanceGestureHost` + shared opacity/colour controls — explicit decision in a dedicated **wire appearance preflight**, not UA1e.

**Reuse from UA1c:**

- Shared controls and gesture lifecycle (**A** in stability review).
- Batch apply `setNetWireStyle(doc, netIds, patch)` or `setSegmentStyle` with deferred refresh (learn from 3b.6).
- **Do not** conflate with block `refreshAll` side effects — wire-only patches should avoid full geometry rebuild where possible.

---

## 5. Explicit non-goals (this investigation)

- No implementation in current slice.
- No change to arrowhead **signal-direction** semantics (A2-P5c).
- No universal selection prerequisite — but wire appearance likely needs **homogeneous wire or net selection** policy similar to 3b.6.

---

## 6. Summary for stakeholders

The user's observation is **correct by design of the current product**: functional wires are **logical connectivity** with **themed** presentation, not UA1c-style instance appearance. UA1c.3b.6 **batch block appearance** is orthogonal; wire route **stability** is tested, wire **styling** is a **future** milestone requiring schema and preflight (W1–W4 above).