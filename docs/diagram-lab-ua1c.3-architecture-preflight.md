# Diagram-Lab — UA1c.3 Architecture Preflight

**Status:** Preflight only (analysis and documentation). **No product code changes.** **No commit.** **No push.**

**Baseline:** Branch `main`, HEAD `882064a` (`feat(diagram-lab): UA1c.2 appearance inspector with live preview and acceptance fixes`). UA1c.2 **ACCEPTED** — M1–M8 **8/8**, Fix6-N **6/6**, regression **18/18** ([ua1c.2-acceptance.md](diagram-lab-ua1c.2-acceptance.md)).

**Parent:** [diagram-lab-ua1c-architecture-preflight.md](diagram-lab-ua1c-architecture-preflight.md) (D1–D8, phase scope). **UA1c.4** drawing presets remain **proposed only**.

---

## 1. Purpose and scope of this preflight

Stakeholder goal for UA1c.3 includes **open-path markers** and **multi-object appearance** within one object category (paths with paths, strokes with strokes). Before implementation, this document answers:

1. How continuous appearance controls work today (opacity, width, colour).
2. Whether sheet-local gesture preview + discrete commit + live opacity overlay are sufficient to extend to **N targets** with **per-object baselines**.
3. Whether a **small consolidation** (Variant B) pays off versus direct extension (A) or deferral (C).

**Out of scope here:** mixed block+path+stroke selection (UA1e), property/transaction engines, DiagramStage mega-refactor, UA1c.4/UA1d implementation.

---

## 2. Repository inventory (HEAD `882064a`)

### 2.1 Appearance UI modules

| Module | ~LOC | Role |
| --- | ---: | --- |
| `appearanceGesture.ts` | 86 | `AppearanceGestureHost`, `createAppearanceContinuousGesture`, `appearanceDiscrete` |
| `AppearanceOpacityControl.vue` | 253 | Range + number, live opacity hook, Esc/pointer lifecycle |
| `AppearanceWidthControl.vue` | 191 | Number input, **no** live paint map |
| `AppearanceColorField.vue` | 96 | Colour picker, **gesture commit on pointer up** (different persist path) |
| `AppearanceFillSection.vue` | 89 | Fill presets, no-fill checkbox, wraps opacity/colour |
| `GraphicPathAppearancePanel.vue` | 113 | Single `GraphicPath`, wires apply fns |
| `StrokeAppearancePanel.vue` | 69 | Single `Stroke` |
| `AppearanceStrokePatternSelect.vue` | 29 | Discrete `appearanceDiscrete` only |

Panels receive **one** `path` / `stroke` from `DiagramStage.vue`. Multi-select today shows **count** in the inspector but **no** appearance panel (`appearanceGraphicPath` / `appearanceStroke` require `size === 1`).

### 2.2 DiagramStage integration

| Mechanism | Location | Purpose |
| --- | --- | --- |
| `appearanceGestureHost` | `DiagramStage.vue` ~2098 | Bridges inspector → sheet edits |
| `pathAppearanceGestures` / `strokeAppearanceGestures` | ~2116–2128 | **Separate** `createAppearanceContinuousGesture` per control channel |
| `appearanceLiveOpacityByKey` | ~1910 | Ephemeral `Map<kind:id, opacity>` for **presentation** during drag |
| `graphicPathLinePresentation` / `strokeInkPresentationById` | ~1938–1987 | Resolver output merged with live opacity |
| `syncAppearancePreviewToStage` + `appearanceLivePaintToken` | ~1916–1922 | Force Vue refresh after live map / preview |
| `graphicPathAppearanceApply(pathId)` | ~2130 | Single-id `setGraphicPathStyle` closures |
| Selection watch | ~2167–2175 | Cancels **non-physical** open gesture when appearance selection id changes |

**Stage size context (accepted UA1c.2):** `DiagramStage.vue` **10 187** physical lines (+265 vs `6382c17`); appearance UI **~845** lines outside Stage.

### 2.3 Core edit and paint

| API | Multi-ready? | Notes |
| --- | --- | --- |
| `setGraphicPathStyle(doc, pathId, patch)` | Per-id loop | No batch helper; trivial to loop selected ids in `apply` |
| `setStrokeAppearance(doc, strokeId, patch)` | Per-id loop | Same |
| `linePaintFromGraphicPath` / `inkPaintFromStroke` | N/A | Used for stage + export; markers not in schema yet |
| `mergeGraphicPathStyle` | Per patch | D5 closed-path fill semantics preserved |

