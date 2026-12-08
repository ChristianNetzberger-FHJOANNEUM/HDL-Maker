# Diagram Lab — UA1e.1b Implementation Review

**Status:** **ACCEPTED** — see [UA1e.1b acceptance](diagram-lab-ua1e.1b-acceptance.md).  
**Baseline:** UA1e.1a product `17f3f69`; preflight **`a6b02dd`**.  
**Regression (final):** Gates **1–30** + **30b** (preview + dev) after diagnostic cleanup.

---

## A — Gate assignment (corrected)

| Gate | Script / mode | Scope |
| --- | --- | --- |
| **24** | `d5d0-interaction-stability-regression.ts` | UA1e.1a interaction stability (**unchanged**; **not** folded into Gate 30) |
| **29** | `d5d0-ua1e1-universal-selection-smoke.ts` with `UA1E1_GATE=29` | UA1e.1a foundation (canonical owner, browser foundation, Fix-1 **N/D/M-a10**) |
| **30** | Same smoke file with `UA1E1_GATE=30` | UA1e.1b mixed-type click selection (**G30-1…15**, **C1–C6** binding IDs) |

**Not Gate 30:** Re-running Gate 24 inside the Gate 30 env block — **removed**. G30-14 is satisfied by **Gate 24** in `run-gates-1-30-ua1e1b.ps1` at step 24.

**Shared script rule:** Gates 29 and 30 may share `d5d0-ua1e1-universal-selection-smoke.ts` because assertions are gated by `UA1E1_GATE`, console labels differ (`Gate 29` / `Gate 30`), and `mode=all` runs **Gate 30 before Gate 29** so Fix-1 delete regressions do not destroy the mixed fixture before Gate 30.

**Local full regression:**

```powershell
cd c:\_Git\HDL-Maker\diagram-lab
powershell -NoProfile -File scripts\run-gates-1-30-ua1e1b.ps1
```

---

## B — Mixed operations safety matrix (product)

Central mixed detector: `isMixedKindSelection(canonicalSelection)` in `selectionCapabilities.ts`.  
`selectionSupportsOperation(refs, op)` returns **false** for any mixed refs (added; **Stage still uses explicit `mixedKindSelectionActive` guards** — see §D deviations).

| # | Operation | UI / keyboard entry | Capability / guard | Mixed behaviour | Automated check |
| --- | --- | --- | --- | --- | --- |
| 1 | Block move | Vue Flow drag (`onDragStart`) | `mixedKindSelectionActive` early return + `:nodes-draggable` false when mixed | No drag session; no spurious `node-click` replace | G30-C2c |
| 2 | Graphic path move | `onGraphicPathPointerDown` → body drag | Mixed branch: no `beginGraphicPathBodyDrag`; pending-click deferral | No move; selection unchanged on drag slop | G30-C2d |
| 3 | Freehand stroke move | `onStrokePointerDown` → body drag | Same as path | No move | G30-C2e |
| 4 | Nudge | Arrow keys `onKey` | `mixedKindSelectionActive` → preventDefault, return | No-op | G30-C2a (= G30-11) |
| 5 | Resize | `graphicPathEditUi` / `strokeEditUi` computed | Null when mixed | No resize handles | G30-C2f |
| 6 | Delete | Delete/Backspace → `removeSelection` | `mixedKindSelectionActive` guard (canonical-only; no legacy-id loophole) | No-op | G30-C2b (= G30-12) |
| 7 | Copy | Ctrl+C → `copySelection` | Early return; no `clip` write | No-op; in-memory fragment unchanged | G30-C2g (`inMemoryClipboardDigest`) |
| 8 | Cut | — | **Not exposed** in product | — | N/A |
| 9 | Duplicate | Ctrl+D / toolbar / menu → `duplicateSelection` | Early return; `canDuplicateSelection` false | No-op | G30-C2h |
| 10 | Shift+drag duplicate | Path/stroke: shift branch in pointerdown; blocks: `onDragStart` | Cross-kind shift uses **toggle** (not duplicate); mixed blocks: drag blocked | No duplicate when mixed | Gate 24 homogeneous; **G30-C2i** `tryShiftDragBlockOnMixed` |
| 11 | Lock / unlock | Inspector checkboxes → `commitStrokesLocked` / `commitGraphicPathsLocked` | Early return when mixed; per-kind lock chrome hidden via `mixedSelectionInspector` | No-op | G30-C3b (Alt+Shift locked path); C3j **manual** |
| 12 | Appearance | `appearanceBlockSelection` (blocks only, no path/stroke) | No block panel when paths/strokes in legacy view; gesture cancel on selection watch (UA1c) | No mixed panel | G30-C4a; C2k implicit |
| 13 | Paste | Ctrl+V / paste handlers | Unchanged homogeneous paste; mixed copy blocked → prior `clip` retained | No mixed paste | Gate 13 clipboard regressions |
| 14 | Marquee / Ctrl+A | Existing domain-homogeneous paths | No cross-kind marquee in e1.1b (e1.1c) | Marquee does not create mixed selection | Gate 24 + Gate 29 |
| 15 | Port / segment / net / vertex | Port/segment focus helpers | `focusPortSelection` / `focusSegmentSelection` clear canonical **and** legacy object ids | Exclusive specialised selection | **G30-15** (`runGate30SpecializedSelectionTransitions`) |

