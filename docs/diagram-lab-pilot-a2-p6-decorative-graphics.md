# A2-P6 — Decorative graphics & layering

**Status:** **Closed / accepted** (28 Nov 2026). **P6d 8/8** (S1–S4 + Z1–Z4). **P6e waived.** [Canonical policy](diagram-lab-canonical-architecture-policy.md). **Deferred debt:** `flushBody` removal after catalogue normalization. **Next:** [A2-P7a port markers](diagram-lab-pilot-a2-p7a-port-marker-visibility.md) (BPSK exception) → [BPSK demonstrator 2](diagram-lab-pilot-a2-bpsk-demonstrator.md).  
**Checkpoint:** `9b7026b` — `P6 decorative graphics and layering accepted`.  
**Related:** [P5 roadmap](diagram-lab-pilot-a2-p5-roadmap.md), [geometry/style ADR](adr-diagram-geometry-routing-style.md), [animation ADR](adr-diagram-animation-runtime.md), [P5e multi-object properties](diagram-lab-multi-object-property-editing.md) (gated), [D5e export](diagram-editor-roadmap.md) (future).  
**Id:** **P6** — slices **P6a…P6e** (not D5e SVG export).

**User decision (28 Nov 2026):** Implement **before BPSK Demonstrator 2**. Variant **C** accepted — extend `Block`, no separate graphic type.

---

## Architecture approval (28 Nov 2026)

| Topic | Decision |
| --- | --- |
| Model | `Block` + optional `diagramRole`, `renderLayer`, `stackOrder`, `locked` (P6d) |
| `diagramRole` | `functional` (default) / `decorative` — **required in schema**; no ports on decorative; no conversion if ports exist |
| Layer defaults | Legacy roundrects **unchanged**; **Shift+place** portless symbol → decorative + background |
| Stack commands | Within current layer only; layer change explicit in inspector |
| Unlock UX (P6d) | **Alt+click** primary; context list of locked objects secondary |
| P6c | `fillOpacity`, `strokeOpacity`, `strokeWidth`, `strokePattern` |
| P6e | Only if P2/P3a/P5a insufficient for frame titles |

Implementation release: **P6b → P6c → P6d** with manual gate after each. **No commit** until user requests.

---

## 1. Motivation and observed behaviour

The **Rounded rectangle** (`sym_roundrect`, General library) already provides suitable geometry (`rx: 14` on inset rect). Placed like any symbol instance, it is a normal **`Block`** with **no ports**.

**Screenshot-confirmed stacking today:**

| Layer (DOM) | z-index | Content | pointer-events |
| --- | --- | --- | --- |
| `svg.world-grid` | 0 | Grid (P0b) | none |
| `.vue-flow` | 1 | **All blocks** (functional + decorative) | nodes interactive |
| `svg.world` | 2 | Wires, junctions, labels, freehand ink | selective `auto` on hits |

Therefore:

- **Wires and net labels always paint above every block**, including large background rectangles. This matches the user observation (“Leitungen darüber”).
- **Among blocks**, paint order follows **Vue Flow node order** (derived from `doc.blocks` array order in `flowNodes`). A background placed **later** in the document occludes **earlier** functional blocks visually and for hit-testing.
- There is **no** semantic “decorative vs functional” flag, **no** background/foreground tier, **no** z-order commands, **no** lock.

**Groups** (`BlockGroup`) store id sets only — **no geometry**, not suitable as section frames.

**Goal:** Section backgrounds (sender / channel / receiver), partially transparent fills, dashed borders — **without** functional hierarchy, net semantics, or port wiring.

---

## 2. Existing architecture inventory

### 2.1 Decorative-ready symbols (catalog)

| Symbol | id | Ports | Notes |
| --- | --- | --- | --- |
| Rectangle | `sym_rectangle` | 0 | Closed rect shape |
| **Rounded rectangle** | `sym_roundrect` | 0 | Full-bleed (P6c-Fix1 rev 2), `rx=14` |
| Ellipse | `sym_ellipse` | 0 | |
| Text box | `sym_textbox` | 0 | Frame only; caption = instance **displayText** (Fix2) |
| Generic block / circle / … | various | ≥0 | **Functional** |

Instantiation path: library → `adoptLibrarySymbol` → `instantiateSymbol` → standard `Block` + embedded `SymbolDefinition`. Same move, resize, duplicate, undo, save/load as any block.

