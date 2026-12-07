# Diagram Lab — UA1e.1 Universal Selection Architecture Preflight

**Status:** Architecture preflight (2026-12-07). **Not** an implementation authorization. **No** UA1e.1 product code in this deliverable.

**Supersedes / extends:** [UA1e universal selection architecture review](diagram-lab-ua1e-universal-selection-architecture-review.md) (US-01–US-12 remain binding targets).

**Prerequisites (closed):** UA1c.3b.6 **ACCEPTED**; [appearance stability review](diagram-lab-ua1c-appearance-stability-review.md) closed; wire appearance deferred until after UA1e.1 ([wire investigation](diagram-lab-wire-appearance-architecture-investigation.md)).

**Roadmap (unchanged):** **UA1e.1** universal selection → **UA1d** text ([accepted text vision](diagram-lab-professional-text-authoring-and-scientific-text-objects-vision.md)) → **UA1e.2** object groups.

---

## Phase E — Executive summary

| # | Item |
| ---: | --- |
| 1 | **Appearance stability** closed with Gate **27** extensions (fill-opacity Esc, opacity redo, SVG 0%/100% export selfcheck); Gates **1–28** fresh PASS (see §Regression). |
| 2 | Stability checkpoint: **`464b6f9`** — `test(diagram-lab): close UA1c appearance stability coverage` (parent **`2310447`**). |
| 3 | **Wire appearance:** roadmap variant **B** accepted — instance styles **after** UA1e.1; layered paint model documented in wire investigation §10. |
| 4 | **Professional text vision** accepted (`2310447`); T4 + shared editor host confirmed. |
| 5 | **Selection IST** — full inventory §D1 (this document). |
| 6 | **SOLL:** typed `ObjectRef[]` selection set + capability adapters; remove tri-domain sync §D2. |
| 7 | **Variants:** recommended **B** (canonical selection + transitional adapters, then delete owners) §D9. |
| 8 | **Open decisions:** wire selection semantics, mixed-type move closure, appearance intersection rules §Open. |
| 9 | **Slices:** e1.1a–e1.1f proposed §D10. |
| 10 | **Effort:** Stage ~+400–800 LOC net after adapter removal; product core ~+150–300; high regression surface. |
| 11 | **Gates:** extend Gate **25** + new Gate **29** (proposal §D10). |
| 12 | **Git:** ahead of origin; no push. |

---

## D1 — IST inventory (product `25b1c4e` / Stage)

### D1.1 Selection owners (parallel)

| Owner | State | Cleared when | Domain flag |
| --- | --- | --- | --- |
| Blocks | `selected: Ref<Set<string>>` | Path/stroke select, many wire ops | `selectionDomain` → `'blocks'` default |
| Graphic paths | `selectedGraphicPathIds` | Block/stroke select | `'graphicPaths'` |
| Freehand strokes | `selectedStrokeIds` | Block/path select | `'strokes'` |
| Wire segment | `selectedSegment: string \| null` | Block/path/stroke select | (none) |
| Net (derived) | `selectedNet` computed from segment | — | functional sub-selection |
| Port | `selectedPort` | Segment/block select | sub-object |
| Graphic vertex | `selectedGraphicVertexIndex` | Path deselect | path edit sub-mode |

**API clusters:** `selectBlocks*`, `selectGraphicPaths*`, `selectStrokes*`, `selectSegment`, `selectPort` — each clears competing owners (see `DiagramStage.vue` ~540–680, ~6200–6320).

### D1.2 Selection computeds (appearance gating)

| Computed | Rule |
| --- | --- |
| `appearanceBlockSelection` | `selected.size ≥ 1`, no path/stroke ids |
| `appearanceGraphicPathLine` / fill / markers | path ids only, homogeneous capabilities |
| `appearanceStroke` | **N = 1** stroke, no block/path |
| `strokeInspector` / `pathInspector` | N ≥ 1 domain objects, count + lock |

### D1.3 Inspector routing (priority)

Rough `v-if` order in Stage inspector column:

1. Diagram / sheet chrome  
2. **Wire** (`selectedNet && !activePort && !oneBlock`)  
3. **Port** (`activePort`)  
4. **Group** (`activeGroup`)  
5. **Stroke** inspector / **StrokeAppearancePanel** (stroke domain)  
6. **Graphic path** inspector / appearance panels  
7. **Multi-block** appearance (`appearanceBlockSelection && selected.size > 1`)  
8. **Single block** (`oneBlock`) — P1/P2 + appearance  
9. Fallback hint (`N selected`)

### D1.4 Pointer, marquee, hit test

