# Universal Interaction Architecture, Formal Consistency and Core Stability Review

**Phase:** P5 preparation (documentation only — **no implementation authorization**).  
**After:** P4 **ACCEPTED** (mixed Shift+drag duplicate + Fix 1–3).  
**Principle:** *Architecture First — Pre-Production Freedom.* · *Extensibility by Composition, not by Anticipation.*

---

## 1. Purpose

P5 is a **consolidation and stability review** of universal interaction, gesture ownership, and core integrity — not new features. This document defines investigation areas, current evidence from P4, and explicit non-goals.

---

## 2. D1 — Object Identity Integrity

| Topic | P4 evidence | P5 review question |
| --- | --- | --- |
| Canonical object identity | `ObjectRef` + universal selection owner | Formal invariants for id uniqueness per document |
| `FragmentPasteIdentity` | Stable maps across preview re-paste (Fix-1) | Optimal vs full document rebuild on each preview frame |
| Preview remove/re-paste | `removeFragmentPasteInstances` before re-paste | Row duplication / stale DOM binding (Fix-1 RCA) |
| JS reference vs model id | Vue Flow node id = block id | Stale refs after paste when duplicate rows shared id (fixed) |
| Rendering / reactivity | Split chrome vs geometry traced to duplicate rows | Audit all consumers of `doc.blocks` by id |

**Working hypothesis:** Preview rebuild with stable identity maps is **correct** but **expensive**; P5 should quantify cost and alternatives without mandating a new engine.

---

## 3. D2 — Formal Gesture State Integrity

Conceptual model:

```text
(Editor State) × (Input Event) × (Modifier) × (Hit Target) → Intent → Transition → Commit | Cancel
```

Active owners today (non-exhaustive): `mixedBodyDrag`, `mixedKindClickPending`, block `drag`, wire draft, resize, marquee, TM sheet-local gesture.

| Criterion | P4 posture |
| --- | --- |
| Mutual exclusion | One document gesture via TM + `gestureLatch` |
| Exactly-once selection toggle | Fix-2 `additiveSelectionOnPointerDown`; Fix-3 hierarchy split |
| Cancel atomicity | Baseline restore + pending cleanup |
| Commit atomicity | Single `transact` on mixed duplicate commit |

**No new FSM engine** in P5 unless review proves a **documented gap** cannot be closed incrementally.

---

## 4. D3 — Event Ordering & Race Condition Review

Single-threaded JS still allows **logical** ordering bugs:

| Area | P4 touchpoint | Review |
| --- | --- | --- |
| Pointerdown → up → click → dblclick | Fix-2 double toggle; Fix-3 hierarchy | Sequence diagrams per hit target |
| Vue Flow `node-click` vs body capture | Mixed block routing | Ordering guarantees |
| Selection watchers / external changes | `hasPhysicalDocumentGesture` | Reentrancy during commit |
| `hierarchyNavSuppressUntil` (Fix-3) | ~500 ms wall-clock guard | **State-based** alternative: intent flag “modifier selection gesture” without timer; document edge cases (key repeat, slow dblclick) |
| Sheet / project switch | Global cancel paths | Explicit audit |

**Fix-3 suppress window:** Protects invariant “Shift+dblclick must not open child.” P5 should decide if `pending.modifierGesture` + `onNodeDoubleClick` check is sufficient to retire the timer.

---

## 5. D4 — Universal Interaction Matrix (inventory starter)

Dimensions: button, click/dblclick/drag/marquee, modifiers, shortcuts, hit zone, selected/locked, homogeneous/mixed, tool mode, gesture phase, focus.

| Cluster | Status |
| --- | --- |
| Normal / Shift / Alt / Shift+Alt click selection | **Accepted** (UA1e.1b/c + Fix 2–3) |
| Shift+drag duplicate (homogeneous + mixed) | **Accepted** (P4 + Fix-1 geometry) |
| Mixed move / nudge | **Accepted** (P2/P3) |
| Marquee / select-all | **Accepted** (Gate 31) |
| Hierarchy dblclick open | **Accepted**; must not fire under selection modifiers |
| Shift+drag below threshold | No duplicate (arbitration) |
| Touch / pen / XR | **Not defined** — D6 |
| Ctrl+X cut | **Not implemented** — D7 |

Conflicts found in P4 cycle: mixed duplicate pending vs click-up toggle; hierarchy vs mixed Shift; dblclick vs modifier (resolved in Fix 3).

---

## 6. D5 — Universal vs Specialized Semantics

**Uniform object interaction — specialized object semantics.**

| Specialized action | Arbitration rule (P4) |
| --- | --- |
| Hierarchical block → child sheet | Plain dblclick only; snapshot preserve on open |
| Future: instrument / media panels | Must not preempt Shift+click selection or drag owners |

No U1-specific hacks; rules apply to all `blockOpenKind === diagram|other`.

---

## 7. D6 — Input Device Independence (vision only)

Target pipeline:

```text
Physical Input → Interpretation → Intent → Arbitration → Permission → Canonical Operation
```

**Couplings to review in P5:** raw `MouseEvent` buttons, `shiftKey`/`altKey`, hover-only targets, single-pointer capture, focus-gated shortcuts.

**Out of scope for P5 implementation:** touch toolbar, pinch zoom, pen pressure, XR, command API.

---

## 8. D7 — Universal Cut (Ctrl+X) — decision backlog

Document as **essential** post-P5, pre–Baseline 1.0 candidate:

- Reuse fragment capture + universal delete; locked untouched; one transact / one undo.
- Clipboard vs document atomicity boundary explicitly documented.
- Block during incompatible gestures and text focus.

**No implementation in P4/P5 prep.**

---

## 9. D8 — Transaction & Lifecycle Consolidation

Review targets: sheet-local baseline fields vs full restore, gesture cleanup ordering, selection restore on cancel, dirty/history, idempotent commit/cancel, connectivity on duplicate+move leg, presentation consistency (Fix-1).

---

## 10. D9 — Bench & Diagnostic Infrastructure

P4 added real `/` user-path packs (Fix 1–3) without replacing Gates 1–33.

P5 goals: clearer separation of `__C2E_DRIVER__` vs real pointer paths; reduce product `#ifdef` test hooks; keep regression depth.

Gate **segmentation** (`run-p4-closure-gates-segmented.ps1`) addresses infra timeout — not assertion weakening.

---

## 11. D10 — P5 Preflight priorities (recommended)

1. Gesture/event ordering catalog (D3) with hierarchy and mixed duplicate paths.  
2. Identity + preview rebuild cost (D1).  
3. Interaction matrix gaps (D4) — Ctrl+X placement (D7).  
4. Specialized-action registry pattern (D5).  
5. Input abstraction audit (D6) — documentation only.

---

## 12. Roadmap anchor (unchanged)

1. ~~P4 closure~~ **DONE**  
2. **P5** Consolidation & Stability Review (this document)  
3. UA1e.1f Universal Appearance  
4. UA1e.1g Final Cutover & Stability  
5. Core Architecture Baseline 1.0 (+ Ctrl+X decision)