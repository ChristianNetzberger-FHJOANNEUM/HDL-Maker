# Diagram-Lab — UA1c.3b.6 Multi-Block Appearance (Architecture Preflight)

**Status:** **Freigegeben — Variante B** (Implementierungsfreigabe 2026-12-07). Preflight checkpointed before implementation.  
**Parents:** [UA1c.3b architecture preflight](diagram-lab-ua1c.3b-architecture-preflight.md), [UA1c.3b.5 acceptance](diagram-lab-ua1c.3b.5-acceptance.md), [UA1c.3 architecture preflight](diagram-lab-ua1c.3-architecture-preflight.md) (D6, D9, D10).

**Product baseline for bilanz:** `5afcbc9` (UA1c.3b.5 product).

**Scope:** Homogeneous **multi-block** appearance (`selected.size ≥ 2`, blocks-only, no paths/strokes selected). Single-block remains the N = 1 case of the same UI — **no** second inspector.

**Explicit non-goals:** universal selection, property engine, appearance attribute sets / Format Painter, new invalidation engine (Variant C), geometry-refresh architecture redesign, move/resize/clipboard semantic changes, **multi-block Reset appearance** in this slice.

---

## 1. Goal

Extend **accepted** UA1c.3b.5 block appearance so **2…N** jointly selected blocks share one `BlockAppearancePanel` with **mixed** scalar display and **absolute** batch commits — mirroring 3b.1–3b.4 patterns.

**Binding:** Gates **1–27** unchanged; new **Gate 28**; manual matrix **M3b6**; HDL connectivity; undo/redo per-object baselines; lock policy unchanged.

---

## 2. IST inventory (repository, post–3b.5)

### 2.1 Already N-fähig (core + panel props)

| Piece | Location | N-ready? | Notes |
| --- | --- | --- | --- |
| `buildBlockAppearanceView(blocks[])` | `blockAppearance.ts` | **Yes** | `uniformScalar` → mixed/uniform per field |
| `applyBlock*(doc, blockIds[], value)` | `blockAppearance.ts` | **Partial** | Loops `setBlockStyle` per id |
| `BlockAppearancePanel` | `BlockAppearancePanel.vue` | **Partial** | Props `blocks[]`; mixed on all fields; `canReset` **single-only** |
| `scalarUniformValue` | adapter | **Yes** | Mixed display + primary fallback |
| Shared controls | `Appearance*` | **Yes** | `mixed` props on colour/opacity/width/pattern |
| Text colour | panel | **Yes** | Discrete `appearanceDiscrete` |
| Live opacity | `appearanceGesture.ts` | **Partial** | Targets per block id; fill live only when not transparent |
| `overlayBlockLiveOpacityPreview` | `blockAppearance.ts` | **Yes** | Per-node in `flowNodesForStage` |

**Selfcheck already batches two blocks:** `ua1c3b5BlockAppearanceSelfcheck.ts` calls `applyBlockFillColour(doc, [a, b], …)`.

### 2.2 Single-block guards (Stage)

| Guard | Location | Effect |
| --- | --- | --- |
| `appearanceBlockSelection` | `DiagramStage.vue` ~L2220 | `selected.size !== 1` → panel hidden |
| `resetBlockAppearanceUi` | ~L2313 | Single block with `style` only |
| `blockFillLivePreviewTargets` | ~L2228 | Uses first block’s transparent state |
| Selection watch (gesture cancel) | existing path/stroke/block ids | Must include **full block id set** when N > 1 |

**Domain rules (unchanged):** If `hasGraphicPathSelection` or `selectedStrokeIds.size > 0`, block appearance panel stays off — same as 3b.5.

### 2.3 Batch refresh behaviour (critical)

```767:824:diagram-lab/src/core/edit.ts
function stylePatchNeedsGeometryRefresh(patch: BlockStyle): boolean {
  return (
    patch.fill !== undefined ||
    patch.fillTransparent !== undefined ||
    patch.stroke !== undefined ||
    patch.text !== undefined
  )
}
export function setBlockStyle(doc: DiagramDocument, blockId: string, patch: BlockStyle | null): void {
  ...
  if (stylePatchNeedsGeometryRefresh(patch)) refreshAll(doc)
}
```

