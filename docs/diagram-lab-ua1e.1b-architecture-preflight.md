# Diagram Lab — UA1e.1b Mixed-Type Click Selection (Architecture Preflight)

**Status:** Planning only — **no implementation** until UA1e.1a product checkpoint is accepted and this preflight is reviewed.  
**Parent:** [UA1e.1 architecture preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) (OD-1–OD-7, D10 slice **e1.1b**).  
**Baseline product:** UA1e.1a accepted checkpoint (canonical owner + Fix 1).  
**Gate target:** extend **`d5d0-ua1e1-universal-selection-smoke.ts`** to **Gate 30** (new script id or gate index bump — binding at implementation time).

---

## D1 — Binding goal

Enable a **single temporary selection** that may contain any combination of:

- **Blocks**
- **Graphic paths**
- **Freehand strokes**

Constraints:

| Rule | Detail |
| --- | --- |
| Canonical source | `canonicalSelection: Ref<ObjectRef[]>` only — via `createUniversalSelectionOwner()` |
| No fourth domain | No parallel mixed list, no extra owner |
| Not in document JSON | Selection remains view state (OD-5) |
| e1.1a preserved | Homogeneous operations and Gate 24 invariants stay valid until mixed ops land in later slices |

---

## D2 — Click and modifier semantics (binding)

| Input | Behaviour |
| --- | --- |
| **Normal click** on object | **Replace** entire canonical selection with that object (homogeneous today → mixed in e1.1b). |
| **Shift+click** | **Toggle** object in canonical selection **regardless of kind** (add/remove by `kind+id`). |
| **Alt+click** | Select **locked** instance (existing lock policy). |
| **Alt+Shift+click** | Toggle locked instance in/out of canonical selection. |
| **Empty canvas click** | Clear canonical selection; preserve **interaction domain** until Esc (e1.1a rule) — e1.1b must not regress empty-click / domain memory. |
| **Esc** | Existing cancellation stack first (gestures, drafts, wire tools); then clear selection per current priority. |

**Non-regression:**

- **Shift+drag duplicate** and **Shift+resize** semantics unchanged — Gate **24** remains mandatory.
- Click vs drag intent must stay distinct (marquee threshold, `nodrag`/`nopan`, block body vs chrome hits).

---

## D3 — Transition architecture (repository inventory)

### D3.1 Click entry points (homogeneous replace today)

| Kind | Primary handler | Effect on other kinds |
| --- | --- | --- |
| Block | `onNodeClick` | Clears path/stroke via `clearGraphicPathSelection` / `clearStrokeSelection`; sets `selected` → canonical |
| Graphic path | `onGraphicPathPointerDown` → `focusGraphicPathSelection` | Clears blocks/strokes; sets path ids → canonical |
| Stroke | `onStrokePointerDown` → `focusStrokeSelection` | Clears blocks/paths |
| Empty canvas | Stage pointer / marquee prelude | Clears canonical (e1.1a); domain retained when empty |
| Bench | `setSelectedBlockIds` / `selectGraphicPathIds` / `selectStrokeIds` | Homogeneous APIs — extend for mixed in e1.1b driver only where needed |

### D3.2 Canonical APIs (reuse in e1.1b)

| API | Module | e1.1b use |
| --- | --- | --- |
| `setCanonical` / `addCanonical` / `toggleCanonical` | `universalSelectionOwner.ts` | Shift/Alt click routes here |
| `toggleRef` / `mergeHomogeneousKindIds` | `universalSelection.ts` | Mixed toggle without duplicate refs |
| `derivedLegacyViews` | `universalSelection.ts` | Inspector/chrome reads unchanged |
| `permissionForRef` / `refsPermittedForOperation` | `selectionCapabilities.ts` | Mixed op gating (later slices) |

### D3.3 Structures removable or collapsed in e1.1b (not before)

| Structure | e1.1b action |
| --- | --- |
| Homogeneous-only click branches that **clear** other kinds before select | Replace with **toggle/add/replace** on canonical |
| `focusGraphicPathSelection` / `focusStrokeSelection` **replace=true** as sole click path | Delegate to canonical add/toggle/replace helper |
| `selectionDomain` as ownership | Still **interaction context only** until **e1.1g** |

### D3.4 Dependent systems (read-only in e1.1b)

| Consumer | e1.1b expectation |
| --- | --- |
| Inspector routing | **Neutral mixed message** — no mixed appearance panel (deferred e1.1f) |
| Selection chrome | Show union of per-kind outlines/handles where applicable; suppress incompatible handles |
| Keyboard (`onKey`) | Homogeneous branches retained; mixed selection → no accidental nudge/delete of subset |
| Marquee / Ctrl+A | **e1.1c** — out of e1.1b scope unless explicitly pulled forward |

---

## D4 — Safety during mixed selection (operations matrix)