`GraphicPathStyle` (`document.ts`) has stroke/fill/opacity/pattern fields; **no** `startMarker` / `endMarker` yet (UA1c.3 greenfield on schema).

### 2.4 History and gesture stack

| Layer | Behaviour |
| --- | --- |
| `EditSession` (`session.ts`) | `begin` → snapshot; `preview` restores baseline then `apply`; `commit` one undo if changed; `cancel` restores baseline |
| `TransactionManager` (`transaction.ts`) | Project mode; **sheet-local** `previewRestore` restores **active sheet** from `baselineHandle` each preview frame |
| `beginSheetLocalDocumentGesture` | Appearance uses sheet-local baseline (same as block drag OPT-2.1) |
| `executeSheetTransaction` | Single labeled undo entry; cancels open gesture first |

Appearance **numeric** persist path (opacity/width): **cancel open gesture**, then **`appearanceDiscrete` → `transact`** (one undo). Colour during drag: **`gesture.onInput` + `onPointerUp` → `commitGesture`** (one undo from gesture baseline).

### 2.5 Block appearance (legacy path)

Block inspector sliders (`commitBlockFillOpacity`, `commitBlockStrokeOpacity`, `commitBlockStrokeWidth`) call `transactBlockAppearance` on **each** `input`/`change` with **no** gesture preview and **no** live overlay. **Each step can be one undo** if the value changed. Not wired to `view/appearance/*` (D8: shared widgets optional).

---

## 3. End-to-end flows (single object)

### 3.1 Opacity — interaction to persistence

States to distinguish (per stakeholder list):

| # | State | Opacity implementation |
| --- | --- | --- |
| 1 | Local control | `displayPercent`, `capturing`, pointer capture |
| 2 | Baseline | `gestureBaselineOpacity` at pointer down; sheet/project gesture baseline via `beginSheetLocal` |
| 3 | Preview | `gesture.onInput(apply)` → `host.preview` mutates **draft sheet**; optional `setLiveOpacityPreview` |
| 4 | Effective display | `graphicPathLinePresentation` / `strokeInkPresentationById` (resolver + live map + fill merge) |
| 5 | Persistent document | After pointer up: `appearanceDiscrete` → `executeSheetTransaction` |
| 6 | History | One `transact` entry; prior gesture cancelled so **no** commit from continuous gesture |

```mermaid
sequenceDiagram
  participant User
  participant OpacityCtrl as AppearanceOpacityControl
  participant Gesture as createAppearanceContinuousGesture
  participant Host as appearanceGestureHost
  participant TM as TransactionManager
  participant Stage as presentation computeds

  User->>OpacityCtrl: pointerdown on slider
  OpacityCtrl->>OpacityCtrl: gestureBaselineOpacity := props.opacity
  OpacityCtrl->>Gesture: onPointerDown(key)
  Gesture->>Host: beginSheetLocal(label)
  Host->>TM: begin sheet-local baseline

  loop each input / move
    User->>OpacityCtrl: input
    OpacityCtrl->>Host: setLiveOpacityPreview(target, value)
    Host->>Stage: bump live map + syncAppearancePreviewToStage
    OpacityCtrl->>Gesture: onInput(applyOpacity)
    Gesture->>Host: preview(apply)
    Host->>TM: restore sheet + apply on sheet
  end

  User->>OpacityCtrl: pointerup / Enter
  OpacityCtrl->>Gesture: onKeydownEscape (cancel gesture)
  Gesture->>Host: cancelGesture
  Host->>TM: cancel restores sheet baseline
  OpacityCtrl->>Host: appearanceDiscrete(transact final value)
  Host->>TM: transact one undo step
  OpacityCtrl->>Host: setLiveOpacityPreview(null)
```

**Why two preview channels?** Gesture preview updates the **model** on the active sheet; the **live opacity map** overrides presentation for responsive SVG attrs (Fix5/6: stroke mid-drag; fill required visible `fill` + `fill-opacity`; ink path). They overlap for stroke opacity but are **not fully redundant** for fill/ink edge cases.

### 3.2 Width — interaction to persistence

Same control-local lifecycle as opacity (`capturing`, `gestureBaselineWidth`, Esc + `gestureCancelled`). Differences:

| Aspect | Width |
| --- | --- |
| Live map | **None** — relies on gesture `preview` updating `style.strokeWidth` / `stroke.size` |
| Persist on release | `appearanceDiscrete` (same as opacity Fix3/Fix4) |
| DOM | Number input only (+ `blur` finishes gesture) |

```mermaid
flowchart LR
  subgraph control [AppearanceWidthControl]
    A[pointerdown / focus] --> B[beginSheetLocal via gesture]
    B --> C[input: preview applyWidth]
    C --> D[pointerup / Enter / blur]
    D --> E[cancel gesture]
    E --> F[appearanceDiscrete transact]
  end
  subgraph stage [DiagramStage]
    C --> G[edits.preview + syncAppearancePreviewToStage]
    G --> H[Bindings read style via resolvers]
  end
```

### 3.3 Colour — third pattern

`AppearanceColorField`: `onPointerDown` → repeated `onInput` → `onPointerUp` → **`gesture.onPointerUp` commits gesture** (no `appearanceDiscrete`). History = **one gesture commit**, not transact-after-cancel.

Discrete toggles (pattern, no-fill, presets) use **`appearanceDiscrete` only** (no continuous gesture).

---

## 4. Fix1–Fix6 mapped to architecture layers

| Fix | Primary layer | What broke / what fixed |
| --- | --- | --- |
| **Fix1** | Stage CSS + bindings | Selection chrome overrode paint; stage did not bind resolvers |
| **Fix2** | Control local state | Controlled inputs drifted from document (`displayPercent` / `watch`) |
| **Fix3** | Persist path | Continuous `commitGesture` did not reliably yield one correct undo; **cancel gesture + discrete transact** on release |
| **Fix4** | Control parity | Width lacked Fix3 pattern (only opacity had it) |
| **Fix5** | Presentation + chrome | Stroke live map; locked selection frame; Esc + trailing pointerup (`gestureCancelled`) |
| **Fix6** | Presentation + tests | Fill/ink live map pinning; fill visible merge; gate 18 coverage |

### 4.1 Why discrete commit on pointer release was required (Fix3)

Observed behaviour before Fix3: preview updated the inspector-bound model, but **persisted** document reverted or intermediate preview commits stacked incorrectly. Root architectural choice in UA1c.2:

- **During drag:** open sheet-local gesture + preview re-apply from baseline (correct for additive ops).
- **On release:** **discard** gesture (`cancel`) and **record exactly one** `executeSheetTransaction` with the final scalar.

That separates “throwaway preview session” from “authoritative undo step”, matching D6 (*one undo per completed interaction*) without relying on `commitGesture` after many preview frames.

### 4.2 Why live opacity override exists (Fix5/6)

| Issue | Gesture preview alone | Live map addition |
| --- | --- | --- |
| Stroke opacity mid-drag | Often sufficient in model | Guarantees presentation attrs update even if sync timing lags |
| Polygon fill opacity | `fill: none` in resolver until fill enabled | Forces visible fill + `fill-opacity` on presentation path |
| Freehand ink | Ink uses separate presentation computed | Targets `stroke:id` fill-opacity on ink silhouette |
| Tests | Final model only | Gate 18 asserts **SVG during pointer-down** |

Width does not use live map today; accepted WYSIWYG for width implies gesture preview + `syncAppearancePreviewToStage` is enough.

### 4.3 Tokens and `nextTick`

`host.preview` calls `syncAppearancePreviewToStage()` and `nextTick(syncAppearancePreviewToStage)` because project-mode preview mutates the store and rebinds `doc` — appearance computeds must re-run after ink/path style changes. `appearanceLivePaintToken` additionally invalidates presentation when only the **ephemeral map** changes (no document diff).

### 4.4 Cleanup on commit, cancel, selection, unmount

| Event | Gesture | Live map | Control local |
| --- | --- | --- | --- |
| Successful opacity release | Cancelled, then transact | Cleared in `clearLiveOpacityPreview` | `capturing` false |
| Esc | `cancelGestureOnly` | Cleared | Reset display from model; `gestureCancelled` blocks spurious commit |
| Selection id change (watch) | `cancelActiveDocumentGesture` if non-physical | **Not explicitly cleared** | Panel may unmount → gesture `onKeydownEscape` |
| Panel unmount | Per-gesture Escape | Opacity clears on finish path | `finishGesture` on unmount |

