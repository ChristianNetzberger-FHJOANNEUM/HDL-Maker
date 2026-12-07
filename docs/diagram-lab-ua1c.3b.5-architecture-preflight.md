# Diagram-Lab — UA1c.3b.5 Block Appearance Migration (Architecture Preflight)

**Status:** Preflight — **Variant B empfohlen** zur Implementierungsfreigabe nach Review (2026-12-07). **Keine Implementierung** in diesem Slice.  
**Parents:** [UA1c.3b architecture preflight](diagram-lab-ua1c.3b-architecture-preflight.md) (§7 Block consolidation), [UA1c.3b.4 acceptance](diagram-lab-ua1c.3b.4-acceptance.md), [UA1c.3 architecture preflight](diagram-lab-ua1c.3-architecture-preflight.md) (D6 live opacity, D9 mixed, D10 lifecycle).

**Product baseline for bilanz:** checkpoint after UA1c.3b.4 product (`feat(diagram-lab): UA1c.3b.4 multi-stroke appearance`, parent `8bb7cf9`).

**Scope:** **Single-block** appearance only (`selected.size === 1`, blocks-only). **UA1c.3b.6** delivers homogeneous **multi-block** batch on the same infrastructure — not in 3b.5.

---

## 1. Goal

Replace the **legacy inline block style inspector** in `DiagramStage.vue` with the **same** appearance editing stack proven for graphic paths and freehand strokes (Variant B):

- Object-specific **core** view + batch apply functions over `setBlockStyle` / `resetBlockStyle`.
- Thin **selection adapter** re-export.
- **`BlockAppearancePanel.vue`** wired through `appearanceGestureHost`, shared controls, and numeric gestures.
- **Remove** duplicate `commitBlock*` appearance handlers and `transactBlockAppearance` as a parallel transaction entry.

**Explicit non-goals:** unified `BlockStyle` / `GraphicPathStyle` schema; property engine; parametric bindings; multi-block mixed UI; universal selection; drawing presets; new invalidation engine.

**Binding:** accepted user behaviour, data integrity, undo/redo, HDL connectivity, import, stage/export parity, gates **1–26**.

---

## 2. IST inventory (block appearance)

### 2.1 Persistent model and paint

| Piece | Location | Responsibility | Callers / consumers | Reuse | Migration |
| --- | --- | --- | --- | --- | --- |
| `BlockStyle` | `document.ts` | P3 instance colours: fill, fillTransparent, fillOpacity, stroke*, text | Blocks, symbols, export | **Keep** schema | — |
| `setBlockStyle` | `edit.ts` | Merge/prune style; optional `refreshAll` | Stage commits, selfcheck, fixtures | **Keep**; batch loops in new core | — |
| `resetBlockStyle` | `edit.ts` | `setBlockStyle(null)` | Reset button | **Keep** | Panel `onReset` |
| `pruneBlockStyle` | `edit.ts` | Omit default-equivalent fields | Internal | **Keep** | — |
| `stylePatchNeedsGeometryRefresh` | `edit.ts` | `true` for fill, fillTransparent, stroke, text patches | `setBlockStyle` only | **Keep** logic | No change in 3b.5 |
| `closedBodyPaintFromStyle` | `blockStylePaint.ts` | Effective closed-body + border paint | `BlockNode`, `symbolFaceSvg`, export | **Keep** | Single paint path unchanged |
| `captureSymbolInstanceDefaults` | `symbolInstanceDefaults.ts` | Copies `block.style` into symbol defaults | Library save | **Keep** | Appearance edits still flow through `setBlockStyle` |

**Effective display defaults** (inspector pickers today — not necessarily persisted until user commits):

| Field | Picker / control default when unset |
| --- | --- |
| Fill colour | `#ffffff` (`blockFillPickerValue`) |
| Transparent fill | unchecked; `fillTransparent === true` disables colour |
| Fill opacity | **100%** (missing `fillOpacity` → 1) |
| Border colour | `#243140` |
| Border opacity | **100%** |
| Border width | **1.5** px |
| Border pattern | **solid** |
| Text colour | `#1c2430` |

**Contrast vs graphic paths (document — do not silently align):**

