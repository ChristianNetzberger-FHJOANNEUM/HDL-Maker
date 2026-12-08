# Diagram Lab — UA1e.1e Universal Geometry Operations (Architecture Preflight)

**Status:** Architecture decisions **CLOSED** — **P1 ACCEPTED** (`3362990`); **P2 ACCEPTED** ([closure](diagram-lab-ua1e1e-p2-closure-report.md)); **P3 readiness** ([doc](diagram-lab-ua1e1e-p3-architecture-readiness.md)); **P4–P5** offen. **No push.**  
**Parent:** [UA1e.1 universal selection architecture](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) (slice **e1.1e**).  
**Baseline product:** UA1e.1d **ACCEPTED** — **`45049c0`**. Affine supplement docs: **`5352b9a`**.  
**Deliverables:** [acceptance](diagram-lab-ua1e.1e-acceptance.md) · [implementation review](diagram-lab-ua1e.1e-implementation-review.md) (created at closure).  
**Principles:** [Universal selection architecture review](diagram-lab-ua1e-universal-selection-architecture-review.md); [UA1e.1d preflight](diagram-lab-ua1e.1d-architecture-preflight.md); [Semantic object evolution](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md) (future kinds — no implementation).

---

## 1. Ausgangslage

| Checkpoint | Result |
| --- | --- |
| UA1e.1d product | **`45049c0`** |
| Manual UA1e.1d | **20/20 PASS** (incl. OS clipboard, UA1e.1c remainder) |
| Gates 1–32 + dev/preview user-paths | **PASS** |
| Mixed object **operations** (copy/paste/duplicate/delete/lock) | **Delivered** (e1.1d) |
| Mixed **geometry** (move/nudge/shift-dup) | **Authorized for implementation** (resize/appearance remain blocked) |

**Closure:** Preflight §14 (binding OD-e), supplement §19 (OD-eS), and user architecture decision review **2026-12-08** — accepted with §14.1–14.5 precisions. **STOP** if implementation discovers conflict with a proven existing invariant → RCA and user query before proceeding.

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
- **`universalGeometryOperations`** (geometry coordinator) **authorized** — shared permissions/transactions; **do not** overload `universalObjectOperations.ts` with gesture state (OD-e9).  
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

## 14. Architecture decisions — binding (OD-e / OD-eS)

**Status:** **CLOSED** for implementation. Alternatives rejected unless a **STOP** conflict with proven product invariant is reported.

| ID | Binding decision |
| --- | --- |
| **OD-e1** | **Single** effective \((Δ_x, Δ_y)\) from **immutable gesture baseline** for all **movable** participants; preserve relative geometry, stroke pressure, markers, appearance. |
| **OD-e2** | **Never** quantize individual stroke samples or path control points during pointer move; mixed nudge uses object-level snap policy (§14.1). |
| **OD-e3** | Mixed nudge: one snap correction on raw Δ; homogeneous per-kind nudge snap **unchanged**. |
| **OD-e4** | **Mixed nudge snap anchor:** union bounding box of **movable** participants, **top-left** corner; **deterministic** (no selection order / id / last-kind dependence). **§14.1** |
| **OD-e5** | Locked members: **in** canonical selection and chrome; **out of** movable set and **out of** snap union bbox. |
| **OD-e6** | Block motion: **one** `moveBlocksGroup` / `applyBlockPlacements` pass for **all movable blocks together** (§14.4); paths/strokes non-HDL. |
| **OD-e7** | Mixed shift+drag duplicate + translation = **one** atomic user operation, **one** undo step (§14.6). |
| **OD-e8** | **Mixed resize not in scope** — remain blocked. |
| **OD-e9** | **`universalGeometryOperations`** coordinator authorized (§14.3). |
| **OD-e10** | After move/nudge/dup-gesture: **same** canonical ids where applicable; shift-dup selects **new** instances. |
| **OD-e11** | **Capability vs permission** (§14.2): `selectionSupportsOperation` = kind/configuration support; locks via **permission** + **participant resolution**. |
| **OD-e12** | **Single gesture owner** for mixed (§14.3); Vue Flow **homogeneous block-only**. |
| **OD-e13** | Preview via existing `edits().preview`; commit/cancel restores or persists per §14.7. |
| **OD-e14** | Move/nudge with **empty movable** set → **no-op, no history**; return to baseline without net Δ → **no history**. |
| **OD-e15** | Remove redundant mixed **blocks** only in P5; homogeneous pipelines until e1.1g. |
| **OD-eS1…S4** | Capability preservation; no wire-as-path affine; translation-only e1.1e; defer affine engine — **accepted** (§19). |

