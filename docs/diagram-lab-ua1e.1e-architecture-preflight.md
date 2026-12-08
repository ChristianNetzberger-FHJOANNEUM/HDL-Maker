# Diagram Lab — UA1e.1e Universal Geometry Operations (Architecture Preflight)

**Status:** Architecture investigation and documentation **authorized** 2026-12-08. **No product implementation.** **No push.**  
**Parent:** [UA1e.1 universal selection architecture](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) (slice **e1.1e**).  
**Baseline product:** UA1e.1d **ACCEPTED** — **`45049c0`** ([acceptance](diagram-lab-ua1e.1d-acceptance.md), [implementation review](diagram-lab-ua1e.1d-implementation-review.md)).  
**Docs HEAD (reference):** **`e7f5570`**. Semantic evolution vision: **`bd9cbc6`** (out of scope).  
**Principles:** [Universal selection architecture review](diagram-lab-ua1e-universal-selection-architecture-review.md); [UA1e.1d preflight](diagram-lab-ua1e.1d-architecture-preflight.md); [Semantic object evolution](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md) (future kinds — no implementation).

---

## 1. Ausgangslage

| Checkpoint | Result |
| --- | --- |
| UA1e.1d product | **`45049c0`** |
| Manual UA1e.1d | **20/20 PASS** (incl. OS clipboard, UA1e.1c remainder) |
| Gates 1–32 + dev/preview user-paths | **PASS** |
| Mixed object **operations** (copy/paste/duplicate/delete/lock) | **Delivered** (e1.1d) |
| Mixed **geometry** (move/nudge/resize/shift-dup) | **Blocked** — this slice |

UA1e.1e authorizes **preflight only**. No change to geometry, selection, clipboard, history, or HDL semantics in this assignment.

---

## 2. Zielsetzung

Enable **common geometric editing** of **heterogeneous canonical selections** (block + graphic path + stroke):

- Pointer move / drag  
- Keyboard nudge  
- Shift+drag duplicate (with geometry gesture)  
- Common snapping (grid; object snap where applicable)  
- Functional operation closure for **blocks** (wires)  
- Gesture preview, commit, cancel, single-step undo/redo  

**Mixed resize** is an explicit architecture decision — **not** auto-included in implementation freigabe.  
Rotation, general affine transforms, complex group scale → long-term / UA1e.2+.

---

## 3. Verbindliche Architekturprinzipien (e1.1e)

Reuse without duplication:

- **One canonical document** · **one history** · **one canonical selection owner** (`createUniversalSelectionOwner`).  
- **Capability ≠ permission** (`selectionCapabilities.ts`) — extend **capability** for mixed geometry; **permission** still filters locked instances for move/nudge/resize/delete.  
- **Selection membership ≠ operation closure** — canonical selection may include locked refs; **movable subset** drives geometry.  
- **Explicit gesture intent** — Gate 24 policy (`interactionPolicy.ts`): click vs drag threshold, Shift duplicate vs marquee.  
- **Atomic transactions** — `executeSheetTransaction` / `edits().execute` per committed gesture; preview via `edits().preview` + gesture baseline.  
- **No** second geometry engine, **no** new `selectionDomain`, **no** parallel history.  
- Reuse [universal object operations coordinator](diagram-lab/src/core/universalObjectOperations.ts) patterns; **do not** overload copy/paste coordinator with live gesture state — investigate a **geometry coordinator** sibling.  
- Decorative graphic paths / strokes **never** create or alter HDL `Segment` / net semantics.  
- Bench modularisation remains a **UA1e.1g** review item ([UA1e.1d implementation review §10](diagram-lab-ua1e.1d-implementation-review.md)).

---

## 4. Konzeptionelle Zielarchitektur (Untersuchungskandidat)

```
Canonical Selection (ObjectRef[])
  → Geometry Operation Intent (move | nudge | shift-duplicate-drag)
  → selectionSupportsOperation + refsPermittedForOperation
  → Geometry operation closure (movable refs + block wire closure)
  → Immutable gesture baseline (per-kind snapshots / placements)
  → Common transform Δ = (Δx, Δy)  [+ optional single snap correction]
  → Per-kind application (blocks / paths / strokes)
  → Live preview (edits().preview)
  → Validation (no-op if Δ=0 or empty movable set)
  → Atomic commit OR cancel → restore baseline
```

