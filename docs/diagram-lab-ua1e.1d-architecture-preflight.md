# Diagram Lab — UA1e.1d Universal Object Operations (Architecture Preflight)

**Status:** **ACCEPTED** — product delivered; see [acceptance](diagram-lab-ua1e.1d-acceptance.md) and [implementation review](diagram-lab-ua1e.1d-implementation-review.md). **Not pushed.**  
**Parent:** [UA1e.1 universal selection architecture](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) (slice **e1.1d**).  
**Baseline product:** UA1e.1c **ACCEPTED** — **`9d9f1a9`** ([acceptance](diagram-lab-ua1e.1c-acceptance.md), [implementation review](diagram-lab-ua1e.1c-implementation-review.md)).  
**Principles:** [Universal selection architecture review](diagram-lab-ua1e-universal-selection-architecture-review.md) (US-01 … US-12); UA1e.1c invariants (single owner, view memory ≠ owner).

---

## 1. Ausgangslage

| Checkpoint | Result |
| --- | --- |
| UA1e.1c product | **`9d9f1a9`** |
| Manual M-c + F1 | **10/10**, **8/8 PASS** |
| Gates 1–31 + 30b/31b/hierarchy user paths | **PASS** (dev + preview) |
| Mixed object **operations** | **Delivered** in UA1e.1d (copy/paste/duplicate/delete/lock on mixed canonical selection) |

UA1e.1d is the **next binding roadmap slice** after e1.1c. This document authorizes **preflight only**.

---

## 2. UA1e.1c checkpoint clarification (preflight prerequisite)

### 2.1 Fix C

See [UA1e.1c implementation review §15](diagram-lab-ua1e.1c-implementation-review.md) for full detail.

Summary: missing `resetSheetTabsForLocation` on **Project File → Open** left `sheetTabs` empty until later navigation; **VM10** and real tab UX depended on Fix C. **Not** part of signed F1-1…F1-8. Recommended compact manual **M-c6-FixC** before relying on tab semantics in production sign-off records.

### 2.2 Snapshot lifecycle evidence

See [implementation review §16](diagram-lab-ua1e.1c-implementation-review.md). **F1-8** is **not** blanket proof for Esc/cancel/sheet/project variants — use the per-scenario table. Automated bench covers consume + project clear; hierarchy user-path covers VM1/VM10; Esc/cancel remains manual unless a future test is added.

### 2.3 Commit hash

**Authoritative UA1e.1c product baseline: `9d9f1a9`.** Older short hashes in draft amend notes are obsolete.

**No product change** in this section.

---

## 3. Verbindliche Architekturprinzipien (applied to e1.1d)

Reuse US-01…US-12 and UA1e.1c delivery invariants without duplicating full policy text:

- **Single Selection Owner** — operations read `canonicalSelection` / `ObjectRef[]`; results write back through the same owner.
- **Selection membership ≠ operation closure** — mixed selection may include refs that do not participate in delete (locked) but still participate in copy (locked sources).
- **Capability ≠ permission** — already modeled in `selectionCapabilities.ts`; e1.1d must **use** it at the operation coordinator, not only at UI hints.
- **One atomic document transaction** per committed user operation (project `TransactionManager.transact` / sheet `executeSheetTransaction`).
- **No** second clipboard owner, **no** second history, **no** new `selectionDomain` for mixed ops.
- **Real user-path regression** on `/` remains mandatory when implementation is authorized.

---

## 4. Scope UA1e.1d

### In scope (investigation)

Universal **Copy**, **Paste**, **Duplicate**, **Delete**, **Lock**, **Unlock** across **block**, **graphic path**, and **stroke** when the canonical selection is **mixed** or **homogeneous**.

**Cut:** not implemented today (no Ctrl+X object cut). Investigate only — recommend defer unless a clear atomic copy+delete path is approved (OD-d10).

### Out of scope (unchanged)

Mixed move/drag/nudge/resize; Shift+drag duplicate; universal appearance (e1.1f); new object groups; selection filters; interaction profiles; protected templates; audio/TCP types; runtime/services; cross-project clipboard product work.

---

## 5. IST-Inventur (verified in `9d9f1a9`)

Legend: **A** directly reusable core op · **B** reusable after UI/decoupling · **C** missing for universal/mixed · **D** model/transaction change.

### 5.1 Blocks