**OD-b3 side effects:** Rejected mixed ops must not mutate document, history, connectivity, or shrink selection as a workaround. Path/stroke mixed **drag** uses deferred click (`mixedKindClickPending` + `duplicateDragMoved` slop) so pointer-down does not replace selection or start body drag.

---

## C — Gate 30 coverage matrix

| ID | Assertion | Evidence in `runGate30MixedSelectionTests` / other gates |
| --- | --- | --- |
| **G30-1** | Block → shift path → shift stroke (3 refs, 3 kinds) | Lines ~384–393 |
| **G30-2** | Reverse orders → same set | Covered by **G30-C1a** permutations |
| **G30-3** | Shift toggle stroke out | ~395–400 |
| **G30-4** | Normal click replace → block-only | ~402–406 |
| **G30-5** | Alt locked in mix | **Partial:** G30-C3b only (locked path Alt+Shift) |
| **G30-6** | Alt+Shift locked member | G30-C3b |
| **G30-7** | Empty click + domain | G30-C1c empty canvas; Esc/domain: **Gate 29** foundation |
| **G30-8** | Esc stack | **Gate 29** / Gate 24 (not duplicated in Gate 30) |
| **G30-9** | Selection change → `history().past` unchanged | ~451–454 |
| **G30-10** | No duplicate ObjectRef keys | ~526–532 |
| **G30-11** | Mixed nudge → no doc mutation | **G30-C2a** (~428–445) |
| **G30-12** | Mixed delete → no doc mutation | **G30-C2b** (same block) |
| **G30-13** | Homogeneous nudge sanity | ~590–595 |
| **G30-14** | Gate 24 PASS | **`run-gates-1-30-ua1e1b.ps1` Gate 24** |
| **G30-15** | Port/segment vs canonical exclusive | `runGate30SpecializedSelectionTransitions` (port via wire hand-off; segment click + Esc cancel gesture) |
| **C1** | Selection algebra | G30-C1a–e below |
| **G30-C1a** | Six permutations → identical canonical signature | ~477–498 |
| **G30-C1b** | Shift toggle block, path out | ~500–509 (`modifiers: ['Shift']` clicks) |
| **G30-C1c** | Mixed → homogeneous → empty | ~511–524 |
| **G30-C1d** | Legacy mirrors canonical | `legacySelectionMirrorsCanonical` ~448–449 |
| **G30-C1e** | Replace mixed with single selected member | **G30-4** (block); path/stroke replace via same semantics — **no separate probe** |
| **C2** | Mixed ops safety | G30-C2a–h in smoke |
| **G30-C2c–e** | Real pointer drags block / path / stroke | `try*DragOnMixed` + doc/history snapshot |
| **G30-C2f** | No resize hit targets | Handle count query |
| **G30-C2g** | Copy rejected; prior `clip` preserved | Homogeneous copy → mixed Ctrl+C → `inMemoryClipboardDigest` unchanged → paste |
| **G30-C2h** | Duplicate rejected | Ctrl+D; doc/history snapshot |
| **G30-C2i** | Shift+drag duplicate blocked when mixed | `tryShiftDragBlockOnMixed`; no block count / doc / history change |
| **G30-C2j/k** | Lock / appearance entry | Product guards; C4a appearance |
| **C3** | Lock policy | G30-C3b; C3a/c/d/e via Gate 29 Fix-1 |
| **C4** | Appearance cancel on mixed transition | G30-C4a (~456–475) |
| **C5 / C5a** | Functional connectivity | `wiredFoundationProjectJson`; `readConnectivityDigest` after rejected mixed ops (G30-C5a first in Gate 30; counts in main C2 block) |
| **C6** | Real browser input | Playwright pointer/keyboard throughout Gate 30 |

---

## D — Architecture and LOC

### New modules