**Not a mandate** for new modules until implementation freigabe. First prove which stages already exist per kind (§5–§6).

**Relation to `universalObjectOperations.ts`:** Object ops = **discrete fragment** mutations (capture/paste/delete). Geometry ops = **continuous rigid transform** from baseline. Recommend **shared** capability/permission helpers and transaction shell; **separate** `planGeometry*` / gesture application to avoid mixing clipboard state with drag preview.

---

## 5. IST-Inventur (verified at `45049c0`)

Legend: **A** directly reusable · **B** reusable after decoupling · **C** missing for universal/mixed · **D** architecture decision.

### 5.1 Cross-cutting

| Topic | IST | Class |
| --- | --- | --- |
| Canonical selection | `ObjectRef[]` in `universalSelection`; derived `selected`, `selectedGraphicPathIds`, `selectedStrokeIds` | **A** |
| Mixed geometry gate | `mixedKindSelectionActive` → block drag off (`nodes-draggable` false), path/stroke body drag short-circuit to click handler, arrow keys no-op | **C** (intentional block until e1.1e) |
| `selectionSupportsOperation` | Mixed: copy/duplicate/delete/lock only; homogeneous: all ops per kind intersection | **B** — extend for move/nudge/shift-dup policy |
| `permissionForRef` | move/nudge/resize/delete require **unlocked**; copy/duplicate allow locked sources | **A** |
| Gesture shell | `beginDocumentGesture` / `beginSheetLocalDocumentGesture`, `edits().preview`, `commitDocumentGesture`, `cancelActiveDocumentGesture` | **A** |
| Drag threshold | `duplicateDragMoved` (4px) — `interactionPolicy.ts` | **A** |
| Grid snap | `snapValue`, `gridSnapPoint`, `activeSnapEnabled`, `activeSnapSpacing` in `DiagramStage.vue` | **B** — mixed needs **one** correction vector |
| `selectionDomain` | `'blocks' \| 'graphicPaths' \| 'strokes'` — interaction context for homogeneous chrome; **not** mixed owner | **A** keep; **D** e1.1g removal |

### 5.2 Block

| Op | Module / entry | Baseline / preview | History | Stage / domain | Class |
| --- | --- | --- | --- | --- | --- |
| **Pointer move** | Vue Flow `@drag` → `onDragStart` / `onDrag` / `onDragStop`; `moveBlocksGroup` | `drag.origin` Map block→Point; preview `applyGroupBlockDragPreview` | One commit on stop if moved | `onDragStart` returns if `mixedKindSelectionActive` | **A** homog. · **C** mixed |
| **Nudge** | `onNudge` / keyboard → `moveBlocksGroup` + per-block `snapValue` | Immediate execute | One step per key | Homogeneous blocks only | **A** homog. · **C** mixed common snap |
| **Resize** | `resizeDrag` + block handles | Preview via placement | One commit | Mixed suppresses handles (`suppressBlockHandles`) | **B** |
| **Shift+drag dup** | `blockDragMode(shift)` → `duplicate` / `duplicateGroup` in preview | Rebuild copies each move; `createdIds` | One commit | Homogeneous blocks | **A** homog. · **C** heterogeneous fragment |
| **Connectivity** | `applyBlockPlacements` → stubs, rigid port-port when uniform Δ, `translateBranchedWiresForUniformGroup`, segment refresh closure (`geometry.ts`) | Preview mutates draft | Same transaction | Core **A** — must run for **movable block subset** only |
| **Lock** | Skip in `origin` / `movable` filters | — | — | **A** |

### 5.3 Graphic path

| Op | Module / entry | Baseline / preview | History | Class |
| --- | --- | --- | --- | --- |
| **Pointer move** | `onGraphicPathPointerDown` → `beginGraphicPathBodyDrag`; `collectiveTranslateSnapshots` + `applyGraphicPathSnapshot` | `graphicPathDragOrigins` snapshots; pointer **unsnapped** during drag (`graphicPathPointerWorld` = `clientToWorld`) | Commit on pointer up | **A** homog. · **C** mixed |
| **Nudge** | `nudgeGraphicPaths` — **per-path** `snapValue` on x/y after translate | execute | One step | **B** — conflicts with common Δ for mixed |
| **Resize** | Collective / single resize in `graphicPathCollectiveEdit.ts` | Preview | One commit | **B** mixed resize **D** |
| **Shift+drag dup** | `beginGraphicPathBodyDrag(..., 'duplicate')` → `duplicateGraphicPaths` | Preview rebuild | One commit | **A** homog. · **C** mixed + wire-free |
| **Lock** | `unlockedGraphicPathIds` vs `graphicPathIdsForDuplicate` (dup includes locked) | **A** |

