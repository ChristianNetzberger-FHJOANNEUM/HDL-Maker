# Diagram Lab — Group/Ungroup Architecture (G0 Investigation)

**Status:** G0 (`c11da92`). **G1/G2 + Fix1–Fix3 accepted** — [diagram-lab-g1-g2-acceptance.md](diagram-lab-g1-g2-acceptance.md) (local checkpoint; no push).  
**Baseline:** H1a accepted on top of WS1 `4c30b97`.  
**Related:** [diagram-lab-universal-hierarchy-and-component-transformations.md](diagram-lab-universal-hierarchy-and-component-transformations.md), [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md), [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md).

---

## 1. Executive answers

| Question | Answer |
| --- | --- |
| Are Group/Ungroup already implemented? | **Partially.** Persistent `BlockGroup` records and core commands exist; toolbar wiring and undo work. **Selection, discovery, and editing semantics are not product-complete.** |
| Why do toolbar buttons feel nonfunctional? | Groups are **invisible metadata** (no hull, no click-to-select-group, no inspector). Ungroup requires **every member block selected** at once. No keyboard shortcuts. Users get at most a status line. |
| Reuse group translation? | **Yes.** `moveBlocksGroup` / `applyBlockPlacements` (OPT4.x) is the authoritative multi-block move with topology-aware wire refresh — independent of `BlockGroup`. |
| Persistent model extension required? | **No new schema for G1.** Canonical `DiagramDocument.groups: BlockGroup[]` already exists (alternative A). Work is **behavior + UX**, membership invariants, and non-block members (deferred). |
| Share with Make Hierarchy? | **Extract/expand/move analysis** only. Never conflate Ungroup with Flatten. `extractComponent` already splits/promotes `BlockGroup` records when selection straddles members. |
| Smallest coherent implementation? | **G1:** selection semantics + named transactions + inspector hint; **G2:** duplicate/delete/copy integration; strokes/labels membership **deferred**. |
| Ordering vs H1b / WS2? | **G1 before or parallel with H1b** if the repo already has the model (recommended: finish G1–G2 shortly after H1a, **before** WS2). H1b is independent. UA1 may add new object kinds that need group membership rules later. |

---

## 2. Verified source-code inventory

### 2.1 Persistent model

| Item | Location | Status |
| --- | --- | --- |
| `BlockGroup` type | `diagram-lab/src/core/document.ts` (`id`, `name`, `blockIds[]`) | **Fully implemented** |
| `DiagramDocument.groups` | same file; serialized in `serializeDocument` / `parseDocument` | **Fully implemented** |
| Comment contract | “A group is a set of block ids. It has no geometry of its own.” | **Documented in code** |

Blocks are **not** duplicated inside groups; membership is by reference only (matches user’s preferred architecture).

### 2.2 Core commands

| Function | File | Status |
| --- | --- | --- |
| `groupBlocks(doc, blockIds)` | `edit.ts` | **Fully implemented** — creates group when ≥2 valid block ids |
| `ungroup(doc, groupId)` | `edit.ts` | **Fully implemented** — removes record only |
| `duplicateGroup(doc, groupId, dx, dy)` | `edit.ts` | **Fully implemented** — `duplicateBlocks` + new group id |
| `duplicateBlocks` | `edit.ts` | **Fully implemented** — internal port–port wires + attached stubs |
| `captureFragment` / `pasteFragment` | `edit.ts` | **Partially** — preserves `groupName` on paste when selection exactly matches a group |
| `deleteBlocks` | `edit.ts` | **Fully implemented** — prunes group `blockIds` |
| `snapBlocks` (multi) | `edit.ts` | **Fully implemented** — uses `moveBlocksGroup` |

### 2.3 Multi-block geometry (reuse)

| Function | File | Status |
| --- | --- | --- |
| `moveBlocksGroup` | `geometry.ts` | **Fully implemented** |
| `applyBlockPlacements` | `geometry.ts` | **Fully implemented** — rigid closure, stub follow, segment refresh (OPT4.x) |
| Group drag preview | `DiagramStage.vue` (`applyGroupBlockDragPreview`, gesture + `TransactionManager`) | **Fully implemented** for **current selection**, not for implicit group expansion |

### 2.4 UI / interaction (post–G1/G2)

