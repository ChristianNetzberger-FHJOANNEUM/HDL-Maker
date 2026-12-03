# Diagram Lab — Universal Design Reuse, Macro Library and Component Evolution (UR0)

**Status:** Architecture investigation and planning (**UR0**). **G1/G2 + Fix1–Fix3 accepted** (local checkpoint) — fragment pipeline ready for **ML1** planning; **ML1** not authorized for implementation.  
**Baseline:** H1a accepted (`6167c11`); G0 [diagram-lab-group-ungroup-architecture.md](diagram-lab-group-ungroup-architecture.md).  
**Related:** [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md), [diagram-lab-component-variants-architecture.md](diagram-lab-component-variants-architecture.md), [diagram-lab-universal-hierarchy-and-component-transformations.md](diagram-lab-universal-hierarchy-and-component-transformations.md), [diagram-lab-l0-symbol-library-architecture.md](diagram-lab-l0-symbol-library-architecture.md), [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md).

**Principle:** One **unified Diagram Editor**, one **canonical project/sheet model**, one **transaction history** per project. No separate macro editor, group editor, or second drawing engine.

---

## 1. Strategic objective

Support a progressive design path:

**Draw → Group → Reuse (copy) → Abstract (symbol / hierarchy) → Publish (library) → Parameterize (future)**

Four reuse semantics coexist (user taxonomy):

| Kind | Definition sharing | Typical placement | Library |
| --- | --- | --- | --- |
| **Group** | No — sheet-local membership | Members stay visible on same sheet | No (unless saved *as* macro) |
| **Macro** | No — each place is an independent copy | Paste-like | Yes (My Library) |
| **Symbol** | Yes — `SymbolDefinition` | Instance block | Yes |
| **Hierarchical component** | Yes — `ComponentDefinition` + impl doc | Instance block | Project (H1b); portable later (ML2) |

**Design Fragment** (umbrella term): any portable, named bundle of diagram content regardless of library type. Macros are **persistent portable fragments**; clipboard is **transient**.

Reference tools (concepts only, not full parity): KiCad Design Blocks (inline / sheet / grouped place), EPLAN macros (editable fragments, placeholders), Figma components + Detach Instance, HDL Designer hierarchy + library.

---

## 2. Verified existing capabilities

| Capability | Location | Reuse for UR |
| --- | --- | --- |
| Persistent groups | `BlockGroup`, `groupBlocks`, `ungroup` (`document.ts`, `edit.ts`) | G1/G2 |
| Group duplicate | `duplicateGroup` | G2; independent ids verified (`selfcheck` ~403) |
| Fragment capture/paste | `captureFragment`, `pasteFragment` (`edit.ts`) | ML1 foundation |
| In-memory clipboard | `DiagramStage.vue` (`clip`, `copySelection`, `paste`) | ML1 UX pattern |
| Block duplicate | `duplicateBlocks` | Group + macro placement |
| Group translation | `moveBlocksGroup`, `applyBlockPlacements` (`geometry.ts`, OPT4) | G1 drag; G3 transform |
| Make Hierarchy / Flatten | `hierarchy.ts` | Component evolution |
| Make Unique | `makeUnique` | Figma-like detach at component level |
| Rename component | `renameComponent` | H1a |
| Symbol library | `SymbolLibrary`, `LibraryStorage`, IndexedDB path (L1a) | Catalog shell for ML1 |
| Save / place symbol | `saveSymbolToLibrary`, `placeLibrarySymbol` | Symbol path only today |
| Asset embed | `transferAssets`, `adoptLibrarySymbol` | Macro/symbol closure |
| Project tabs | WS1 `sheetTabs.ts` | Cross-sheet paste (same project) |
| Transactions | `TransactionManager` + `projectSheetAdapter` | All mutations |

---

## 3. Missing capabilities (verified gaps)

| Gap | Impact |
| --- | --- |
| Group-aware selection / ungroup UX | G1 |
| Named transactions for Group/Ungroup | G1 |
| `Fragment` without symbol/asset closure | Blocks paste with `symbolId` only if symbol already on sheet |
| No strokes/junctions in `Fragment` | Scientific ink not in macro v0 |
| No `groups[]` in fragment — only `groupName` on exact-match capture | Partial group metadata |
| `componentId` copied on paste — **reference**, not copy | Macro must strip or remap + optional subgraph |
| No library entry type for macros | `SymbolLibrary` is symbol-only (`LIBRARY_SCHEMA = 1`) |
| No “Save selection as macro” UI | ML1 |
| Portable hierarchical component package | ML2 (`component-variants` §5) |
| Group resize / rotate / scale | G3 |
| Inline linked component (vision) | ML4 |
| Parameter placeholders | ML3 |

