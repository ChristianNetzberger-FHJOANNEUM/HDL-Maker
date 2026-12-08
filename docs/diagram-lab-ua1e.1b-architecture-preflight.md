# Diagram Lab — UA1e.1b Mixed-Type Click Selection (Architecture Preflight)

**Status:** Architecture **ACCEPTED** — **Implementation AUTHORIZED** (2026-12-07; final authorization checkpoint **`a6b02dd`**).  
**Parent:** [UA1e.1 architecture preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) (OD-1–OD-7, D10 slice **e1.1b**).  
**Accepted checkpoints:** UA1e.1a product **`17f3f69`** (ACCEPTED); Parametric Visibility **`6708895`**; Strategic axes **`bb523e1`**.  
**Baseline product:** UA1e.1a canonical owner + Fix 1.  
**Gate target:** extend **`d5d0-ua1e1-universal-selection-smoke.ts`** to **Gate 30**; full **Gates 1–30** fresh after implementation.  
**No push** until slice acceptance.

---

## Architecture acceptance summary

The D1–D7 preflight is accepted with binding supplements **OD-b1–OD-b8** (below). Mixed-type **click selection** only — operations remain homogeneous until **e1.1d–f**.

| Slice | Scope |
| --- | --- |
| **In** | Canonical mixed selection via click modifiers; indication + inspector neutral copy; mixed-op safety; Gate 30 + Gate 24 |
| **Out** | Marquee universalization, Ctrl+A universalization (**e1.1c**); mixed move/resize/delete/copy (**e1.1d–f**); mixed appearance panel (**e1.1f**); final cutover (**e1.1g**) |

---

## OD-b1 — Canonical selection (binding)

| Rule | Detail |
| --- | --- |
| Single source | `canonicalSelection: Ref<ObjectRef[]>` via `createUniversalSelectionOwner()` only |
| No mixed list | No parallel mixed-selection array |
| No fourth domain | No extra selection owner |
| No bidirectional sync | No mirroring parallel selection states both ways |
| No document persistence | Selection not in diagram JSON (OD-5) |
| Derivation | Mixed selection is **only** the set of contained `ObjectRef`s — no separate mixed identity |

---

## OD-b2 — Shared click semantics (binding)

| Input | Behaviour |
| --- | --- |
| **Normal click** | **Replace** entire canonical selection with clicked `ObjectRef` |
| **Shift+click** | **Toggle** clicked `ObjectRef` **regardless of kind** (`kind` + `id`) |
| **Alt+click** | Established **lock selection** policy (UA1e.1a / Fix-1) |
| **Alt+Shift+click** | Toggle locked instance in/out of canonical selection |
| **Empty canvas click** | Clear canonical; **interaction domain** memory per UA1e.1a |
| **Esc** | Existing cancellation stack first; then selection clear per priority |

**Implementation:**

- Block, graphic path, and stroke click entry points shall use the **same** canonical selection operation where possible (e.g. `applyCanonicalClick` / `toggleCanonical` / `setCanonical`).
- Remove redundant **clear-other-kinds** calls superseded by canonical replace/toggle.
- No duplicated modifier logic across three handlers.
- **Gate 24** click-vs-drag intent rules unchanged.

---

## OD-b3 — No unintended mixed-type partial operations (binding)

In **e1.1b**, mixed-type **selection** is allowed; mixed-type **object operations** are **not** implemented.

When canonical selection contains **more than one kind**, these selection-driven operations must be **fully inert** (no document effect):

| Operation | Mixed selection |
| --- | --- |
| Move | **No-op** |
| Nudge | **No-op** |
| Resize | **No-op** |
| Delete | **No-op** |
| Copy | **No-op** |
| Cut (if exposed) | **No-op** — must not clear or replace clipboard payload |
| Duplicate | **No-op** |
| Shift+drag duplicate | **No-op** when mixed (homogeneous block shift+drag unchanged) |
| Lock / unlock | **No-op** when mixed |
| Appearance entry | **No-op** / no mixed inspector gesture start |

**Forbidden:** applying any operation to **only** the block, path, or stroke subset of a mixed selection.

**Forbidden side effects:** document mutation; history mutation; connectivity mutation; **selection reduction** as a workaround; **clipboard overwrite** on rejected mixed copy/cut.