| Surface | Location | Status |
| --- | --- | --- |
| Toolbar **Group** / **Ungroup** | `DiagramStage.vue` | **G1** — `data-group-action`, labeled transactions |
| `groupSelection` / `ungroupSelection` | `DiagramStage.vue` | **G1** — ungroup via `activeGroup` or wholly contained groups |
| Selection | `onNodeClick`, marquee | **G1** — member → whole group; **Alt+click** single member; `expandSelectionToCompleteGroups` |
| Group outline | SVG `data-group-outline` | **G1** |
| Inspector | `data-group-inspector` | **G1** — name + member count |
| Context menu Group/Ungroup/Duplicate | `DiagramStage.vue` | **G1/G2-Fix2** — `applyBlockContextSelection`; Duplicate uses `duplicateSelection` |
| `duplicateSelection` / Shift+drag | `DiagramStage.vue` | **G2** — `duplicateGroup` when selection matches one group |
| Copy/paste | `captureFragment` / `pasteFragment` | **G2** — junction closure + group metadata (see acceptance doc) |
| Keyboard shortcuts | — | **Still missing** (Ctrl+G deferred) |
| Vue Flow parent nodes | — | **Not used** (no `parentId`) |

### 2.5 Project mode / transactions

`projectSheetAdapter.execute` (`DiagramStage.vue` ~617) wraps sheet edits in `TransactionManager.transact('Edit', …)`. Group/Ungroup therefore **do** create undo steps in project mode, but with a **generic** transaction label `"Edit"`, not `"Group"` / `"Ungroup"`.

### 2.6 Hierarchy integration

| Area | File | Status |
| --- | --- | --- |
| Extract splits groups | `hierarchy.ts` ~419–434 | **Fully implemented** |
| Flatten copies groups | `hierarchy.ts` ~776–779 | **Fully implemented** |
| `makeUnique` / `remapDocument` | `hierarchy.ts` ~855–858 | **Fully implemented** — remaps group ids and block ids in child docs |
| Extract on **group object** | — | **N/A** — groups are not selectable entities |

### 2.7 Tests and fixtures

| Test | Location | Coverage |
| --- | --- | --- |
| `groupBlocks` + `duplicateGroup` + undo + JSON reload | `selfcheck.ts` ~397–406 | **Core model** |
| Extract moves intact groups | `selfcheck.ts` d4d ~1923 | **Hierarchy + group** |
| `generalProject()` pre-built group | `references.ts` ~624 | **Fixture** (Read + Keep) |
| OPT4a / OPT41 / gesture baseline | `opt4a*`, `opt41*`, `gestureBaselineSelfcheck.ts` | **Group translation** (geometry only) |
| Toolbar Group/Ungroup browser | — | **Missing** |

### 2.8 Classification summary

| Category | Items |
| --- | --- |
| Fully implemented | Model, serialize, group/ungroup/duplicate/delete, hierarchy remapping, multi-block drag geometry |
| Partially implemented | Toolbar commands, duplicate-as-group eligibility, paste group name |
| UI placeholder (behavioral) | Ungroup enablement without valid selection; no visual feedback |
| Missing | Group-aware selection, nested groups, non-block members, shortcuts, inspector, dedicated transaction labels, browser tests |

---

## 3. Root cause of observed nonfunctional behavior

1. **No perceptible effect after Group** — JSON gains a `groups[]` entry; canvas unchanged. User cannot see or reliably re-select the set except by manual multi-select.
2. **Ungroup appears broken** — Handler requires `group.blockIds.every(id => selected.has(id))`. Clicking one member and pressing Ungroup shows *“Select every block of a group.”*
3. **No promotion of group on duplicate** — Unless selection precisely matches stored membership, `duplicateSelection` falls back to `duplicateBlocks` without preserving group identity.
4. **Group drag does not consult `doc.groups`** — Moving one member of a saved group does **not** auto-move siblings; only explicit multi-selection uses topology-aware translation.
5. **Overloading with UI chrome** — CSS/DOM `role="group"` on toolbar clusters is unrelated to `BlockGroup`.

---

## 4. Group versus Make Hierarchy (preserved distinction)

See user matrix. **Code alignment:**