| Module | Role |
| --- | --- |
| `diagram-lab/src/view/canonicalObjectClick.ts` | Shared replace / shift-toggle / Alt lock click algebra (OD-b2) |

### Changed modules

| Module | Changes |
| --- | --- |
| `DiagramStage.vue` | Canonical clicks; mixed guards; `mixedKindClickPending`; Esc clears pending only; port/segment focus clears canonical+legacy; `:nodes-draggable` off when mixed; bench `getSpecializedSelection` / `getInMemoryClipboardDigest` |
| `selectionCapabilities.ts` | `isMixedKindSelection`, `selectionSupportsOperation` |
| `d5d0-ua1e1-universal-selection-smoke.ts` | Gate 29/30 split via `UA1E1_GATE`; `runGate30MixedSelectionTests` |
| `run-gates-1-30-ua1e1b.ps1` | Gates 1–30 orchestration |

### Reused (unchanged ownership)

`universalSelection.ts`, `universalSelectionOwner.ts`, `derivedLegacyViews`, Gate 29 harness / `__C2E_DRIVER__`, appearance gesture hosts (UA1c).

### Removed redundant legacy

Ad-hoc cross-kind clears on object click superseded by canonical replace/toggle where handlers call `applyCanonicalObjectClick`.

### Persistent state

**0** new persistent/document fields. Selection remains non-persisted (OD-b1).

### Selection owners

**0** new owners. Single `createUniversalSelectionOwner()`.

### Temporary gesture / view state

| State | Justification |
| --- | --- |
| `mixedKindClickPending` | OD-b6: defer normal replace until pointer-up when selection is mixed; path/stroke mixed drag without selection replacement. **Esc** clears pending without applying replace (Gate 30 lifecycle probe). Revisit fold into shared gesture engine at UA1e.1e / cutover UA1e.1g. |

### `selectionDomain`

Still used for empty-click / Esc domain memory and homogeneous marquee (UA1e.1a). **Not** used to define mixed membership.

### Capability helper usage (inventory)

| Pattern | Operations |
| --- | --- |
| **`selectionSupportsOperation`** | Gate 30 **core** assertions (`mixedOps` matrix + delete capability); not wired through all Stage entry points |
| **`mixedKindSelectionActive` explicit guards** | Block drag (`onDragStart`, `:nodes-draggable`); path/stroke mixed pointerdown branches; nudge (`onKey`); `removeSelection`; `copySelection`; `duplicateSelection`; appearance lock commits; resize/edit UI null when mixed |
| **UI suppression only** | `canDuplicateSelection`; `mixedSelectionInspector`; `graphicPathEditUi` / `strokeEditUi` null |
| **Operation-level + UI** | Delete, copy, duplicate, nudge, block move (see above) |

**Deferred to UA1e.1d/e/f/g:** Centralize remaining Stage checks on `selectionSupportsOperation` + permission helpers without expanding e1.1b scope.

### LOC (vs `17f3f69`, UA1e.1b slice files)

| Area | Added | Removed | Net |
| --- | ---: | ---: | ---: |
| Product (`canonicalObjectClick.ts` new) | 76 | 0 | +76 |
| Product (`selectionCapabilities.ts`) | 16 | 0 | +16 |
| Product (`DiagramStage.vue`) | 209 | 46 | **+163** |
| Bench (`browserAdapter.ts`, `c2eBenchDriver.ts`) | 12 | 0 | +12 |
| **Product total** | | | **+267** (+76 new module) |
| Tests (`d5d0-ua1e1-universal-selection-smoke.ts`) | 855 | 82 | **+773** |
| Harness (`run-gates-1-30-ua1e1b.ps1`) | 46 | 0 | +46 |

| Metric | Value |
| --- | ---: |
| `DiagramStage.vue` lines (after) | 11 012 |
| `DiagramStage.vue` lines (before, est.) | ~10 871 |

### Preflight deviations

| Item | Notes |
| --- | --- |
| OD-b4 centralization | `selectionSupportsOperation` not yet wired to every op entry (explicit `mixedKindSelectionActive` in Stage) |
| G30-C5a / C2g / C2i / G30-15 | **Closed** in final closure (wired digest, clipboard digest, shift-drag, specialised selection) |
| OS clipboard bytes | In-memory `clip` digest only; OS payload not byte-compared (browser limitation) |

---

## E — Regression result