**Paste:** inventory existing paste paths at implementation time; preserve UA1e.1a clipboard semantics unless paste would cause partial mutation or selection inconsistency — **no** universal mixed clipboard in e1.1b.

---

## OD-b4 — Shared capability checks (binding)

Mixed-operation lockout shall use the existing **selection capability** architecture where possible.

| Concept | Meaning |
| --- | --- |
| **Capability** | Does this selection configuration **support** the operation? (Mixed → false for e1.1b ops above) |
| **Permission** | For a **supported** homogeneous selection, may each **participant** act? (lock policy unchanged) |

- No second permission engine.
- No scattered duplicate `isMixed && …` checks — centralize on capability helpers (extend `selectionCapabilities.ts` minimally).
- No property registry or general mixed-op framework (later slices).
- Homogeneous lock policy (move/resize/nudge/delete on unlocked only; appearance on selected locked; copy sources) **unchanged**.

---

## OD-b5 — Selection indication vs operation handles (binding)

| Requirement | Detail |
| --- | --- |
| Visibility | Every selected block, path, and stroke shows a **clear** selection indicator |
| Reuse | Existing per-kind outlines / chrome |
| Handles | **No active** resize or operation handles that could perform a partial op on mixed selection |
| Consistency | Cursor, hit-testing, and actually available ops align |
| Inspector | Neutral line only, e.g. **`3 objects selected (mixed)`**; optional per-kind counts |
| Out of scope | Combinatorial inspector panels; mixed appearance UI (**e1.1f**) |

---

## OD-b6 — Interaction stability (binding)

**Gate 24** remains fully mandatory:

- Click ≠ drag intent; shift+click toggles selection; homogeneous shift+drag duplicate; homogeneous shift+resize proportional; Alt lock selection; no sticky modifiers; no gesture reinterpretation; Esc priority; no artificial drag init; **block nudge immediately after click** (Fix-1) unchanged.

**Mixed selection — drag attempts:**

- Document how implementation distinguishes **completed click** from **unsupported drag** (threshold / no mixed drag mode / no partial drag start).
- **No** accidental partial move or duplicate on pointer-up after a failed mixed drag.

---

## OD-b7 — Temporary interaction context (binding)

- `selectionDomain` remains **legacy interaction context only** — not competing ownership.
- Mixed selection behaviour **must not** depend on which kind was clicked last.
- Empty click, Esc, and domain memory: **UA1e.1a** rules preserved.
- **Marquee** and **Ctrl+A**: full universalization deferred to **e1.1c**; for e1.1b, audit existing entry points so mixed selection causes **no** partial ops or inconsistent canonical/legacy views.

---

## OD-b8 — Appearance gesture cancellation (binding)

When selection changes from **homogeneous** to **mixed** (or any canonical change during an open appearance gesture):

- Cancel per established UA1c gesture semantics.
- **Baseline restore** on cancel; no stale live preview; no orphaned gesture targets; **no** history mutation; no change to unrelated objects.
- Reuse existing appearance-gesture cancellation paths (Gates **27–28**, Gate 29 `runM10AppearanceGestureCancel` pattern).

---

## D1 — Binding goal

Enable a **single temporary selection** that may contain any combination of:

- **Blocks**
- **Graphic paths**
- **Freehand strokes**

Constraints align with **OD-b1**; homogeneous operations and Gate 24 invariants preserved until later slices.

---

## D2 — Click and modifier semantics

As **OD-b2**; non-regression: shift+drag duplicate, shift+resize, marquee threshold, `nodrag`/`nopan`.

---

## D3 — Transition architecture (repository inventory)

### D3.1 Click entry points (homogeneous replace today)

| Kind | Primary handler | e1.1b target |
| --- | --- | --- |
| Block | `onNodeClick` | Shared canonical click op; drop redundant cross-kind clears |
| Graphic path | `onGraphicPathPointerDown` → `focusGraphicPathSelection` | Same |
| Stroke | `onStrokePointerDown` → `focusStrokeSelection` | Same |
| Empty canvas | Stage pointer / marquee prelude | Clear canonical; domain memory |
| Bench | homogeneous APIs | Extend driver only where Gate 30 requires mixed refs |