| Concern | Location / behaviour |
| --- | --- |
| Hit priority | Block chrome → port → wire → path → stroke (tool-dependent; see interaction doc) |
| Marquee | `marquee` ref; collects **one domain per gesture** today |
| Shift+drag duplicate | Blocks; separate rules for paths/strokes |
| Alt selection | `explicitLockedSelectionRequested(altKey)` — locked objects selectable, not movable |
| Resize | Block handles; path vertex mode; not unified |

### D1.5 Operations by domain

| Operation | Blocks | Paths | Strokes | Wire/segment | Mixed |
| --- | --- | --- | --- | --- | --- |
| Move | Y | Y | Y (rigid) | Routing tools | Fragment paste |
| Resize | Y | vertex/subpath | bbox | — | — |
| Copy/paste | `captureFragment` | paths in fragment | strokes in fragment | segments in fragment | MIME + in-memory |
| Duplicate | Y | Y | Y | — | — |
| Delete | `removeSelection` union | Y | Y | segment | — |
| Nudge | arrow keys | `nudgeGraphicPaths` | `nudgeStrokes` | — | — |
| Select all | zone-dependent Ctrl+A | strokes/paths/blocks **separate** | same | — | — |
| Appearance | `blockAppearance*` | `graphicPath*` | `freehandStroke*` | — | **No** mixed-type |

### D1.6 History / transactions

- Sheet edits: `executeSheetTransaction(label, apply)` → single undo step.  
- Appearance: `appearanceGestureHost` → preview / commit / cancel.  
- No second document history.

### D1.7 Sheet lifecycle

- Sheet switch: prune selection ids against new sheet (`selectedPort`, `selectedSegment`, path/stroke sets).  
- Selection not fully persisted across sessions as first-class state (view memory partial).

---

## D2 — SOLL architecture (Architecture First)

### D2.1 Canonical selection

```text
type ObjectRef =
  | { kind: 'block'; id: string }
  | { kind: 'graphicPath'; id: string }
  | { kind: 'stroke'; id: string }
  // UA1d adds: | { kind: 'text'; id: string }

selection: ObjectRef[]   // ordered or set — TBD in preflight implementation
```

**Single source of truth.** No permanent `selectionDomain` enum; derived views replace it.

**Non-goals:** mega-union of all edit operations; second edit engine; synchronizing four legacy sets indefinitely.

### D2.2 Sub-selection (orthogonal)

| Class | Examples | Not universal object selection |
| --- | --- | --- |
| **B** | Port, path vertex, text caret | Editing mode / sub-handle |
| **C** | Net, segment, wire route | Functional connectivity |
| **E** | Sheet hierarchy navigation | HDL structure |

Functional wire **selection for editing** remains specialized; universal selection may **highlight** related segments without conflating with graphic object refs (§D7).

### D2.3 Capability and operation adapters

```text
interface SelectionCapabilities {
  canMove: boolean
  canResize: boolean
  canAppearance: boolean
  appearanceSections: AppearanceSectionId[]
  canDuplicate: ...
}
```

Computed by **intersection** over selected refs (US-06).  
**Operations** dispatch to existing core modules (`edit.ts`, `graphicPath*`, `blockAppearance`, …) with **explicit ID lists** per kind — US-08 atomic transacts.

**Mixed-type move:** only when transformation closure defined (blocks + paths + strokes together) — reuse OPT-4 group translation patterns where applicable.

---

## D3 — Mode taxonomy (A–F)

| ID | Mode | UA1e.1 scope |
| --- | --- | --- |
| **A** | Universal object selection | **Implement** |
| **B** | Sub-object (port, vertex) | Keep; compose with A |
| **C** | Functional net/segment | Keep; inspector separate |
| **D** | Object groups | **UA1e.2** only |
| **E** | HDL hierarchy | Unchanged |
| **F** | Text cursor / range | **UA1d** editing session; refs via A |

---

## D4 — Capabilities and permissions (sketch)

| Operation | All selected | Compatible subset | Incompatible mix |
| --- | --- | --- | --- |
| Delete | each kind handler | — | disable if empty |
| Move | same transform group | partial move disallowed | **disable** or filter |
| Appearance | intersection non-empty | apply per-kind batches in **one** transact | hide panel sections |
| Lock | per-object | batch lock same kind | mixed UI states |

**Inspector:** one shell; sections from `appearanceSections` — no combinatorial templates (US-07).

### D5 — Mixed-type appearance (reuse UA1c)

Semantic compatibility (not name equality):

| Unified concept | Block | Path | Stroke |
| --- | --- | --- | --- |
| Closed fill colour | fill | fill | — |
| Stroke / ink colour | stroke | stroke | colour |
| Stroke width | strokeWidth | strokeWidth | **brush size** (US-09 rename in UI) |
| Fill / stroke opacity | channels | channels | opacity |

**Format painter / attribute sets:** future; UA1e.1 only enables **homogeneous multi** across kinds where intersection allows.

### D6 — Interaction invariants (must hold)