| Patch class | `refreshAll` per `setBlockStyle` call |
| --- | --- |
| fillOpacity, strokeOpacity, strokeWidth, strokePattern | **No** |
| fill, fillTransparent, stroke, text | **Yes** |
| `patch === null` (reset) | **Yes** |

**Today:** `applyBlockFillColour` loops N ids → up to **N** `refreshAll` per user operation (commit **or** continuous preview `onInput`).

**Opacity preview:** Uses **live opacity map** (`flowNodesForStage`) — does **not** call `setBlockStyle` during drag → safe for N.

**Width / colour continuous gestures:** Call `apply*` inside `host.preview` each move → **N × refreshAll** risk on fill/stroke/text colour preview when N > 1 (latent for N = 1 today; **blocking** for 3b.6 performance correctness).

### 2.4 Reusable patterns from multi-path / multi-stroke

| Pattern | Source slice | Apply to 3b.6 |
| --- | --- | --- |
| `appearanceStrokes` N ≥ 1 computed | 3b.4 | `appearanceBlocks` — all selected block records |
| `strokeAppearanceApply(strokeIds)` | 3b.4 | Already `blockAppearanceApply(blockIds)` |
| Mixed reset policy | 3b.4 M3b4-8 | **Open:** multi reset vs single-only (§6) |
| Gate refresh count | OPT-3.2 / `benchInstrumentation` | Gate 28 assert `refreshAllCalls ≤ 1` per batch transact |

---

## 3. SOLL architecture — Variant B (recommended)

```
blockAppearance.ts
  - keep view + apply* signatures (blockIds[])
  - NEW: defer refresh — merge per id, then ≤1 refreshAll per batch apply

DiagramStage.vue
  - appearanceBlockSelection: size >= 1, blocks-only domain
  - blockFillLivePreviewTargets: map all non-transparent selected ids
  - blockStrokeLivePreviewTargets: map all selected ids
  - flowNodesForStage: unchanged (already per-node live keys)

BlockAppearancePanel.vue
  - hint text for N>1 (optional); mixed already wired
  - reset: policy per §6
```

**Principles:**

- **Single UI** — N = 1 is not a separate code path in the panel.
- **Explicit `blockIds: readonly string[]`** on all apply functions (Command API ready).
- **One history entry** per completed batch op; preview uses sheet-local gesture with per-block baselines in draft document.
- **No** new selection domain; **no** parallel appearance engine.
- **D9:** Mixed display only; first committed absolute value overwrites all targets.

---

## 4. Multi-block properties

| Property | Batch | Mixed UI | Notes |
| --- | --- | --- | --- |
| Fill colour | Yes | Yes | Clears transparent on apply (existing) |
| Fill opacity | Yes | Yes | Live map per block |
| Transparent fill | Yes | Yes | Indeterminate/mixed checkbox |
| Fill presets | Yes | Yes | Same as 3b.5 |
| Border colour | Yes | Yes | |
| Border width | Yes | Yes | Continuous gesture |
| Border pattern | Yes | Yes | Discrete |
| Border opacity | Yes | Yes | Live map per block |
| Text colour | Yes | Yes | Discrete; triggers refresh |

**Capabilities:** Plain blocks and symbol instances share `BlockStyle`; symbol-specific face paint still via `closedBodyPaintFromStyle`. No per-template inspector differences in 3b.6 beyond existing effective defaults.

**No-op:** Duplicate preset / unchanged discrete colour — same `appearanceDiscrete` unchanged guards as 3b.5.

---

## 5. Batch refresh concept (Variant B — limited edit-layer extension)

**Goal:** At most **one** `refreshAll` per completed batch apply (transact or gesture commit), and **zero** `refreshAll` during opacity-only live preview.

