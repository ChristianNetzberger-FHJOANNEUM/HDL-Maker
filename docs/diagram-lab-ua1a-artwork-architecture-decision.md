# UA1a — Artwork persistence and editing architecture (investigation)

**Status:** **Option C implemented (UA1a, Dec 2025)** — see `docs/diagram-lab-ua1a-acceptance.md`. User acceptance pending.  
**User direction:** Three object categories (functional block, decorative block, artwork); shared editing UX without forcing one internal representation for all artwork types.

## 1. Options compared

### A. Decorative image block only

**Mechanism:** `placeLibrarySymbol` / `defineSymbol` on `doc.symbols` + `instantiateSymbol` block with `diagramRole: 'decorative'`, `ports: []`, single `SymbolShape` `image`.

| Criterion | Assessment |
| --- | --- |
| Canonical persistence | **Y** — existing `Block` + `SymbolDefinition` + `ImageAsset` |
| Asset dedup | **Y** — `storeAsset` / checksum |
| Library pollution | **Avoidable** — ephemeral symbol on **document** only (`defineSymbol`); **no** `saveSymbolToLibrary` |
| Artificial library entry | **Not required** if paste uses `defineSymbol(doc, { … })` + unique `createId('sym')` per paste |
| Selection / move / resize | **Y** — block gestures |
| Group / copy / paste | **Y** — `captureFragment` copies blocks; assets in fragment |
| Lock / layers | **Y** — `renderLayer`, `locked` |
| Undo/redo | **Y** — sheet transactions |
| D5e export | **Y** — today |
| Graphical line/poly | **Poor** — one bbox per block; vertices unnatural |
| Freehand | **Poor** — use `Stroke` separately (already correct) |
| Effort UA1a | **Low** |
| Migration risk | **Medium** if all future art forced into blocks |

### B. Independent `ArtworkItem` entity

**Mechanism:** New array on `DiagramDocument` (e.g. `artwork: ArtworkItem[]`) with typed kinds: `bitmap`, `svg`, later `path`.

| Criterion | Assessment |
| --- | --- |
| Canonical persistence | New schema field + serialize/parse |
| Selection / gestures | **New** hit targets, resize handles, properties panel branch |
| Group / fragment copy | **Extend** `Fragment` or parallel capture — non-trivial |
| D5e export | New emitter layer |
| Graphical paths | **Natural** home |
| Effort | **High** upfront |
| Migration | **Low** long-term for mixed art |

### C. Shared artwork editing abstraction (recommended)

**Mechanism:** User-facing **one canvas object model** via a thin **authoring adapter**; persistence **polymorphic**:

| Logical artwork | Persistent form (initial) | Future |
| --- | --- | --- |
| Pasted PNG/JPEG/SVG | Document-local `SymbolDefinition` + decorative `Block` | Optional `ArtworkItem` alias |
| Frame / text container | Decorative block (existing) | Unchanged |
| Graphical line/poly | — | `GraphicPath` or `PathArtwork` on doc (UA1b) |
| Freehand | `Stroke` | Unchanged |
| Functional + wires | Block + `Segment` | Unchanged |

**Editing abstraction (proposal):**

```text
ArtworkHandle → { kind, blockId? | strokeId? | pathId? }
common ops: select, move, resize, copy, delete, layer, lock, export bounds
```

Implementation starts by **mapping handles to existing ids** (block/stroke); UA1b adds `pathId` without rewriting image paste.

| Criterion | Assessment |
| --- | --- |
| Reuse stable infrastructure | **High** for UA1a images |
| Long-term unified authoring | **Aligned** with user diagram |
| No library pollution | **Yes** — document-local symbols only |
| No big-bang rewrite | **Yes** |
| Effort UA1a | **Low–medium** (import module + place decorative block) |
| Effort UA1b+ | **Medium** (paths + adapter) |

## 2. Does paste require a library symbol?

**Verified:** `defineSymbol` adds to `doc.symbols` only. `saveSymbolToLibrary` is **optional** and must **not** run on paste. `placeLibrarySymbol` is for **catalog** symbols; paste should call:

1. `inspectImageBytes` → `addImageAsset(doc, draft)`  
2. `defineSymbol(doc, { name: 'Image', ports: [], shapes: [image shape] })` with **new id**  
3. `instantiateSymbol` + `setBlockDiagramRole(..., 'decorative')`  
4. Optional `renderLayer: 'foreground'`

Duplicate pastes → duplicate symbol ids **or** shared symbol definition with multiple instances (same asset checksum, one symbol def, many blocks) — **prefer one symbol def per asset checksum** on sheet to limit `doc.symbols` growth (same as `adoptLibrarySymbol` dedup by symbol id — use unique ids per image or shared template symbol `sym_pasted_image` cloned per checksum).

**Recommendation:** one ephemeral symbol definition per distinct image checksum on the document; multiple instances reuse symbol id like library adopt.

## 3. Recommendation (pre-UA1a implementation)

Adopt **Option C**:

1. **UA1a:** implement `importArtworkToSheet` in `core/` placing **document-local decorative image blocks** (Option A persistence under the hood).  
2. **UA1b:** add **`GraphicPath`** (name TBD) on `DiagramDocument` for line/poly/polygon; wire into same selection/export adapter.  
3. **Keep** existing decorative library frames and `sym_textbox` until UA1d textbox workflow matures.  
4. **Do not** migrate legacy diagrams; **do not** add user-library entries on paste.

## 4. Clipboard policy (confirmed — implementation in UA1a)

| Action | Behaviour |
| --- | --- |
| Ctrl+V image | Image artwork |
| Ctrl+V SVG | SVG artwork when available |
| Ctrl+V text | Plain textbox |
| Paste as Markdown / LaTeX | Explicit command only (later: Paste Special menu) |
| Ctrl+V Diagram Lab fragment | Native fragment when OS clipboard has no image and in-memory clip policy applies |
| Ctrl+V in input/textarea | Native text editing |

**Precedence (proposal):** On sheet paste, if `clipboardData` contains inspectable **image** → import artwork. Else if in-memory `clip` non-empty **and** user invoked paste without OS image → `pasteFragment`. Else if `text/plain` → plain textbox. OS image wins over stale in-memory clip.

## 5. Risks

| Risk | Mitigation |
| --- | --- |
| `doc.symbols` growth | Reuse symbol def per asset checksum; prune unused defs on delete (existing `pruneAssets` patterns) |
| Fragment copy omits future paths | Extend `captureFragment` in UA1b |
| Dual representation confusion | Document mapping table (this doc) in architecture |
| Decorative block resize vs aspect | `lockAspect` on image shapes; match SymbolEditor fit rules |