**Open hygiene item:** central `clearAllAppearanceLivePreviews()` on selection change may reduce stale map entries if user aborts via changing selection (low severity — map keys are id-specific).

---

## 5. Suitability for multi-object appearance

### 5.1 Requirement fit vs current architecture

| Requirement | Current single-object | Extension notes |
| --- | --- | --- |
| Per-object baselines | Sheet-local gesture baseline captures **entire active sheet** | Cancel/undo restores **all** objects’ fields on that sheet — **matches** per-object baseline restore |
| Mixed value UI | N/A (panel hidden if `count !== 1`) | Need mixed scalar display (placeholder / indeterminate) like `graphicPathLockMixed` |
| Common parameter edit | `apply` closes over one `pathId` | `apply` loops `selectedGraphicPathIds` (include **locked** if deliberately selected — D1) |
| Live preview all targets | One live map entry | Set map for **each** `kind:id` during drag |
| One undo per gesture | One `appearanceDiscrete` | Single `transact` with loop inside `apply` |
| Cancel restores individuals | `cancelGesture` restores sheet baseline | **Already correct** if preview loop touched only selected ids |
| No change to unselected | Preview apply must only patch selection | Guard ids from selection set |
| Same category only | Inspector domains already disjoint | Keep `appearanceGraphicPath` null when blocks selected |

**Core conclusion:** Multi-object appearance does **not** require a new transaction engine. It requires **batch apply functions**, **mixed-value inspector model**, **multi-key live opacity**, and regression that asserts **per-id** restore on undo/Esc.

### 5.2 Mixed-value semantics (decision needed)

When opacities are 30 % / 50 % / 70 % and the user drags one slider:

| Policy | Inspector while mixed | On commit | Undo restores |
| --- | --- | --- | --- |
| **A — Absolute** (recommended default) | Show “Mixed” until drag; slider sets **same** final opacity on all | All → e.g. 80 % | Per-object pre-gesture values |
| **B — Relative delta** | Show mixed; drag applies **+Δ** clamped per object | Different final per object | Per-object baselines |

UA1c.2 controls are **absolute** scalars. **Policy A** aligns with existing UX and tests; Policy B needs new semantics and copy.

### 5.3 Duplication blocker for multi-object

`AppearanceOpacityControl` and `AppearanceWidthControl` duplicate ~120 lines of pointer/capture/Esc/`appearanceDiscrete` finish logic. Extending both separately to multi-target **doubles** maintenance and Esc/selection edge-case risk.

Shared pieces already exist: `appearanceGesture.ts` continuous gesture, `AppearanceGestureHost`. Missing: **shared numeric control core** (baseline, finish, cancel, optional live hook).

---

## 6. Architecture variants

### Variant A — Direct extension

- Add `GraphicPathMultiAppearancePanel` (or widen panel) with mixed computed props.
- Copy/paste multi-apply in Stage; duplicate Esc handling in opacity **and** width.
- Live map: loop in opacity control via new prop `livePreviewTargets[]`.

| Criterion | Assessment |
| --- | --- |
| Effort | **Low–medium** (~3–4 dev-days for multi-appearance only) |
| Regression risk | **Medium** — two controls × multi paths × fill/stroke/ink |
| Reuse | High reuse of **gesture host** and **transact**; low reuse between opacity/width |
| Extra Stage LOC | **+120–200** (mixed computeds, batch apply, panel visibility) |
| Multi-object fit | **Good** if tests are strict |
| Future numeric params | **Poor** — third copy for text size / rotation |

### Variant B — Limited consolidation (recommended)

- Introduce small module e.g. `appearanceNumericControl.ts` (+ composable or thin wrapper component) owning: capture, baseline scalar, `gestureMoved`, Esc/`gestureCancelled`, finish → cancel gesture + `appearanceDiscrete`.
- `AppearanceOpacityControl` / `AppearanceWidthControl` become thin (formatting, min/max, live hook).
- Multi-object: pass `apply(draft, value)` that loops ids; opacity passes `setLiveOpacityPreview` for each target.

| Criterion | Assessment |
| --- | --- |
| Effort | **Medium** (+1–2 days consolidation, −1 day on multi + fewer Fix-like iterations) |
| Regression risk | **Medium-low** after porting existing gates 16–18 to shared core |
| Reuse | **High** for UA1c.3 multi and UA1d text size |
| Extra Stage LOC | **+100–180** (similar to A; slightly less glue) |
| Multi-object fit | **Strong** |
| Future numeric params | **Strong** |