| Topic | IST | Class |
| --- | --- | --- |
| **Copy** | `captureFragment(doc, blockIds)` — blocks, internal port-port wires, stub closure, junction growth, labels, optional group meta (`edit.ts`) | **A** |
| **Paste** | `pasteFragment` — ID remap, nets, segments, junctions, labels, group recreate | **A** |
| **Duplicate** | `duplicateBlocks` → capture + paste offset; group via `duplicateGroup` | **A** |
| **Delete** | `deleteBlocks` — ports, attached segments, labels, net component reassignment, group prune (`edit.ts`) | **A** |
| **Lock** | `setBlockLocked` single block (`arrangement.ts`); UI: `commitBlockLocked` only when `oneBlock` (`DiagramStage.vue`) | **B** / **C** multi-block lock in mixed UI |
| **UI entry** | Toolbar, Ctrl+C/D, Delete, context menus (blocks); copy publishes OS clipboard via `clipboardFragment.ts` | **B** gates on `mixedKindSelectionActive` |
| **In-memory clip** | Module `let clip: Fragment` in `DiagramStage.vue` | **B** — single owner OK if format supports mixed |
| **OS clipboard** | `FRAGMENT_CLIPBOARD_MIME` + `text/plain` marker (`clipboardFragment.ts`) | **A** schema already allows optional `graphicPaths` / `strokes` |
| **History** | `edits().execute` / `executeSheetTransaction`; block delete label `'Edit'` vs named labels for paths | **B** unify labels in coordinator |
| **Selection after** | Paste/duplicate: homogenize to blocks (`selectionDomain = 'blocks'`). Delete: keep locked ids in `selected` | **B** mixed result policy (OD-d2) |
| **Connectivity** | Strong — copy/delete closure defined in `captureFragment` / `deleteBlocks` | **A** (preserve semantics) |

### 5.2 Graphic paths

| Topic | IST | Class |
| --- | --- | --- |
| **Copy** | `captureGraphicPathFragment` — deep copy paths + styles | **A** |
| **Paste / duplicate** | `pasteFragment` paths; `duplicateGraphicPaths` | **A** |
| **Delete** | `removeGraphicPaths` — no wire interaction (`commands.ts`) | **A** |
| **Lock** | `setGraphicPathsLocked` multi-id; inspector + context `runGraphicPathContextLock` | **A** |
| **UI** | Same keyboard/toolbar; blocked when `mixedKindSelectionActive` | **B** |
| **Locked in duplicate** | `graphicPathIdsForDuplicate` includes **locked** paths; drag-move uses unlocked only | **A** policy |
| **Paste lock** | Copies `locked: true` if present (`pasteFragment`) | **D?** OD-d3 — copies should likely be **unlocked** |

### 5.3 Strokes

| Topic | IST | Class |
| --- | --- | --- |
| **Copy** | `captureStrokeFragment` — points + pressure preserved | **A** |
| **Paste / duplicate** | `pasteFragment` / `duplicateStrokes` | **A** |
| **Delete** | `removeStrokes` | **A** |
| **Lock** | `setStrokesLocked` multi-id; inspector checkbox | **A** |
| **Duplicate** | `strokeIdsForDuplicate` — all selected stroke ids (incl. locked) | **A** |
| **Paste** | New strokes — no `locked` field copied (implicit unlocked) | **A** |

### 5.4 Cross-cutting guards

| Mechanism | Location | Behavior today |
| --- | --- | --- |
| Mixed op block | `isMixedKindSelection` + early return in copy/duplicate/delete | Status string; **no mutation** |
| Capability API | `selectionCapabilities.ts` | `selectionSupportsOperation` → **false** for any mixed selection |
| Permission API | `permissionForRef` | Per-ref lock rules; **not wired** to copy/delete coordinators |
| Ctrl+X cut | — | **Not present** |
| Fragment heterogeneity | `pasteFragment` | **Can** paste blocks+paths+strokes; **capture** never combines kinds in one user action |

---

## 6. Zielarchitektur — universal operations path

### 6.1 Pipeline (recommended)

```
canonicalSelection (ObjectRef[])
  → OperationIntent (copy | paste | duplicate | delete | lock | unlock)
  → partition by kind + permission closure (per op)
  → if effective set empty → no-op, no history
  → validate (HDL / fragment / sheet scope)
  → single executeSheetTransaction(label, draft => …)
  → apply per-kind core ops in fixed order (see OD-d8)
  → setCanonicalSelection(resultRefs)
```

**Coordinator module (new):** e.g. `core/universalObjectOperations.ts` — pure functions over `DiagramDocument` + `ObjectRef[]`, callable from `DiagramStage` and bench. **Not** a generic command engine; **not** a type registry.

### 6.2 Reuse map