| Step | Result |
| --- | --- |
| `npm run check` | PASS (Gate 1) |
| `npm run selfcheck` | PASS (Gate 2) |
| `npm run build` | PASS (Gate 3) |
| Gates 4–28 | PASS |
| Gate 24 interaction stability | PASS |
| Gate 29 `UA1E1_GATE=29` | PASS |
| Gate 30 `UA1E1_GATE=30` | PASS |
| **Full `run-gates-1-30-ua1e1b.ps1`** | **All Gates 1–30 PASS** (~5.2 min final closure run) |

---

## F — Manual acceptance matrix (M-e1.1b)

| ID | Steps | Expected |
| --- | --- | --- |
| **M-b1** | Select tool; shift+click one block, one graphic path, one stroke (any order) | All three show selection chrome; inspector `N objects selected (mixed)` with per-kind counts |
| **M-b2** | With mixed selection, normal click one block | Selection becomes that block (group expand if grouped); paths/strokes deselected |
| **M-b3** | Mixed set including Alt+shift toggled **locked** path | Locked member visible in selection; move/nudge/delete still inert on mixed set |
| **M-b4** | Homogeneous blocks only: shift+drag duplicate | Same as Gate 24 (copy offset, Esc cancel) |
| **M-b5** | Esc then empty canvas click | Gesture stack then selection clear; domain memory per UA1e.1a |
| **M-b6** | Mixed: arrow nudge, Delete, Ctrl+C, Ctrl+D | Status hints; diagram unchanged; no history entries |
| **M-b7** | Mixed: try dragging block, path body, stroke ink | Nothing moves; mixed selection unchanged after drag slop |
| **M-b8** | Homogeneous path: resize handles visible; add stroke to mix with shift+click | Handles disappear; no resize |
| **M-b9** | Open block appearance; drag fill opacity; shift+add path | Live preview cancels; block opacity restores |
| **M-b10** | Sheet with wires: mixed select wired block + artwork; nudge/delete | Wire topology and block ports unchanged |
| **M-b11** | Ctrl+A / marquee | No cross-kind mixed marquee (pre-e1.1c behaviour) |

Automated counterparts: M-b6→G30-C2; M-b7→G30-C2c–e; M-b8→G30-C2f; M-b9→G30-C4a; M-b4→Gate 24; M-b10→G30-C5a; M-b3→G30-C3b; M-b1/M-b2→G30-1/4/C1.

---

## G — Closure checklist

| Deliverable | Location |
| --- | --- |
| Architecture report | §D |
| Operations safety | §B |
| Gate 30 mapping | §C |
| LOC | §D |
| Regression | §E |
| Manual matrix | §F |
| Open problems | Below |
| Git status | Below |

### Closed test gaps (final coverage closure)

| ID | Closure |
| --- | --- |
| **A1 / G30-15** | `runGate30SpecializedSelectionTransitions` — mixed → port/segment → block; connectivity/history bounds |
| **A2 / C5a** | `wiredFoundationProjectJson` + `readConnectivityDigest`; per-step mixed op checks |
| **A3 / C2g** | `inMemoryClipboardDigest` before/after rejected mixed copy; paste sanity |
| **A4 / C2i** | Binding: mixed **Shift+drag** on block (`tryShiftDragBlockOnMixed`); homogeneous shift+duplicate remains Gate 24 |

### Product corrections (closure)

- Mixed **delete** guard uses canonical mixed flag only (fixes delete-through when legacy sets were empty).
- **Port/segment focus** clears canonical and derived block/path/stroke legacy selection.
- **Vue Flow** `nodes-draggable` false while mixed (prevents drag/no-op `node-click` collapsing selection before copy/duplicate).
- **Esc** with `mixedKindClickPending` clears pending without `clear-selection`.
- Bench: `specializedSelection()`, `inMemoryClipboardDigest()`.

### Open problems

1. **G30-C1e:** Path/stroke single-member replace from mixed not a separate Gate 30 probe (block G30-4 + `runGate30MixedClickPendingLifecycle`).
2. **Capability centralization:** `selectionSupportsOperation` not yet on every Stage entry (UA1e.1d/e/f/g).
3. **UA1e.1b PENDING:** Awaiting manual **M-b1…M-b11**; **no product commit**; **no push**.

### Git status (summary)

- **Branch:** `main` (ahead of `origin/main`; **no push**).
- **UA1e.1b product (uncommitted):** `canonicalObjectClick.ts`, `DiagramStage.vue`, `selectionCapabilities.ts`, smoke script, `run-gates-1-30-ua1e1b.ps1`.
- **Docs (uncommitted):** this review, preflight updates.
- **Unrelated / ignore for slice:** `.worktrees/`, `.checkpoint-wip-3b3/`, fixture churn under `d5e-fix3`, vision doc edits outside e1.1b scope.

---

## Fix 2 — Selection visualization and status consistency