| Concern | Group (`BlockGroup`) | Make Hierarchy (`extractComponent`) |
| --- | --- | --- |
| Document scope | Same `DiagramDocument` | New child document + `ComponentDefinition` |
| Visibility | Members stay on sheet | Replaced by instance block |
| Connectivity | Unchanged net/port ids | Boundary ports + interface ports |
| Undo | Sheet/project transaction | Project transaction |
| Catalog | None | `project.components[]` (H1b view later) |
| Ungroup | `ungroup` deletes metadata | **Flatten** inlines impl — different command |

**Forbidden:** Implementing Ungroup via `expandComponent`.

**Shared infrastructure:** Multi-selection, `previewExtract` selection analysis (blocks only), `moveBlocksGroup`, `captureFragment` closure rules, `TransactionManager`.

---

## 5. Model alternatives

### A. Document-owned group records (current)

`DiagramDocument.groups[]` with `blockIds`. **Recommended baseline for G1.**

| Pros | Cons |
| --- | --- |
| Already shipped, serialized, tested | No nested groups (only flat block lists) |
| No geometry duplication | No overlap prevention (same block in two groups allowed) |
| Hierarchy already aware | Members limited to **blocks** |

### B. Membership on blocks (`block.groupId`)

Not present. Would complicate multi-group and hierarchy remap; **not recommended** unless overlapping membership is explicitly abandoned.

### C. Vue Flow container / parent node

Not used. Would duplicate positions and fight canonical `Block` model. **Not recommended.**

### D. Ephemeral selection only

Insufficient for save/reload and “click to select group”. Current model already chose A.

### Recommendation

**Extend alternative A** for G1–G2:

- Add selection + editing rules in the view layer.
- Optionally add invariants (unique block membership, min 2 members) in `groupBlocks`.
- Defer nested groups (G3): either nested `groupIds` in `BlockGroup` or computed transitive closure — **no schema change until product requires it**.

---

## 6. Transaction and geometry contracts

| Operation | Contract |
| --- | --- |
| Group | One `transact` per command; label should become `'Group'` (G1). Selection-only changes **no** history. |
| Ungroup | One `transact`; removes `BlockGroup` records only; **no geometry mutation**. |
| Move group | Reuse gesture + `moveBlocksGroup`; rigid wire closure as today (OPT4). |
| Resize / scale group | **Not in G1** — requires per-block/symbol constraints; functional blocks with orthogonal wires differ from artwork. |
| Electrical | Group create/ungroup **must not** alter `netId`, `segmentId`, or port wiring. |

**Persistent membership vs drag closure:** Multi-select drag already expands geometry closure for attached stubs; `BlockGroup` does not auto-expand selection for drag today — G1 should align **click selection** with stored membership without absorbing unrelated connected blocks into the group record.

---

## 7. Proposed user interaction (target, not implemented)

1. Select ≥2 blocks → **Group** → optional name in inspector.
2. Click any member → select **entire group** (shift/meta for member edit mode — open decision).
3. Drag uses existing multi-block translation when group selected.
4. **Duplicate** preserves group when duplicating a group selection.
5. **Ungroup** when active object is a group (not “all members manually selected”).
6. Keyboard: e.g. Ctrl+Shift+G / Ctrl+Shift+U — check conflicts in `DiagramStage` keymap (G1 task).

**Locked members:** If any member `locked === true`, block group drag or require partial unlock (open decision — recommend refuse group drag with message).

---

## 8. Electrical connectivity (investigation)

Grouping must not call `linkPorts`, `extractComponent`, or net merge/split.

Verified safe paths:

- `groupBlocks` / `ungroup` touch only `groups[]`.
- `duplicateGroup` uses same stub rules as `duplicateBlocks` (internal wires only).

**Mixed selection** (blocks + explicit segments) — existing limitations unchanged; group membership does not include segments/junctions/labels today.

**Make Hierarchy on grouped blocks:** `extractComponent` receives block id list; group records split per `hierarchy.ts`. Test coverage exists for fully-contained moving sets.

---

## 9. Hierarchy and components (impact)

| Scenario | Expected handling (current / needed) |
| --- | --- |
| Extract whole group | Promote partial group to child or split — **implemented** |
| Extract subset of group | Split group on parent — **implemented** |
| Flatten with groups inside | Groups remapped with new block ids — **implemented** |
| Make Unique | `remapDocument` remaps groups — **implemented** |
| Groups across documents | **Forbidden** — groups are per `DiagramDocument` only |
| Publish component / H1b | Groups inside impl docs serialize with project JSON; catalog does not list groups |