**Semantic distinction today:** **None.** A rounded rectangle is a block with zero ports; users can still add ports via port tool / edge placement (`addPortAt` → `placed` pins on AABB).

### 2.2 Appearance (P3 / P5a) — instance `Block.style`

```ts
// document.ts — current
BlockStyle = {
  fill?: string
  fillTransparent?: boolean  // explicit no-fill
  stroke?: string
  text?: string              // P2 display text colour only
}
```

| Capability | Supported? |
| --- | --- |
| Fill colour | Yes (`setBlockStyle`) |
| Binary transparent fill | Yes (`fillTransparent: true`) |
| **Fill opacity (0–100%)** | **No** |
| Border colour | Yes |
| **Border width** | **No** (CSS default 1.5 on `.sym-shape`) |
| **Border dash / dotted** | **No** (only `.sym-missing` uses dash in CSS) |
| Independent text opacity | N/A — text uses `style.text` or default fill; no opacity field |

Default symbol body: `.sym-shape { fill: none; stroke: #243140; stroke-width: 1.5 }`. Instance overrides via inline `style` on shapes (`SymbolFace.closedPaintStyle`).

**`fillTransparent`** is boolean “no fill”, not alpha. Distinct from **default** (no `style` object) and from **mixed** inspector states (future P5e).

### 2.3 Text / titles on frames (P2 / P3a / P5a)

| Mechanism | Use for section title |
| --- | --- |
| `block.name` | Instance name above box (`.block-name` for symbols) |
| `displayText` + `displayTextOffset` | Centred caption by default; offset from centre |
| `textAlign`, `fontSize`, formats | Per block |

Upper-left title inside a frame (e.g. “BPSK Transmitter”) is **likely achievable** with **left-aligned `displayText` + negative offset toward top-left** without P6e — but alignment defaults and drag UX should be verified in implementation. **P6e** = polish (presets, inspector hints), not a new text engine.

Symbol-embedded labels (`sym_textbox`) are definition-bound; instance `displayText` is preferable for section titles (per-instance, no library edit).

### 2.4 Rendering pipeline

```
DiagramStage.vue
├── world-grid (SVG)
├── VueFlow (:nodes="flowNodes", :edges="[]")
│   └── #node-block → BlockNode → SymbolFace | plain CSS box
└── svg.world
    ├── wires (.wire + .hit)
    ├── junctions, labels, ink
    └── interaction overlays when drawing
```

- **Single node type** `'block'` for all instances.
- **No** `zIndex` / layer fields on nodes today; `flowNodes` maps `doc.blocks` in **array order**.
- **No** reorder API (`bringToFront`, etc.) in core.
- Resize handles: **single selection only** (`handles: selected.size === 1`).

### 2.5 Interaction and selection

| Mechanism | Behaviour | Decorative impact |
| --- | --- | --- |
| Click / drag block | Vue Flow node | Large bg on top steals focus |
| Marquee | `onStagePointerDown` on `.stage`; **blocked** if target is `.vue-flow__node` | Cannot start marquee **on** a covering background node |
| Marquee hit test | AABB overlap all `doc.blocks` | Locked bg still selected if not filtered |
| Port tool | `nearestBlockBorder` / `addPortAt` | Could add ports to decorative shapes unless gated |
| Copy / duplicate | `captureFragment` / `duplicateBlocks` | Copies full block fields (would copy layer/lock when added) |
| Groups | `groupBlocks` — logical set | **Not** visual grouping |

### 2.6 History and geometry refresh

Same as P5e finding: `setBlockStyle` / many `setBlockFields` paths call `refreshAll` → full segment re-route. **Pure appearance edits on port-less decorations should not need net refresh** (validate in P6c / D5d).

### 2.7 Strategic / export alignment

- [adr-diagram-geometry-routing-style.md](adr-diagram-geometry-routing-style.md): style separate from connectivity; optional fields with defaults.
- [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md): presentation layers for runtime — **document** render layers are a static analogue.
- Product roadmap D1/D5e: **z-order** called out as open — P6 is the deliberate slice for block-level ordering.

---

## 3. Approach comparison