### 14.1 Snap semantics (OD-e4 / OD-e5 / OD-e3)

**Mixed nudge** (keyboard, default **step = 20** world units — same as homogeneous today):

| Snap | Behaviour |
| --- | --- |
| **Off** | Raw Δ = (±step, 0) etc. applied uniformly to all movable members. |
| **On** | Compute raw Δ, then **one** correction: snap the **movable union bbox top-left** after Δ; effective Δ = correction − baseline top-left; apply **same** effective Δ to every movable block/path/stroke sample set. |

**Mixed pointer move:**

- **Inventory** existing pointer/grid snap on homogeneous paths (block drag largely unsnapped during move; wire tool uses `gridSnapPoint`; path drag uses unsnapped `clientToWorld`).  
- **Preserve** homogeneous behaviour.  
- **No** new general object-snap engine.  
- If snap is applied on commit or during move, **at most one** common correction derived from **gesture baseline** — **no** jumps at gesture start.  

**Risks / open (document during P1/P2):** whether mixed pointer move is unsnapped live + snap-on-commit only vs any grid alignment; must not regress Gate 24 click/drag thresholds.

### 14.2 Capability versus permission (OD-e11 / OD-e14)

| Operation | `selectionSupportsOperation` (mixed) | Participants | All-locked selection |
| --- | --- | --- | --- |
| **move / nudge** | **true** when all kinds support op | **Unlocked** only | **No-op**, no history |
| **copy / duplicate** (non-gesture) | true (e1.1d) | All deliberately selected refs, **including locked** | Duplicate **allowed** |
| **shift+drag duplicate** | true when kinds support duplicate | Sources = **full** canonical selection (**incl. locked**); gesture moves **new** unlocked instances | **Allowed** — dup then move copies |
| **delete / lock** | per e1.1d | per e1.1d | per e1.1d |
| **appearance / resize** | **false** (e1.1f / OD-e8) | — | — |

**No** global rule “≥1 unlocked source” for duplicate or shift+drag duplicate.

**Drag on locked member:** normal drag → **no** move gesture; shift+drag → duplicate policy per Gate 24 / `blockDragMode`; **no** unintended canonical selection mutation.

### 14.3 Geometry coordinator & gesture ownership (OD-e9 / OD-e12)

**Module:** `universalGeometryOperations` (name fixed unless STOP) — responsibilities:

1. Operation intent · 2. Participant resolution · 3. Operation closure · 4. Immutable baseline · 5. Common translation · 6. Common snap correction · 7. Per-kind apply hooks.

**Gesture owner rules:**

- **Homogeneous blocks:** Vue Flow drag **may** remain primary path.  
- **Mixed:** **exactly one** owner (custom unified pointer pipeline) — **must not** run VF block drag concurrently.  
- **Forbidden:** double translation, double wire refresh, nested history transactions, divergent baselines, stale pointer capture/preview.

### 14.4 Functional connectivity (OD-e6) — from P1

**P1 and P2 must already be connectivity-correct** for any shipped block motion. **P3** = hardening + extended regression, not first correctness.

- Pass **all movable block ids** in **one** `moveBlocksGroup` / `applyBlockPlacements` call.  
- **Do not** invoke full closure per block in isolation if that **re-processes** shared internal segments.  
- Reuse rigid internal / branched / stub / refresh rules unchanged.  
- Regression: 32e digest, G1/G2, spatial wire probe, Gate 33 matrix.

### 14.5 Mixed resize & appearance

**Blocked:** mixed resize (OD-e8), mixed appearance (UA1e.1f). Negative tests remain until freigabe of later slices.

### 14.6 Mixed shift+drag duplicate (OD-e7)

Reuse e1.1d `captureSelectionFragment` / `pasteFragment` / `unlockFreshInstances`; **no** clip / OS clipboard / `clipPasteCount` changes.

- Preview: investigate stable preview ids vs rebuild-each-move; **no** ghost instances; originals untouched during preview.  
- **Cancel:** full restore document + selection + connectivity.  
- **Commit:** heterogeneous fidelity; internal connectivity remapped; **no** original↔copy crosswires.

### 14.7 Gesture lifecycle (OD-e13 / OD-e14)

Immutable baseline for gesture duration. Secure: pointer down/up/cancel, capture loss, Esc, sheet/project change, selection change, unmount, **pending hierarchy click / snapshot** (e1.1c).

- No-op / cancel → **no** history.  
- Move duplicate below threshold → existing `duplicateDragMoved` / click policy.  
- Intent must not flip mid-gesture.

---

## 15. Implementierungsslices — binding

