# Diagram Lab — Component Variants Architecture

**Status:** Architecture investigation (approved direction, no implementation in this package).  
**Baseline:** `4c31547` (L2a-T); WS1-Fix1 in working tree (uncommitted).  
**Related:** [diagram-lab-universal-hierarchy-and-component-transformations.md](diagram-lab-universal-hierarchy-and-component-transformations.md), [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md).

---

## 1. Three component maturity levels (proposed taxonomy)

| Level | Scope | Implementation | Library revision |
| --- | --- | --- | --- |
| **Generic block / symbol** | Sheet-local or palette | Optional `symbolId` only | Optional (`lib_user`) |
| **Hierarchical block (project component)** | Project-local | `component.implementation: diagram` | N/A (owned by project) |
| **Reusable library component** | Cross-project | Packaged symbol + optional impl | Explicit revision |

**Verified in code:** `DiagramProject.components[]` with `implementation.kind` (`none` | `diagram` | …), `bindings`, interface ports — `diagram-lab/src/core/component.ts`, `interface.ts`.

---

## 2. Identity model (must remain stable)

| Concept | Representation | Verified |
| --- | --- | --- |
| Instance name | `block.name` (e.g. U2) | Yes — shown in Properties **Instance** |
| Component definition | `component.id`, `component.name` | Yes — **Component** section; rename via `renameComponent` |
| Display text | `block.displayText` | Yes — independent of instance/component names |
| Symbol definition name | `SymbolDefinition.name` | Yes — read-only hint in Properties when bound |
| Document | `DiagramDocument.id` | Yes |
| Symbol | `SymbolDefinition.id` | Yes |
| Library entry | `SymbolLibrary` + revision fields | Yes (`library.ts`) |
| Hierarchy path | `InstanceStep[]` in `HierarchyLocation` | Yes (`navigate.ts`) |

Renaming a component (`renameComponent` in `hierarchy.ts`) changes display strings, not internal ids.

---

## 3. Project-local catalog (proposed, not implemented)

**Decision:** Expose project components as a **derived view** in the existing Library Browser — not a second IndexedDB catalog.

| Source | Provider |
| --- | --- |
| Standard libraries | `builtinLibraries()` |
| My Library | IndexedDB `lib_user` |
| **Project Components** | Derive from `project.components` where `implementation.kind === 'diagram'` |

**Visual distinction (TBD):** Badge/icon for hierarchical component vs palette symbol — must not rely on color alone.

---

## 4. Make Unique vs shared definition (verified behavior)

`makeUnique` (`hierarchy.ts`) shallow-clones one component definition + implementation document, reassigns **one** instance, preserves others on the original definition. Matches user workflow; automated coverage in `selfcheck.ts` (d4b extract/unique/expand suite).

**Not authorized:** implicit unshare on edit; Deep Clone.

---

## 5. Publish Component (investigation)

**Today:** `saveSymbolToLibrary`, `publishSymbolRevision`, `placeLibrarySymbol` package **symbols** and assets, not full hierarchical implementations.

**Gap for portable hierarchical components:**

- Nested `components[]` and `documents[]` subgraph
- Interface port renaming independent of parent net names
- Boundary block + `interfacePortId` bindings (`interface.ts`)
- Asset closure (`adoptLibrarySymbol`)

**No new library format** authorized; extend existing JSON library + project serialization.

---

## 6. Design reuse tiers (UR0)

| Tier | Mechanism | Sharing |
| --- | --- | --- |
| Group | `BlockGroup` | Sheet-local |
| Macro | `PortableFragment` in library (ML1) | Copy on place |
| Symbol | `SymbolDefinition` | Definition + instances |
| Component | `ComponentDefinition` + impl | Reference; Make Unique for variant |

Progressive evolution (Group → Macro → Symbol → Hierarchy → Publish): [diagram-lab-universal-design-reuse-and-macro-library-architecture.md](diagram-lab-universal-design-reuse-and-macro-library-architecture.md) §9.

---

## 7. Open decisions requiring user approval

1. Default tab label for nested sheets: component name vs instance path (WS1-Fix1: **component name**).
2. Whether project-local catalog shows `implementation.kind !== 'diagram'` components.
3. Publication UX: single “Publish component” vs separate symbol/impl steps.
4. Deep Clone scope and milestone placement.