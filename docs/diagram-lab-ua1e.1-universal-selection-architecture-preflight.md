# Diagram Lab — UA1e.1 Universal Selection Architecture Preflight

**Status:** Architecture preflight — **OD-1–OD-7 binding** (2026-12-07). **UA1e.1a** implementation authorized separately; product acceptance **PENDING**.

**Supersedes / extends:** [UA1e universal selection architecture review](diagram-lab-ua1e-universal-selection-architecture-review.md) (US-01–US-12 remain binding targets).

**Prerequisites (closed):** UA1c.3b.6 **ACCEPTED**; [appearance stability review](diagram-lab-ua1c-appearance-stability-review.md) closed; wire appearance deferred until after UA1e.1 ([wire investigation](diagram-lab-wire-appearance-architecture-investigation.md)).

**Roadmap (unchanged):** **UA1e.1** universal selection → **UA1d** text ([accepted text vision](diagram-lab-professional-text-authoring-and-scientific-text-objects-vision.md)) → **UA1e.2** object groups.

**Long-term context (vision only):** [extensible object architecture](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md), [spatial interaction mapping](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md) §C5.

---

## Phase A — Binding architecture decisions (OD-1–OD-7)

### OD-1 — Selection representation

- Ordered, duplicate-free collection of typed **ObjectRefs**; identity = **kind + id** (not JS object identity).
- Derived membership indexes allowed; **no second independently mutable selection source**.
- Selection order is **not** Z-order.
- Selection owner lives in **editor / session / view** context, not in the persistent diagram document.
- Framework-independent selection operations and capability resolution live in **core** where practical (not in Stage).

### OD-2 — Functional wires (UA1e.1)

**W-S1 (binding for UA1e.1):** Universal selection covers **block**, **graphic path**, and **stroke** only.

- Port / segment / net / routing selection remain **specialized** edit states.
- Explicit selection ≠ operation closure; functional wires may participate in closure without being in universal selection.
- No change to functional HDL semantics; **no** wire appearance in UA1e.1.
- Future **text** objects integrate via new kinds, not a parallel selection domain.

### OD-3 — Shared operations (UA1e.1 target)

Click selection, additive selection, marquee, select all, move, nudge, copy/paste, duplicate, Shift+drag duplicate, delete, lock/unlock, compatible shared appearance.

- **Mixed-type resize** deferred — requires transform shell, port positions, wire closure, lock semantics.
- Homogeneous resize paths must remain intact.
- **No** rotation; **no** persistent object groups in UA1e.1.

### OD-4 — Mixed appearance

- Conservative **semantic capability intersection** only.
- Block border / path stroke may share channels; block fill / closed path fill may share channels.
- Freehand brush size **≠** stroke width automatically.
- Ink colour / opacity aggregate only with explicit semantic mapping.
- **No** combinatorial mixed-type inspectors; reuse existing appearance modules.
- **No** property engine; **no** appearance attribute sets.

### OD-5 — Selection view memory

- Selection = view state; sheet-local view memory with typed refs.
- Restore validates refs and prunes missing objects.
- Selection changes **do not** create document history entries.
- Project/sheet switch, delete, undo/redo, document replacement must reconcile selection.

### OD-6 — Capability versus permission

- **Capability:** kind supports an operation.
- **Permission:** instance may run it (lock policy **unchanged**):
  - Move / resize / nudge / delete → unlocked only.
  - Appearance → includes deliberately selected locked objects.
  - Copy / duplicate → locked sources allowed.
  - Lock / unlock → existing semantics.
- Incompatible kinds must not be silently ignored; no regression via blanket capability intersection.

### OD-7 — Architecture variant **B** (binding)

- One authoritative **universal selection**.
- Time-limited transition adapters; prefer **read-only derived legacy views** over replicated mutable sets.
- **No** bidirectional sync between multiple owners.
- Legacy mutation adapters (if any) **write canonical only**; inventarize mutation paths; **no** independent legacy write paths after cutover.
- **No** second edit engine; **no** second history; **no** wholesale interaction rewrite.

**Cutover:** After **UA1e.1g**, the three general graphic selection owners and `selectionDomain` must **not** exist as independent mutable states. Specialized edit states remain.

---

## Phase E — Executive summary

| # | Item |
| ---: | --- |
| 1 | Appearance stability **CLOSED**; baseline Gates **1–28** fresh PASS at `464b6f9` / `6c4231b`. |
| 2 | Wire appearance **after** UA1e.1 (variant B, wire doc §10). |
| 3 | Professional text vision accepted (`2310447`). |
| 4 | **Variant B** + OD-1–OD-7 binding (this document). |
| 5 | **Gate 24** = interaction stability; **Gate 25** = multi-path marker appearance. |
| 6 | **Gate 29** = `d5d0-ua1e1-universal-selection-smoke.ts` (grows across UA1e.1 slices). |
| 7 | Slices **e1.1a–e1.1g** (e1.1g cutover is mandatory). |

---

## D1 — IST inventory (pre-UA1e.1a)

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

### D1.2–D1.7

Unchanged from prior preflight — appearance gating computeds, inspector routing, pointer/marquee, per-domain operations, single undo stack, partial sheet view memory.

---

## D2 — SOLL architecture

```text
type ObjectRef =
  | { kind: 'block'; id: string }
  | { kind: 'graphicPath'; id: string }
  | { kind: 'stroke'; id: string }
  // UA1d: | { kind: 'text'; id: string }

canonicalSelection: ObjectRef[]   // ordered, deduped by kind+id
```

Legacy block / path / stroke id sets become **derived views** of canonical during migration; `selectionDomain` derived until **e1.1g** removal.

---