### 5.4 Stroke

| Op | Module / entry | Baseline / preview | History | Class |
| --- | --- | --- | --- | --- |
| **Pointer move** | `onStrokePointerDown` → `beginStrokeBodyDrag`; stroke snapshots | Rigid translate all samples | Commit on up | **A** homog. · **C** mixed |
| **Nudge** | `nudgeStrokes` → `nudgeStrokeSnapshotsWithObjectSnap` — **one reference sample** snap, same Δ all points | execute | One step | **A** rigid policy · **B** extend reference to selection-level for mixed |
| **Resize** | `strokeResizeDrag` | Preview | One commit | **B** |
| **Shift+drag dup** | `beginStrokeBodyDrag` duplicate mode → `duplicateStrokes` | Preview | One commit | **A** homog. · **C** mixed |
| **Pressure / appearance** | Preserved in `translateStrokeSnapshot` / rigidity checks (`strokeObjectEdit.ts`) | **A** — regression must hold |

**Stroke snap invariant (regression):** Nudge must **not** snap individual samples (historical deformation bugs). `nudgeStrokeSnapshotsWithObjectSnap` applies snap to reference point only, then rigid Δ — **OD-e2** must preserve this for mixed nudge.

### 5.5 Specialized editing (out of e1.1e scope — inventory only)

| Domain | Entry | Notes |
| --- | --- | --- |
| Port / pin | Port pick, guide constraints | Unchanged |
| Segment / wire | Endpoint drag, vertex edit, `connectFreeEnd` | Unchanged |
| Junction | Topology edits | Not part of object-geometry mixed move |
| Free wire tool | `gridSnapPoint` on finish | Separate from selection move |

---

## 6. Gemeinsame starre Translation (Untersuchung)

**Requirement:** One effective \((Δ_x, Δ_y)\) from **immutable gesture baseline** for all **movable** members; preserve relative geometry, stroke pressure, markers, appearance; no per-sample quantisation during pointer move.

| Kind | IST homogeneous behaviour | Gap for mixed |
| --- | --- | --- |
| Block | `drag.origin` + world delta; `moveBlocksGroup` | Same Δ for blocks + paths + strokes in one preview |
| Path | `collectiveTranslateSnapshots` (origin x/y += Δ) | Already rigid per path; extend to cross-kind same Δ |
| Stroke | `collectiveTranslateStrokeSnapshots` | Already rigid; reuse |

**Risk:** Path **nudge** currently snaps **each** path origin independently — mixed nudge must **not** reuse that loop verbatim (**OD-e3**).

---

## 7. Gemeinsames Snapping (Untersuchung)

| Mechanism | IST | Mixed question |
| --- | --- | --- |
| Grid | `snapValue(coord, enabled, spacing)` | Single snap correction on **gesture anchor** or selection bbox corner? |
| Object snap | Hit tests for wire/port/path | Which anchor wins for heterogeneous bbox? |
| Block drag | Mostly unsnapped during pointer; nudge snaps per block | Align mixed nudge with **one** snapped Δ |
| Stroke nudge | Reference stroke id (sorted) first point | Extend to **cross-kind** reference (OD-e4) |
| Path drag | Unsnapped pointer | Commit-time snap optional? |

**Recommendation:** Formulate **OD-e4** explicitly before implementation; do **not** add a second snap engine.

---

## 8. Lock- und Permission-Policy (mixed geometry)

Accepted policy (unchanged):

- Locked objects **may** be selected and copied/duplicated.  
- **Move / nudge / resize / delete** affect **unlocked** instances only.  
- New duplicates **unlocked** (OD-d3).  

Mixed geometry specifics to decide:

