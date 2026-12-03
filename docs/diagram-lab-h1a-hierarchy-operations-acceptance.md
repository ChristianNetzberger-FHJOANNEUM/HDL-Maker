# Diagram Lab — H1a Hierarchy Operations

**Baseline:** `4c30b97` (WS1 accepted).  
**Status:** **Accepted** — original manual **11/12** (H1a-08 rename discoverability open); **H1a-Fix1 10/10**; technical closeout after regression gates.

---

## 1. Scope

Expose canonical core transforms through discoverable UI:

| Command | Core | Transaction label |
| --- | --- | --- |
| **Make Hierarchy** | `previewExtract` / `extractComponent` | Make Hierarchy |
| **Flatten Hierarchy** | `previewExpand` / `expandComponent` | Flatten Hierarchy |
| **Make Unique** | `makeUnique` + optional `renameComponent` | Make unique |
| **Rename component** | `renameComponent` | Rename component |

**Out of scope:** H1b catalog, WS2, publication, Deep Clone, UA1 artwork.

---

## 2. UI surfaces

- **Components** panel → **Hierarchy** section (`data-hierarchy-ops`).
- **Block context menu:** Flatten / Make Unique; Make Hierarchy when ≥2 blocks selected.
- **Toolbar:** **H1a sample** (`data-load-h1a`) loads acceptance project (non-benchmark shell).

Preview/confirm pattern: invalid selections show messages **without** project mutation.

---

## 3. Semantics (verified / preserved)

- **Shared definitions:** WS1 definition tabs; U1/U2 → one Counter tab.
- **Make Unique:** Shallow clone (nested components stay shared) — existing `duplicateInto` policy.
- **Flatten:** Other instances unchanged; shared definition retained.
- **Make Hierarchy:** ≥2 blocks; boundary ports from crossing nets (id-based bindings).
- **Graphics-only (verified):** Two blocks, zero nets → preview/extract OK (`H1a-G1`–`G4` selfcheck). Implementation diagrams **omit** the Boundary block when the component has **zero** logical ports. Legacy empty Boundary blocks are hidden in presentation only.

**Limitation:** Single-block “hierarchy” for content panels deferred (still requires ≥2 blocks).

After Make Hierarchy / Make Unique: opens implementation via `descend` when possible; tabs sync via `syncSheetTabFromLocation`.

---

## 4. Sample project

| Item | Detail |
| --- | --- |
| API | `h1aAcceptanceProject()` in `diagram-lab/src/core/project.ts` (equals `sampleProject()`) |
| Load | Toolbar **H1a sample** or **Project** (same fixture) |
| Contents | Root: U1, U2 (shared Counter), Buf; Counter impl; nested Stage |

For **Make Hierarchy** with rich boundary nets, use Digital reference or existing selfcheck **Flat** fixture (internal QA).

---

## 5. Automated verification (agent)

| Gate | Result |
| --- | --- |
| `npm run selfcheck` | PASS (incl. d4d extract suite, H1a-G1–G4, portless boundary policy) |
| `npm run build` | PASS |
| `npx tsx scripts/d5d0-h1a-hierarchy-workflow-check.ts` | PASS |
| `npx tsx scripts/d5d0-ws1-sheet-tabs-check.ts` | PASS |

Re-run full WS1 closeout gate list before commit.

---

## 6. Manual acceptance checklist

| ID | Check |
| --- | --- |
| H1a-01 | Load H1a sample |
| H1a-02 | Select U2 → Make Unique → name `Counter16` → U2 only uses new definition |
| H1a-03 | U1 still Counter; separate **Counter16** tab after unique |
| H1a-04 | Edit Counter16 impl; U1 unchanged |
| H1a-05 | Select U1 → Properties **Component** → Rename component…; tab label updates; **U1** instance name unchanged; hint when ≥2 instances |
| H1a-06 | Open Counter via U1; Flatten Hierarchy on U1 (if prepared instance) |
| H1a-07 | Make Hierarchy on Digital/flat sheet (≥2 wired blocks); boundary ports named from nets |
| H1a-08 | Cancel preview → no undo entry |
| H1a-09 | Undo each transform restores project |
| H1a-10 | Save/reload JSON |
| H1a-11 | WS1 tabs still dedupe shared definitions |
| H1a-12 | Wire/stub after hierarchy ops |

---

## 6b. H1a-Fix1 — identity UI and portless boundary (manual)

| ID | Check |
| --- | --- |
| Fix1-01 | Properties show **Instance** vs **Component** sections on hierarchical instance |
| Fix1-02 | Symbol name shown when instance uses a symbol definition |
| Fix1-03 | Decorative rect + ellipse → Make Hierarchy → impl shows only artwork (no Boundary) |
| Fix1-04 | Flatten portless hierarchy restores blocks on parent |
| Fix1-05 | Rename / Make Unique undo and redo from instance inspector |
| Fix1-06 | Cancel Make Hierarchy preview still leaves undo stack unchanged (H1a-08) |

### User-facing terminology (canonical field mapping)

| UI label | Model |
| --- | --- |
| Instance name | `block.name` |
| Component name | `component.name` |
| Symbol name | `SymbolDefinition.name` via `block.symbolId` / `component.symbolId` |
| Display text | `block.displayText` (+ typography fields) |

Avoid ambiguous **“Block name”** in the inspector.

---

## 7. H1b preparation (not implemented)

Project Components = derived view over `project.components` in Library Browser — see component-variants architecture doc.

---

## 8. Files changed

- `diagram-lab/src/view/DiagramStage.vue`
- `diagram-lab/src/core/project.ts` (`h1aAcceptanceProject`)
- `diagram-lab/src/core/selfcheck.ts`
- `diagram-lab/src/style.css`
- `diagram-lab/scripts/d5d0-h1a-hierarchy-workflow-check.ts`