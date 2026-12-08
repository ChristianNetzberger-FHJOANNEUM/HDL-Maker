# UA1e.1e — P2 Architecture Readiness (mixed pointer move)

**Status:** Readiness review only — **no P2 product implementation** without explicit freigabe.  
**Baseline:** P1 checkpoint (mixed nudge + Fix 1).  
**Binding:** [UA1e.1e preflight](diagram-lab-ua1e.1e-architecture-preflight.md) §14–§16, OD-e / OD-eS.

---

## 1. P2 snap policy — IST, variants, recommendation

### 1.1 Homogeneous drag (IST)

| Kind | Live preview | Snap ON at commit | Anchor / notes |
| --- | --- | --- | --- |
| **Blocks** (Vue Flow) | **Unsnapped** world Δ from `pointerOrigin` → `moveBlocksGroup` in `preview` | **Yes** — `snapBlocks` in `commitDocumentGesture` finalize (`activeSnapEnabled/Spacing`, gesture-frozen) | Multi-block: **leader** (first id) top-left → common Δ; wires refresh via `moveBlocksGroup` |
| **Graphic paths** | **Unsnapped** `collectiveTranslateSnapshots` in `preview` | **No** on body-drag commit | Path body drag ends with plain `commitDocumentGesture()` |
| **Strokes** | **Unsnapped** translate snapshots in `preview` | **No** on body-drag commit | Same as paths |
| **Homogeneous path nudge** (keyboard) | N/A | Per-path `snapValue` on path **x/y** after translate — **not** mixed coordinator | Legacy homogen path |

**Zoom:** All use **world** coordinates (`clientToWorld` / path pointer world); not pixel-stepped.

**No-op / return:** `duplicateDragMoved` threshold (4px class semantics via shared helper); sub-threshold move → cancel gesture, **no history**.

**Initial jump:** Block drag baselines `origin` at pointer down; preview uses Δ from `pointerOrigin` — no extra snap at start.

### 1.2 Mixed nudge (P1, for comparison)

- Raw keyboard Δ = **±20 WU** single axis.
- Snap ON: `effectiveNudgeDelta` at **movable union top-left** (§14.1 / OD-e4) — not leader-block semantics.
- Applied via `applyRigidTranslation` + one `moveBlocksGroup` for blocks.

### 1.3 P2 policy variants (mixed pointer)

| Variant | Live move | Commit | Pros / cons |
| --- | --- | --- | --- |
| **A — Commit-only** (block-homogen pattern) | Unsnapped rigid Δ on all movable kinds | One common correction from **gesture-baseline movable union top-left** (generalize §14.1 to 2D) | Matches block UX; no live snap jump; anchor aligned with nudge |
| **B — Live snap** | Snap pointer-derived position each frame | Little or no extra correction | Risk of initial jump / fighting pointer; differs from current block/path IST |
| **C — Homogen per-kind** | Blocks commit-snap; paths/strokes never snap | Minimal change | **Violates** mixed single effective Δ (OD-e1) |

**Recommendation (investigation):** **Variant A** — **live unsnapped rigid preview** (baseline-relative pointer Δ) + **commit-only** common snap correction using **movable union top-left** at release (gesture-frozen `snapSpacing`). Do **not** change homogeneous block/path/stroke drag semantics outside mixed selection.

**Open detail:** Generalize `effectiveNudgeDelta` to **two-axis** correction at anchor for pointer release (today nudge is single-axis). **Do not** reuse `snapBlocks` leader-id ordering for mixed.

**Wires:** Unchanged — `moveBlocksGroup` during preview and after commit correction; no net topology change from translation.

---

## 2. P1 core reuse for P2

| P1 artifact | P2 reuse |
| --- | --- |
| `movableUnionTopLeft` | Same anchor for snap correction |
| `refsPermittedForOperation(..., 'move')` | Movable subset |
| `applyRigidTranslation` | Apply committed Δ |
| `moveBlocksGroup` | Block connectivity (OD-e6) |
| `applyGeometryPlan` + `executeSheetTransaction` | Commit shell |
| `planMixedNudge` / `effectiveNudgeDelta` | **Pattern** for snap math; **extend** for 2D pointer Δ |
| Capabilities: mixed `move` enabled (already in `selectionCapabilities`) | Gate drag start |
| Fix 1: `mixedKindSelectionActive` → VF drag off; pointer capture; selection persist | **Required** for P2 owner |

### 2.1 P2-only additions (minimal)

