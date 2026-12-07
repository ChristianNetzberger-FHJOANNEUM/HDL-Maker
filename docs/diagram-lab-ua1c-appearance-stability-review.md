# Diagram Lab — UA1c Appearance Stability Review

**Status:** Review artifact (2026-12-07). **No** new features; **no** mandatory refactor. Informs **Appearance Stability Review** sign-off and **UA1e.1** planning.

**Scope:** UA1c.1 through UA1c.3b.6 (blocks, graphic paths, freehand strokes). **Excludes** UA1d text, UA1e universal selection, wire-appearance product work.

**Regression baseline:** Gates **1–28 PASS** (2026-12-07).

---

## 1. Gate and selfcheck inventory

| Gate | Script | Primary object | Selfcheck (export/core) |
| ---: | --- | --- | --- |
| 12 | `d5d0-ua1c1-appearance-smoke.ts` | Path + stroke paint | `ua1c1AppearanceSelfcheck` |
| 13 | `d5d0-ua1c1-stroke-opacity-clipboard-regression.ts` | Stroke opacity export | — |
| 14–18 | `d5d0-ua1c2-*` | Path inspector, opacity/width commit, pointer, fix5 live | `ua1c2AppearanceSelfcheck` |
| 19 | `d5d0-ua1c3.0-appearance-numeric-lifecycle.ts` | Numeric lifecycle (sheet/unmount) | — |
| 20–21 | `d5d0-ua1c3a-path-marker-*` | Markers D2/export | `ua1c3aPathMarkerSelfcheck` |
| 22 | `d5d0-ua1c3b1-multi-path-line-appearance.ts` | Multi path line | `ua1c3b1GraphicPathLineSelfcheck` |
| 23 | `d5d0-ua1c3b2-multi-path-fill-appearance.ts` | Multi path fill | `ua1c3b2GraphicPathFillSelfcheck` |
| 24 | `d5d0-ua1c3b3-multi-path-marker-appearance.ts` | Multi path markers | `ua1c3b3GraphicPathMarkerSelfcheck` |
| 25 | `d5d0-interaction-stability-regression.ts` | Cross-cutting interaction | — |
| 26 | `d5d0-ua1c3b4-multi-stroke-appearance.ts` | Multi stroke | `ua1c3b4FreehandStrokeAppearanceSelfcheck` |
| 27 | `d5d0-ua1c3b5-block-appearance-migration.ts` | Block single + wire notes | `ua1c3b5BlockAppearanceSelfcheck` |
| 28 | `d5d0-ua1c3b6-multi-block-appearance.ts` | Multi block + refresh scale | `ua1c3b6BlockAppearanceSelfcheck` |

---

## 2. Coverage matrix (selected topics)

| Topic | Covered by | Gap / note |
| --- | --- | --- |
| Stroke opacity Esc (open preview) | Gate 27 | — |
| **Fill opacity Esc (block, open preview)** | — | **Gap** — path fill Esc via gates 15–18; block fill only selection-abort in 27/28 |
| Opacity **Redo** | Gates 28, 26, 23 (partial) | Block fill redo in 28; not every channel on every object kind |
| SVG opacity **0 % / 100 %** explicit | Gates 13, 21, fix5 (paths/strokes) | Block export **loose** in 27/28; exact `fill-opacity="0"` on block body not asserted |
| Fill vs stroke opacity isolation | Gates 27, 28 | — |
| Transparent fill vs 0 % opacity | Gate 23 (path); Gate 27 (block transparent) | Semantic distinction not one dedicated gate |
| Selection change abort | Gates 26, 27, 28, 25 | — |
| Sheet change / unmount | Gate **19** | Block-multi not duplicated (shared numeric lifecycle) |
| No-op / duplicate preset | Gates 27, 28, 23 | — |
| Locked appearance | Gates 26, 27, 28 | — |
| Per-object undo baselines | Gates 22–28 | — |
| Clipboard / duplicate / persist | Gates 13, 26–28 | — |
| Stage / SVG parity | Gates 21, fix5, 27 loose | Block closed-body exact attrs — partial |
| Marker colour / opacity | Gates 20–21, 24 | — |
| Freehand pressure samples | Gate 26 | — |
| **Wire stability when editing adjacent blocks** | Gates **27, 28** (M3b6-6 substitute) | Not wire-appearance editing |
| Batch `refreshAll` count | Gates **28** selfcheck (N=1,10,50) | — |