| Slice | Scope | Connectivity | Regression gate |
| --- | --- | --- | --- |
| **P1** | Geometry coordinator + **mixed nudge** + snap (§14.1) | **Full** via `moveBlocksGroup` when blocks move | Gate 33 nudge + 1–32 |
| **P2** | **Mixed pointer move** + lifecycle (§14.7) + single owner (§14.3) | **Full** (same as P1) | Gate 33 move/cancel + 1–32 |
| **P3** | **Connectivity hardening** + extended closure tests | Extra scenarios (fan-out, hierarchy, locked endpoints) | 32e + G1/G2 + probe + 33 |
| **P4** | **Mixed shift+drag duplicate** (§14.6) | Remap + no crosswire | 32f patterns + Gate 33 |
| **P5** | Scope-limited consolidation + stability review | — | Full 1–33 dev+preview |

### 15.1 P2 and extensible authoring (architecture supplement only)

P2 implements **translation-only** mixed pointer move per §14.7 — **no** axis lock, polar snap, or affine tools in P2 scope.

Preserve separable responsibilities so a later **motion constraint** can sit between pointer delta and snap/plan without reopening connectivity or transaction design:

**Pointer intent → movement vector → snap resolution → rigid translation → connectivity (`moveBlocksGroup`) → preview / transact.**

Details and future extension examples: [Extensible geometric authoring supplement](diagram-lab-extensible-geometric-authoring-architecture-supplement.md) §3, §6. **No additional P2 deliverables** from that document.

After **each** slice: `check`, relevant selfchecks, relevant gates, short notes in [implementation review](diagram-lab-ua1e.1e-implementation-review.md). **No** slice closed with known connectivity or gesture inconsistency.

**LOC (estimate):** product coordinator +250–400; Stage net variable; Gate 33 scripts +800–1200. Not a refactor goal.

---

## 16. Gate 33 — mandatory regression strategy

**Runner (to implement):** `run-gates-1-33-ua1e1e.ps1` + `run-ua1e1e-dev-user-paths.ps1` (extend e1.1d runners).

| # | Coverage |
| --- | --- |
| G33-1 | Homogeneous geometry unchanged (Gates 1–32) |
| G33-2 | Mixed move + mixed nudge; relative geometry preserved |
| G33-3 | Mixed nudge **snap on/off**; step **20**; anchor §14.1 |
| G33-4 | Off-grid starts; permutation of selection order → **identical** translation |
| G33-5 | Locked outside movable bbox; locked in selection chrome |
| G33-6 | Drag start on locked vs unlocked hit targets |
| G33-7 | All-locked move/nudge **no-op** |
| G33-8 | All-locked **shift+drag duplicate** succeeds; new copies unlocked |
| G33-9 | Mixed shift+drag with locked+unlocked sources |
| G33-10 | Gesture start — **no** position jump |
| G33-11 | Return to baseline without commit — **no** history |
| G33-12 | No double Vue Flow + pointer translation |
| G33-13 | Geometry / appearance / pressure / marker fidelity |
| G33-14 | Internal + external connectivity; junctions, stubs, labels, nets, fan-out, groups |
| G33-15 | Cancel after duplicate preview visible |
| G33-16 | Pointer cancel + lost capture |
| G33-17 | Sheet / project switch mid-gesture |
| G33-18 | Hierarchy snapshot lifecycle (e1.1c) |
| G33-19 | Clipboard + `clipPasteCount` preservation |
| G33-20 | Undo/redo incl. connectivity + new ids |
| G33-21 | Mixed **resize blocked** |
| G33-22 | Mixed **appearance blocked** |
| G33-23 | Gate 24 modifier / hit priority (real `/` user-path) |

**Bench probes:** supplementary only — **not** a substitute for Gate 33 user-paths. **No** action-retries masking interaction failures.

**Final regression before acceptance:** check, selfcheck, build, Gates **1–33**, permanent 30b/31b/hierarchy/32/33 user-paths **dev + preview**.

Replace former **negative-only** mixed geometry tests with **equal or stronger positive** assertions; do not weaken other accepted gates.

Manual matrix: [acceptance](diagram-lab-ua1e.1e-acceptance.md) §3.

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

## 19. Supplement — Affine geometry, functional semantics, capability preservation

**Scope of this supplement:** architecture investigation and documentation only. **Does not** extend UA1e.1e implementation freigabe beyond **rigid translation** (§2, §6, OD-e8). **Does not** authorize rotation, shear, reflection, general affine mixed resize, or a transform engine.