| Topic | Blocks | Graphic paths |
| --- | --- | --- |
| No-fill default | Absent style → themed/body defaults in `BlockNode` | Open paths default **no fill** via `normalizeGraphicPathStyle` |
| No-fill flag | `fillTransparent === true` | `fillTransparent !== false` means disabled fill on closed paths |
| Fill presets | 4 swatches in Stage (`FILL_PRESETS`) | 5 in `AppearanceFillSection` (+ `#c8d4e0`) |
| Text colour | **Block-only** `style.text` | N/A |

Shared `AppearanceFillSection` must receive **block** semantics via adapter (checkbox = transparent fill, not path open-default rules).

### 2.2 Legacy inspector and transactions (parallel stack)

| Symbol | File | Responsibility | Callers | Reuse | Planned |
| --- | --- | --- | --- | --- | --- |
| `transactBlockAppearance` | `DiagramStage.vue` | `executeSheetTransaction` + status | All `commitBlock*` appearance | Duplicate of host | **Remove** — use `appearanceGestureHost.transact` |
| `commitBlockFill` … `commitBlockStrokePattern` | `DiagramStage.vue` | Native `@change` on color/number/select | Template | Replace | **Remove** (~130 LOC handlers) |
| `blockFillPickerValue` … `blockStrokePatternValue` | `DiagramStage.vue` | Effective values for controls | Template + commits | Partial | Move to **`blockAppearance.ts`** view builder |
| `applyFillPreset` | `DiagramStage.vue` | Preset buttons | Template | Move | **`BlockAppearancePanel`** or shared fill section |
| `resetBlockAppearance` | `DiagramStage.vue` | Single reset | Button | Move | Panel + host |
| Inline template “Block style” | `DiagramStage.vue` ~L10455–10543 | Native inputs | `oneBlock` template | Replace | **`BlockAppearancePanel`** |
| `oneBlock` computed | `DiagramStage.vue` | `selected.size === 1` | Block chrome + appearance | **Keep** for chrome | Panel gets `blocks: [oneBlock]` or `appearanceBlockSelection` |
| `appearanceGestureHost` | `DiagramStage.vue` | Preview/commit/transact/live opacity | Path/stroke panels | **Extend** | Wire block panel |
| `AppearanceLiveOpacityTarget` | `appearanceGesture.ts` | `path-stroke`, `path-fill`, `stroke` only | Opacity control | **Extend** | Add `block-fill`, `block-stroke` |
| `liveOpacityKey` / stroke/path effective paint | `DiagramStage.vue` | Ephemeral opacity overlay | Presentation computeds | **Pattern** | `effectiveBlockStyleForPresentation(block)` |
| Selection watch (cancel gesture) | `DiagramStage.vue` | Path + stroke id sets | — | **Extend** | Include block selection id in watch key |
| Block presentation | `diagramPresentationBuild.ts` | `appearance: block.style` | `flowNodesFull` | **Keep** | Optional overlay from live map in Stage before build, or merge in computed wrapper |

**Not appearance — must remain in Stage block template:**

- Render layer, diagram role, locked, visibility, typography, display text, geometry numeric fields, library/symbol actions.

### 2.3 Core edit side effects (geometry)

```767:824:diagram-lab/src/core/edit.ts
function stylePatchNeedsGeometryRefresh(patch: BlockStyle): boolean {
  return (
    patch.fill !== undefined ||
    patch.fillTransparent !== undefined ||
    patch.stroke !== undefined ||
    patch.text !== undefined
  )
}
// ...
  if (stylePatchNeedsGeometryRefresh(patch)) refreshAll(doc)
```

| Patch class | `refreshAll` today | Likely need | 3b.5 action |
| --- | --- | --- | --- |
| fillOpacity, strokeOpacity, strokeWidth, strokePattern | **No** | **A** paint only | Keep |
| fill, fillTransparent, stroke, text | **Yes** (all segments) | **Unclear** — conservative | **Do not remove** in 3b.5 |
| `resetBlockStyle` / `patch === null` | **Always** `refreshAll` | Historical | **Do not change** |

