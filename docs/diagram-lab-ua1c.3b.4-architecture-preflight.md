# Diagram-Lab — UA1c.3b.4 Multi-Stroke Appearance (Architecture Preflight)

**Status:** Preflight — **Variant B freigegeben** for implementation (2026-12-06). Implementation authorized only after this doc is checkpointed on `main`.  
**Parents:** [UA1c.3b architecture preflight](diagram-lab-ua1c.3b-architecture-preflight.md), [UA1c.3b.3 acceptance](diagram-lab-ua1c.3b.3-acceptance.md), [UA1c.3b.2 interaction review](diagram-lab-ua1c.3b.2-interaction-stability-review.md), [UA1e universal selection](diagram-lab-ua1e-universal-selection-architecture-review.md) (roadmap §0).

---

## 1. Checkpoints referenced (this session)

| Phase | Commit | Description |
| --- | --- | --- |
| UA1c.3b.3 product | `69fc81e` `feat(diagram-lab): UA1c.3b.3 multi-path marker appearance` | Parent `605e8c0` |
| Vision docs | `24ee207` `docs(diagram-lab): semantic presentation recording and multilingual content vision` | Parent `69fc81e` |

Checkpoint separately: `docs(diagram-lab): UA1c.3b.4 multi-stroke appearance preflight`.

---

## 2. Goal (UA1c.3b.4)

Extend **accepted** single-stroke appearance to **N ≥ 1** jointly selected freehand strokes with the **same** infrastructure as N = 1.

| Property | Batch behaviour |
| --- | --- |
| Brush colour | Absolute; mixed → D9-style inspector |
| Brush size | Absolute; **not** graphic-path line width semantics |
| Opacity | Absolute; missing → effective **1** |
| Preview / history | Per-stroke baselines; one history step per completed op |
| Cancellation | Esc / selection change for **open** gestures only |
| Collateral | Clipboard, duplicate, JSON persist, SVG export unchanged |

---

## 3. IST architecture

### 3.1 Model and paint

| Area | Location | Notes |
| --- | --- | --- |
| Stroke record | `Stroke` in `document.ts` | `points`, `pressures?`, `color`, `size`, optional `opacity`, `locked`, layer |
| Appearance API | `setStrokeAppearance`, `resetStrokeAppearance` in `edit.ts` | Single `strokeId`; geometry untouched |
| Ink silhouette | `strokeInkPaint.ts` → `inkStrokePath(points, size)` | **Recomputed** from `size`; samples unchanged |
| Stage render | `DiagramStage.vue` + `inkPaintFromStroke` | Per-stroke path `d` + fill |
| Export | `sheetSvgExport.ts` | Same ink helper |
| Live opacity preview | `AppearanceOpacityControl` `{ kind: 'stroke', id }` | **Single id** today |

### 3.2 Inspector and selection

| Location | IST |
| --- | --- |
| `appearanceStroke` computed | Returns stroke **only if** `selectedStrokeIds.size === 1` and no block/path selection |
| `StrokeAppearancePanel.vue` | Props: single `stroke`; no `mixed` on colour/brush |
| `strokeAppearanceApply(strokeId)` | Closes over **one** id → `setStrokeAppearance(draft, strokeId, …)` |
| Selection domain | Separate `selectedStrokeIds` (unchanged; **no** universal selection in 3b.4) |
| Reset | `resetStrokeAppearanceUi` — single stroke only (keep) |

### 3.3 Shared infrastructure (ready)

- `appearanceScalar.ts` — `uniformScalar`, mixed/uniform display  
- `useAppearanceNumericGesture` + `AppearanceWidthControl` / `AppearanceOpacityControl`  
- `appearanceGestureHost` + `createAppearanceContinuousGesture`  
- `AppearanceColorField` (may need `mixed` parity like paths)  
- History: `preview` / `commitDocumentGesture` / `appearanceDiscrete`  

### 3.4 Gaps

1. No `freehandStrokeAppearance.ts` (or similar) batch + view builder.  
2. No `strokeSelectionAppearance` adapter (line/fill/marker pattern exists for paths).  
3. Stage panel gated on `size === 1`.  
4. Live opacity map targets **one** stroke id — multi needs **N** targets (same pattern as `pathStrokeLivePreviewTargets`).  
5. No batch wrappers `applyStrokeColour(doc, strokeIds, …)` — trivial loops over `setStrokeAppearance`.

---

## 4. Recommended architecture — Variant B (aligned with 3b.1–3b.3)

```
diagram-lab/src/core/appearance/freehandStrokeAppearance.ts   [NEW]
  - buildFreehandStrokeAppearanceView(strokes[])
  - applyFreehandStrokeColour/Size/Opacity(doc, strokeIds, value)

diagram-lab/src/view/appearance/adapters/strokeSelectionAppearance.ts   [NEW]
  - re-export view + apply

diagram-lab/src/view/appearance/StrokeAppearancePanel.vue
  - props: strokes[] + view + batch apply callbacks
  - mixed on colour, brush, opacity

diagram-lab/src/view/DiagramStage.vue
  - appearanceStrokes computed (N ≥ 1, same domain rules)
  - strokeAppearanceApply(strokeIds)
  - strokeLivePreviewTargets: { kind: 'stroke', id }[]
```

**Explicit `strokeIds: readonly string[]`** on core apply functions for UA1e.1 / Command API reuse.