| Step | Reuse |
| --- | --- |
| Partition permitted refs | `refsPermittedForOperation`, extend with **operation closure** helpers for blocks |
| Block copy body | `captureFragment` / `pasteFragment` |
| Path/stroke bodies | existing capture/remove/duplicate/lock helpers |
| Transaction shell | `executeSheetTransaction` exclusively for e1.1d commits |
| Clipboard serialize | `clipboardFragment.ts` unchanged MIME; extend **capture** to fill all fragment slots |
| UI | Thin wrappers replacing triplicated `if (mixedKindSelectionActive) return` branches |

### 6.3 Anti-patterns (forbidden)

- Combinatorial “mixed block+path” implementers per pair.
- Parallel `clipBlocks` / `clipPaths` owners.
- Direct `selected.value` / legacy domain branching for eligibility.
- Multiple undo steps for one toolbar/keyboard gesture.

---

## 7. Lock- und Permission-Semantik

**Binding policy** (unchanged from UA1e.1b/c acceptance):

| Operation | Locked objects |
| --- | --- |
| Copy / Duplicate | **Allowed as sources** (Alt selection policy unchanged) |
| Delete | **Skipped** — only `unlocked*` ids; status when subset deleted |
| Lock / Unlock | Applies to **all selected** of each kind in homogeneous path; mixed needs unified rules (OD-d5) |
| Move / nudge / resize | Out of scope — remain blocked for mixed |

**Investigation findings:**

- `permissionForRef` already encodes this; `selectionSupportsOperation` incorrectly conflates **mixed kind** with **unsupported** — e1.1d should introduce `mixedSelectionPermittedForOperation(doc, refs, op)` returning `{ permitted, skipped, noop }`.
- **All locked, delete:** homogeneous paths return early with message; mixed should **no-op** without history (OD-d4).
- **Lock on copies:** graphic path paste may copy `locked: true` — conflicts with “new instances editable”; recommend **clear lock on paste/duplicate** for all kinds (OD-d3).
- **Indeterminate lock UI** exists per kind (`graphicPathLockMixed`, `strokeLockMixed`); mixed inspector today shows counts only — no lock toggle (OD-d5).

---

## 8. Universal clipboard architecture

### 8.1 IST owners

| Owner | Role |
| --- | --- |
| `clip` (`DiagramStage`) | In-memory `Fragment` — last copy |
| OS `DataTransfer` | Same fragment JSON via `writeFragmentToDataTransfer` |
| Image/plain | Separate paste paths (`importArtworkAt`, `importPlainTextAt`) — unchanged |

**Recommendation:** keep **one** in-memory `Fragment` capable of holding blocks + `graphicPaths` + `strokes` simultaneously. OS clipboard uses existing MIME + marker; bump payload `v` only if schema change required (OD-d12).

### 8.2 Mixed capture (new)

Proposed `captureSelectionFragment(doc, refs: ObjectRef[])`:

1. Block refs → `captureFragment` on block id set (connectivity closure **only among selected blocks** + stub rules unchanged).
2. Path refs → merge `captureGraphicPathFragment`.
3. Stroke refs → merge `captureStrokeFragment`.
4. **Relative placement:** preserve world coordinates; paste offset applies uniformly (`dx`,`dy` on paste).
5. **No** merging of block wires to graphic paths (decorative vs functional boundary).

### 8.3 Paste positioning

- In-memory paste: `DUPLICATE_OFFSET * clipPasteCount` (existing).
- OS paste: same after `adoptClipboardFragment`.
- Repeated paste: counter reset when fragment structurally changes (existing).

### 8.4 Rejected paste

If validation fails, **document unchanged**; `clip` retained (OD-d11). Image/plain branches unchanged.

### 8.5 Future

Cross-project clipboard and foreign formats — note as extension points only; no e1.1d implementation.

---

## 9. HDL connectivity and operation closure

Scenarios (investigation; preserve accepted block-only semantics):

| # | Scenario | Copy/Paste/Duplicate closure | Delete closure |
| --- | --- | --- | --- |
| 1 | Single functional block + external wires | External trunks **not** in fragment; stubs per `captureFragment` | `deleteBlocks` removes incident segments |
| 2 | Multiple blocks + internal wires | Internal port-port + junction growth unchanged | Same |
| 3 | Internal + external wires | External remains on sheet; only selected subgraph | Deletes only segments touching deleted ports |
| 4 | Mixed functional blocks + decorative paths/strokes | **Disjoint closures** — path/stroke fragments do not add segments | Delete each kind in one transaction; no wire changes from path/stroke |
| 5 | Locked block in mixed selection | Copy includes locked block; delete skips | |
| 6 | Port-free stubs + labels | Included when attached to selected blocks | Labels with deleted segments removed |
| 7 | Hierarchical block | Component/instance blocks follow existing block rules; no new hierarchy semantics | |
| 8 | Persistent groups | Copy may embed `group` meta; duplicate group path homogenous only today | Group membership updated on block delete |

