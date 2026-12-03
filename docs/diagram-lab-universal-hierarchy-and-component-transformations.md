# Diagram Lab — Universal Hierarchy and Component Transformations

**Status:** Investigation + WS1-Fix1 implementation (tabs only).  
**Baseline:** `4c31547`.

---

## 1. Verified existing core operations

| User-facing intent | Core function | UI in `DiagramStage.vue` | Tests |
| --- | --- | --- | --- |
| **Make Hierarchy** (extract) | `extractComponent`, `previewExtract` | Extract component + preview panel | `selfcheck` d4d* suite |
| **Flatten Hierarchy** | `expandComponent`, `previewExpand` | Expand (context on instance) | `selfcheck` d4d* |
| **Make Unique** | `makeUnique` | Make unique | `selfcheck` d4d* |
| **Clone component definition** | `duplicateComponent` | (limited / internal) | `selfcheck` |
| **Open as diagram** | `openAsDiagram`, `createImplementation` | Open As flow | `selfcheck` openAs |
| **Rename definition** | `renameComponent` | Properties | partial |
| **Edit shared definition** | Navigate + `TransactionManager` | Hierarchy / tabs | navigation tests |
| **Place library symbol** | `placeLibrarySymbol` | Palette | L1a/L2a |
| **Publish symbol revision** | `publishSymbolRevision` | Symbol editor (frozen) | L2a |

**Conclusion:** Make Hierarchy and Flatten Hierarchy **exist as canonical project mutations** in `diagram-lab/src/core/hierarchy.ts` (~965 lines). Missing pieces are primarily **unified UX**, definition-based workspace, and general-content eligibility — not a greenfield engine.

---

## 2. Make Hierarchy — verified contract (`extractComponent`)

**Preconditions (verified):**

- ≥2 blocks selected on a sheet (`previewExtract` refuses single block).
- Boundary nets classified: `internal` | `cross` with port side inference.
- Free stub on boundary → **refused** (d4d ambiguous extract test).

**Effects (verified):**

- New `component` + child `DiagramDocument` with moved blocks, nets, segments, junctions.
- Parent sheet: selection replaced by one instance block + interface ports from crossing nets.
- Port names derived from **net names** at extraction time (`ExtractPortPlan`).
- `TransactionManager`: one atomic project command; undo restores flat sheet.

**Connectivity model (verified):** Instance ports use `interfacePortId` + bindings to symbol pins — ids, not string equality (`interface.ts`, `makeUnique` remaps).

**Gaps vs future universal hierarchy:**

- No first-class support for **graphics-only** selections without ports (may work if no crossing nets; needs dedicated eligibility rules).
- No automatic Make Hierarchy from mixed artwork (UA1 objects not implemented).
- UI copy says “Extract component” not “Make Hierarchy”.

---

## 3. Flatten Hierarchy — verified contract (`expandComponent`)

**Preconditions:** Instance has diagram implementation; `previewExpand` validates.

**Effects:** Inlines child diagram into parent at instance origin; remaps port/net ids via interface; removes instance block; **other instances unchanged**.

**Non-guarantee (verified design):** Geometry is shifted by instance placement; exact wire routes may differ deterministically but are not bit-identical to pre-extract layout.

**Round-trip:** Logical connectivity preserved in selfcheck; not full geometric identity.

---

## 4. Transaction architecture (verified)

All hierarchy mutations use `ProjectResult` + `cloneProject` + full project replace via `TransactionManager.transact` from UI.

**Pattern for future operations:** One transaction per structural command; no partial sheet writes; library publish remains separate persistence with its own failure semantics (L2a).

---

## 5. Boundary ports and nets (verified structures)

| Layer | Fields |
| --- | --- |
| Parent sheet port | `interfacePortId`, `blockId`, `symbolPortId` via bindings |
| Component definition | `ports[]` logical interface |
| Child boundary block | Connector ports mapped to interface |
| Nets | Stable `netId`; name is display |

`inspectExtract` builds `AnalyzedNet` roles: `in`, `out`, `split`, `bridge` — used for segment/junction splitting.

---

## 6. Canonical authoring operations (relationship matrix)

| Operation | Mutates | Preserves |
| --- | --- | --- |
| Make Symbol (UA4, future) | Library symbol geometry | No implementation doc |
| Make Hierarchy | Project + new impl doc | External connectivity semantics |
| Flatten | Parent sheet geometry | Other instances + shared definition |
| Make Unique | New component + doc | Other instances |
| Publish Component (future) | External library | Project definitions unless explicit |
| Edit Component | Shared impl doc | All instances |
| Place Component | Sheet instance | Definition |

Shared infrastructure candidates: selection → id sets, `cloneProject`, `adoptLibrarySymbol`, `createId`, cycle detection (`findCycles`), `validateProject`.

---

## 7. Recommended implementation packages (post WS1 acceptance)

| Priority | Package | Rationale |
| --- | --- | --- |
| 1 | WS1 checkpoint after Fix1 manual acceptance | Stable workspace |
| 2 | WS2 independent contexts | Dirty/save |
| **3** | **H1 — Hierarchy UX polish** | Reuse `extract`/`expand`; rename/commands; eligibility for non-net content |
| 4 | Project-local palette provider | Zero new storage |
| 5 | Make Unique UX + catalog exposure | Core exists |
| 6 | UA1 artwork/text | Enables H2 pilot |
| 7 | UA2–UA3 authoring | Symbol parity |
| 8 | Portable hierarchical publish | Extends library JSON |
| 9 | Presentation viewport | Viewer-derived |

User-preferred early hierarchy (items 3–4) is **consistent with codebase reuse** — not blocked by UA2 if limited to existing electrical + block model.

---

## 8. Unresolved model questions

1. Graphics-only hierarchy without boundary block — allow empty interface component?
2. Recursive flatten — single transaction or stepped?
3. Publication of nested component trees — depth limits / cycle packaging.
4. Interface rename propagation to open instances (today: explicit bindings).

---

## 9. WS1-Fix1 implementation note (verified)

Editor tabs keyed by `projectId:doc:documentId`; `viewMemory` uses the same key (per-definition viewport). Hierarchy path remains in `navigation.steps` and breadcrumbs.

Selection policy: **cleared** when `documentId` changes; **restored from memory** when navigating within the same definition (including U1 ↔ U2).