Mixed-type **selection** is allowed in e1.1b; mixed-type **operations** mostly land in **e1.1d–f**. Until then:

| Operation | Mixed selection behaviour (e1.1b) |
| --- | --- |
| Move / nudge | **No-op** on document (or homogeneous-only if selection is single-kind); no partial move of one kind |
| Resize | **No-op** for mixed; homogeneous paths unchanged |
| Delete | **No-op** when kinds mixed **or** use per-kind unlocked filter only if selection is single-kind (current `removeSelection` branches) |
| Copy/paste / duplicate | **No-op** or refuse when mixed (e1.1d) |
| Shift+drag duplicate | Unchanged for homogeneous block drag |
| Lock/unlock | Inspector/ toolbar applies only to **homogeneous** subset or defers when mixed |
| Appearance | **No** mixed inspector; gestures cancel on selection change (UA1c — Gate 27–28) |
| Port / segment / net / vertex | Unchanged specialized states; not in canonical mix |

**Lock policy (OD-6):** unchanged — move/resize/nudge/delete on unlocked only; appearance on selected locked; copy allows locked sources.

---

## D5 — Mixed selection presentation

| Asset | Reuse |
| --- | --- |
| Per-block outline / handles | Yes, for selected blocks in mixed set |
| Path object chrome | Yes, for selected paths |
| Stroke bbox / resize | Yes, for selected strokes |
| Inspector | **Single neutral line** e.g. “N objects selected (mixed)” — counts per kind optional |
| Mixed appearance | **Out of scope** (e1.1f) |
| Mixed resize | **Out of scope** (e1.1e+) |

---

## D6 — Gate 30 proposal (`d5d0-ua1e1-universal-selection-smoke.ts` extension)

| ID | Assertion |
| --- | --- |
| G30-1 | Block → Shift+click path → Shift+click stroke → canonical length 3, kinds correct |
| G30-2 | Reverse order selection sequences produce same canonical set |
| G30-3 | Shift+click toggles one member out of mixed set |
| G30-4 | Normal click on block replaces mixed selection with block-only |
| G30-5 | Alt+click locked path/block in mixed Alt flows |
| G30-6 | Alt+Shift toggle locked member |
| G30-7 | Empty click clears canonical; interaction domain preserved (stroke domain case) |
| G30-8 | Esc clears after gesture stack |
| G30-9 | Selection changes do not alter `history().past` |
| G30-10 | No duplicate `ObjectRef` keys in canonical |
| G30-11 | Arrow nudge with mixed canonical → **no** document mutation |
| G30-12 | Delete with mixed canonical → **no** document mutation |
| G30-13 | Homogeneous block-only regression (Gate 29 subset) still PASS |
| G30-14 | Gate 24 script PASS unchanged |
| G30-15 | Segment/port selection still exclusive with universal selection |

**Regression:** Full **Gates 1–30** fresh after e1.1b implementation.

### Manual matrix M-e1.1b (compact)

| ID | Steps | Pass |
| --- | --- | --- |
| M-b1 | Shift+click block, path, stroke | All three highlighted; inspector mixed |
| M-b2 | Normal click replaces mixed | Single-kind selection |
| M-b3 | Alt locked in mix | Locked visible; move still blocked |
| M-b4 | Shift+drag duplicate block | Unchanged vs Gate 24 |
| M-b5 | Esc / empty click | Clears; domain rules |

---

## D7 — Modules and effort estimate

| Category | Modules |
| --- | --- |
| **Reuse** | `universalSelection.ts`, `selectionCapabilities.ts`, `universalSelectionOwner.ts`, `selectionMutationProbe`, Gate 29 harness |
| **Change** | `DiagramStage.vue` (`onNodeClick`, `onGraphicPathPointerDown`, `onStrokePointerDown`, empty-click/Esc), selection chrome computeds |
| **Optional thin helper** | `applyCanonicalClick({ ref, shift, alt, replace })` to dedupe three handlers |
| **Test** | Gate 30 block in `d5d0-ua1e1-universal-selection-smoke.ts` (~120–180 LOC Δ) |
| **Remove (incremental)** | Redundant full clears before homogeneous select where canonical API subsumes |

| Estimate | LOC (order of magnitude) |
| --- | ---: |
| Product Δ | **+120–220** (Stage-heavy) |
| Test Δ | **+120–180** |
| Net Stage after e1.1b | Still above baseline until **e1.1g** cutover |

**Risks:** Accidental partial delete/nudge (mitigate in D4); Gate 24 Shift+drag; inspector false mixed appearance (mitigate neutral copy only).

---

## References

- [UA1e.1a acceptance](diagram-lab-ua1e.1a-acceptance.md)  
- [UA1c.3b.1 Fix1 lock selection](diagram-lab-ua1c.3b.1-fix1-locked-selection-ist.md)  
- [Interaction stability Gate 24](../diagram-lab/scripts/d5d0-interaction-stability-regression.ts)