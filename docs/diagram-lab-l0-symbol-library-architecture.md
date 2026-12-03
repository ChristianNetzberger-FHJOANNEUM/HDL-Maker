# Diagram Lab — L0 Symbol & Library Architecture (Contracts)

**Status:** L1a authorized — browser provider implemented; local/remote providers documented only.  
**Prerequisite:** W1 accepted (stub continuation), baseline `6e6a0e7`.  
**Related:** [diagram-lab-next-phase-w-l0-proposal.md](diagram-lab-next-phase-w-l0-proposal.md), [adr-universal-symbol-artwork-and-asset-architecture.md](adr-universal-symbol-artwork-and-asset-architecture.md), [component-library-system-architecture.md](component-library-system-architecture.md).

---

## 1. Goal

Smallest path to: **design a block → save as reusable symbol → place again → portable JSON reopen** — reference motif: scientific **signal generator / oscillator**.

L0 = contracts + inventory + L1 slice. **L1a accepted** (2026-12-02). L2a proposal prepared; **no** L2 implementation without freigabe.

---

## 2. Architecture inventory (code-backed)

| Area | Exists today | Reuse for L1 | Gap / risk |
| --- | --- | --- | --- |
| **SymbolDefinition** | `document.ts`: geometry, ports, shapes, labels, guides, `portPolicy`, `resizeAspect`, library metadata | **Yes** — canonical symbol body | Block→symbol **extraction** from arbitrary placed block not a single command; palette uses built-ins + user lib copies |
| **BlockInstance** | `Block` on sheet: `symbolId`, position, name, optional instance ports (`portPolicy: 'instance'`) | **Yes** | Must strip sheet-only state when saving definition (wires, selection, net names on instance) |
| **Shared vs instance ports** | `portPolicy`: `shared` (default, `applySymbol`) vs `instance` (per-block ports) | **Yes** — document in acceptance | Migrating a configured block must pick policy explicitly for scientific symbols |
| **Symbol artwork** | `SymbolShape` (rect, ellipse, line, polygon, text, **image**) + `SymbolFace.vue` | **Yes** | SVG-as-image already; **vector edit in symbol** = Symbol Editor (out of L1 minimum) |
| **ImageAsset** | Embedded base64, checksum dedup, mime whitelist | **Yes** for L2; L1 can defer new import | No generic `AssetRecord` yet — ADR already sketches future path |
| **Embedded symbols** | `doc.symbols[]` + `adoptLibrarySymbol` copy-on-first-place | **Yes** — portable default | Library file separate from diagram today = in-memory `JsonLibraryStorage` only |
| **LibraryStorage** | `JsonLibraryStorage` (Map), async `save/load/list` | **Adapter pattern** — swap file/ZIP later | **No durable user library file** wired in production UI path beyond session `void libraryStorage.save` |
| **DiagramStorage** | Project JSON serialize/parse | **Yes** | Sidecar libraries = future adapter, not new canonical model |
| **saveSymbolToLibrary** | Copies definition + `transferAssets`, id collision rules | **Core L1 op** | Saves **symbol editor** definition, not automatically “whole configured block snapshot” |
| **placeLibrarySymbol** | adopt + `instantiateSymbol` | **Core L1 op** | Already selfcheck-covered |
| **publishSymbolRevision** | Explicit revision bump for user library | **Reuse** for “update library entry” later | Distinct from silent overwrite on same id |
| **applySymbol** | Propagate shared definition pins to instances | **Keep** | Must not run implicitly on library save |
| **TransactionManager** | Sheet `edits().execute` | **All library mutations** | Library save currently partly **outside** sheet history — acceptable for catalog writes if documented |

**Surprise (W1-like):** Much of L1 **already exists** in core (`library.ts`, palette, `copyToUserLibrary`, symbol editor save). L1 is likely **wiring + UX + block→symbol contract**, not a greenfield library engine.

---

## 3. Proposed decisions (for approval)

### A. Unified Library Manager (CL0 + L1)

One milestone: **Library Manager** = browse built-in + user categories, save, place, remove — backed by `SymbolLibrary` + `LibraryStorage`.  
No second catalog mechanism.

### B. Symbol vs instance separation

| Lives on **SymbolDefinition** | Lives on **BlockInstance** | Never in library save |
| --- | --- | --- |
| width/height, shapes, labels, guides, symbol ports, `portPolicy`, resize rules | x/y, instance name, instance-only ports, presentation overrides | net ids, segments, labels on wires, selection, hierarchy navigation state |

**Block → symbol:** new operation (L1): extract definition from `block.symbolId` + optional instance port geometry, **new symbol id**, no diagram wires.

### C. Assets

Keep **ImageAsset** unchanged for L1. Document alias to future shared asset id for A/V.  
`transferAssets` + checksum dedup remain the only embed path.

### D. Portable documents

Default: **embedded** symbols + assets in diagram JSON (verified).  
Optional external library: storage adapter only; load merges via `adoptLibrarySymbol`.

### E. Static artwork (L2)

Imported media → `ImageAsset` + `shape.kind === 'image'`.  
Scaling: symbol-local coordinates; block resize respects `resizeAspect`.  
No connectivity in artwork layer.

### F. D5e / D5f

Target **self-contained SVG** export (embedded images as today).  
L0 choices must not require live library resolution in viewer.

---

## 4. Recommended first L1 package (smallest useful)

**Name:** L1a — “Save & place user symbol” (no new Symbol Editor scope).