| Scenario | Recommended investigation |
| --- | --- |
| Mixed locked + unlocked | Move **movable subset** only; **canonical selection unchanged** after commit |
| Drag start on locked hit | No move gesture (existing path/stroke behaviour); mixed: resolve hit target kind |
| All movable empty | **No-op**, **no history** |
| Shift+drag with locked in selection | Duplicate permitted sources (e1.1d); translate **new** instances only |
| Snap bbox | Include locked for **bounds** / exclude for **anchor**? **OD-e5** |
| External wires to locked block | Stationary endpoint; geometry refresh unchanged |

---

## 9. Functional connectivity closure

**Scope:** Applies when **blocks** move in the gesture. Graphic paths and strokes are **decorative** (no segment creation).

**Reusable core:** `applyBlockPlacements` / `moveBlocksGroup` (`geometry.ts`):

- Attached stubs follow port Δ.  
- Uniform multi-block Δ → `translateBranchedWiresForUniformGroup` (G1/G2 internal rigid island).  
- Partial moves → selective rigid port-port translate + refresh closure.  

**Mixed selection questions (OD-e6):**

- Move blocks + paths together: run wire closure **only** for block ids in movable set.  
- External segments: must remain connected; no duplicate transform of same segment.  
- Junctions: move only when rigid-island rules say so.  
- Labels / named nets: follow existing block placement refresh.  
- Groups: `groupMatchingSelection` for block duplicate — mixed shift-dup may need **heterogeneous fragment** not `duplicateGroup` only.

**Regression anchors:** Gate 32e digest, G1/G2 acceptance, `d5d0opt41c3b-spatial-wire-probe`, UA1e.1d wired fixture.

---

## 10. Gesture lifecycle

| Phase | IST mechanisms | Mixed gap |
| --- | --- | --- |
| Pointer down | Per-kind handlers; mixed → `handleMixedKindClickPending` | Need unified **geometry** pointer down when op permitted |
| Intent | Implicit from mode (move vs duplicate) | Same |
| Capture | `setPointerCapture` on path/stroke; Vue Flow for blocks | Possibly unified capture owner **D** |
| Move threshold | `duplicateDragMoved` | **A** |
| Baseline | Per-gesture maps (`origin`, snapshots) | **One baseline bundle** per mixed gesture **C** |
| Preview | `edits().preview` | **A** |
| Commit | `commitDocumentGesture` / `execute` | Single history step **A** |
| Esc / cancel | `cancelActiveDocumentGesture` | Must drop preview copies (shift-dup) **A** verify mixed |
| Sheet / project change | Existing cancel hooks | Re-test with mixed baseline |

---

## 11. Mixed Shift+Drag duplicate

**Reuse from e1.1d:** `captureSelectionFragment`, `pasteFragment`, `unlockFreshInstances`, `planDuplicate` (no clipboard).

**Conceptual pipeline:**

```
Canonical selection
  → capture heterogeneous fragment (locked sources allowed)
  → begin geometry gesture (duplicate mode)
  → preview: create instances + apply common Δ
  → commit: one transaction (duplicate + translate) OR e1.1d duplicate then move in one shell
```

**Requirements checklist:** heterogeneous fidelity (Gate 32f), no clip/`clipPasteCount` change, internal wire remap, no link original↔copy, new instances selected, Esc removes uncommitted copies.

**Investigation:** Single transaction via `executeSheetTransaction` wrapping create + placement vs nested transact — **OD-e7**.

---

## 12. Mixed resize — separate decision

| Option | Summary |
| --- | --- |
| **A** | Mixed resize **unsupported** (retain `suppressBlockHandles` / no cross-kind resize) |
| **B** | Common bounding-box scale (paths: `collectiveResizeFromPointer`; blocks: resize handles; strokes:?) |
| **C** | Capability-based partial resize |
| **D** | Defer to UA1e.2 persistent groups / transform groups |

**Recommendation (preflight):** **OD-e8: Option A for initial e1.1e freigabe** — implement move/nudge/shift-dup first; mixed resize is high-risk (ports, stroke width, markers, wires, parametric geometry). Revisit after P1–P4 stable.

---

## 13. Extensibility (gedankenexperiment)

Future kinds (text, image, plot, audio/TCP blocks, controllers) should attach **geometry adapters** (baseline snapshot + apply rigid Δ) without new selection domains. Semantic promotion ([vision](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md)) should not require reimplementing move/nudge if **uniform object interaction** holds.