**Rule:** Decorative graphic paths / strokes **never** create or alter `Segment` / net semantics in e1.1d.

---

## 10. Atomicity and history

| Requirement | IST | Gap |
| --- | --- | --- |
| One user op → one undo step | Each `executeSheetTransaction` / `transact` call records once | Mixed today runs **separate** code paths — must merge |
| Copy no history | `copySelection` no transact | OK |
| No-op no history | Some paths return before transact | Coordinator must centralize |
| Block delete label | `'Edit'` generic | Rename via coordinator |
| Project gesturing | Concurrent op cancels gesture | Preserve |
| Undo integrity | Existing `TransactionManager` | No parallel history |

If block+path+stroke delete runs in **one** `executeSheetTransaction`, undo restores full sheet snapshot — **recommended**.

---

## 11. Extensibility check (thought experiment)

Future **audio** / **TCP** blocks as ordinary **block** instances:

- Copy/paste/duplicate/delete would reuse **block** closure + `captureFragment` / `deleteBlocks` unless a new kind introduces new connectivity — then extend `ObjectRef.kind` and **capability matrix**, not a new clipboard owner.
- **Interaction policies** / protected templates: coordinator should accept future `filterOperationRefs(refs, policy)` hook **after** permission, **before** transact — no UI-only gating (aligns with architecture review §10).

No type registry or pilot implementation in e1.1d.

---

## 12. Architekturentscheidungen (OD-d1 … OD-d12)

| ID | Question | IST | Alternatives | Recommendation | Risks |
| --- | --- | --- | --- | --- | --- |
| **OD-d1** | Mixed copy capture | Three mutually exclusive capture branches | Single `captureSelectionFragment` | **Single heterogeneous `Fragment`** | Large selections + wire closure cost |
| **OD-d2** | Selection after mixed paste/duplicate | Homogenize to one kind | Keep **mixed canonical** | **Keep mixed** — matches e1.1b/c chrome | Inspector still summary-only until e1.1f |
| **OD-d3** | Lock on new copies | Path may copy `locked` | Always unlocked copies | **Unlock all pasted/duplicated instances** | User must re-lock |
| **OD-d4** | Delete all locked selection | Per-kind messages | No-op vs partial | **Partial delete permitted subset**; all skipped → no-op, no history | Status copy must be explicit |
| **OD-d5** | Mixed lock UI | No mixed lock control | Per-kind toggles vs unified | **Two toggles** (lock all / unlock all) or context menu actions on mixed selection | UX clarity |
| **OD-d6** | Coordinator location | Logic in `DiagramStage` | `core/universalObjectOperations.ts` | **New core module** + thin UI | Initial migration effort |
| **OD-d7** | Multi-block lock | Single-block checkbox only | Batch `setBlockLocked` loop | **Batch lock** for all block refs in selection (homogeneous or mixed) | — |
| **OD-d8** | Order of mixed mutations in one transact | — | blocks→paths→strokes vs delete reverse | **Delete:** strokes, paths, blocks; **Create:** blocks, paths, strokes (deterministic) | Minimal cross-kind deps |
| **OD-d9** | Homogeneous paste selection branch | `paste()` if/else chain | Canonical classifier | **Classify created ids → setCanonical** | — |
| **OD-d10** | Cut | Absent | Defer vs copy+delete | **Defer** e1.1d unless user mandates | — |
| **OD-d11** | Transaction labels | Mixed `'Edit'` | Per-op labels `"Delete selection (mixed)"` | **Descriptive single label** per intent | — |
| **OD-d12** | Clipboard `v` | `v: 1` | Bump for mixed guarantee | **Keep v1** if optional arrays suffice | Interop with old clips |

Each decision: **data integrity** preserved by reusing `edit.ts` closures; **history** = one step; **future types** = extend kinds in coordinator partition step.

---

## 13. Implementierungsstrategie (risk-ordered proposal — not binding order)