**Recommendation:** Address **block fill-opacity Esc** and **exact block SVG opacity 0/100** in a future **non-blocking** gate extension or stability patch — not required for UA1c.3b.6 acceptance.

---

## 3. Batch refresh stability (B2)

| Invariant | Evidence |
| --- | --- |
| ≤1 `refreshAll` per geometry batch | `ua1c3b6BlockAppearanceSelfcheck`, Gate 28 core (N=1,3,10,50) |
| 0 refresh for opacity/width/pattern batch | Same |
| No-op double apply (opacity) | Gate 28 core |
| Preview uses live-opacity map (no refresh loop) | Architecture + gates 27–28 |
| Single-block `setBlockStyle` unchanged | Gate 27 regression |

### `resetBlockStylesBatch`

- **Implemented** for API symmetry with `setBlockStylesBatch`.
- **UI:** multi-block reset **not** exposed (OD-6.1); only `applyBlockAppearanceReset` could call batch reset if N>1.
- **Verdict:** **Keep** — low cost, avoids N× refresh if multi-reset is authorized later; **no** current user path.

**Performance:** Instrumentation confirms **1** refresh for N=50 fill batch (no linear N refresh). No wall-clock SLA asserted.

---

## 4. Architecture inventory (B3)

| Structure | Role | Class |
| --- | --- | --- |
| `AppearanceFillSection`, `AppearanceColorField`, `AppearanceOpacityControl`, `AppearanceWidthControl`, `AppearanceStrokePatternSelect` | Shared controls | **A** |
| `appearanceGesture.ts`, `useAppearanceNumericGesture` | Lifecycle | **A** |
| `appearanceGestureHost` (Stage) | Preview/commit/transact/live map | **A** |
| `appearanceScalar.ts` | Mixed/uniform | **A** |
| `blockAppearance.ts`, `graphicPath*Appearance.ts`, `freehandStrokeAppearance.ts` | Core apply + view | **A** (per kind) |
| `*SelectionAppearance.ts` adapters | Re-export | **A** |
| `*AppearancePanel.vue` | Per-kind UI | **A** |
| `appearanceBlockSelection` / path / stroke computeds | Domain gating (`selected` vs path ids vs stroke ids) | **B** → replace with UA1e selection adapter |
| Inline block chrome in `DiagramStage.vue` (`oneBlock` template) | P1/P2/instance fields | **D** |
| Legacy wire inspector (`selectedNet` template) | Net name, labels, arrowheads — **no** stroke/fill appearance | **C** (wire appearance = new slice) |
| `PRESENTATION_THEME` + `buildAllWires` | Wire paint from theme, not instance style | **D** (until wire style model exists) |
| `setBlockStyle` / `setGraphicPathStyle` / `setStrokeAppearance` | Canonical mutations | **A** |
| `closedBodyPaintFromStyle`, path paint normalizers | Export parity | **A** |
| Parallel removed: inline block `commitBlock*` stack | — | **C** (removed 3b.5) |

**No** universal property engine present or required for UA1e planning.

---

## 5. Relation to next steps

1. **UA1c.3b.6** — ACCEPTED; appearance chapter slice complete.
2. Optional **stability patch** — block fill-opacity Esc + SVG 0/100% if desired before UA1e.
3. **Wire appearance** — see [wire appearance investigation](diagram-lab-wire-appearance-architecture-investigation.md).
4. **UA1e.1** — unify selection domains (**B** items); keep core apply functions (**A**).