**Friction today:** `DiagramStage.vue` gesture state size; `selectionDomain` hints; per-kind pointer entry points.

**No** new types, registry, or pilots in this assignment.

---

## 14. Architecture decisions (OD-e)

| ID | Topic | IST | Recommendation | Notes |
| --- | --- | --- | --- | --- |
| **OD-e1** | Common rigid translation | Per-kind Δ loops homog. | **Single Δ** from gesture baseline for all movable refs | Preserves stroke/path invariants |
| **OD-e2** | Stroke snap / deformation | Object-level snap in `nudgeStrokeSnapshotsWithObjectSnap` | **Mandatory** for mixed; never per-sample grid snap on pointer move | Gate 26 + ua1b4 selfcheck |
| **OD-e3** | Mixed nudge snap | Per-path/block snap in separate functions | **One snap correction** applied to Δ after computing raw nudge | OD-e4 picks anchor |
| **OD-e4** | Snap anchor | Stroke: sorted id first point; blocks: nudge per block | **Selection-level anchor**: e.g. union bbox min corner or primary hit kind | Document modifier behaviour |
| **OD-e5** | Locked in bbox / snap | Locked excluded from move origins | **Locked included in selection chrome**; **excluded from movable**; snap bounds TBD | No selection mutation |
| **OD-e6** | Block wire closure | `applyBlockPlacements` | Run for **movable block ids** whenever mixed gesture moves blocks | No path/stroke wire side effects |
| **OD-e7** | Shift-dup atomicity | Per-kind duplicate drag | **One undo step** for duplicate+translate; preview cancel removes instances | Reuse fragment paste |
| **OD-e8** | Mixed resize scope | Suppressed when mixed | **Defer** — not in first implementation freigabe | See §12 |
| **OD-e9** | Coordinator placement | `universalObjectOperations.ts` | New **`universalGeometryOperations`** (name TBD) + Stage gesture wiring | Shared permissions/transaction |
| **OD-e10** | Selection after move | Canonical preserved in e1.1d ops | **Keep mixed canonical** on same ids (no kind homogenize) | Align OD-d2 |
| **OD-e11** | `selectionSupportsOperation` | Mixed blocks geom | Extend: `move`, `nudge`, shift-dup when **any** movable member | Still false for `appearance` (e1.1f) |
| **OD-e12** | Block drag integration | Vue Flow node drag | **Investigate** hybrid: VF for block-only; unified pointer for mixed | Risk: hit order |
| **OD-e13** | Preview vs persist | `edits().preview` | No persistent mutation until commit; cancel restores baseline | Existing pattern |
| **OD-e14** | All-locked no-op | Partial | If movable empty → **status + no history** | Match e1.1d delete no-op |
| **OD-e15** | Legacy paths | `mixedKindSelectionActive` guards | Remove **only** mixed blocks; keep homogeneous paths until e1.1g | Incremental P5 |

Each OD-e requires full alternativen/risks/regression columns at **implementation** freigabe; table above is preflight **empfehlung**.

---

## 15. Implementierungsslices (proposal — not binding)

Connectivity must stay correct whenever block motion ships.

| Slice | Scope | Reuse | Remove / risks | Regression |
| --- | --- | --- | --- | --- |
| **P1** | Mixed **nudge** + foundation: capability, movable partition, common Δ, coordinator skeleton | `permissionForRef`, stroke rigid nudge, `collectiveTranslateSnapshots`, `moveBlocksGroup` | Replace mixed arrow-key no-op | Gate 33 nudge + homog. 29–32 |
| **P2** | Mixed **pointer move** + lifecycle | Gesture shell, path/stroke body drag pattern, block `moveBlocksGroup` preview | `mixedKindSelectionActive` drag blocks; **OD-e12** | Gate 33 move, cancel, Esc |
| **P3** | **Connectivity** hardening for mixed block moves | `applyBlockPlacements` unchanged semantics | Partial multi-block + external wires | 32e + G1/G2 + spatial probe |
| **P4** | Mixed **Shift+drag duplicate** | `captureSelectionFragment`, duplicate drag thresholds | Per-kind duplicate-only paths for mixed | 32f fidelity + gate 33 |
| **P5** | Consolidation + stability | — | Redundant guards; bench hooks | Full 1–33 + user-paths |