### D3.2 Canonical APIs (reuse)

| API | Module |
| --- | --- |
| `setCanonical` / `addCanonical` / `toggleCanonical` | `universalSelectionOwner.ts` |
| `toggleRef` / `derivedLegacyViews` | `universalSelection.ts` |
| `refsPermittedForOperation` / capability helpers | `selectionCapabilities.ts` — extend for mixed **capability false** |

### D3.3 Structures collapsible in e1.1b

Redundant full clears before select; replace-only focus helpers as sole click path — delegate to canonical API.

### D3.4 Dependent systems

Inspector: **OD-b5** neutral only. Keyboard: homogeneous branches + mixed no-op. Marquee/Ctrl+A: **OD-b7**.

---

## D4 — Safety during mixed selection

Superseded for binding behaviour by **OD-b3** / **OD-b4**. Homogeneous rows unchanged from UA1e.1a (including Fix-1 delete/nudge/lock).

---

## D5 — Mixed selection presentation

As **OD-b5**.

---

## D6 — Gate 30 (binding)

Extend **`d5d0-ua1e1-universal-selection-smoke.ts`**. Keep **G30-1 … G30-15**; add **C1–C3** below.

### D6.1 Baseline G30-1 … G30-15

| ID | Assertion |
| --- | --- |
| G30-1 | Block → Shift+click path → Shift+click stroke → canonical length 3, kinds correct |
| G30-2 | Reverse order selection sequences produce same canonical set |
| G30-3 | Shift+click toggles one member out of mixed set |
| G30-4 | Normal click on block replaces mixed selection with block-only |
| G30-5 | Alt+click locked path/block in mixed Alt flows |
| G30-6 | Alt+Shift toggle locked member |
| G30-7 | Empty click clears canonical; interaction domain preserved |
| G30-8 | Esc clears after gesture stack |
| G30-9 | Selection changes do not alter `history().past` |
| G30-10 | No duplicate `ObjectRef` keys in canonical |
| G30-11 | Arrow nudge with mixed canonical → **no** document mutation |
| G30-12 | Delete with mixed canonical → **no** document mutation |
| G30-13 | Homogeneous block-only regression (Gate 29 subset) still PASS |
| G30-14 | Gate 24 script PASS unchanged |
| G30-15 | Segment/port selection still exclusive with universal selection |

### D6.2 C1 — Selection algebra (binding)

| ID | Assertion |
| --- | --- |
| G30-C1a | All **six** click-order permutations block / path / stroke → same canonical set |
| G30-C1b | Shift+toggle **block**, **path**, and **stroke** each out of mixed set |
| G30-C1c | Transitions **mixed → homogeneous → empty** with stable legacy view sync |
| G30-C1d | No invalid or duplicate refs; `derivedLegacyViews` matches canonical |
| G30-C1e | Normal click on **already selected** member **replaces** mixed with that single ref |

### D6.3 C2 — Mixed operations safety (binding)

For **browser-real** mixed selection, assert each path **fails closed** — compare **document JSON** and **history length** before/after, not only return values:

| ID | Scenario |
| --- | --- |
| G30-C2a | Nudge |
| G30-C2b | Delete |
| G30-C2c | Move attempt on **block** body |
| G30-C2d | Move attempt on **path** |
| G30-C2e | Move attempt on **stroke** |
| G30-C2f | Resize / **no active** mixed resize handles |
| G30-C2g | Copy (clipboard bytes unchanged on reject) |
| G30-C2h | Duplicate |
| G30-C2i | Shift+drag |
| G30-C2j | Lock/unlock UI entry points when mixed |
| G30-C2k | Appearance entry when mixed |

Each: **no** doc/history/connectivity mutation; **no** partial op; **no** artificial selection shrink.

### D6.4 C3 — Lock policy (binding)