1. **`planMixedMove` / `planMixedMovePreview`** — pointer `(dx,dy)` from frozen baseline document snapshot + movable set; noop if all locked or Δ=0 after snap policy.
2. **Unified mixed pointer gesture state** in `DiagramStage` (single owner per §14.3) — body hit on any selected kind starts same gesture.
3. **`edits().preview` / commit / cancel`** wiring — baseline = document at `beginSheetLocalDocumentGesture` (or project gesture if required).
4. **Commit finalize hook** — optional snap correction pass before closing transact (variant A).
5. **Tests:** Gate 33 G33-2, G33-10…G33-12, G33-16…G33-20 extensions; mixed move user-path script.

**Not required for P2:** motion constraint API, plugin hooks, new modifiers.

---

## 3. Gesture ownership (planned)

| Rule | Source |
| --- | --- |
| **One** mixed pointer owner | OD-e12; Fix 1 blocks concurrent VF drag |
| `nodes-draggable=false` when mixed | `DiagramStage` |
| Intent: move vs duplicate | **Duplicate = P4**; P2 move only from unlocked body without shift-duplicate path |
| 4px threshold | `duplicateDragMoved` — no history if below |
| Immutable baseline | Document snapshot at gesture `begin` |
| Preview | `edits().preview` applies `planMixedMove` apply fn |
| Commit / cancel | `commitDocumentGesture` / `cancelActiveDocumentGesture`; full baseline restore on cancel |
| One gesture → one undo | OD-e13; existing `EditSession` / `TransactionManager` |
| No-op | No commit when Δ=0 or all locked |
| Post-drag click suppress | Fix 1 `mixedBlockGestureClickSuppressed` pattern |

---

## 4. Connectivity in P2 (mandatory, not P3)

| Scenario | Expectation |
| --- | --- |
| Internal wires between moved blocks | Rigid via single `moveBlocksGroup` |
| External stubs / free ends | Stationary endpoint; refresh rules unchanged |
| Fan-out / junctions | No duplicate transform; geometry refresh only |
| Labels | Move with anchors per existing rules |
| Locked blocks | Excluded from movable; anchors fixed |
| Graphic paths / strokes | No segment mutation; not treated as wires |

**P3** adds extended scenarios and probes — not first introduction of `moveBlocksGroup` in mixed move.

---

## 5. Safe extensibility (orientation only)

Pipeline for P2 implementation:

`Pointer Input → Movement Vector (baseline-relative) → Snap Resolution (commit) → Geometry Apply → Transaction Lifecycle`

Future direction constraints slot **before** snap/plan — [supplement §6](diagram-lab-extensible-geometric-authoring-architecture-supplement.md). **No P2 scope.**

---

## 6. P2 acceptance matrix (compact)

| ID | Type | Coverage | Traceability |
| --- | --- | --- | --- |
| **P2-a1** | Core unit | `planMixedMove` noop / movable filter / rigid Δ | OD-e11, OD-e14 |
| **P2-a2** | Core unit | 2D snap correction at movable union (snap on/off) | §14.1, OD-e4 |
| **P2-a3** | Core unit | Permutation invariance (selection order) | G33-4 pattern |
| **P2-a4** | Core unit | `applyRigidTranslation` + single `moveBlocksGroup` call | OD-e6 |
| **P2-a5** | Gate 33 bench | Mixed move geometry + `wiredGeometryDigest` | G33-2, G33-14 |
| **P2-a6** | Gate 33 bench | No initial jump (G33-10) | §14.7 |
| **P2-a7** | Gate 33 bench | Cancel → no history (G33-11, G33-16) | §14.7 |
| **P2-a8** | Gate 33 bench | No double translation (G33-12) | OD-e12 |
| **P2-a9** | User-path `/` | Mixed drag wired fixture; undo one step | G33-2, manual M-e1 pattern |
| **P2-a10** | User-path | Selection persists after move + repeat move | Fix 1 A |
| **P2-a11** | User-path | Locked excluded; all-locked no-op | G33-7 |
| **P2-a12** | User-path | Return below 4px → no history | Gate 24 / `duplicateDragMoved` |
| **P2-a13** | User-path | Homogeneous block/path/stroke drag regression spot | G33-1 |
| **P2-a14** | User-path | Hierarchy + sheet switch cancel (G33-17–18) | e1.1c |
| **P2-a15** | Manual | M-e1 mixed drag visible offset + one undo | [acceptance](diagram-lab-ua1e.1e-acceptance.md) |
| **P2-a16** | Preview + dev | `run-gates-1-33` + dev user-paths 30b–33 | §16 |

**Not in P2 matrix:** shift+drag duplicate (**P4**), mixed resize (**blocked**), G33-8–9.

---

## 7. Remaining decisions and risks

| Item | Status |
| --- | --- |
| 2D `effectiveMoveDelta` vs per-axis nudge helper | **Decide at P2 start**; recommend shared anchor math module |
| Sheet-local vs project gesture for mixed | Follow block drag: `beginSheetLocalDocumentGesture` unless wire scope forces project |
| Mixed snap anchor vs `snapBlocks` leader | **Must** use movable union for mixed (OD-e4) |
| Homogeneous path commit without snap vs mixed snap on commit | Acceptable — homogen paths unchanged |
| VF `node-click` after mixed drag | Reuse Fix 1 suppression |
| Preview infra flake | Monitor Gate 32; retry policy only |

---

## STOP

**P2 not implemented.** Await explicit implementation freigabe after this readiness review.