| Approach | Summary | Pros | Cons |
| --- | --- | --- | --- |
| **A. Extend block instances** | Add optional arrangement + style fields on `Block`; same Vue Flow node | Reuses move, resize, undo, inspector, duplicate, P5e batch later | Must fix stacking + hit-test policy explicitly |
| **B. New `GraphicObject` type** | Parallel array in document | Clear separation | Duplicates editing, selection, copy, history, inspector; high cost |
| **C. Blocks + explicit decorative role** | **A** with `diagramRole` / `renderLayer` (recommended label) | Smallest clean model; rounded rect stays as-is | Requires sort + interaction rules |

### Recommendation: **C (reuse `Block`, add semantics)**

1. **Do not** fork geometry into a second type.
2. **Do** add **instance-level** arrangement fields (not symbol-definition mutations).
3. **Do not** auto-reclassify existing blocks; default ≡ **functional** / **normal layer** (legacy-compatible).
4. Optional catalog hint `decorationCapable?: true` on `sym_rectangle`, `sym_roundrect`, `sym_ellipse`, `sym_textbox` for UI defaults only — placing still creates a normal block until user sets layer/role.

Reject **B** unless a later requirement needs graphics **without** block resize handles or block identity (unlikely for BPSK 2).

---

## 4. Proposed document model (minimal schema extension)

All fields optional; omitted ⇒ today’s behaviour.

### 4.1 Arrangement (`Block`)

| Field | Type | Purpose |
| --- | --- | --- |
| `renderLayer?` | `'background' \| 'normal' \| 'foreground'` | Semantic tier (default `'normal'`) |
| `stackOrder?` | `number` | Stable order **within** the same `renderLayer` |
| `locked?` | `boolean` | When true: no drag/resize/marquee; see §6 |

**Ordering policy (normative for implementation):**

1. Sort blocks for Vue Flow: `background` → `normal` → `foreground`.
2. Within tier: ascending `stackOrder` (missing ⇒ `0`), tie-break by current document index for stability.
3. Apply **CSS `z-index`** on `.vue-flow__node` from computed rank (do not rely on array order alone once interleaving is required).

**Wires:** Remain on `svg.world` (tier above all Vue Flow nodes). Functional blocks stay **below** wires; foreground decorations also stay **below** wires unless a future export mode re-layers (document field should survive export planning).

### 4.2 Extended appearance (`BlockStyle`)

| Field | Type | Notes |
| --- | --- | --- |
| `fillOpacity?` | `number` | 0…1; **fill only** |
| `strokeOpacity?` | `number` | 0…1; border only |
| `strokeWidth?` | `number` | Diagram px; maps to SVG `stroke-width` + `vector-effect` policy |
| `strokePattern?` | `'solid' \| 'dashed' \| 'dotted' \| 'none'` | `none` suppresses stroke independent of fill |

**Rules (user-approved):**

- Fill opacity **must not** change text or stroke alpha (separate fields + separate SVG application).
- Distinguish: **default** (no override), **transparent fill** (`fillTransparent`), **explicit colour + opacity**, inspector **mixed** (P5e, transient).
- Text colour stays `style.text`; caption opacity could defer (use full-opacity text by default).

### 4.3 Decorative role (optional, for interaction gating)

| Field | Type | Purpose |
| --- | --- | --- |
| `diagramRole?` | `'functional' \| 'decorative'` | Default `'functional'`. Decorative: suppress port tool / wiring prompts; optional hide port UI |

Functional blocks with ports **must not** be silently converted to decorative. Inspector toggles role explicitly.

---

## 5. Rendering layer policy (logical model)

```text
[0] Canvas / grid           — unchanged (non-persistent)
[1] Background graphics     — renderLayer background
[2] Functional diagram      — blocks normal (+ ports, functional symbols)
                            — nets in svg.world above [1–2]
[3] Foreground graphics     — renderLayer foreground (still below wires today)
[4] Transient overlays      — marquee, wire preview, bends (unchanged)
```

**Stack commands** (within tiers 1 and 3, and optionally normal):

| Command | Effect |
| --- | --- |
| Send to Back | Minimum `stackOrder` in tier (swap / normalize) |
| Send Backward | `stackOrder -= 1` |
| Bring Forward | `stackOrder += 1` |
| Bring to Front | Maximum in tier |

Implementation: `reorderBlockInLayer(doc, blockId, op)` in `edit.ts`; one `execute` per menu action; normalize orders to contiguous integers if needed.