| ID | Assertion |
| --- | --- |
| G30-C3a | Normal click on locked instances — existing policy |
| G30-C3b | Alt+click / Alt+Shift in mixed flows |
| G30-C3c | Mixed selection containing locked **and** unlocked — no partial delete/nudge/move |
| G30-C3d | Return to homogeneous selection — lock ops match UA1e.1a |
| G30-C3e | UA1e.1a **Fix-1** homogeneous regressions (Gate 29 **N**/**D** subset) still PASS |

### D6.5 C4 — Appearance gesture on mixed transition (binding)

| ID | Assertion |
| --- | --- |
| G30-C4a | Homogeneous appearance gesture open → shift+click adds other kind → **cancel**, baseline restore, history unchanged (extend M-a10 pattern) |

### D6.6 C5 — Functional connectivity (binding)

With **mixed selection including at least one functionally wired block**, rejected mixed operations must not change:

- Block positions and identities; ports; wire endpoints; wire geometry; net topology; functional hierarchy.

Specialized port / segment / net / vertex edit states remain exclusive per UA1e.1a.

| ID | Assertion |
| --- | --- |
| G30-C5a | Mixed selection on wired sheet → nudge/delete → connectivity fingerprint unchanged |

### D6.7 C6 — Real browser interaction (binding)

Gate 30 **click**, **modifier**, **drag**, and **keyboard** scenarios use **real browser input** (pointer / `editorKeyDown` on focused stage — not injection-only selection APIs).

Fixture objects remain **spatially separated** (Gate 29 layout). **Gate 24** and **Gate 29** including Fix-1 regressions remain in the full run.

### D6.8 Regression (binding)

After e1.1b implementation: **fresh Gates 1–30** via `run-gates-1-30-ua1e1b.ps1` (or successor). Gate 30 extends `d5d0-ua1e1-universal-selection-smoke.ts` (same harness id acceptable).

### Manual matrix M-e1.1b (compact)

| ID | Steps | Pass |
| --- | --- | --- |
| M-b1 | Shift+click block, path, stroke | All three highlighted; inspector mixed |
| M-b2 | Normal click replaces mixed | Single-kind selection |
| M-b3 | Alt locked in mix | Locked visible; move still blocked |
| M-b4 | Shift+drag duplicate block (homogeneous) | Unchanged vs Gate 24 |
| M-b5 | Esc / empty click | Clears; domain rules |
| M-b6 | Mixed selection + nudge/delete/copy | No effect |

---

## D7 — Modules and effort estimate

| Category | Modules |
| --- | --- |
| **Reuse** | `universalSelection.ts`, `selectionCapabilities.ts`, `universalSelectionOwner.ts`, Gate 29 harness |
| **Change** | `DiagramStage.vue` click handlers, capability gating on `onKey`/toolbar/delete/copy, selection chrome / handles suppression |
| **Optional thin helper** | `applyCanonicalClick({ ref, shift, alt, replace })` |
| **Test** | Gate 30 C1–C4 in smoke script (~**180–280** LOC Δ) |

| Estimate | LOC (order of magnitude) |
| --- | ---: |
| Product Δ | **+120–220** |
| Test Δ | **+180–280** |

**Risks:** partial op leakage (mitigate OD-b3/b4); Gate 24; appearance cancel on mixed (OD-b8).

---

## Implementation authorization

| Item | Authorized |
| --- | --- |
| Product changes for e1.1b mixed **click selection** only | **Yes** — **ACCEPTED** 2026-12-08 ([acceptance](diagram-lab-ua1e.1b-acceptance.md)) |
| OD-b1–OD-b8 | **Binding** |
| Gate 30 C1–C4 + G30-1–15 | **Binding** |
| Gate 30b user-path mixed smoke | **Binding** (permanent) |
| Mixed object operations, mixed clipboard, marquee universalization | **No** (later slices) |
| **Next implementation slice (not authorized by acceptance)** | **UA1e.1c** — universal marquee / Select All / cross-kind workflows |
| Roadmap order after e1.1b | e1.1c → … → e1.1g; UA1d; UA1e.2; D5e/DLP1; DLP2 |

---

## References

- [UA1e.1a acceptance](diagram-lab-ua1e.1a-acceptance.md) — ACCEPTED, product **`17f3f69`**  
- [UA1c.3b.1 Fix1 lock selection](diagram-lab-ua1c.3b.1-fix1-locked-selection-ist.md)  
- [Interaction stability Gate 24](../diagram-lab/scripts/d5d0-interaction-stability-regression.ts)