---

## 10. Future universal authoring (UA1–UA4)

Grouping should support scientific illustrations (rectangle + SVG + LaTeX + text) **once those are first-class blocks or attachable block content** — not separate symbol-editor grouping.

**Strokes and labels** are not in `blockIds` today. Options (G3+):

- Extend membership to typed object references (`{ kind: 'block' \| 'stroke' \| 'label', id }`), or
- Require artwork to live inside blocks (UA1 direction).

Do not introduce a parallel “symbol group” model.

---

## 11. Incremental roadmap (proposal)

| Milestone | Scope | Defer |
| --- | --- | --- |
| **G0** | This document | — |
| **G1** | Group-aware selection, Ungroup eligibility, transaction labels, inspector summary, shortcuts, minimal browser test | Resize |
| **G2** | Duplicate/delete/copy always respect groups; paste restores group; overlap invariants | Strokes/labels |
| **G3** | Nested groups OR explicit “group of groups” policy; member-edit mode (double-click / alt) | — |
| **G4** | UA presentation (visibility/animation), SVG export hull, Make Symbol from selection | — |

**Relative priority:** **G1–G2 soon after H1a** (high user value, low engine risk) → **H1b** (catalog) can proceed in parallel → **WS2** after stable sheet UX → **UA1** may force G3 membership extensions.

---

## 12. Risks and open decisions

1. **Member-edit vs group-select** on first click (Visio-like vs Figma-like depth).
2. **Overlapping groups** — forbid at creation vs allow with warning.
3. **Single-member groups** after deletes — auto-ungroup vs keep invalid record.
4. **Generic `Edit` transaction label** obscures undo stack for groups.
5. **Non-block artwork** membership model (UA1 dependency).
6. **Group resize** — likely artwork-only sub-command in G4, not default.

---

## 13. Proposed acceptance tests (when G1 authorized)

### Automated

- Selfcheck: group → reload → ungroup; group-aware selection helper (new).
- Browser: toolbar Group → JSON has `groups`; click one member selects all; Ungroup one step; undo restores group record.
- Regression: OPT4a group drag unchanged.

### Manual

- General diagram fixture: grouped Read+Keep — group select, move, duplicate, save/reload.
- Wired pair in group: move does not change net ids; W1-like stub at boundary unchanged.
- Make Hierarchy on grouped selection vs Flatten on component — no conflation with Ungroup.

---

## 14. References (existing docs)

- Stability / gates: [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md)  
- Hierarchy ops: [diagram-lab-universal-hierarchy-and-component-transformations.md](diagram-lab-universal-hierarchy-and-component-transformations.md)  
- Workspace / unified editor direction: [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md)  
- H1a acceptance (separate concern): [diagram-lab-h1a-hierarchy-operations-acceptance.md](diagram-lab-h1a-hierarchy-operations-acceptance.md)

---

## 15. UR0 extension — groups in the reuse ladder

Groups are the **lowest** persistent reuse tier: sheet-local membership without a library entry. **G2** must ensure `duplicateGroup`, `pasteFragment` (when `groupName` set), and `duplicateSelection` create **new** `grp` and `blk` ids so copies do not alias.

**Macro (ML1)** should persist a `PortableFragment` that includes a full `BlockGroup` record (not only `groupName` string). Placement = copy semantics + optional regroup.

**G3** (resize/rotate) is explicitly **out of G1/G2** — see [diagram-lab-universal-design-reuse-and-macro-library-architecture.md](diagram-lab-universal-design-reuse-and-macro-library-architecture.md) §10.

**Do not** implement ML1 or G3 in the G1/G2 code package.

---

## 16. G1/G2 design invariants (accepted)

- **One** fragment engine for clipboard, duplicate, and shift-drag (`captureFragment` / `pasteFragment`).
- **Topology-aware** group translation via `moveBlocksGroup` / `applyBlockPlacements`.
- **Source immutability** on copy — post-paste refresh scoped to new segment ids (`refreshDocumentSegmentsById`).
- **Explicit** selection vs `BlockGroup` membership vs wire transformation closure.
- **Shared** duplicate eligibility (`canDuplicateSelection`) across UI surfaces.