---

## 4. Canonical fragment contract (verified today)

### 4.1 Transient `Fragment` (`edit.ts`)

```typescript
export type Fragment = {
  blocks: Block[]
  ports: Port[]
  nets: Net[]
  junctions: Junction[]
  segments: Segment[]
  labels: Label[]
  groupName: string | null // deprecated
  group: FragmentGroup | null
}
```

### 4.2 Capture closure (`captureFragment`)

**Included (verified):**

- Selected **blocks** (property snapshot, including `symbolId`, `componentId`, styles, display text).
- **Ports** on those blocks.
- **Port↔Port** segments wholly inside selection.
- **Attached Port↔Free stubs** (`attachedStubsForBlocks`) even if not selected.
- **Nets** cited by captured segments.
- **Labels** anchored to captured segments.
- **Junction-bridged** segments reached from selected ports (G1/G2 closure — port↔junction, junction↔port, stubs).
- **`group` / `groupName`** if one `BlockGroup` exists whose `blockIds` set **equals** selection (exact match).

**Excluded (verified):**

- `symbols[]`, `assets[]` (definitions not embedded).
- `strokes`, free-standing labels.
- Full `groups[]` record ids; paste recreates one group from `Fragment.group` when `created.length > 1`.
- External port↔port wires (selfcheck S3 B5).
- Component **definitions** and implementation **documents** (only instance `componentId` pointer may remain).
- Insertion origin metadata (paste applies caller-supplied `dx`, `dy` only).

### 4.3 Paste semantics (`pasteFragment`)

- **New ids** for blocks, ports, junctions, segments, nets (internal wires), labels, new group id if group recreated (G1/G2: junction `netId` aligned via fragment net map on paste).
- **Stub segments:** `ensureNetByName` — may join **existing sheet nets by name** (D5c.5); **not** suitable for silent macro place without explicit collision policy (Addendum §23).
- **Unwired component symbol pins:** omitted on paste (same rule as `duplicateBlocks`).
- **Independent copy:** each paste is a new island of geometry; repeated paste from same clipboard reuses **same source fragment object** in memory with incrementing offset (`DiagramStage` `clipPasteCount`).

### 4.4 Verdict: sufficient for ML1?

| Use case | Ready? |
| --- | --- |
| Same-sheet / same-project macro of plain blocks + internal wires | **Mostly** — extend capture for symbols-on-sheet |
| Multi-symbol with embedded assets | **No** — need symbol + asset closure in portable envelope |
| Hierarchical instances in macro | **No** — need policy: strip `componentId` or embed component subgraph |
| Strokes / ink | **No** |
| Cross-project portable JSON macro | **No** — need `PortableFragment` file format + library schema extension |

**Proposal:** ML1 = **`PortableFragment`** wrapping today’s `Fragment` plus:

- `symbols: SymbolDefinition[]`
- `assets: ImageAsset[]`
- Optional `origin: { x, y }` (bounding-box anchor for place-at-cursor)
- Library metadata: `name`, `categoryId`, `description`, `kind: 'macro'`, `revision`

Do **not** fork a second geometry model; serialize the same arrays the sheet already uses.

---

## 5. Copy versus reference semantics

| Policy | Mechanism today | User-visible effect |
| --- | --- | --- |
| **Place as copy** | `pasteFragment`, `duplicateGroup`, macro place (future) | New ids; no link to source |
| **Place as reference** | `componentId` on block; `instantiateComponent` | Edit impl doc → all instances |
| **Place symbol** | `placeLibrarySymbol` + `libraryId` on symbol | Revision adopt via L2 patterns |
| **Make Unique** | `makeUnique` | One instance breaks away to new definition |
| **Place as group** | Optional post-step after paste (`groupBlocks`) | Organizational only |

**Library revision:** External library changes must **not** auto-mutate open projects (existing L1a/L2a policy). Explicit revision adoption only.

**Future inline component (ML4):** Shared definition rendered expanded on sheet — requires instance overrides, selection rules, and revision semantics. **Vision only.**

---

## 6. Dependency closure requirements

For **Save as Macro** / portable publication:

| Dependency | Symbol macro | Engineering macro | Hierarchical component (ML2) |
| --- | --- | --- | --- |
| Block geometry | Yes | Yes | Yes (instance shell) |
| Symbol definitions | Yes | Yes | Yes |
| Image assets | Yes | If cited | Yes |
| Internal nets/segments | Optional | Yes | Yes (child doc) |
| Component subgraph | No | Policy | Yes — transitive `components[]` + `documents[]` |
| Interface / boundary | No | If instances | Yes |
| External net attachment points | No | Explicit ports only | Via interface ports |

**Cycle prevention:** Reuse `findCycles` on place. **Net-name collision:** On macro place, default = **new anonymous nets** for internals; stubs use **rename or refuse** — never auto-merge unrelated trunks by name without user confirm (align with W1/D5c.5 lessons).

---

## 7. Library catalog integration (unified browser)

**Target (investigation):** One browser UI with typed entries:

| Type | Provider (proposed) | Status |
| --- | --- | --- |
| Built-in symbols | `builtinLibraries()` | **Exists** |
| My Library symbols | IndexedDB `lib_user` | **L1a** |
| **Macros** | Extend `SymbolLibrary` or parallel `fragments[]` with shared `LibraryStorage` | **ML1** |
| Project components | Derived from `project.components` | **H1b** |
| Portable components | ML2 package format | **Future** |
| Course / URL | New `LibraryStorage` adapter | **Future** |

**Option A (preferred for ML1):** Extend `SymbolLibrary` schema v2 with `macros: PortableFragment[]` and entry `kind` on browse rows — one storage file, one IndexedDB record.

**Option B:** Separate `MacroLibrary` type, same `LibraryStorage` interface — two catalogs in browser tabs.

**Do not** replace L1a symbol storage without migration plan.

---

## 8. Storage provider independence

`LibraryStorage` (`library.ts`) is already provider-agnostic (`save` / `load` / `list`). Content types must not assume IndexedDB only.

| Provider | Macros | Components |
| --- | --- | --- |
| Built-in | Seed illustrations (future) | No |
| IndexedDB | My macros | N/A |
| Project | N/A | H1b derived view |
| JSON file export | Same as library export | ML2 bundle |
| Remote URL | Read-only fetch + cache | Course packs |

Saved **diagram JSON** must remain self-contained when embedded symbols/assets are used (existing portable document rule).

---

## 9. Progressive component evolution (reuse map)

| User step | Canonical command | Notes |
| --- | --- | --- |
| Select → Group | `groupBlocks` | Sheet-local |
| Group → duplicate | `duplicateGroup` | Independent copy (G2) |
| Selection → copy reuse | `captureFragment` / `pasteFragment` | Transient; macro = persist envelope |
| Selection → macro | Save portable fragment → ML1 | Copy semantics |
| Selection → symbol | Block→symbol + `saveSymbolToLibrary` (partial today) | UA4 |
| Selection → hierarchy | `extractComponent` | Not Ungroup; creates component |
| Instance → unique variant | `makeUnique` | Shallow clone |
| Hierarchy → flat | `expandComponent` | Not Ungroup |
| Macro place → hierarchy | User selects pasted blocks → Make Hierarchy | Natural pipeline |
| Component → library | ML2 | Package subgraph |

**Forbidden equivalences:** Ungroup ≠ Flatten; Make Symbol ≠ Make Hierarchy.

---

## 10. Group transformations (G3 — not G1/G2)

G1/G2 must guarantee **independent identities** on `duplicateGroup` / `pasteFragment` / `duplicateGroup` path (new `grp` id, new `blk` ids).

**G3 investigation topics:**

- Anchor-based uniform scale for **decorative** / `diagramRole: 'decorative'` sets.
- Functional blocks: move/copy only unless port-aware scale contract exists.
- Orthogonal wire refresh after scale — reuse `applyBlockPlacements` research, not ad-hoc SVG stretch.
- Locked members: refuse transform or transform unlocked subset only.

| Transform | Graphical group | Schematic group | PCB (future) |
| --- | --- | --- | --- |
| Translate | Yes | Yes | Yes |
| Copy | Yes | Yes | Yes |
| Proportional scale | Yes (G3) | Conditional | Generally no |
| Rotate | G3+ | With port rules | Design rules |

---

## 11. Conceptual pilots (acceptance drivers)