| Phase | Deliverable | Reuse | New | Remove legacy | Product LOC Δ | Test LOC Δ | Risks |
| --- | --- | --- | --- | --- | ---: | ---: | --- |
| **P1 Lock/Unlock** | Mixed + multi-block lock | `set*Locked`, permissions | Coordinator partition | `mixedKind` early return on lock | ~80 | ~200 | Inspector UX |
| **P2 Delete** | Mixed atomic delete | `deleteBlocks`, `remove*` | Coordinator | Triplicated delete guards | ~120 | ~350 | Partial locked messaging |
| **P3 Copy/Paste** | Mixed fragment + OS clip | `clipboardFragment`, `pasteFragment` | `captureSelectionFragment` | copy/paste branches | ~150 | ~400 | Clipboard size |
| **P4 Duplicate** | Mixed duplicate offset | per-kind duplicate | coordinator | duplicate guards | ~80 | ~250 | Selection restore |
| **P5 Consolidation** | Gate 32, remove dead guards | — | runners | `selectionSupportsOperation` mixed false | ~40 | ~200 | Regression time |

**Dependencies:** P3 depends on capture merge; P4 on P3 fragment shape; Gate 32 after P5.

**State:** no new persistent document fields; optional coordinator cache none.

---

## 14. Regression plan — Gate 32 (design)

Extend `run-gates-1-31-ua1e1c.ps1` successor — **Gates 1–31 remain mandatory**.

| Gate | Intent | Layer |
| --- | --- | --- |
| **32a** | Homogeneous smoke — each kind copy/paste/duplicate/delete/lock unchanged | Bench + spot user-path |
| **32b** | Mixed copy/paste — IDs unique, geometry, appearance, pressure | User-path `/` + bench fragment diff |
| **32c** | Mixed duplicate / delete | User-path |
| **32d** | Mixed lock/unlock + locked sources copy | User-path + permission asserts |
| **32e** | Connectivity — block+wire closure snapshots | Bench on wired fixture |
| **32f** | Atomic undo/redo one step | History depth probes |
| **32g** | No-op / rejected ops — history unchanged | Bench |
| **32h** | Selection chrome / toolbar / inspector counts | DOM signatures (reuse ua1e1c helpers) |
| **32i** | View memory + hierarchy navigation unchanged | Re-run hierarchy user-path subset |
| **32j** | Mixed geometry/appearance still blocked | Negative asserts (e1.1e/f not enabled) |

**No action retries.** Bench supplements user-path; does not replace.

---

## 15. Manuelle Abnahmematrix (Entwurf M-d1 … M-d12)

| ID | Action | Expected |
| --- | --- | --- |
| M-d1 | Mixed selection → Copy → Paste | All kinds recreated; offsets; mixed selection on copies |
| M-d2 | Mixed → Duplicate | Same |
| M-d3 | Mixed with locked path + unlocked block → Delete | Block/path removed; locked skipped with message |
| M-d4 | Locked-only homogeneous → Delete | No-op |
| M-d5 | Mixed → Lock all / Unlock all | States consistent |
| M-d6 | Copy locked stroke + paste | New stroke unlocked |
| M-d7 | Wired two-block + decorative path mixed → Copy/Paste | Wires internal only; path independent |
| M-d8 | Undo after mixed delete | Full restore |
| M-d9 | Ctrl+C / OS paste round-trip | Fragment MIME |
| M-d10 | Sheet tab switch after mixed op | View memory unchanged policy |
| M-d11 | Hierarchy open/return after mixed copy | No regression vs e1.1c |
| M-d12 | Arrow nudge on mixed | Still blocked (e1.1e) |

**M-c6-FixC** / **SC-1…SC-3:** **PASS** with UA1e.1d manual acceptance (20/20).

---

## 16. Authorization

| Item | Authorized |
| --- | --- |
| UA1e.1d **architecture preflight** (this document) | **Yes** |
| UA1e.1d **product implementation** | **ACCEPTED** ([acceptance](diagram-lab-ua1e.1d-acceptance.md)) |
| Gate 32 implementation | **No** — with product slice |
| Push | **No** |

---

## 17. References

- [UA1e.1c acceptance](diagram-lab-ua1e.1c-acceptance.md)
- [UA1e.1c implementation review](diagram-lab-ua1e.1c-implementation-review.md) (Fix C §15, snapshot §16)
- [UA1e.1b acceptance](diagram-lab-ua1e.1b-acceptance.md) (mixed op block policy)
- [UA1e universal selection architecture review](diagram-lab-ua1e-universal-selection-architecture-review.md)
- Product: `diagram-lab/src/core/edit.ts`, `clipboardFragment.ts`, `selectionCapabilities.ts`, `diagram-lab/src/view/DiagramStage.vue`

---

## STOP

UA1e.1d **ACCEPTED**. Next roadmap slice: **UA1e.1e** (not started). **No push.**