**Related vision:** [Semantic object evolution](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md) §2.1 (capability preservation), [parametric graphics](diagram-lab-parametric-graphics-and-presentation-vision.md), [extensible object architecture](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md), [programmable drawing / command API](diagram-lab-programmable-drawing-and-command-api-vision.md), [presentation animation](diagram-lab-semantic-presentation-recording-vision.md).

Labels used below:

| Label | Meaning |
| --- | --- |
| **IST (product today)** | Verified at baseline **`45049c0`** |
| **Long-term vision** | Future architecture orientation only |
| **Open** | No decision in preflight or vision |

---

### 19.1 Capability preservation during semantic evolution (vision)

**Long-term vision:** When a graphic instance undergoes **semantic promotion** (e.g. generic rectangle → functional / typed block), it should **retain** prior **geometric capabilities** unless a **documented semantic or geometric invariant** requires a narrower rule.

Distinguish three layers (do not conflate):

| Layer | Examples | Typical owner |
| --- | --- | --- |
| **Geometric capability** | Translate, rotate, scale, edit path vertices, change appearance | Editor geometry / uniform object interaction |
| **Semantic constraint** | Port count, data types, net rules, HDL elaboration, parameter validity | Type definition / domain schema |
| **Editing permission** | Lock, template protection, role policy (future) | `permissionForRef`, protected templates |

**Rule (vision):** Adding functional semantics must **not automatically downgrade** graphic capabilities. Restrictions need an explicit invariant (e.g. “guided port cannot leave symbol outline” is geometric + semantic; “input port cannot flip to output on mirror” is semantic, not automatic).

**IST:** Semantic promotion is **not implemented**. Blocks, paths, and strokes already share **selection** and **object operations** (e1.1d); geometry remains **per-kind** pipelines. No regression of capabilities on promotion yet — design for preservation is forward-looking.

---

### 19.2 Visual representation versus functional definition (vision)

**Long-term vision:** A block’s **visual representation** (symbol artwork, custom path, image, text layout) may be described **independently** of its **functional type definition** (ports, parameters, behavior bindings, implementation refs).

**Graphic capabilities (investigation set):** translation; rotation; uniform / non-uniform scale; reflection; shear; general affine transform; intrinsic geometry editing; appearance; parametric geometry; presentation animation.

**Functional properties (separate):** semantic type; port identity; interface definition; parameters; connectivity; constraints; implementation; runtime binding.

**Open:** Component model, type registry, persistence shape for “representation vs definition” — see semantic evolution vision §10. **No** decision here.

---

### 19.3 Local geometry and affine transform — IST and long-term candidate

**IST (product `45049c0`):**

| Kind | Storage model | Transform in practice |
| --- | --- | --- |
| **Block** | `x`, `y`, `width`, `height`; symbol-local shapes; ports with `side` + normalised position / guides | **Translation** via placement; **axis-aligned resize** on box; **no** persisted rotation matrix |
| **Graphic path** | Origin `(x, y)` + **local** `points[]`; `worldVertices()` = local + origin | **Translation**; **resize** via interaction box / collective resize; intrinsic vertex edit |
| **Stroke** | World-space sample points (`x`, `y`, `pressure`) | **Rigid translate** of all samples; resize gestures; object-level snap on nudge |
| **Segment / wire** | Polyline geometry in sheet space | **Routing geometry** updated by `applyBlockPlacements` / refresh — **not** free affine path edit |
| **Hierarchy** | Child sheet / `openAsDiagram` | Separate document spaces; no generic parent 2×3 matrix on instances |

**Long-term candidate (vision only):**  
`WorldGeometry = ObjectTransform × LocalGeometry` with invertible transform for hit-testing, bounds, handles, snap, export, and optional hierarchical multiply.

**Open investigation topics:** symbol contours, port anchors, text anchors, images, SVG export fidelity, animation paths, degenerate/non-invertible transforms.

**Distinctions to preserve:** intrinsic geometry edit vs resize vs affine transform vs parametric parameter change — different undo semantics and connectivity side effects.

**No** general transform engine in UA1e.1e scope.

---

### 19.4 Functional ports under affine transformations (open)

**IST:** Ports carry **functional** identity (`id`, name, `side`, `symbolPortId`, data binding). World position is **derived** from block placement + symbol geometry + side/u/guide — not a free-floating affine child with its own matrix.

**Vision:** Under a future object transform **T**, port **anchor geometry** in local space maps by **T** to world; **port identity, direction in the functional sense, datatype, and net membership** remain unchanged unless the user runs an explicit semantic remap.

**Explicit invariant (vision):** Reflection must **not** silently turn a functional **input** into an **output**; orientation semantics are domain-defined, not inferred from mirrored graphics alone.

