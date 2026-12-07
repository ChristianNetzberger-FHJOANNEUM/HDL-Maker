# Diagram Lab — Appearance attribute sets, style resources, and presentation states (architecture vision)

**Status:** Vision / planning only (Dec 2026). **Documentation only** — not an implementation authorization, not a milestone acceptance criterion, **no** change to the stability roadmap.

**Purpose:** Describe how future **Format Painter**, **Appearance Slots**, **linked style resources**, and **presentation states** could build on today’s **shared appearance editing infrastructure** (UA1c.3b) without implying that a universal property engine already exists or should be built prematurely.

**Related:**

| Topic | Document |
| --- | --- |
| Strategic layers, Architecture First | [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) |
| Parametric properties vs presentation extensions | [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md) |
| Parametric visibility, detail levels | [diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md) |
| Programmable batch / Command API | [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md) |
| UA1c multi-appearance (Variant B) | [diagram-lab-ua1c.3b-architecture-preflight.md](diagram-lab-ua1c.3b-architecture-preflight.md) |
| Block appearance migration (ACCEPTED) | [diagram-lab-ua1c.3b.5-acceptance.md](diagram-lab-ua1c.3b.5-acceptance.md) |
| Multi-block appearance (next slice) | [diagram-lab-ua1c.3b.6-architecture-preflight.md](diagram-lab-ua1c.3b.6-architecture-preflight.md) |
| Universal selection roadmap | [diagram-lab-ua1e-universal-selection-architecture-review.md](diagram-lab-ua1e-universal-selection-architecture-review.md) |
| Drawing presets (UA1c.4) | Separate preflight when scheduled |
| Multi-object property editing | [diagram-lab-multi-object-property-editing.md](diagram-lab-multi-object-property-editing.md) |
| Stability and extensibility roadmap | [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md) |
| Object / asset / presentation separation | [diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) §A5 |

---

## 0.1 Copy, reference, and runtime semantics (long-term)

| Mode | Meaning | Undo / document | Example (future) |
| --- | --- | --- | --- |
| **Copy (transfer)** | Snapshot of effective appearance values applied as **absolute** instance patches | Normal history; persists in `style` | Format Painter, batch inspector |
| **Reference (link)** | Instance holds pointer to shared style resource; edits may flow from resource | Schema + resolver TBD | Linked lab theme swatch |
| **Runtime (presentation)** | Controller assigns values for display/simulation without claiming to be authoritative document truth | Must not fork undo stack | Lesson step highlight, sim phase |

UA1c.3b batch operations implement **copy** semantics only. References and runtime assignment stay in presentation/controller layers (see parametric vision §0).

---

## 0. What exists today (repository-grounded, Dec 2026)

After UA1c.3b.5, appearance editing is **category-specific** but **structurally aligned**:

| Layer | Blocks | Graphic paths | Freehand strokes |
| --- | --- | --- | --- |
| Persistent style | `Block.style` (`BlockStyle`) | `GraphicPath.style` | `Stroke` colour/size/opacity fields |
| Core view + batch apply | `blockAppearance.ts` | `graphicPath*Appearance.ts` | `freehandStrokeAppearance.ts` |
| Selection adapter | `blockSelectionAppearance.ts` | `graphicPathSelectionAppearance.ts` | `strokeSelectionAppearance.ts` |
| Panel | `BlockAppearancePanel.vue` | `GraphicPathAppearancePanel.vue` | `StrokeAppearancePanel.vue` |
| Mixed scalar UI | `appearanceScalar.ts` (`uniform` / `mixed`) | Same | Same |
| Gesture lifecycle | `appearanceGestureHost` + continuous/discrete helpers | Same | Same |
| Live opacity (D6) | `block-fill` / `block-stroke` targets | `path-fill` / `path-stroke` | `stroke` |
| History | One sheet-local gesture / one `transact` per completed op | Same | Same |

**What we do *not* have (and must not pretend to have):**

- No **property registry** or typed property IDs shared across object kinds.
- No **universal `AppearanceRecord`** or cross-type style schema.
- No **property bindings**, **animation runtime**, or **presentation state machine** in the editor.
- No **Appearance Attribute Sets** in the document model (only per-instance `style` patches today).
- No **Format Painter** or slot UI — only direct inspector edits and core `apply*` loops.

**Implication for this vision:** Future “appearance transfer” should **reuse** `applyBlockFillColour(doc, blockIds, …)`-style functions and **one** `transact` spine, not a parallel paint engine. Generalisation to “any property on any object” remains **UA1e / Command API** work, not a 3b.6 prerequisite.

---

## 1. Concepts (target vocabulary)