| Approach | Description | Scope |
| --- | --- | --- |
| **A** | Rely on loop; accept N refresh | **Reject** for geometry-affecting batches |
| **B** | Internal merge: `setBlockStyleNoRefresh` + `finishBlockStyleBatch(doc, needsRefresh)` | **Recommend** for 3b.6 |
| **C** | General invalidation graph | **Out of scope** |

**Suggested B implementation (sketch):**

- Add private `applyBlockStylePatch(doc, blockId, patch)` merging/pruning **without** refresh.
- `applyBlockFillColour` etc. loop patch apply, track `anyNeedsRefresh`, call `refreshAll(doc)` once at end if needed.
- `setBlockStyle` public API unchanged for single-call sites; batch helpers use internal path.
- **Preview loops:** Continuous colour/width previews must use the **same** deferred batch path inside `host.preview` so one preview frame = one refresh max.

**Do not remove** necessary refresh on fill/stroke/text — wire normalisation remains accepted (3b.5 Gate 27).

**Instrumentation for Gate 28:** Enable `snapshotBenchInstrumentation()` in core test or C2e `?benchmark` driver during scripted batch; assert `refreshAllCalls === 1` after `applyBlockFillColour` with N = 3; assert `=== 0` after opacity-only batch.

---

## 6. Architecture decisions (accepted)

| ID | Topic | Decision |
| --- | --- | --- |
| **OD-6.1** | Multi-block **Reset appearance** | **Out of scope (3b.6).** Reset control remains **single-block only** (same as 3b.4 stroke policy). **Future:** universal reset restores **per-object** defaults, not one shared absolute style — aligns with Appearance Attribute Sets / selective reset (vision only). |
| **OD-6.2** | Inspector hint for N>1 | Lightweight “N blocks selected” hint (optional UI). |
| **OD-6.3** | Fill live preview when mixed transparent | Skip transparent targets per block (3b.5 rule). |

### 6.1 Deferred batch refresh — binding invariants

1. Deferral is **scoped to one batch apply** (one `apply*` / one gesture `preview` callback / one `transact` body) — **no** global permanent suppression.
2. **Single-block** `setBlockStyle` / `resetBlockStyle` callers keep today’s semantics (including per-call refresh).
3. All style merges for the batch complete **before** the optional single `refreshAll`.
4. On error, cancellation, or undo, the document must not retain a **partial** batch inconsistent with transaction boundaries (sheet-local gesture rollback unchanged).
5. No separate history entry for refresh — refresh is part of the same gesture/transact.
6. **Preview:** each `host.preview` invocation performs at most **one** `refreshAll` when refresh-patches are applied to N blocks.
7. **Opacity / width / pattern-only** batches: **zero** `refreshAll` (unchanged classification).
8. **No-op:** no refresh and no history when operations are unchanged (existing discrete / gesture unchanged rules).

---

## 7. HDL integrity (C5)

Multi-block appearance must **not** change:

- Block ids, symbol refs, types, functional fields, x/y/width/height (appearance ≠ layout)
- Port ids, port geometry, wire endpoints, net membership (topology assertions in Gate 28)
- Unselected control blocks

**Wire geometry:** Opacity/width/pattern-only batch → segment `points` unchanged (core + browser, reuse Gate 27 helpers). Fill/stroke/text colour batch may normalise polylines via single `refreshAll` — topology snapshot unchanged.

---

## 8. Lock and lifecycle (C6)

- **Locked blocks in selection:** Appearance batch applies (3b.5 manual + stroke 3b.4 precedent); move/resize policies unchanged.
- **Undo:** One step per batch; restores **per-block** prior style fields.
- **Esc:** Open continuous gesture only; no undo of committed batch.
- **Selection / sheet / unmount:** Shared `appearanceGestureHost` + panel `onBeforeUnmount` Esc; selection watch cancels on block id set change; sheet change via existing gate 19 semantics — Gate 28 adds multi-block cases.

---

## 9. Appearance-set vision alignment (C7)