**Open questions:** port orientation vs `PortSide`; routing constraints after rotation; text/symbol orientation rules; handling singular or non-invertible **T**; compatibility with guided pins and ellipse catalogs.

---

### 19.5 Functional wires versus graphic paths

**IST:** HDL **segments** are functional connectivity + routing geometry. **Graphic paths** are decorative. Mixed selection move (e1.1e) must **not** treat segments as stroke-like affine shapes.

| Concept | Role |
| --- | --- |
| **Functional connectivity** | Nets, endpoints, port references — unchanged by pure graphic transform |
| **Wire routing geometry** | Polyline points — updated via placement / refresh rules |
| **Wire appearance** | Stroke width, colour, arrows — appearance layer |
| **Graphic path geometry** | Independent decoration |

**IST closure:** Moving blocks runs `applyBlockPlacements` (stubs, rigid internal wires when uniform Δ, refresh closure). **No** assumption that entire nets undergo arbitrary affine transform.

**Vision:** Internal wires may **translate rigidly** with a qualified block group; external attachments stay valid; logical connectivity invariant.

**No** change to HDL net semantics in this supplement.

---

### 19.6 Independent presentation rules (vision)

Long-term per-object or per-style **presentation policies** (examples only — no UI/schema):

| Policy area | Options |
| --- | --- |
| Text | Rotate with block · stay horizontal · stay readable under mirror |
| Markers | Scale with geometry · constant screen/world size |
| Stroke width | Scale with transform · constant width |
| Ports | Follow object transform |
| Wires | Re-route after object transform, separate from path affine edit |

**Open:** Binding to appearance attribute sets / presentation states ([appearance vision](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md)).

---

### 19.7 Relationship to semantic object evolution

Semantic promotion should **enrich** function while **preserving** geometric capabilities where compatible. Avoid exploding combined subclasses for every graphic+functional pairing — align with composition / semantic component enrichment (semantic evolution §3.3).

Cross-reference: **UA1e.1e** delivers **uniform rigid translation** across kinds as a foundation for “uniform object interaction”; future affine work should extend the same **capability / permission / closure** spine, not parallel gesture systems.

---

### 19.8 Impact on UA1e.1e translation architecture

**Preflight assessment:**

| e1.1e choice | Affine future risk if done wrong | Mitigation (recommended) |
| --- | --- | --- |
| Single Δ from immutable baseline | Hard-coding Δ only in Stage | Coordinator API accepts **translation** now; later generalise to transform object without new history |
| Per-kind apply (block/path/stroke) | One-off merge into block-only | Keep **apply** hooks per kind behind common intent |
| `moveBlocksGroup` for wire closure | Coupling translation-only | Wire updates stay in **block placement** path; future rotation calls dedicated validation + reroute |
| Mixed resize deferred (OD-e8) | Premature bbox scale | Do not encode resize assumptions into mixed **move** coordinator |

**Conclusion:** e1.1e **translation-only** implementation is **compatible** with later affine investigation **if** geometry intents are modeled as **operation + baseline + apply adapters**, not scattered `mixedKind` branches only in `DiagramStage.vue`.

**No** obligation to implement rotation, mixed resize, shear, or reflection in UA1e.1e.

**Supplement decisions (preflight, non-binding):**

| ID | Topic | Recommendation |
| --- | --- | --- |
| **OD-eS1** | Capability preservation on promotion | Transformation plans must **Preserve** geometric ops unless **Reject** with user-visible reason |
| **OD-eS2** | Wire vs path | Never route decorative path ops through segment affine |
| **OD-eS3** | e1.1e scope | Translation only; design coordinator for extensibility — [geometric authoring supplement](diagram-lab-extensible-geometric-authoring-architecture-supplement.md) |
| **OD-eS4** | Affine engine | Defer until after e1.1g stability review + parametric/appearance axes |

---

## 20. Authorization

| Item | Status |
| --- | --- |
| Architecture preflight + supplement + **decision closure** (§14) | **Closed** |
| **Product implementation** P1–P5 | **Authorized** |
| **Product checkpoint / commit** | **Not until** manual acceptance ([acceptance](diagram-lab-ua1e.1e-acceptance.md)) |
| Gate 33 scripts | **Authorized** with implementation |
| Mixed resize, rotation, affine engine, semantic promotion, UA1e.1f/g, groups, pilots | **Not authorized** |
| Push | **No** |

---

## STOP

**P1:** **ACCEPTED** (mixed nudge + Fix 1). **P2–P5:** authorized by architecture but **not** started without slice freigabe. Implement weiterer Scope per §14–§16. **No product commit** für P1/P2 ohne explizite Freigabe. **No push.**