**Not in scope:** second ink engine, second history stack, selection domain merge, move/resize/clipboard semantic changes.

---

## 5. Semantic decisions (binding for implementation freigabe)

| Topic | Decision |
| --- | --- |
| Mixed colour / size / opacity | Per-property uniform vs mixed (D9); conscious commit when mixed |
| Batch values | Absolute — set all selected to entered value |
| Missing opacity | Treat as **1** for display aggregation |
| Opacity **0** | Valid; ink fully transparent; export behaviour = today’s single-stroke rules |
| Brush size | Changes **silhouette** only via `inkStrokePath`; **never** mutates `points` / pressures |
| IDs, lock, layer | Unchanged by appearance batch |
| Locked strokes | Included when user deliberately selected |
| Reset | **Single-selection only** (no multi-reset) |
| Drawing presets | No implicit preset capture from multi-stroke edits |
| vs line width | **Different** semantics and inspector controls |

---

## 6. Preview and history

Same contract as UA1c.3b.1–3b.3:

- Sheet-local gesture opens on first preview input  
- Per-stroke baselines inside one gesture commit  
- **Enter** / blur on spinbox → `appearanceDiscrete` when changed  
- **Esc** → cancel open gesture only (`gesturing === true`)  
- Selection change → `cancelAppearanceGesture` / watch (existing)  
- No-op → no history (`appearanceDiscrete` / unchanged predicate)  

Opacity drag: extend live preview to **all** `strokeIds` in selection.

---

## 7. Interaction stability

Gates **1–25** remain **PASS** without weakening. **Fix2** frozen:

- No resize-body-redirect, no clipboard Shift suppression  
- No hit-target priority changes  
- Stroke move/resize/duplicate gestures untouched  

---

## 8. Regression — Gate 26 (proposed)

**Script:** `diagram-lab/scripts/d5d0-ua1c3b4-multi-stroke-appearance.ts`  
**Index:** **26** (gates 1–25 mandatory).

| Area | Coverage |
| --- | --- |
| Single-stroke parity | Regression subset of UA1c.1 stroke smoke |
| Mixed colour / size / opacity | Per property |
| Batch absolute commits | All selected |
| Live opacity drag | All strokes in selection |
| Brush size | Model `size` changes; `points` byte-identical |
| Locked in selection | Appearance OK |
| Undo/redo | Per-stroke restoration |
| Esc | Open preview only (Gate 25 pattern) |
| Selection change | Cancels gesture |
| Control stroke | Unselected unchanged |
| Clipboard / duplicate | Appearance fields preserved |
| JSON reload + SVG export | Ink paint matches stage |

**Selfcheck:** `ua1c3b4FreehandStrokeAppearanceSelfcheck.ts` (~50–80 LOC) on view + batch apply.

---

## 9. Manual matrix M3b4 (draft)

| ID | Scenario |
| --- | --- |
| M3b4-1 | 3 strokes, mixed colour → set red → undo restores 3 individuals |
| M3b4-2 | Mixed brush size → commit 12 → all silhouettes update; samples unchanged |
| M3b4-3 | Mixed opacity → live drag → one history step |
| M3b4-4 | Locked stroke in multi → opacity batch |
| M3b4-5 | Open gesture Esc / selection switch (where observable) |
| M3b4-6 | Duplicate + paste preserves colour/size/opacity |
| M3b4-7 | Export SVG fill matches effective colour/opacity |
| M3b4-8 | Single-stroke reset still works |

---

## 10. Quantitative estimate (Variant B)

| Metric | Estimate | vs 3b.3 marker |
| --- | ---: | --- |
| New core LOC | **70–110** | Simpler (3 props, no endpoints) |
| Changed product LOC | **80–130** | Panel + Stage wiring |
| Removed LOC | **10–25** | Single-stroke-only glue |
| **DiagramStage.vue** net | **+10–20** | Smaller than marker apply |
| Test LOC (gate + selfcheck) | **280–400** | Fewer edge cases than markers |
| New state variables | **0** | |
| Parallel structures | **0** | |
| Interaction risk | **Low** | Appearance-only |
| UA1e.1 fit | **High** | Explicit `strokeIds` batch API |

---

## 11. Variant comparison

| Variant | Core module | Stage delta | Risk | UA1e |
| --- | --- | ---: | --- | --- |
| **A** Inline batch in Vue/Stage only | None | +15–25 | Medium duplication | Medium |
| **B** (recommended) `freehandStrokeAppearance.ts` + adapter | 70–110 | +10–20 | **Low** | **High** |
| **C** Generic property graph | 300+ | +50+ | High | High |

---

## 12. Open decisions

| Item | Note |
| --- | --- |
| Colour mixed UI | Reuse `AppearanceColorField` mixed pattern from paths |
| Multi-stroke panel visibility | Same rule as today: strokes-only selection, no mixed domain with paths/blocks |
| Gate 22/23 interaction | No change expected |
| Block appearance (3b.5) | Harder migration; 3b.4 validates batch pattern on simpler type |

---

## 13. Risks

- Forgetting to extend **live opacity** map to N strokes (visible single-stroke-only preview bug).  
- Accidentally coupling brush size to path line width in UI copy or presets.  
- Regression in freehand **geometry** if a patch touches `points` — core must only call `setStrokeAppearance`.

**Mitigation:** Gate 26 point equality check on `points`/`pressures` after brush size batch; selfcheck on adapter.