**Symptom (confirmed by user trace):** Canonical mixed selection correct; only block visibly selected; path/stroke chrome missing; props showed block-only `N selected`; block resize handles still active.

**Root cause:** Path/stroke “selection chrome” in homogeneous mode came from **edit UI** (`graphicPathEditUi` / `strokeEditUi` resize frames), not from `.selected` CSS (no rules). Mixed mode disables edit UI → no frames. Block handles used `selected.size === 1` in `diagramPresentationBuild` even when canonical selection was mixed. Props fallback `{{ selected.size }} selected` counted blocks only.

**Remediation:** `graphicPathSelectionChrome` / `strokeSelectionChrome` overlay frames from canonical ids; CSS for `.graphic-path.selected` / `path.ink.selected`; `mixedKindSelectionActive` suppresses block handles; toolbar `[data-universal-selection-toolbar-count]` from `canonicalSelection`; props hint block-only label.

---

## Fix 1 — User-reported mixed selection failure (M-b1 FAIL)

**Symptom:** In `npm run dev` (DiagramStage `/`), Shift+click could not build block + path + stroke; only homogeneous multi-select.

**Root cause (product):** `applyCanonicalObjectClick` built a correct mixed canonical set, but subsequent **legacy selection helpers** (`focusGraphicPathSelection`, `focusStrokeSelection`, `toggle*`, `normalize*`, direct `selectedGraphicPathIds.value = …`) wrote through **`legacyIdSetRef` setters**, which call `setHomogeneousKindIds` and **replace the entire canonical list with one kind** — collapsing mixed selection (case **b**: created then overwritten).

**Root cause (tests — Gate 30 false positive):**

1. Entry `?benchmark&c2e=driver` → **BenchmarkCenterView** + `__C2E_DRIVER__`, not the user `/` DiagramStage path.
2. Path clicks on **`[data-graphic-path-id]`** visuals with **`pointer-events: none`** and Playwright **`force: true`** — not **`.graphic-path-hit`**.
3. Assertions on **driver canonical refs** only — no **`[data-universal-mixed-inspector]`** or per-kind **`.selected`** chrome.

**Remediation:**

- Stage: focus/toggle/clear path/stroke via `universalSelection.setCanonical` / `toggleCanonical` / `clearCanonical`; `shiftPointerUsesCanonicalKindMerge` on path/stroke Shift+click.
- Tests: `d5d0-ua1e1b-mixed-selection-user-path.ts` (regular `/`, file load, real Shift+click, DOM + chrome); Gate 30 smoke uses **hit-target** SVG centers (no `force` on invisible path).

**Gate script:** After Gate 30 bench smoke, step **`ua1e1b-mixed-user-path`** (preview).

---

## QA principles (binding beyond e1.1b)

### C1 — Single selection owner

One authoritative canonical `ObjectRef[]`. Legacy id sets and `selectionDomain` are derived or interaction context only. Remaining legacy **write** paths must be retired at UA1e.1g cutover.

### C2 — Independent selection visualization

Membership, visualization, and edit capabilities are separate. Selected objects stay visibly marked when edit ops are disabled (mixed). Chrome must not depend solely on resize/edit handles.

### C3 — Consistent selection feedback

Canvas, inspector, and toolbar counts derive from the **same** canonical selection. Block-only hints must say **blocks** explicitly.

### C4 — Real user-path regression

User-visible core flows need tests on `/` with real pointer/keyboard events, asserting canonical state, **painted** chrome, control availability, and post-event stability. Bench-only checks do not replace user-path tests. Document executed FAIL on the faulty build when feasible.

### Gate harness note (`ensureMixedSelectionTriple`)

One click sequence per setup; after each step `waitForCanonicalIncludesKind` polls until that kind appears in canonical selection; `waitForMixedTripleCanonical` finishes the triple — **no** repeated click retries on failure.

Benchmark `?benchmark&c2e=driver` layout places **sheet tabs** above the stage; `fitViewport` can leave path hit targets under tab chrome. Gate 30 calls `ensureArtworkHitsOnStage` (viewport nudge) and `graphicPathHitClientPoint` (client point verified with `elementFromPoint`) so Playwright clicks reach `.graphic-path-hit`, not tab overlays.

---

## References

- [UA1e.1b acceptance](diagram-lab-ua1e.1b-acceptance.md)
- [UA1e.1b architecture preflight](diagram-lab-ua1e.1b-architecture-preflight.md) (`a6b02dd`)
- [UA1e.1a acceptance](diagram-lab-ua1e.1a-acceptance.md) (`17f3f69`)