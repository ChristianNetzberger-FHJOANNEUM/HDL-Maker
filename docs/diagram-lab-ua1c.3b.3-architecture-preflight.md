# Diagram-Lab — UA1c.3b.3 Multi-Path Marker Appearance (Architecture Preflight)

**Status:** Preflight only (2026-12-06). **No implementation authorized.**  
**Parents:** [UA1c.3b architecture preflight](diagram-lab-ua1c.3b-architecture-preflight.md) (D9, slice 3b.3), [path marker architecture](diagram-lab-path-marker-architecture.md), [UA1c.3a acceptance](diagram-lab-ua1c.3a-acceptance.md) (marker semantics, D2/D7), [UA1c.3b.2 acceptance](diagram-lab-ua1c.3b.2-acceptance.md) (Fix2 interaction boundaries), [UA1e universal selection review](diagram-lab-ua1e-universal-selection-architecture-review.md) (roadmap §0).

---

## 1. Git baseline and prerequisites

| Item | Value |
| --- | --- |
| **Declared product close** | UA1c.3b.2 including Fix1, Fix2, Gate 8 correction — user acceptance **10/10**, regression **24/24** |
| **Expected checkpoint** | Local git commit for UA1c.3b.2 product + tests (per slice close protocol) |
| **`HEAD` at preflight time** | `932bc04` — docs checkpoint referencing `994e49b`; **UA1c.3b.2 product commit not on `main` in this workspace** |
| **Working tree** | Uncommitted 3b.2 + Fix2 + gate scripts/docs still present — **preflight analysis reads current files; implement 3b.3 only after 3b.2 checkpoint freigabe** |

**Interaction stability:** Fix2 invariants ([interaction stability review](diagram-lab-ua1c.3b.2-interaction-stability-review.md)) are binding; this slice must not touch geometric gestures or `selectionDomain`.

---

## 2. Roadmap (recorded)

User-freigegebene Reihenfolge (also in [UA1e review §0](diagram-lab-ua1e-universal-selection-architecture-review.md)):

1. **UA1c.3b.3** — Multi-path marker appearance *(this preflight)*  
2. UA1c.3b.4 — Multi-stroke appearance  
3. UA1c.3b.5 — Block appearance migration  
4. UA1c.3b.6 — Multi-block appearance  
5. Konsolidierter Appearance-Abschluss + Stabilität  
6. **UA1e.1** — Universal selection  
7. **UA1d** — Text (no fourth selection domain)  
8. **UA1e.2** — Persistent object groups  

Drawing appearance presets → separate decision; not blocker for UA1e.1.

---

## 3. Goal (UA1c.3b.3)

Extend **abgenommene** single-path marker inspector behaviour to **N ≥ 1** jointly selected, **marker-capable** open graphic paths, using the **same** infrastructure as N = 1.

Per **start** and **end** independently:

- Marker shape, size, size mode  
- Mixed state (D9)  
- Absolute batch commits  
- Live preview (as for single today — numeric size gestures)  
- Undo/redo, Esc, selection-change cancel  
- Persist, clipboard, duplicate, SVG export  

**Marker paint (D2/D7):** colour and opacity follow each path’s effective **line** appearance — unchanged from UA1c.3a.

---

## 4. IST architecture

### 4.1 Already multi-ready (no slice work)

| Area | Module | Notes |
| --- | --- | --- |
| Model | `GraphicPathStyle.markerStart` / `markerEnd`, `PathMarkerInstance` | Per-path fields; batch = repeated `setGraphicPathStyle` |
| Normalization | `core/pathMarkers/normalize.ts` | `normalizePathMarkerInstance`, `mergePathMarkerInstance`, clamps, defaults |
| Catalog / defs | `catalog.ts`, `presentation.ts`, `markerPaint.ts`, `bounds.ts` | `buildGraphicPathMarkerPlan(paths, effectiveGraphicPathLinePaint)` already iterates **all** paths |
| Stage / export refs | `DiagramStage.vue` `graphicPathMarkerPresentation` | Per-path `marker-start` / `marker-end` URLs |
| Line capability gate | `graphicPathLineCapabilities()` | `markers: allOpen` — **already multi-aware** |
| Gesture host | `appearanceGestureHost`, `createAppearanceContinuousGesture` | Shared; selection-change watch cancels in-flight appearance gestures |
| History | `edits().preview` / `commitDocumentGesture` / `appearanceDiscrete` | Same as 3b.1/3b.2 line/fill |