**Vue Flow note:** Investigate setting per-node `style: { zIndex: n }` or class-based z-index; verify with selection elevation if Vue Flow elevates selected nodes (adjust so background stays back).

---

## 6. Interaction and locking policy

### 6.1 Locked decorative object (`locked: true`)

| Action | Policy |
| --- | --- |
| Drag / resize | Disabled (`draggable: false`, no handles) |
| Marquee selection | **Excluded** from hit list |
| Click selection | **Ignored** for normal click; use explicit unlock path |
| Pointer hit-testing | **`pointer-events: none`** on locked node chrome so clicks pass to blocks below / wire hits / pane |
| Wire / port tools | Pass through locked decoration (no port on locked decorative by default) |

### 6.2 Unlock and edit path (required)

Without a path to unlock, locked objects become a dead end. Proposed **minimum**:

- Properties inspector when a decoration is selected via **“Select locked backgrounds”** list or **context menu on stage** (cycle locked items under cursor).
- Or: **Alt+click** / **double-click border** with `pointer-events: visiblePainted` on a thin unlock outline when not locked-only mode.

Marquee starting **over** a locked background: events fall through → **functional blocks underneath can be selected** (satisfies user requirement).

### 6.3 Marquee and pan

- Filter `locked` + optionally `renderLayer==='background'` from marquee results.
- Stage-level marquee already avoids starting on nodes; locked pass-through fixes the “covering rect” case.

---

## 7. Persistence, copy, history

| Concern | Approach |
| --- | --- |
| Serialize | New optional fields on `Block` / `BlockStyle` |
| Load legacy | All omitted ⇒ current visuals and behaviour |
| Duplicate / paste | Copy `renderLayer`, `stackOrder`, `locked`, extended `style` |
| Undo / redo | One `edits().execute` per inspector / stack command |
| Net semantics | Decorations **never** create nets; port add on `diagramRole decorative` refused |
| `refreshAll` | Omit for style-only decoration edits when safe (align with P5e / D5d-H-P5e) |

---

## 8. P5e compatibility

Future batch editing should include (when aggregation rules exist):

- `fillOpacity`, `strokePattern`, `strokeWidth`, `renderLayer`, `locked` (with mixed/unavailable rules).
- Layer commands are **not** batch in v1 P5e (deferred).

---

## 9. Proposed implementation phases

| Phase | Id | Deliverable | Depends on |
| --- | --- | --- | --- |
| Architecture | **P6a** | Approve this model; sort/z-index spike in dev branch | — |
| Layers + order | **P6b** | `renderLayer`, `stackOrder`, sort `flowNodes`, z-index CSS, stack menu/commands | P6a |
| Appearance | **P6c** | `fillOpacity`, stroke pattern/width/opacity; inspector; `SymbolFace` SVG attrs | P6b |
| Lock + selection | **P6d** | `locked`, marquee filter, pointer-events, unlock UX, decorative port gating | P6b |
| Frame titles | **P6e** | Document pattern for top-left titles; optional inspector preset / offset helper | P3a (may ship with BPSK 2 doc only) |

**Not in P6:** full layer manager UI, functional grouping, hierarchy, animation tracks, segment style batch.

### Complexity estimate

| Phase | Effort | Risk |
| --- | --- | --- |
| P6a | — | Investigation **done** |
| P6b | Medium | Vue Flow z-order + stable sort |
| P6c | Medium | SVG stroke attrs; opacity vs `fillTransparent` |
| P6d | Medium–high | Pointer pass-through + unlock UX |
| P6e | Low | Mostly documentation + offset defaults |

**Total:** medium slice — justified before BPSK 2 per user roadmap change.

---

## 10. Acceptance criteria (proposed)

### P6b — layers

| Id | Case |
| --- | --- |
| P6b-S1 | Two backgrounds; send one to back → functional blocks always paint above both |
| P6b-S2 | Wires still above backgrounds (unchanged) |
| P6b-S3 | Bring forward / backward within background tier |
| P6b-S4 | Save/load preserves order |
| P6b-S5 | Undo restores prior order |

### P6c — appearance

| Id | Case |
| --- | --- |
| P6c-S1 | Fill 18% opacity; text and border remain fully readable |
| P6c-S2 | Dashed outline 1.5px |
| P6c-S3 | `fillTransparent` + opacity fields interact predictably |
| P6c-S4 | Legacy sheet unchanged |