Gate **25** (`d5d0-interaction-stability-regression.ts`) remains mandatory. Preserve:

- Hit-target and resize-handle priority  
- Shift+drag duplicate, Shift proportional resize  
- Alt / Alt+Shift locked selection policy  
- Marquee semantics (until unified marquee in slice e1.1c)  
- Clipboard fragment adoption  
- Stroke rigid translate + snap  
- Appearance gesture cancel / selection change / sheet change  
- Undo/redo single-stack semantics  

**No** modifier suppression workarounds (US-02).

### D7 — Functional wires in universal selection

**IST:** Segments are not `ObjectRef` candidates today.

**Options (preflight — not decided):**

| Approach | Description |
| --- | --- |
| **W-S1** | Segment remains **C**; multi-select blocks/paths only in A |
| **W-S2** | Add `{ kind: 'segment'; id }` to A for **geometric** ops only (move with group) |
| **W-S3** | Net-level ref `{ kind: 'net'; id }` for logical ops + future appearance |

**Constraints:** graphic selection must not mutate `netId`/port attachment; routing tools stay specialized; wire appearance later uses paint resolver (wire doc §10).

### D8 — UA1d text and UA1e.2 groups

- **Text objects:** `ObjectRef` kind `'text'` in UA1d; professional editor = mode **F**, not new selection domain ([text vision](diagram-lab-professional-text-authoring-and-scientific-text-objects-vision.md)).  
- **Groups:** persistent `ObjectGroup` membership (e1.2); selection of group ≠ selection of members unless explicitly expanded.

---

## D9 — Architecture variants

| Variant | Description | Quality | LOC | Risk |
| --- | --- | --- | --- | --- |
| **A — Incremental owner migration** | Pick one domain per slice; bridge to others | Medium | Lowest short-term | **Sync bugs** linger |
| **B — Canonical + adapters → delete owners** | Introduce `selectionRefs`; adapters feed legacy until cutover | **High** | Medium spike, then **−** Stage LOC | Controlled migration |
| **C — Interaction rewrite** | New gesture controller | High theoretical | **High** | Regression / schedule |

**Recommendation:** **Variant B.** One canonical set; thin adapters during 2–3 slices; delete `selectionDomain` + triple clears when Gate 29 green.

Pre-production: **no** binding backward-compat for internal selection APIs.

---

## D10 — Proposed UA1e.1 slices (implementation order)

| Slice | Scope | Exit gate |
| --- | --- | --- |
| **e1.1a** | `ObjectRef` model + selection store; block/path/stroke insert/remove; inspector reads caps | Unit + Gate 25 |
| **e1.1b** | Unified click + Shift/Alt policy; locked selection | Gate 25 + manual matrix M-e1-1 |
| **e1.1c** | Marquee + select-all zone unification | Gate 25 extended |
| **e1.1d** | Mixed delete, duplicate, clipboard fragment refs | Gate 29 partial |
| **e1.1e** | Mixed move (transformation closure subset) | OPT-4 parity tests |
| **e1.1f** | Appearance capability intersection shell (no new attributes) | Gates 27–28 + 29 |

**Gate 29 (proposal):** `d5d0-ua1e1-universal-selection-smoke.ts` — cross-kind select, Alt+locked, appearance section visibility, no domain desync.

**Manual matrix M-e1-1 (draft):** Shift+click block+path; Alt locked path; marquee mixed; Esc cancel; undo select+move; wire segment not broken by block move.

---

## Regression

**Required before UA1e.1 freigabe:** Gates **1–28** PASS (fresh run at stability close). **Gate 25** extended each slice.

---

## Open architecture decisions

1. `ObjectRef` ordered list vs `Set` — affects shift+click range (future).  
2. Wire segment membership in A (W-S1 vs W-S2).  
3. Mixed-type move: which closures in e1.1e vs defer to e1.2 groups.  
4. Appearance intersection: minimum viable cross-kind fields for e1.1f.  
5. Selection persistence in view memory / sheet JSON (if any).

---

## Quantitative estimate (order of magnitude)

| Area | Estimate |
| --- | ---: |
| New core selection module | 120–200 LOC |
| Stage adapter + inspector routing | +250–400 LOC net (after deleting domain clears) |
| Tests Gate 29 | 300–450 LOC |
| Manual + doc | — |

**Not** minimized-LOC driven; driven by **Architecture First** and Gate 25/29.

---

## References

- [Appearance stability review](diagram-lab-ua1c-appearance-stability-review.md)  
- [Wire appearance investigation](diagram-lab-wire-appearance-architecture-investigation.md)  
- [Mixed selection architecture (S1/S2)](diagram-lab-mixed-selection-architecture.md)  
- [Programmable Command API vision](diagram-lab-programmable-drawing-and-command-api-vision.md) §2.8 explicit IDs