**LOC (rough):** coordinator **+250–400**; `DiagramStage` **net −100..+200** depending on extraction; tests **+800–1200** (Gate 33 suite). **Not** a target for refactor alone.

---

## 16. Gate 33 — regression strategy (proposal)

Permanent scripts (preview + dev `/`):

| Area | Intent |
| --- | --- |
| Homogeneous geometry | Gates 1–32 unchanged — blocks/paths/strokes move/nudge/resize/shift-dup |
| Mixed move / nudge | Relative positions preserved cross-kind |
| Stroke pressure / opacity / markers | After mixed move (fidelity patterns) |
| Snap | Grid on nudge — **no stroke deformation** |
| Locked / unlocked | Movable subset; all-locked no-op |
| Wires | Internal rigid; external attached; locked endpoint |
| Shift+drag dup | Fragment parity with 32f; clip unchanged |
| Undo/redo | Single step per gesture |
| Cancel / Esc / pointer cancel | No document mutation |
| Sheet/project switch | Gesture cleared |
| Chrome | No resize handles when mixed (until OD-e8) |
| View memory | Tab/hierarchy unchanged |
| Modifiers / hit priority | Gate 24 parity |

**Runner:** extend `run-gates-1-32-ua1e1d.ps1` → `run-gates-1-33-ua1e1e.ps1` (name TBD) + dev script mirroring e1.1d.

**No** driver-only shortcuts replacing pointer paths for Gate 33 acceptance.

### 16.1 Manual matrix (draft M-e)

| ID | Scenario | Pass criterion |
| --- | --- | --- |
| **M-e1** | Mixed block+path+stroke | Drag unlocked body → common offset; undo one step |
| **M-e2** | Mixed nudge | Arrow key → all movable shift 20px; locked unmoved |
| **M-e3** | All locked mixed | Nudge/drag → no-op, no undo entry |
| **M-e4** | Locked in selection | Copy still works; move skips locked |
| **M-e5** | Wired G1/G2 + decorative path | Move internal pair; external `seg_ext` stable |
| **M-e6** | Stroke pressure | Visible ink unchanged shape after mixed move |
| **M-e7** | Grid snap nudge mixed | No sample-wise stroke kinks |
| **M-e8** | Shift+drag mixed dup | New instances offset; originals fixed; one undo |
| **M-e9** | Esc during shift-dup | No leftover ghosts |
| **M-e10** | Clipboard | After mixed dup drag: paste count / OS clip unchanged |
| **M-e11** | Selection chrome | Mixed inspector; no block resize handles |
| **M-e12** | View memory | Tab switch after mixed move restores selection |
| **M-e13** | Homogeneous regression spot | Single-kind move/nudge unchanged |
| **M-e14** | Pointer cancel | Full baseline restore |

---

## 17. Abgrenzung

| Phase | Content |
| --- | --- |
| **UA1e.1f** | Universal appearance — stays blocked for mixed |
| **UA1e.1g** | Legacy cutover, `selectionDomain` removal, bench modularisation review |
| **UA1e.2** | Persistent object groups |
| **Later gates** | Audio/TCP, semantic promotion, extensible object pilots |

**Roadmap order unchanged:** e1.1e → e1.1f → e1.1g.

---

## 18. Offene Architekturfragen

1. Unified pointer capture vs Vue Flow for mixed gestures (**OD-e12**).  
2. Commit-time vs live grid snap on mixed **pointer** move.  
3. Primary hit kind when marquee-selected mixture starts drag on overlapping bbox.  
4. Maximum selection size / performance of wire refresh on large mixed block sets.  
5. Whether shift-dup mixed uses one `executeSheetTransaction` label for UX undo text.  
6. Interaction between mixed move and pending hierarchy single-click stash.  

---

## 19. Authorization

| Item | Authorized |
| --- | --- |
| UA1e.1e **architecture preflight** (this document) | **Yes** |
| UA1e.1e **product implementation** | **No** |
| Gate 33 implementation | **No** |
| Push | **No** |

---

## STOP

End of UA1e.1e preflight. **No product code.** **No Gate 33.** **No mixed resize implementation.** **No push.** Await shared review of **OD-e1…OD-e15** before implementation freigabe.