## D6 — Interaction invariants

**Gate 24** — `d5d0-interaction-stability-regression.ts` — mandatory every slice.

Preserve hit priority, Shift+drag duplicate, Alt locked selection, marquee (until e1.1c unification), clipboard adoption, stroke rigid translate, appearance gesture cancel, single undo stack.

---

## D7 — Functional wires

**W-S1 binding** — segments/nets stay class **C**; not universal ObjectRefs in UA1e.1.

---

## D9 — Architecture variants

**Variant B** selected (see OD-7).

---

## D10 — UA1e.1 slices (implementation order)

| Slice | Scope | Exit |
| --- | --- | --- |
| **e1.1a** | ObjectRef model, canonical owner, legacy derived views, capability/permission sketch, transition writers → canonical | Gate **29** foundation + Gate **24** unchanged |
| **e1.1b** | Universal click selection, including **mixed-type additive** Shift/Alt click per modifier and lock rules (not in e1.1a) | Gate 24 + manual M-e1.1b |
| **e1.1c** | Marquee, select all, view memory for typed refs | Gate 24 extended |
| **e1.1d** | Mixed delete, duplicate, clipboard fragment | **ACCEPTED** — **`45049c0`** + [acceptance](diagram-lab-ua1e.1d-acceptance.md) |
| **e1.1e** | Mixed move (transformation closure subset) | **Implementation authorized** — [preflight §14](diagram-lab-ua1e.1e-architecture-preflight.md) closed; [acceptance](diagram-lab-ua1e.1e-acceptance.md) PENDING |
| **e1.1f** | Appearance capability intersection shell | Gates 27–28 + 29 |
| **e1.1g** | **Final cutover** — remove mutable legacy owners + `selectionDomain` | Gates 1–29 green |

**Gate 29:** `diagram-lab/scripts/d5d0-ua1e1-universal-selection-smoke.ts`.

---

## Regression gates (binding index)

Gates **1–28** remain mandatory (see [UA1c.3b.6 acceptance](diagram-lab-ua1c.3b.6-acceptance.md) for scripts 1–28).

| Gate | Script | Focus |
| ---: | --- | --- |
| 24 | `d5d0-interaction-stability-regression.ts` | Interaction stability |
| 25 | `d5d0-ua1c3b3-multi-path-marker-appearance.ts` | Multi-path markers |
| 26 | `d5d0-ua1c3b4-multi-stroke-appearance.ts` | Multi-stroke appearance |
| 27 | `d5d0-ua1c3b5-block-appearance-migration.ts` | Block appearance + stability close |
| 28 | `d5d0-ua1c3b6-multi-block-appearance.ts` | Multi-block appearance |
| **29** | `d5d0-ua1e1-universal-selection-smoke.ts` | Universal selection (incremental) |

---

## Quantitative LOC estimates (harmonized)

Order-of-magnitude; not LOC-minimized.

| Area | Brutto added | Removed | Net product | Notes |
| --- | ---: | ---: | ---: | --- |
| Core `universalSelection` + capabilities | ~120 | ~0 | ~120 | Framework-independent |
| View owner + Stage adapter (e1.1a) | ~90 | ~0 | ~90 | Derived legacy sets |
| Stage cutover (e1.1g) | ~50 | **~200–400** | **negative** | Delete triple-owner clears |
| **Stage total** | — | — | **~+400–800** pre-cutover spike; **net −** after e1.1g | |
| Gate 29 tests | ~280 test LOC | — | — | Separately counted |
| Selfcheck | ~90 test LOC | — | — | `ua1e1UniversalSelectionSelfcheck` |

**Test LOC:** Gate 29 ~280; selfcheck ~90; Gate 24 extensions in later slices TBD.

---

## UA1e.1a transition inventory (C2)

| Legacy surface | Mutable in e1.1a? | Writers | Derived? | Removal |
| --- | --- | --- | --- | --- |
| `canonicalSelection` | **Yes (canonical)** | All homogeneous focus/select paths via legacy setters → canonical | — | **Kept** |
| `selected` (blocks) | **Derived** | `customRef` setter → canonical | **Yes** | e1.1g |
| `selectedGraphicPathIds` | **Derived** | idem | **Yes** | e1.1g |
| `selectedStrokeIds` | **Derived** | idem | **Yes** | e1.1g |
| `selectionDomain` | **Interaction context only** | Stage / explicit Esc & normalize; **not** synced when canonical empty | **N/A** | e1.1g |
| `selectedSegment` / port / vertex | **Yes** | Interaction engine | No | Specialized (retained) |

**No** bidirectional dual-write; **no** mixed-type click/marquee in e1.1a.

### Interaction domain (empty canonical)

- `selectionDomain` = **interaction context** (marquee zone, Ctrl+A target); **not** selection ownership.
- Empty canvas click clears canonical selection but **preserves** interaction domain until Esc or explicit normalize.
- Canonical nonempty → domain derived from refs; canonical empty → domain unchanged (no bidirectional sync).
- Removed entirely in **e1.1g** when marquee/select-all read canonical only.

---

## Open items (post-OD closure)

1. Mixed-type move closure detail (e1.1e).
2. Minimum cross-kind appearance fields (e1.1f).
3. View memory serialization for path/stroke refs (e1.1c).

---

## References

- [Appearance stability review](diagram-lab-ua1c-appearance-stability-review.md)  
- [Wire appearance investigation](diagram-lab-wire-appearance-architecture-investigation.md)  
- [Mixed selection architecture (S1/S2)](diagram-lab-mixed-selection-architecture.md)  
- [UA1e.1a acceptance (PENDING)](diagram-lab-ua1e.1a-acceptance.md)