| Concept | Meaning | Persisted today? |
| --- | --- | --- |
| **Instance appearance** | P3 overrides on a block/path/stroke | Yes (`BlockStyle`, etc.) |
| **Appearance attribute set** | Named bundle of appearance fields (subset of P3) storable outside instances | **No** — vision |
| **Style resource** | Shared, referencable definition (e.g. “Lab primary fill”) | **No** — vision; may relate to symbol/library later |
| **Quick appearance slot** | User-defined clipboard of last-used or pinned attribute set | **No** — vision UI |
| **Format Painter** | Pick appearance subset from source → apply to targets | **No** — vision gesture |
| **Presentation state** | Time- or mode-dependent assignment to appearance (lesson step, simulation phase) | **No** — see presentation-state visions / ADR |

Keep **appearance attribute sets** (data) separate from **presentation states** (when values apply). Animation and simulation belong in the presentation layer, not in the inspector mutation path.

---

## 2. Format Painter (long-term)

**Target behaviour:** User selects a **source** object (or current selection), chooses a **subset** of appearance fields (fill only, stroke bundle, etc.), then applies to **targets** in one transaction per paint action.

**Reuse path (no new engine):**

1. Read effective values via existing view builders (`buildBlockAppearanceView`, path/stroke equivalents).
2. Map chosen fields to existing `apply*` batch functions with explicit target id lists.
3. Single `appearanceGestureHost.transact` or `EditSession.execute` — same undo semantics as inspector batch.

**Blockers today:** Multi-block homogeneous inspector (UA1c.3b.6), universal mixed-type selection (UA1e.1), and explicit **field mask** UX. None require a property engine in 3b.6.

---

## 3. Appearance slots and drawing presets

**Quick slots** (user pins): In-memory or project-local JSON snippets referencing the same field subsets as Format Painter — not a second undo stack.

**Drawing presets (UA1c.4):** Orthogonal milestone; may share **swatch/preset UI** with `AppearanceFillSection` but presets apply at **creation** time, not only retroactive inspector edits.

**Linked style resources:** Future library/symbol concern; instance `Block.style` remains overrides. Avoid duplicating `closedBodyPaintFromStyle` / path paint normalisers.

---

## 4. Presentation states and style resources

Presentation states (lesson modes, highlighted nets, etc.) should **assign** into parametric/appearance properties via a **controller** layer (see [parametric graphics vision](diagram-lab-parametric-graphics-and-presentation-vision.md) §0), not mutate inspector gesture state directly.

Style resources would be **read** by render/export and **resolved** into effective paint at presentation time; editor commits remain instance patches unless we explicitly add reference fields later (schema change — **not** authorized by this vision doc).

---

## 5. Command API and headless reuse

[Programmable drawing vision](diagram-lab-programmable-drawing-and-command-api-vision.md) classifies batch appearance as **Class A/B**: core `apply*` + `transact` already headless-capable once target ids are supplied.

Recommended future shape:

```text
transact('Apply appearance', (draft) => {
  applyBlockFillColour(draft, targetBlockIds, '#cfe8ff')
  applyBlockStrokeWidth(draft, targetBlockIds, 2)
})
```

Attribute sets become **serialisable command payloads** (field mask + values), not Vue inspector events.

---

## 6. Compatibility with UA1c.3b.6 and UA1e.1

| Milestone | Enables for this vision |
| --- | --- |
| **UA1c.3b.6** | Multi-block absolute batch + mixed UI — Format Painter targets multiple blocks of one kind |
| **Appearance stability review** | Inventory of shared abstractions vs legacy (post-3b.6) |
| **UA1e.1** | Cross-type selection — Format Painter across kinds needs capability matrix |
| **UA1c.4** | Creation-time presets — shared preset data, not duplicate engines |

**3b.6 must not** introduce generic property IDs or slot persistence — only extend existing block adapters.

---

## 7. Explicit non-goals (this vision)

- Implement attribute sets, Format Painter, slots, or presentation states.
- Unify `BlockStyle` and `GraphicPathStyle` schemas.
- Add property registry, bindings, or animation runtime.
- Change persistent style schema for forward-compatibility alone.
- Replace `setBlockStyle` / `refreshAll` policy (geometry refresh remains in edit layer).

---

## 8. Open architecture questions (for future prefight)

1. **Field masks:** How does the user choose “fill + stroke only” vs full appearance?
2. **Symbol defaults vs instance overrides:** What does Format Painter copy from symbol-backed blocks?
3. **Mixed targets:** Apply absolute values when targets differ — same D9 semantics as 3b.1–3b.6.
4. **Presentation vs document:** Which attributes may be driven by presentation state without writing P3?

These are **input** to UA1c.4 / UA1e planning, not blockers for UA1c.3b.6.