### 4.2 Single-selection bindings (gaps)

| Location | IST behaviour |
| --- | --- |
| `GraphicPathAppearancePanel.vue` | `showMarkers = capabilities.markers && paths.length === 1` — **hard multi gate** |
| `AppearancePathMarkersSection.vue` | Props: single `GraphicPath path`; reads `path.style` only for mixed display baselines |
| `graphicPathAppearanceApply()` in `DiagramStage.vue` | `applyMarkerStart` / `applyMarkerEnd` **no-op unless `pathIds.length === 1`** |
| `resetGraphicPathAppearance()` | Only `sel.length === 1` (D8 — **keep** for 3b.3) |
| `graphicPathSelectionAppearance.ts` | Re-exports line/fill adapters only — **no marker view/batch** |

### 4.3 Answers A–F

| Question | Finding |
| --- | --- |
| **A. Reuse** | `pathMarkers/*`, `appearanceScalar`, `appearanceGesture*`, `AppearanceWidthControl`, `graphicPathLineCapabilities`, line/fill adapter pattern, `appearanceGraphicPathSelection` (already N paths) |
| **B. Single bindings** | UI visibility `length === 1`; marker section single `path`; apply functions single-id; shape handlers use `props.path` for `prior` instead of per-target merge |
| **C. Missing aggregation** | Per-endpoint scalars: shape presence, shape id, size, sizeMode — **not** in `buildGraphicPathLineAppearanceView` today |
| **D. Preview targets** | Marker **size** uses existing continuous gestures (`markerStartSize` / `markerEndSize`); preview via `edits().preview` + `syncAppearancePreviewToStage()` — **no** separate opacity map (unlike stroke/fill opacity). **No new preview target type required** if batch apply updates all selected paths in one preview callback |
| **E. DiagramStage** | **Unavoidable but small:** extend `applyMarkerStart/End` to loop `pathIds`; remove `length !== 1` guard; optional thin wrappers calling core batch helpers. **No** change to `graphicPathMarkerPresentation` algorithm |
| **F. Replaceable duplication** | Move marker merge/apply logic into **`core/appearance/graphicPathMarkerAppearance.ts`** (parallel to fill/line); thin adapter export; refactor marker section to consume **view** + `pathIds` batch apply — **replace** inline single-path merge in Vue |

---

## 5. Semantic decisions D1–D8

Baseline: **D9** from [UA1c.3 preflight](diagram-lab-ua1c.3-architecture-preflight.md) — mixed = display only; user commit = **absolute** value applied to all eligible targets; undo restores **per-path** baselines; opening inspector causes **no** model write.

### D1 — Marker shape

| Decision | Resolution |
| --- | --- |
| Batch shape | Conscious pick (including `none`) → **absolute** shape on **all** selected marker-capable paths **for that endpoint only** |
| Preserve size/mode | On shape change to a concrete shape, use **`mergePathMarkerInstance(existing, { shape, size: prior?.size, sizeMode: prior?.sizeMode })`** per path — same as today’s single-path `onStartShape` / `onEndShape` |
| New shape on path that had `none` | Use `normalizePathMarkerInstance` after merge; missing size/mode → catalog **defaults** (`defaultMarkerSize`, `strokeRelative` default mode) |

### D2 — Marker size

| Decision | Resolution |
| --- | --- |
| Numeric commit | Absolute size written to **each** path that has a marker at that end (paths without marker at that end are unchanged) |
| Mixed display | `uniformScalar` over effective sizes; slider shows **Mixed** until user input |
| Inspector open | Read-only aggregation — **no** normalization pass that writes defaults |

### D3 — Marker size mode

| Decision | Resolution |
| --- | --- |
| Independence | `absolute` vs `strokeRelative` remain distinct; **no** implicit conversion |
| Mixed modes | Mode dropdown shows **Mixed**; explicit mode choice → **batch absolute mode** on all paths with marker at that end; **sizes unchanged** |
| Mixed modes + size edit | **Allowed:** user may set size while modes differ — same numeric value applied per path in its **current** mode (D9 absolute number, not converted units) |
| **Open (low risk)** | Whether to show a hint when modes are mixed — **UI polish only**; default: no extra copy in 3b.3 |

### D4 — Marker none / partial presence

