# UA1a-Fix2 (F2-07) — Freehand and graphical primitives roadmap

**Status:** Requirements for **UA1b–UA1e** — **not implemented** in UA1a-Fix2.

**Related:** [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md), [diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md) §2, [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md) (long-term T1–T5 transforms, masks, effects), [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md) (path reuse, motion, keyframes).

---

## Current state (UA1a complete)

| Capability | State |
| --- | --- |
| Ink **persisted** (`Stroke[]`) | Yes |
| Ink **rendered** (editor `.ink`, D5e export paths) | Yes |
| Ink **authored** (freehand tool) | Yes — create while gesture active |
| Ink **selected / edited** (move, scale, delete, style, undo) | **No** — deferred |
| Decorative **blocks** (image, textbox) | UA1a |
| Graphical polylines/polygons **without** symbol embed | No |

---

## UA1b — Ink as first-class selection (proposed)

- Selection model includes strokes (or explicit ink-edit mode).
- Hit-testing and z-order consistent with blocks/decorative layers.
- Delete, undo/redo via **project transactions**.
- No schema break: continue `Stroke` records.

## UA1c — Ink transform and properties (proposed)

- Move and scale selected strokes (bbox or control handles).
- Optional stroke colour/width UI reusing presentation theme hooks.
- Export parity: D5e paths already emit ink; verify after transform.

## UA1d — Graphical polylines and open paths (proposed)

- Non-net decorative polylines (distinct from `Segment` + `netId`).
- ADR: remain separate from electrical `Segment` model.
- Authoring UI parallel to ink but vertex-edit semantics.

## UA1e — Closed polygons and primitive authoring (proposed)

- Decorative closed polygons on sheet (or catalog-free instance shapes).
- Clipboard/export alignment with D5e subset policy.

---

## Object capability matrix (incremental targets)

Legend: **Y** done in product path; **P** partial; **N** planned; **—** n/a.

| Category | UA1a | UA1b–e target |
| --- | --- | --- |
| Main sheet OS image paste/import | **Y** | Y |
| Main sheet fragment + OS clipboard ownership | **Y** | Y |
| Decorative image block | **Y** | Y |
| Plain textbox block | **Y** | Y |
| Textbox `BlockStyle` editor + export | **Y** (Fix2) | Y |
| Freehand ink create | **Y** | Y |
| Freehand ink edit (select/transform) | **N** | **Y** (UA1b/c) |
| Graphical polyline (non-net) | **N** | **Y** (UA1d) |
| Decorative closed polygon on sheet | **N** | **Y** (UA1e) |
| Editor toolbar Export SVG | **Y** (D5e.2) | Y |

---

## Non-goals (Fix2 and UA1a)

- No mutation of user projects (e.g. `prj_test4.json`) as a “repair”.
- No stroke-to-block conversion in Fix2.
- No new persistence fields until UA1b planning sign-off.