Future Format Painter / attribute sets should call the same `applyBlock*(draft, blockIds, …)` inside one `transact` — see [appearance attribute sets vision](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md). **3b.6 does not** implement transfer UI or persistent sets.

---

## 10. Architecture variants (C8)

| Criterion | A — minimal Stage-only | B — N-fähig + deferred refresh | C — property engine |
| --- | --- | --- | --- |
| Product LOC | ~+40 | ~+80–120 | +500+ |
| Stage LOC | ~+25 | ~+15–30 | ~+100 |
| New state vars | 0 | 0 | many |
| Parallel structures | Low | **None** | High |
| Refresh risk | **High** (N×) | **Low** | Medium |
| Risk | Hidden perf regression | Low–medium | Scope creep |
| Test effort | Gate 28 light | Gate 28 + refresh asserts | Very high |
| UA1e.1 reuse | Weak | **Strong** | Overkill |

**Recommendation:** **Variant B** — extend 3b.5 adapters with deferred refresh; loosen Stage guards; no new engine.

---

## 11. Quantitative estimate (vs 3b.5 product parent)

| Item | Estimate |
| --- | ---: |
| `edit.ts` internal batch merge | +25–40 |
| `blockAppearance.ts` refactor apply loops | +15–25 |
| `DiagramStage.vue` | +15–30 net |
| `BlockAppearancePanel.vue` | +5–15 |
| Gate 28 script | 350–500 |
| Selfcheck extension | +15–25 |
| New state variables | **0** |

Stage may grow slightly; still far below pre-3b.5 legacy inline block UI.

---

## 12. Gate 28 — `d5d0-ua1c3b6-multi-block-appearance.ts` (proposal)

**Bindings:** Gates 1–27 remain mandatory before close.

**Coverage:**

- Single-block regression subset (smoke)
- Select 3 blocks: mixed fill → absolute colour; undo per-block baselines
- Fill opacity live + commit + cross-channel isolation (N blocks)
- Border width/pattern batch; text colour
- Locked + unlocked in same batch
- Esc on open width gesture (multi)
- Selection change during fill-opacity drag
- No-op preset
- **refreshAllCalls** ≤ 1 on fill colour batch (instrumentation); 0 on opacity-only batch
- Core wire points + functional topology snapshot
- Control block unchanged
- Save/reload, clipboard duplicate, SVG export loose parity

---

## 13. Manual acceptance matrix M3b6 (proposal)

| ID | Action | Expected |
| --- | --- | --- |
| **M3b6-1** | Select **3** blocks with different fill colours; inspector **Mixed**; pick `#cfe8ff`; Undo | One history step; each block restores its own prior fill |
| **M3b6-2** | Select **3** blocks; batch border width **3**; verify wired topology | Width on all; connectivity unchanged; wires stable for width-only |
| **M3b6-3** | Select **2** blocks; fill opacity live preview on both bodies; commit; Undo | Both preview; one commit step; undo restores per-block opacity |
| **M3b6-4** | Selection includes **locked** block; batch stroke colour; try move locked | Appearance updates; lock/move unchanged |
| **M3b6-5** | Begin border-width preview on multi-select; **Esc** | No commit; baselines restored |
| **M3b6-6** | Change fill on multi-select; **visually** check wires vs opacity-only edit | Colour may normalize polylines; opacity-only leaves routes unchanged |
| **M3b6-7** | Multi-select **3**; confirm reset policy (OD-6.1) | Per accepted OD decision |
| **M3b6-8** | Save/reload, duplicate, clipboard, export after multi batch | Styles preserved on all edited blocks |

---

## 14. Regression and roadmap

- **Implementierungsfreigabe erteilt** (Variant B + invariants §6.1).
- Next after 3b.6 acceptance: **Appearance stability review** → UA1e.1 universal selection (roadmap unchanged).
- **No** changes to move, resize, duplicate, clipboard lifecycle, modifier semantics, or hit-target priority in 3b.6.