| Step | User story | Reuse |
| --- | --- | --- |
| L1-01 | Save **current block’s symbol** (configured generic block) to user library | `saveSymbolToLibrary` + **new** `exportBlockAsLibrarySymbol(doc, blockId)` (or equivalent) |
| L1-02 | Persist user library across sessions | `LibraryStorage` file adapter (minimal) |
| L1-03 | Palette lists user category; place creates **independent** instance | `placeLibrarySymbol` |
| L1-04 | Save diagram JSON on another machine / reopen | existing serialize + embedded defs |
| L1-05 | Explicit “library update” remains `publishSymbolRevision`, not silent global push | existing |

**Defer to L2:** SVG/PNG import UI polish, full Library Manager shell, Symbol Editor expansion.

### L1 acceptance criteria (draft)

| ID | Criterion |
| --- | --- |
| L1-01 | Configure generic block (ports, size, name) → **Save to library** → appears in user list |
| L1-02 | Place from user library → new block, **new instance ids**, same geometry |
| L1-03 | Reload app / library file → symbol still listed |
| L1-04 | Save diagram → open elsewhere → placed instances render (embedded copy) |
| L1-05 | Editing library symbol does **not** mutate existing diagram instances until explicit update |
| L1-06 | Undo/redo on sheet unchanged; library writes do not corrupt sheet stack |
| L1-07 | W1 + INT-1 regression gates still pass |

---

## 5. Regression & extensibility

Preserve: embedded symbols, instance/shared port rules, explicit revisions, hierarchy, W1, INT-1, `probeWire` connectivity (including documented WIRE-CONN-1 backlog).

---

## 6. Deferred (explicit)

Library Manager polish UI, Symbol Editor V1, L2 artwork import, multimedia, ZIP storage, ERC, wire packages beyond W1, performance, Package B/C, **FA1 file access lifecycle** ([diagram-lab-file-access-audit.md](diagram-lab-file-access-audit.md)).

---

## 7. Decisions (accepted for L1a)

**Outcome:** L1a **shipped** — see [diagram-lab-l1a-acceptance.md](diagram-lab-l1a-acceptance.md).

| Topic | Decision |
| --- | --- |
| L1a scope | Minimal productive workflow only — no Library Manager redesign |
| `portPolicy` for generic scientific symbols | Default **`instance`** on block export; configurable per save |
| Persistence | **IndexedDB** in browser profile + JSON import/export backup |
| Local backend provider | Architecturally prepared (`LibraryStorage`); **not implemented** in L1a |
| Remote URL provider | Documented future provider; **not implemented** in L1a |

---

## 8. Universal Library System (providers)

One canonical model (`SymbolDefinition`, `SymbolLibrary`, `LibraryStorage`). Additional sources are **providers**, not parallel catalog engines.

| Provider | Role | L1a |
| --- | --- | --- |
| **Built-in** | Read-only standard catalogs (`builtinLibraries`) | Unchanged |
| **Browser** | User symbols in IndexedDB (`IndexedDbLibraryStorage`) | **Implemented** |
| **Publication (same-origin)** | Static JSON + assets co-hosted with course scriptum (Nuxt/Vercel); read-only | **Planned** — see [diagram-lab-library-publication-education.md](diagram-lab-library-publication-education.md) |
| **Local workspace** | FastAPI / files / Git / large assets | Future |
| **Remote URL (advanced)** | Arbitrary HTTPS catalogs, CORS, cache, explicit refresh | After publication milestone |

**Browser storage caveats:** IndexedDB is scoped to **origin** (scheme, host, port) and **browser profile**. Use export/import for portability; prefer one stable production origin.

**Future remote libraries (documentation):** version fields, checksums, local cache, explicit updates, read-only default, no automatic execution of downloaded HDL/Python/JS, SVG/asset sanitization as today. Students use published JSON **without** a local backend.

**Palette UX (progressive):** built-ins shown as `Standard — …`; user library **My Library**. Additional providers appear as more library rows later — no palette redesign required.

---

## 9. L1a implementation map

| Mechanism | Location |
| --- | --- |
| `exportBlockAsLibrarySymbol` | `diagram-lab/src/core/libraryExport.ts` |
| IndexedDB storage | `diagram-lab/src/core/indexedDbLibraryStorage.ts` |
| UI load/save/import/export | `DiagramStage.vue`, `SymbolPalette.vue` |
| Acceptance | [diagram-lab-l1a-acceptance.md](diagram-lab-l1a-acceptance.md) |

---

## 10. Documentation touchpoints

Strategic vision docs remain source for multimedia/Obsidian.  
[diagram-lab-l1a-acceptance.md](diagram-lab-l1a-acceptance.md) consolidates L1-01…L1-07 with L1a-01…L1a-17.  
Course scriptum and static library publication: [diagram-lab-library-publication-education.md](diagram-lab-library-publication-education.md).

---

## 11. UR0 — macros in the same catalog infrastructure

**Investigation (not L1 scope):** Extend `LibraryStorage` / browser UI to list **macros** (`PortableFragment`) alongside symbols — schema v2 or typed sections in one `SymbolLibrary` JSON. Reuse categories, search, export/import, IndexedDB adapter.

`Fragment` today lacks embedded symbols/assets — ML1 must close that gap before course-scale macro libraries. Details: [diagram-lab-universal-design-reuse-and-macro-library-architecture.md](diagram-lab-universal-design-reuse-and-macro-library-architecture.md) §4–§7.

**Do not** replace L1a symbol acceptance paths when adding macros.