**Analysis:** `refreshAll` recomputes **wire segment** geometry (`geometry.ts`), not block bounds. Opacity/width already skip it. Colour/text patches still trigger full segment refresh — may be historical over-invalidation or defensive for label/wire layout. **No speculative removal** in 3b.5; optional follow-up slice with instrumentation (gate + `recordRefreshAll` counts) if desired.

**3b.6 prep:** batch appearance must **not** call `refreshAll` per id in a loop if a single refresh suffices — `setBlockStyle` already calls at most once per patch; multi-block loop = N refreshes today. **Defer** batch refresh optimisation to 3b.6 (document only).

### 2.4 Shared infrastructure (already proven)

| Module | Role for blocks |
| --- | --- |
| `appearanceScalar.ts` | Mixed/uniform fields |
| `AppearanceColorField.vue` | Stroke/fill/text colours + mixed |
| `AppearanceOpacityControl.vue` | Fill/border opacity + live map |
| `AppearanceWidthControl.vue` | Border width |
| `AppearanceStrokePatternSelect.vue` | Border pattern |
| `AppearanceFillSection.vue` | Fill colour, no-fill, opacity, presets |
| `useAppearanceNumericGesture.ts` | Width/opacity pointer lifecycle |
| `createAppearanceContinuousGesture` | One history step per operation |
| `appearanceDiscrete` | Colour/pattern/checkbox commits |

---

## 3. SOLL architecture (Variant B)

```
diagram-lab/src/core/appearance/blockAppearance.ts          [NEW]
  - effective* helpers (picker/display defaults)
  - buildBlockAppearanceView(blocks[])  — uniform/mixed (N=1 in 3b.5)
  - applyBlockFillColour/Transparent/Opacity/Stroke*/Text/Pattern(doc, blockIds, …)
  - reset via resetBlockStyle per id

diagram-lab/src/view/appearance/adapters/blockSelectionAppearance.ts  [NEW thin]

diagram-lab/src/view/appearance/BlockAppearancePanel.vue   [NEW]
  - props: blocks[], host, gestures, live preview targets, apply* closures, onReset
  - reuses AppearanceFillSection (border section = line controls labelled Border)
  - AppearanceColorField for text colour (block-only)

DiagramStage.vue
  - appearanceBlockSelection computed (size===1, blocks only, no path/stroke selection)
  - blockAppearanceGestures { fillColour, fillOpacity, strokeColour, strokeOpacity, strokeWidth }
  - blockAppearanceApply([id]) → apply* closures
  - blockFillLivePreviewTargets / blockStrokeLivePreviewTargets
  - effective block paint overlay for live opacity (mirror path stroke/fill)
  - Replace inline block style template with <BlockAppearancePanel v-if="appearanceBlockSelection" …>
  - DELETE transactBlockAppearance + commitBlock* appearance cluster
```

**Selection gating (unchanged domain):** appearance panel only when **exactly one block** selected and **no** graphic-path or stroke selection — same mutual exclusion as today (`oneBlock` requires empty path/stroke selection implicitly via inspector branches).

---

## 4. Property coverage matrix

| Property | Core field | Shared control | Discrete vs gesture | Reset (`resetBlockStyle`) |
| --- | --- | --- | --- | --- |
| Fill colour | `fill` | `AppearanceFillSection` / colour field | Discrete (+ presets) | Clears P3 style |
| Transparent / no fill | `fillTransparent` | Fill section checkbox | Discrete | — |
| Fill opacity | `fillOpacity` | `AppearanceOpacityControl` | Continuous + live map | — |
| Border colour | `stroke` | `AppearanceColorField` | Discrete | — |
| Border opacity | `strokeOpacity` | `AppearanceOpacityControl` | Continuous + live map | — |
| Border width | `strokeWidth` | `AppearanceWidthControl` | Continuous gesture | — |
| Border pattern | `strokePattern` | `AppearanceStrokePatternSelect` | Discrete | — |
| Text colour | `text` | `AppearanceColorField` | Discrete | — |
| Reset appearance | — | Button (single block only) | `appearanceDiscrete` / transact | Full P3 clear |

**Semantics preserved:**

- No-op detection (epsilon for opacity/width; case-insensitive hex).
- Fill colour commit sets `fillTransparent: false` (today).
- Opacity **0** valid; pruned from model when ≥ 1.
- Width invalid/≤0 rejected.
- Reset disabled when `!block.style` (unchanged).