| Pilot | Validates |
| --- | --- |
| **M1** Oscillator illustration (SVG + LaTeX + rect) | Macro + symbol; UA1 objects when available |
| **M2** BPSK transmitter fragment | Macro → edit → Make Hierarchy |
| **M3** Synchronizer / debouncer | Electrical connectivity + Make Unique |
| **M4** Layout fragment | G3 + constraints (vision) |
| **M5** Educational panel (text + plots) | Multi-type fragment closure |

Common infrastructure: **fragment + library + transactions + unified browser**.

---

## 12. Recommended incremental packages

| Package | Scope | Depends | Est. effort (reuse-heavy) |
| --- | --- | --- | --- |
| **G1** | Group selection, ungroup UX, tx labels, inspector | G0 | **Small** — mostly UI |
| **G2** | Copy/duplicate/delete/paste respects groups; invariants | G1 | **Small–medium** |
| **H1b** | Project components in browser | H1a | **Medium** — derived view |
| **ML1** | `PortableFragment`, Save/Place macro, schema v2 or parallel catalog | G2, L1a storage | **Medium** — core exists |
| **G3** | Transform policies | G2, OPT4 geometry | **Large** |
| **UA1** | Non-block artwork as first-class | — | Enables M1 strokes in macros |
| **ML2** | Portable hierarchical component | H1b, interface | **Large** |
| **ML3** | Parameter placeholders | ML2 | **Vision** |
| **ML4** | Inline linked component | WS2? | **Vision** |

**Ordering recommendation:**

1. **G1/G2** — **complete** (accepted); principles: canonical fragment, source immutability, scoped refresh.  
2. **H1b** and **ML1** in parallel if staffing allows — ML1 blocked only on portable envelope + library schema, not on greenfield editor.  
3. **WS2** when tab/context stabilization is needed for heavy cross-sheet authoring.  
4. **G3** after G2 + UA1 clarity on scalable object kinds.

**ML1 early path:** If `PortableFragment` = `Fragment` + symbol/asset dedupe from selected blocks’ `symbolId` closure, **first macro milestone may land immediately after G2** without waiting for UA2–UA5.

---

## 13. Design efficiency evaluation

| Metric | Assessment |
| --- | --- |
| Reused production code | **High** — fragment, library, hierarchy, transactions, WS1 |
| New models | **Low** — one envelope type + library schema bump |
| Editing engines | **One** — no new engine |
| Rendering engines | **One** — `SymbolFace` / `diagramPresentationBuild` |
| User steps to reuse | Group (G1) → Save macro (ML1) → optional hierarchy — aligned with KiCad/EPLAN mental model |
| Risk of over-abstraction | Mitigated by shipping ML1 as “serialized paste” before ML2 component packaging |

---

## 14. Risks and open decisions

1. **Fragment stub + `ensureNetByName`** on macro place — require collision UI.  
2. **`componentId` in pasted blocks** — default strip for macros?  
3. **Library schema versioning** — v2 vs sidecar macro library.  
4. **Exact-match `groupName` capture** — G2 should store full `BlockGroup` in portable macro.  
5. **Cross-sheet paste with missing symbols** — must embed definitions in portable macro.  
6. **Deep clone** — explicit command only; never implicit on macro place.  
7. **Inline component** — defer until WS2/instance override design exists.

---

## 15. G1/G2 scope protection (reminder)

- Implement **only** G0 follow-up group UX and editing integration per [diagram-lab-group-ungroup-architecture.md](diagram-lab-group-ungroup-architecture.md).  
- **No** G3 transform, **no** ML1 save/place, **no** model refactor for hypothetical ML4.  
- **G1/G2 code** accepted — see [diagram-lab-g1-g2-acceptance.md](diagram-lab-g1-g2-acceptance.md). **ML1** remains out of scope until separately authorized.

---

## 16. Automated test proposals (future)

| Area | Test idea |
| --- | --- |
| G2 | Paste macro-like fragment twice → distinct `grp` ids; edit one group membership ≠ other |
| ML1 | Round-trip `PortableFragment` JSON → place → undo |
| ML1 | Place macro with SVG asset → render + INT-1 clean |
| Evolution | Macro place → Make Hierarchy → single component; Flatten ≠ Ungroup |
| Reference | Paste block with `componentId` → two instances, one definition (document current behavior) |

---

## 17. Document cross-references

Updates applied in sibling docs (§UR0 addendum): group architecture §18+, component variants §7, hierarchy §8, L0 §10, unified authoring §11, stability roadmap package table.