**No** new history engine: consolidation stays inside `view/appearance/`.

### Variant C — Defer consolidation

- Implement multi-object by looping inside Stage-provided `apply` closures only; leave opacity/width duplication.

| Criterion | Assessment |
| --- | --- |
| Effort | **Lowest** short-term |
| Regression risk | **Medium-high** over time |
| Reuse | Stagnates |
| Stage LOC | Similar to A |
| Multi-object fit | **Adequate** for UA1c.3 alone |
| Future | **Debt** before UA1d |

### Recommendation

**Variant B** — smallest **technically durable** step: one shared numeric lifecycle, batch apply at Stage boundary, keep paint/history as today. If schedule pressure is extreme, **C** is acceptable for UA1c.3 **only** with a follow-up consolidation ticket before UA1d.

Accepted UA1c.2 behaviour (discrete transact on release, live opacity map, Esc semantics) should be **preserved**, not replaced by gesture commit for numeric fields.

---

## 7. UA1c.3 scope: markers vs multi-appearance

### 7.1 Markers (largely orthogonal)

Per parent preflight §9 / D2 / D7:

- New persisted fields on open paths (start/end marker enums).
- Stage + export marker defs (`context-stroke` / effective colour + opacity).
- Bounds: paint vs interaction padding.
- **No** dependency on continuous control consolidation except **reading effective line paint** (already centralized).

### 7.2 Suggested implementation slices

| Slice | Delivers | Depends on |
| --- | --- | --- |
| **UA1c.3a — Markers** | Schema, paint, stage SVG, export, clipping tests | UA1c.1 paint only |
| **UA1c.3b — Multi-appearance** | Mixed UI, batch apply, live map keys, regression | UA1c.2 controls (+ optional B consolidation) |

**Order:** **3a then 3b** (or parallel if two owners). Markers do not require multi-select; multi-select does not require markers. Combining in one PR raises regression surface.

**Optional:** Block inspector adopts shared widgets (preflight §9) — **defer** unless low risk; not required for path/stroke multi.

---

## 8. Expected productive LOC (order-of-magnitude)

| Area | UA1c.3a Markers | UA1c.3b Multi + Variant B |
| --- | ---: | ---: |
| Core (`document`, `edit`, paint, export) | **+180–280** | **+40–80** (batch helpers) |
| `view/appearance/` | **+20–40** (marker UI) | **+100–160** (mixed UI; **−80** if consolidation replaces dup) |
| `DiagramStage.vue` | **+80–150** | **+80–120** |
| Tests / scripts | **+200–350** | **+250–400** |
| **Net** | **~500–820** | **~390–600** |

Cumulative Stage growth since UA1b.4 remains moderate if markers render in SVG layer helpers rather than inflating main template logic.

---

## 9. Proposed implementation steps (after freigabe — not authorized here)

### Phase 0 (optional, 1–2 days)

1. Extract shared numeric control lifecycle (Variant B).
2. Re-run gates **16–18** unchanged.

### Phase UA1c.3a — Markers

1. Add `GraphicPathStyle` marker fields + defaults + serialize round-trip.
2. Resolver emits marker refs / attrs; export defs + bounds.
3. Inspector controls (discrete `appearanceDiscrete` / selects).
4. Selfcheck + smoke + manual open-path matrix (A5 preflight §10.2).

### Phase UA1c.3b — Multi-appearance

1. `appearanceGraphicPath` / `appearanceStroke` → allow `count >= 1` with mixed aggregators.
2. Batch `apply*` closures; opacity multi live keys.
3. Regression: N paths with different opacities; mid-drag SVG; undo/Esc per-id restoration.
4. Manual: mixed width, mixed brush size, locked paths in selection (D1).

---

## 10. Regression and manual acceptance (proposed)

### Automated

| Gate | Content |
| --- | --- |
| Existing **1–18** | Must stay **PASS** (UA1c.2 regression floor) |
| `ua1c3MarkerSelfcheck` | Serialize, paint inheritance, export snippet |
| `d5d0-ua1c3-marker-smoke.ts` | Stage + export WYSIWYG for start/end/both/none |
| `d5d0-ua1c3-multi-appearance-regression.ts` | 3 paths mixed opacity; undo restores 3 distinct values; Esc during drag |
| Extend opacity live suite | Multi-key live map + fill on closed subset |