### P6d — lock

| Id | Case |
| --- | --- |
| P6d-S1 | Locked background: marquee selects functional blocks inside region |
| P6d-S2 | Locked background does not move on drag |
| P6d-S3 | Explicit unlock → editable again |
| P6d-S4 | Unlock undo restores locked state |

### P6e — titles (if implemented)

| Id | Case |
| --- | --- |
| P6e-S1 | Section title upper-left inside rounded frame via displayText + offset |

### Automated

- `selfcheck`: sort order, serialize round-trip, locked flag, opacity on `BlockStyle`
- `npm run check` green

---

## 11. Performance notes

- Batch / style-only edits on decorations: **no** `refreshAll` when ports unchanged (same hypothesis as [P5e §8.1](diagram-lab-multi-object-property-editing.md)).
- Re-sorting blocks is O(n log n); negligible vs wire render for BPSK-scale sheets.

---

## 12. Roadmap placement (revised 28 Nov 2026)

| Order | Milestone | Status |
| --- | --- | --- |
| 1 | P5d Generic Circle | **Closed** |
| 2 | P5e architecture | **Approved** (impl gated) |
| 3 | **P6 Decorative graphics** | **Investigation complete** → impl after approval |
| 4 | BPSK Demonstrator 2 | After P6 (user) |
| 5 | D5d performance | After BPSK 2 |
| 6 | P5e implementation | After D5d + freigabe |

P5d and P5e implementation gates unchanged by this investigation.

---

## 13. Open decisions (for implementation approval)

| Topic | Proposal |
| --- | --- |
| Foreground vs wires | Keep wires on top for P6; revisit only for D5e export |
| Default layer for new roundrect | Inspector default `background` when `decorationCapable`? |
| Unlock gesture | Alt+click vs stage context list — pick in P6d UX pass |
| `diagramRole` vs ports | Block decorative + forbid ports vs allow but discourage |

---

## 14. Investigation conclusion

| Question | Answer |
| --- | --- |
| New object type required? | **No** — extend `Block` + `BlockStyle`. |
| Root cause of screenshot issue? | **Single Vue Flow plane** + document order; wires already above. |
| Smallest fix? | **renderLayer + stackOrder + z-index**; lock + pointer pass-through. |
| Rounded rect ready? | **Yes** geometrically; needs layer/appearance/lock. |
| Text in frame? | **Likely** P3a offset + P5a align; P6e optional. |
| BPSK 2 blocker? | User: **yes** — implement P6 first. |

---

## 16. P6b — implementation summary (code)

| Piece | Location |
| --- | --- |
| Types | `document.ts` — `RenderLayer`, `DiagramRole`, `Block.renderLayer`, `stackOrder`, `diagramRole` |
| Core | `arrangement.ts` — paint sort, `reorderBlockInLayer`, `setBlockRenderLayer`, `setBlockDiagramRole`, placement hints |
| Ports | `addPortAt` refuses decorative blocks |
| Place | `instantiateSymbol` / `placeLibrarySymbol` + **Shift+place** in palette |
| View | `DiagramStage.vue` — sorted `flowNodes`, per-node `zIndex`, inspector + context stack actions |
| Tests | `selfcheck` — P6b block |

**DOM note:** Wires remain on `svg.world` (z-index 2) above Vue Flow (1). P6b only reorders **among blocks**.

---

## 17. Bundled acceptance close-out (P6b + P6c + Fix1 + Fix2)

**Date:** 28 Nov 2026. **Automated:** `npm run selfcheck` + `npm run check` green after each slice.

### 17.1 User screenshot (confirmed)

| Observation | Confirmed |
| --- | --- |
| Rounded rectangle background / corners | ✓ |
| Full-bleed geometry vs selection | ✓ |
| Text box — only displayText («hallo»); no static «Text» | ✓ |
| Text box outline none | ✓ |
| Ellipse dashed outline | ✓ |
| Foreground layering over background frame | ✓ |

User reported remaining bundled tests **successful**; items below without explicit screenshot stay **not individually marked passed**.

### 17.2 P6b — checklist

| ID | Status |
| --- | --- |
| P6b-S1…S5 (layers, stack, save, undo) | **Open** (not individually re-tested this session) |
| **Visual layering** (screenshot) | **Confirmed** |

