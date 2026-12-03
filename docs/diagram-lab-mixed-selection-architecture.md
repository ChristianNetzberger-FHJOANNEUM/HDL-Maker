# Diagram Lab — Mixed Selection Architecture (S1/S2 Investigation)

**Status:** Investigation only (G1/G2-Fix1). **No mixed-selection implementation authorized.**  
**Related:** [diagram-lab-g1-g2-acceptance.md](diagram-lab-g1-g2-acceptance.md), [diagram-lab-group-ungroup-architecture.md](diagram-lab-group-ungroup-architecture.md), [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md).

---

## 1. Problem statement

Manual acceptance **M03/M04:** the editor does not support a heterogeneous selection containing blocks and wires (or junctions) at the same time. Marquee selection is block-oriented; selecting a segment clears block selection and vice versa.

Fix1 addressed **transformation closure without explicit wire selection**: moving selected blocks must rigidly move fully internal junction/wire geometry. That does not replace explicit mixed selection for illustration workflows.

---

## 2. Three concepts (must not be conflated)

| Concept | Meaning | Fix1 |
|---------|---------|------|
| **Explicit selection** | User-chosen objects | Blocks only today |
| **Persistent group membership** | `BlockGroup.blockIds` | Block-only schema |
| **Transformation closure** | Geometry that must move with a command | Computed in `applyBlockPlacements` / `captureFragment` |

---

## 3. Current selection architecture (verified)

| Kind | Mechanism | Notes |
|------|-----------|-------|
| Blocks | `selected: Set<string>`, Vue Flow nodes | Group expand on click/marquee |
| Wire segment | `selectedSegment` (singleton) | Clears block selection paths |
| Junction | Click + `selectedSegment` context | Not in multi-select set |
| Stroke | `selectedStroke` | Isolated from blocks |
| Port | `selectedPort` | Wire/port tool flows |
| Label | Drags via anchor | Not first-class select member |
| Marquee | Block bounds hit test | `expandSelectionToCompleteGroups` |

**Mutual exclusion:** `onNodeClick` clears port/segment/stroke; wire down clears blocks. Historical, not a product requirement for universal authoring.

---

## 4. Recommended canonical model (S1/S2 target)

**Heterogeneous selection record** (future, one engine):

```typescript
type SelectionKind = 'block' | 'segment' | 'junction' | 'stroke' | 'label' | 'group'

type EditorSelection = {
  blocks: Set<string>
  segments: Set<string>
  junctions: Set<string>
  strokes: Set<string>
  // labels: Set<string> — optional phase 2
}
```

- **Inspector** routes by priority: group → block → wire → stroke.
- **Commands** (`move`, `copy`, `delete`, `group`) dispatch from one `computeTransformationClosure(selection, op)` helper sharing `captureFragment` / `moveBlocksGroup` rules.
- **Marquee:** configurable policy — `intersects` vs `contains`; include non-block bounds when mixed mode on.

No second selection engine: extend `DiagramStage` state and normalize shift/marquee into `EditorSelection`.

---

## 5. Group model futures (investigation only)

`BlockGroup { blockIds }` remains for G1/G2. Future **DiagramGroup** with `ObjectReference[]` should reuse the same selection/command dispatch, not a parallel group editor.

---

## 6. Roadmap priority (user direction)

1. **G1/G2-Fix1** — movement + copy consistency (now).
2. **S1/S2** — explicit mixed selection + marquee (high).
3. **FC1** — fragment completeness if copy gaps remain.
4. H1b, WS2, UA1, G3, ML1 (unchanged).

---

## 7. Fix1 deferrals

Not in Fix1: heterogeneous `EditorSelection`, stroke/artwork in groups, nested groups, marquee over wires.

---

## 8. Command eligibility principle (G1/G2-Fix2)

**Design principle:** Command eligibility and execution depend on the **normalized selection and editing context**, not on whether the user invoked **toolbar**, **keyboard**, or **context menu**.

- Shared computed gates in `DiagramStage.vue` (e.g. `canDuplicateSelection`, `canUngroupSelection`) feed all surfaces.
- Context open must **not** collapse group or multi-block selection unless **Alt** requests single-member edit (`applyBlockContextSelection` mirrors `onNodeClick` group rules).
- **Non-primary clicks** (`button !== 0`) must not run left-click selection handlers that would override context-menu selection.

No central command registry in Fix2 — only documented principle and minimal shared helpers for S1/S2.

---

## 9. Design invariants from G1/G2 (S1/S2 must preserve)

| Principle | Requirement |
|-----------|-------------|
| Canonical fragment pipeline | Copy, duplicate, paste, and future macro place share `captureFragment` / `pasteFragment`. |
| Topology-aware closure | Multi-block moves use transformation closure on wires/junctions, not blind full-sheet refresh. |
| Source immutability | Copy/duplicate must not reshape originals (Fix3 — scoped `refreshDocumentSegmentsById`). |
| Locality of changes | Geometry refresh limited to operation closure (paste ids, move closure). |
| Shared command eligibility | Toolbar, keyboard, context menu, and drag paths use the same selection normalization. |
| Transaction integrity | All sheet edits through `executeSheetTransaction` / undo manager. |

Selection membership, group membership, and transformation closure remain **distinct concepts** (see §2).