### Manual (compact)

| ID | Scenario |
| --- | --- |
| K1–K4 | Marker modes on open path + export + undo |
| K5 | Marker colour/opacity track line appearance |
| M1 | 3 polygons mixed fill opacity → live → one undo restores all three |
| M2 | Esc during multi drag restores individuals |
| M3 | Locked path in multi-selection: appearance edits allowed |
| M4 | Single-object regression spot-check (no UA1c.2 regressions) |

---

## 11. Stakeholder decisions (binding for UA1c.3+, 2026-12-06)

These extend preflight §11 open items. Parent preflight decisions **D1–D8** ([diagram-lab-ua1c-architecture-preflight.md](diagram-lab-ua1c-architecture-preflight.md) §12) remain unchanged.

| ID | Decision |
| --- | --- |
| **D9** | Multi-appearance uses **absolute** parameter values only. Mixed values are shown in the inspector; **selection alone** must not change any parameter. Relative (delta) edits are deferred. |
| **D10** | Ephemeral preview state (live opacity map) is cleared on commit, cancel, **selection change**, **sheet change**, and control unmount. Selection change during an active gesture **cancels** (does not commit). Watch **selection ids**, not transient appearance computed nulls during sheet rebind. |
| **D11** | **Block** appearance widgets are **not** migrated in UA1c.3; optional later adoption of shared controls. |
| **D12** | Delivery slices are separate and separately accepted: **UA1c.3.0** (numeric control consolidation), **UA1c.3a** (markers), **UA1c.3b** (multi-object appearance). |

### Resolved preflight open items

| Former | Resolution |
| --- | --- |
| D-M1 | → **D9** (absolute) |
| D-M2 | → **UA1c.3.0** as standalone slice before 3a/3b |
| D-M3 | → **D12** (3a then 3b) |
| D-M4 | → **D10** |
| D-M5 | → **D11** |

---

## 12. UA1c.3 delivery roadmap (updated)

| Slice | Scope | Status |
| --- | --- | --- |
| **UA1c.3.0** | Variant B — shared numeric control lifecycle; D10 hygiene; no new user features | **ACCEPTED** (`c080e9c`, 2026-12-06) — manual **8/8**, regression **19/19** — [ua1c.3.0-acceptance.md](diagram-lab-ua1c.3.0-acceptance.md) |
| **UA1c.3a** | **Stage B+C** path markers — catalog, dual ends, size modes, D2/D7, export — [path-marker-architecture.md](diagram-lab-path-marker-architecture.md), [ua1c.3a-acceptance.md](diagram-lab-ua1c.3a-acceptance.md) | **ACCEPTED** (2026-12-06); M3a **12/12**; regression **21/21** |
| **UA1c.3b** | Multi-object appearance + mixed values (D9) | Not started |
| UA1c.4 | Drawing appearance presets | Proposed only |

---

## 13. Preflight conclusion

The UA1c.2 architecture **already generalizes** the hard parts for multi-object appearance within one category:

- **Sheet-local gesture baseline** stores per-object state implicitly.
- **Cancel + discrete transact** delivers one undo and correct Esc behaviour.
- **Live opacity map** is keyed by `(kind, id)` and can fan out to N targets.

Gaps are **UI and wiring**, not a missing engine: mixed-value inspector, batch apply closures, duplicated numeric control lifecycle, explicit marker schema/export, and tests that assert **per-object** restore.

**Recommended path:** **UA1c.3.0** **ACCEPTED** → **UA1c.3a markers** **ACCEPTED** (2026-12-06) → **UA1c.3b multi-appearance** (D9 absolute semantics) — next architecture preflight separately commissioned.

---

## 14. UA1c.3.0 implementation status

| Item | Status |
| --- | --- |
| Phase | **ACCEPTED** — manual **N0 8/8**; regression **19/19** ([ua1c.3.0-acceptance.md](diagram-lab-ua1c.3.0-acceptance.md), 2026-12-06) |
| Checkpoint | `c080e9c` — `feat(diagram-lab): UA1c.3.0 numeric appearance control consolidation` |
| `useAppearanceNumericGesture.ts` + opacity/width refactor | Done |
| D10 live-opacity map hygiene | Done |

---

*Preflight analysis at HEAD `882064a`; §11–§14 updated 2026-12-06 (D9–D12, UA1c.3.0 ACCEPTED).*