| Decision | Resolution |
| --- | --- |
| Set none | Shape `none` → `{ markerStart: null }` or `{ markerEnd: null }` on **all** selected open paths |
| Partial none (mixed presence) | Shape dropdown may show **Mixed** (some none, some shape) |
| Enable shape from partial | Choosing a shape applies to **all** paths; paths with `none` get new instance via merge + defaults; paths with existing marker keep their size/mode unless shape change replaces shape only |
| Size / mode UI | Mirror single-path: controls for size/mode **only when every selected path has non-none marker at that end** (`endpointActive` scalar). If mixed presence, show shape row only until user sets all to a shape or all to none |
| Inactive params | **No** new storage for “disabled marker params”; absent marker = `null` field only (existing model) |

### D5 — Start / end independence

All view models and batch applies are **split by endpoint** (already in UI). Start gesture/apply never reads end fields.

### D6 — Capability intersection (3b-D4)

| Selection | Marker UI |
| --- | --- |
| All open | Show marker section (when N ≥ 1) |
| Any closed | **Hide** marker section; **do not** clear existing markers on those paths |
| Open + closed mix | Hide markers; line controls still apply to all |

Uses existing `graphicPathLineCapabilities(paths).markers`.

### D7 — Locked paths

`appearanceGraphicPathSelection` includes all `selectedGraphicPathIds` (locked included when consciously selected — Fix1). Batch marker apply **does not** check lock; geometry move remains blocked elsewhere. Matches M3a-12 / M3b2.

### D8 — Reset

**No change:** Reset control remains **single-selection only** (`paths.length === 1`); no multi-reset in 3b.3.

---

## 6. Architecture principles (binding)

- Reuse **line/fill** pattern: `core/appearance/*` + thin `graphicPathSelectionAppearance` exports + shared Vue controls + `graphicPathAppearanceApply(pathIds)`.  
- **No** second marker gesture engine, history stack, or SVG marker implementation.  
- **No** `selectionDomain` changes.  
- **No** geometric interaction changes (Fix2 frozen).  
- Batch functions take explicit **`pathIds: readonly string[]`** for later UA1e / Command API reuse.

---

## 7. Live preview and history

| Requirement | Mechanism |
| --- | --- |
| Per-object baseline | Continuous gesture captures start snapshot via preview commits (existing pattern) |
| Multi size drag | `applyMarkerStart(draft, { …, size: value })` in preview loops **all pathIds**; `buildGraphicPathMarkerPlan` recomputes defs |
| One history step | `appearanceDiscrete` / gesture `commitGesture` unchanged |
| Undo/redo | Transaction stores full document patch — per-path values restored |
| Esc / selection change | `cancelAppearanceGesture` + `onBeforeUnmount` escape on marker gestures (already wired in panel) |
| No-op | `appearanceDiscrete` `already` predicate — preserve per-endpoint |
| D2 paint | Marker defs still use `effectiveGraphicPathLinePaint(path)` per path in `buildGraphicPathMarkerPlan` |

**Open:** None blocking — marker size preview does not need `AppearanceLiveOpacityTarget` entries.

---

## 8. Variant comparison (quantitative estimate)

| Variant | Description | New product LOC | Changed product LOC | Removed LOC | Net `DiagramStage.vue` | Test LOC | New state | Parallel structures | Interaction risk | UA1e fit |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| **A** | Extend marker section + inline batch in Stage apply | 30–50 | 80–120 | 0–20 | **+10–20** | 280–380 | 0 | Low — some logic stays in Vue | **Low** | Medium |
| **B** (recommended) | `graphicPathMarkerAppearance.ts` + view-driven section + adapter exports | **90–130** | **100–150** | **20–40** | **+12–25** | **320–480** | **0** | **Low** — aligns with line/fill | **Low** | **High** |
| **C** | Generic appearance property graph | 350–500+ | 200+ | — | +80+ | 400+ | Several | **High** — new framework | Medium | High but costly |

**Recommendation: Variant B** — smallest **architecturally consistent** slice with 3b.1/3b.2; avoids Vue-local merge rules; batch API ready for `setAppearance(targets, patch)`.

**DiagramStage.vue:** ~10 281 physical lines today; expect **~10 293–10 306** net (+12–25) — mostly `applyMarker*` loops and re-exports.

---

## 9. Proposed implementation structure (Variant B)