---

## 5. Preview, commit, cancellation (D6, D10, D12)

| Requirement | Mechanism |
| --- | --- |
| Live fill/stroke opacity | Extend `AppearanceLiveOpacityTarget` + `liveOpacityKey`; overlay in Stage when resolving `appearance` passed to `BlockNode` (or shallow-merge in flow-node computed) |
| Width / colour | `host.preview` → `setBlockStyle` on draft; `syncAppearancePreviewToStage` |
| One history entry | `commitGesture` / `appearanceDiscrete` |
| Esc | `createAppearanceContinuousGesture.onKeydownEscape` |
| Selection / sheet / unmount | Extend selection `watch` to block ids; panel `onBeforeUnmount` cancels gestures; `clearAppearanceLiveOpacityPreviews` |
| No history while gesturing | Existing `TransactionManager` rules |
| Export parity | Export reads persisted `block.style` + same `closedBodyPaintFromStyle` — no live map in SVG |

**No second preview engine.**

---

## 6. HDL and connectivity protection

Appearance migration touches **only** `block.style` via existing `setBlockStyle`. Must not mutate:

- `id`, `name`, symbol/component refs, `x/y/width/height`, ports, wires, nets, hierarchy, P1 visibility, P2 display text fields.

**Regression:** gate 27 includes wired functional fixture — port positions and wire endpoints byte-stable after appearance edits.

**Locked blocks:** appearance batch allowed when selected (policy aligned with 3b.1–3b.4); geometric lock unchanged.

---

## 7. Legacy ablation table (Variant B)

| Legacy | Replacement | Removal slice | Risk |
| --- | --- | --- | --- |
| `transactBlockAppearance` | `appearanceGestureHost.transact` | **3b.5** | Low |
| `commitBlockFill` … `commitBlockStrokePattern` (9 functions) | Panel + `appearanceDiscrete` / gestures | **3b.5** | Medium — behaviour parity |
| `commitBlockFill` helpers / picker functions | `blockAppearance.ts` | **3b.5** | Low |
| Inline block style template (~90 LOC) | `BlockAppearancePanel.vue` | **3b.5** | Low |
| Native `<input type="number">` opacity/width | Shared controls | **3b.5** | Medium — **gains** live preview + Esc |
| Separate undo mental model for blocks | Unified gesture host | **3b.5** | Low (UX improvement) |
| `setBlockStyle` / `refreshAll` rules | — | **Keep** | — |
| Block typography / visibility commits | Stage block template | **Keep** | — |

**No temporary dual UI** beyond a short-lived branch; single cutover in 3b.5.

---

## 8. Boundary: UA1c.3b.6 and UA1e.1

| Topic | 3b.5 | 3b.6 | UA1e.1 |
| --- | --- | --- | --- |
| Selection count | 1 block | N blocks, homogeneous | Mixed kinds |
| `buildBlockAppearanceView` | Used with `blocks.length === 1` | Mixed state UI | Out of scope |
| `appearanceBlockSelection` computed | `size === 1` | `size >= 1` | Different domain |
| Reset | Single only | Policy TBD (likely single-only like paths) | — |

No new selection domain; no mixed-type inspector; no move/resize/clipboard changes.

---

## 9. Architecture variants

| Criterion | **A — Minimal** | **B — Full shared stack** (recommended) | **C — Property engine** |
| --- | --- | --- | --- |
| Description | Extract panel; keep native commits partially | Shared controls + gestures + remove legacy handlers | Descriptor-driven inspector |
| New product LOC | ~120–180 | ~90–160 net (after deletes) | 800+ |
| Removed legacy LOC | ~80–120 | **~250–320** Stage | Unknown |
| Net product LOC | **+40–80** | **−50 to +30** (consolidation win possible) | High |
| Stage delta | Small + | **−150 to −220** gross removal, +40–60 wiring | Refactor churn |
| Live opacity / Esc | Partial | Full parity with paths | N/A |
| 3b.6 readiness | Weak | **Strong** | Overkill |
| Risk | Leaves dead transact paths | Medium (one-time block touch) | **High** |
| Test LOC | ~200 | **~280–360** gate 27 | High |