### 17.3 P6c — checklist

| ID | Status |
| --- | --- |
| P6c-S2 dashed outline | **Confirmed** (screenshot) |
| P6c outline none (text box) | **Confirmed** |
| P6c-S1, S3–S10 | **Open** |

### 17.4 Fix1 / Fix2

| ID | Status |
| --- | --- |
| G1–G3, G5, G7–G9 (geometry + appearance + layers) | **Partially confirmed** (screenshot) |
| G4 Text box caption | **Confirmed** (Fix2) |
| G10–G12, remaining G* | **Open** |

**P6e:** No implementation — user: existing **displayText**, offsets, and typography suffice for decorative frame titles.

---

## 18. P6c — implementation summary (code)

| Area | Files | Notes |
| --- | --- | --- |
| Schema | `document.ts` | `fillOpacity`, `strokeOpacity`, `strokeWidth`, `strokePattern` on `BlockStyle` |
| Edit | `edit.ts` | `setBlockStyle` merge + prune; **no** `refreshAll` when patch is P6c-only |
| Paint | `blockStylePaint.ts`, `SymbolFace.vue`, `BlockNode.vue` | Fill/stroke alpha separated from text |
| Inspector | `DiagramStage.vue` | Opacity %, width, pattern controls |
| Tests | `selfcheck.ts` | P6c block |

**DOM note:** `fill-opacity` / `stroke-*` apply to closed body shapes only; display text and pin labels stay full opacity.

## 19. P6d — lock (implementation)

| Piece | Location |
| --- | --- |
| Schema | `Block.locked?` |
| Core | `setBlockLocked`, `blockIdAtPoint` in `arrangement.ts` |
| View | Marquee excludes locked; **Alt+click** on stage picks locked; `pointer-events: none` + dashed outline when selected; inspector **Lock position** |
| Guards | No drag, resize, nudge on locked |
| Tests | `selfcheck` — P6d block |

### P6d — manual acceptance (**8/8**)

| ID | Check | Result |
| --- | --- | --- |
| P6d-S1 | Marquee selects functional blocks inside locked background | **PASSED** |
| P6d-S2 | Locked block does not move/resize | **PASSED** |
| P6d-S3 | Alt+click select + inspector unlock | **PASSED** |
| P6d-S4 | Undo restores locked state | **PASSED** |
| P6d-Z1 | Edit blocks and wires inside locked background | **PASSED** |
| P6d-Z2 | Accidental delete protection (implicit via pass-through) | **PASSED** |
| P6d-Z3 | Overlapping locked decorations — select/unlock | **PASSED** |
| P6d-Z4 | Save/load preserves `locked` | **PASSED** |

---

## 20. P6 package summary (accepted)

| Phase | Result |
| --- | --- |
| P6a | Architecture approved |
| P6b | Accepted (bundled §17; screenshot layering confirmed) |
| P6c | Accepted (bundled §17; dashed/none outline confirmed) |
| P6c-Fix1 | Accepted — [spec](diagram-lab-p6c-fix1-general-shape-bounds.md) |
| P6c-Fix2 | Accepted — text box caption via `displayText` only |
| P6d | **8/8** |
| P6e | **Waived** — `displayText` + P5a offset/typography sufficient |

**Pilot rule (user):** No new editor features until **BPSK demonstrator 2** manual evaluation completes; only acceptance-blocking fixes.

---

## 15. Key source references

| Area | Path |
| --- | --- |
| Stage layers | `diagram-lab/src/view/DiagramStage.vue` (~5311–5392), `flowNodes` ~567 |
| Block chrome | `diagram-lab/src/view/BlockNode.vue`, `diagram-lab/src/view/SymbolFace.vue` |
| Styles | `diagram-lab/src/style.css` (`.world-grid`, `.vue-flow`, `.world`, `.sym-shape`) |
| Catalog | `diagram-lab/src/core/catalog.ts` (`sym_roundrect`) |
| Block schema | `diagram-lab/src/core/document.ts` |
| Mutators | `diagram-lab/src/core/edit.ts` (`setBlockStyle`, `duplicateBlocks`) |
| Marquee | `DiagramStage.vue` `onStagePointerDown` / `onStagePointerUp` ~3904–3949 |