```
diagram-lab/src/core/appearance/graphicPathMarkerAppearance.ts   [NEW]
  - MarkerEndpointView { shape, size, sizeMode, endpointActive }
  - buildGraphicPathMarkerAppearanceView(paths, 'start' | 'end')
  - applyGraphicPathMarkerStart/End(doc, pathIds, patch | null)
  - merge helpers wrapping mergePathMarkerInstance per id

diagram-lab/src/view/appearance/adapters/graphicPathSelectionAppearance.ts
  - re-export marker view + apply

diagram-lab/src/view/appearance/AppearancePathMarkersSection.vue
  - props: paths[], viewStart, viewEnd, apply* (batch)
  - mixed flags on selects/slider
  - prior merge uses per-path style in apply callback (core)

diagram-lab/src/view/appearance/GraphicPathAppearancePanel.vue
  - showMarkers = capabilities.markers && paths.length >= 1
  - pass paths + marker views

diagram-lab/src/view/DiagramStage.vue
  - graphicPathAppearanceApply: marker apply → core batch (drop length===1 guard)
```

**Selfcheck:** pure tests on `buildGraphicPathMarkerAppearanceView` + batch apply (mixed shape, shape without clobbering size).

---

## 10. Regression — Gate 25

**Script (proposed):** `diagram-lab/scripts/d5d0-ua1c3b3-multi-path-marker-appearance.ts`  
**Gate index:** **25** (gates **1–24** remain mandatory, no assertion weakening).

| Area | Coverage |
| --- | --- |
| Single-path parity | Subset of UA1c.3a gates 20–21 workflows |
| Mixed shape / size / mode | Per endpoint |
| Batch shape | Sizes/modes preserved (D1) |
| None + partial | D4 |
| Start vs end | Change start does not alter end |
| Live size preview | Multi drag |
| Undo/redo | Per-path restoration |
| Esc / selection change | Cancel preview |
| Locked in selection | Marker edit OK |
| Open/closed mix | Controls hidden; markers on closed unchanged |
| D2 | Distinct line colours/opacities → distinct marker paint |
| Clipboard / duplicate / JSON reload / export SVG | Structural + browser |

**Pointer rule (UA1e):** validate top `elementFromPoint` on ambiguous hits ([Gate 8 lesson](diagram-lab-ua1c.3b.2-acceptance.md)).

**Export selfcheck (optional):** `ua1c3b3GraphicPathMarkerSelfcheck.ts` if export string assertions help (~60–90 LOC).

---

## 11. Manual acceptance matrix M3b3 (draft)

| ID | Scenario |
| --- | --- |
| M3b3-1 | 3 open paths, mixed start shape → set start diamond → undo restores 3 individuals |
| M3b3-2 | Mixed start size, absolute size commit, live preview all |
| M3b3-3 | Mixed start size **mode** → set stroke-relative all → sizes unchanged |
| M3b3-4 | Partial start none → set circle → all gain markers; prior sizes kept where existed |
| M3b3-5 | Set start none on multi → all start markers removed |
| M3b3-6 | Change start only; end markers unchanged |
| M3b3-7 | Open+closed selection → no marker UI; closed markers unchanged |
| M3b3-8 | Locked path in multi → marker edit OK; move blocked |
| M3b3-9 | Esc during start size drag restores baselines |
| M3b3-10 | Duplicate + paste preserves marker fields; export matches stage |
| M3b3-11 | Two paths, orange vs blue stroke → marker paint follows each line (D2) |

---

## 12. Risks and open decisions

| Risk | Mitigation |
| --- | --- |
| Accidental clobber of size/mode on shape change | Core `mergePathMarkerInstance` + gate 25 D1 cases |
| Mixed presence UI confusion | Hide size/mode until `endpointActive` uniform (D4) |
| Regression interaction | Scope limited to inspector; Fix2 gates 24 + 8M unchanged |
| 3b.2 checkpoint missing | Commit 3b.2 before 3b.3 implementation branch |

| Open decision | Status |
| --- | --- |
| D3 mixed-mode hint text | Optional; default none |
| Gate 25 vs extend gate 20/21 only | **Recommend dedicated gate 25** — keeps 1–24 frozen |
| `ua1c3b3` selfcheck file | Optional; decide at implementation freigabe |

---

## 13. Out of scope (unchanged)

Marker line trimming, new shapes, custom SVG markers, wire-marker migration, bus-width markers, mid/repeat markers, UA1e, groups, text, presets, property engine, animation, signal runtime, stage refactor.

---

## 14. Interaction stability (explicit non-goals)

No changes to: resize-handle priority, body move/duplicate, clipboard modifier policy, `selectionDomain`, marquee domains, pointer-hit geometry gestures. If marker work appears to require them → **stop and report** (architecture escalation).

---

*End of UA1c.3b.3 architecture preflight — implementation requires separate freigabe.*