**Recommendation:** **Variant B** — matches parent [UA1c.3b preflight §7](diagram-lab-ua1c.3b-architecture-preflight.md); block slice deferred until path/stroke multi proved (3b.1–3b.4 **ACCEPTED**).

**Variant C:** rejected without separate freigabe.

---

## 10. Quantitative preflight estimate (vs 3b.4 product HEAD)

| Class | Estimate |
| --- | ---: |
| Legacy Stage appearance (handlers + template + presets) | **~260–310** LOC |
| New `blockAppearance.ts` | **70–95** |
| New adapter | **8–12** |
| New `BlockAppearancePanel.vue` | **110–150** |
| Stage wiring + live block opacity overlay | **+35–55** net |
| **Net product LOC** | **−60 to +25** (architecture-first target: **net reduction or flat**) |
| `DiagramStage.vue` | **10 320 → ~10 100–10 280** (physical) |
| Gate 27 + selfcheck | **~300–380** |
| New state variables | **0** (reuse `appearanceLiveOpacityByKey`) |
| Parallel structures removed | **1** full inspector stack (block appearance) |

**Konsolidierungsgewinn** matters more than LOC: one gesture host, one control set, one preview lifecycle for three object kinds.

---

## 11. Gate 27 concept (implement after preflight freigabe)

**Script:** `diagram-lab/scripts/d5d0-ua1c3b5-block-appearance-migration.ts`

**Coverage:**

- All P3 properties (fill, transparent, opacities, border width/pattern, text colour).
- Defaults and reset.
- Live preview on fill/border opacity and border width.
- Undo/redo per-field baselines.
- Open preview + **Esc** (opacity + width).
- Selection change during gesture.
- Locked block appearance.
- No-op (no history increment).
- Save/reload JSON.
- Clipboard duplicate preserves `style`.
- SVG export vs stage (`closedBodyPaintFromStyle`).
- Functional block + wire/port snapshot unchanged after style edits.
- Control block on same sheet untouched.
- Smoke: path + stroke appearance gates still pass (run full **1–27**).

---

## 12. Manual acceptance matrix M3b5 (proposed)

| ID | User action | Expected result |
| --- | --- | --- |
| **M3b5-1** | Single functional block — change fill, border, text colours | Colours persist; symbol/body paint updates; wires/ports unchanged |
| **M3b5-2** | Transparent fill toggle | Grid/body transparent; fill colour input disabled when transparent |
| **M3b5-3** | Fill opacity slider — live drag then commit; **Undo** | Preview during drag; one history step; undo restores prior opacity |
| **M3b5-4** | Border width drag with live preview; **Esc** before commit | Gesture cancels without history; width restored |
| **M3b5-5** | Border pattern dashed → dotted | Pattern visible on plain block and symbol rects; export matches |
| **M3b5-6** | **Reset appearance** with custom `style` | P3 fields cleared; functional fields unchanged |
| **M3b5-7** | Locked block — edit border opacity | Appearance applies; move still blocked |
| **M3b5-8** | Save/reload; duplicate; SVG export | Style fields preserved; export parity |

**Status:** PENDING until 3b.5 implementation accepted.

---

## 13. Open decisions (before implementation)

| # | Question | Proposal |
| --- | --- | --- |
| OD-1 | Fill presets: 4 vs 5 swatches | Use **`AppearanceFillSection`** presets (5) **or** pass block-specific preset list prop — document choice in implementation notes; avoid changing functional default fill |
| OD-2 | Live opacity injection point | Prefer Stage **computed wrapper** on flow node `appearance` using live map (mirror strokes) |
| OD-3 | `refreshAll` on colour commits | Keep; optional optimisation slice |
| OD-4 | Transaction label strings | Keep user-visible messages (“Border colour updated.”) via adapter |

---

## 14. Freigabe

| Item | Recommendation |
| --- | --- |
| Architecture variant | **B** |
| Implement multi-block | **No** — UA1c.3b.6 |
| Gate 27 | After doc checkpoint + freigabe |
| Roadmap | Unchanged: **3b.5 → 3b.6 → appearance stability → UA1e.1 → …** |

**Checkpoint message (after review):** `docs(diagram-lab): UA1c.3b.5 block appearance migration preflight`