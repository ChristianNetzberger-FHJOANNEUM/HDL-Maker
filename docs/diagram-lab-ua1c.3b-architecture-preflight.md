# Diagram-Lab — UA1c.3b Multi-Appearance Architecture Preflight

**Status:** **Architecture freigabe Variante B** confirmed (2026-12-06). **Slice 3b.1** implementierungsfreigabe active; product **PENDING** acceptance. **No push** unless separately approved.

**Baseline:** Branch `main`, product HEAD **`b85815f`** (`feat(diagram-lab): UA1c.3a generalized path markers with shared appearance resolution`). **UA1c.3a ACCEPTED** — M3a **12/12**, Fix2 **7/7**, regression **21/21** ([ua1c.3a-acceptance.md](diagram-lab-ua1c.3a-acceptance.md)).

**Parents:** [diagram-lab-ua1c.3-architecture-preflight.md](diagram-lab-ua1c.3-architecture-preflight.md) (D9–D12, slice 3b scope), [diagram-lab-ua1c-architecture-preflight.md](diagram-lab-ua1c-architecture-preflight.md) (D1, D8, paint layer), [diagram-lab-path-marker-architecture.md](diagram-lab-path-marker-architecture.md) (marker core, D2/D7, §30 trim future), [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md) (batch `setAppearance` / array copy — vision only).

**Stakeholder principle (target):** Inspector controls should not need to know whether they edit **1** or **N** objects; differences between single- and multi-selection belong in a **Selection Appearance Adapter**, not in every control.

**Overarching rule (Dec 2026):** [Architecture First – Pre-Production Freedom](diagram-lab-strategic-vision.md) — no obligation to keep parallel internal inspector stacks solely because they predate UA1c. **Functional** acceptance and regression remain binding; **internal** forks may be unified when long-term complexity drops. See §15 (legacy reclassification) and §17 (future compatibility freeze).

---

## 0. Preflight questions (Architecture First)

Beyond “smallest diff”, this preflight answers:

1. Which mechanisms are **long-term sound** (gesture host, `set*Style` core, shared controls)?
2. Which are **historical forks** (block inline inspector vs `view/appearance/*`)?
3. What parallel code can **exit** in UA1c.3b without a schema revolution?
4. What model changes are **not** justified yet (unified `AppearanceRecord` type — Variant C)?

---

## 1. Purpose and scope

UA1c.3b delivers **homogeneous multi-selection appearance** within one object category:

| Category | Homogeneous selection | In scope for 3b |
| --- | --- | --- |
| **GraphicPath** | 2…N paths, blocks not selected | **Yes** — line, fill (capability-gated), markers (open subset), reset |
| **Stroke** (freehand) | 2…N strokes | **Yes** — colour, size, opacity, reset |
| **Block** | 2…N blocks (no paths/strokes selected) | **Yes (re-evaluated)** — consolidate onto shared controls + adapter; see §7 |

**Explicitly out of scope:**

- Mixed **block + path + stroke** selection (UA1e universal selection).
- Property engine, Command API implementation, array copy pilot, wire-marker migration, bus width, UA1c.4 presets, UA1d text, DiagramStage mega-refactor.
- Line trimming (§30 path-marker architecture) — presentation future work, not a 3b defect.

**Binding decision [D9](diagram-lab-ua1c.3-architecture-preflight.md):** Mixed scalars are **display-only** until the user commits; edits apply **absolute** common values, never implicit relative scaling. Undo / Esc restore **per-object** baselines.

---

## 2. Repository inventory (HEAD `b85815f`)

### 2.1 Selection domains and inspector gating

| Domain | Selection state | Inspector today |
| --- | --- | --- |
| Blocks | `selected` (`Set<blockId>`) | Block chrome + legacy sliders |
| Graphic paths | `selectedGraphicPathIds` | Count/lock summary for **N ≥ 1**; **appearance panel only if N === 1** |
| Strokes | `selectedStrokeIds` | Same pattern as paths |

```2088:2098:diagram-lab/src/view/DiagramStage.vue
const appearanceGraphicPath = computed(() => {
  if (selected.value.size > 0 || selectedGraphicPathIds.value.size !== 1) return null
  const id = [...selectedGraphicPathIds.value][0]!
  return doc.value.graphicPaths.find((item) => item.id === id) ?? null
})

const appearanceStroke = computed(() => {
  if (selected.value.size > 0 || hasGraphicPathSelection.value || selectedStrokeIds.value.size !== 1) return null
  ...
})
```

**Existing mixed UI precedent:** `graphicPathLockMixed` / `strokeLockMixed` use `indeterminate` checkbox semantics for lock state across N objects — reusable pattern for appearance scalars.

### 2.2 Appearance UI modules (post–UA1c.3.0 / 3a)

| Module | ~LOC | Role |
| --- | ---: | --- |
| `appearanceGesture.ts` | 86 | `AppearanceGestureHost`, continuous gesture, `appearanceDiscrete` |
| `useAppearanceNumericGesture.ts` | 160 | Shared pointer/Esc/discrete finish (**UA1c.3.0**) |
| `AppearanceOpacityControl.vue` | ~195 | Live opacity map hook; single `livePreview` target |
| `AppearanceWidthControl.vue` | ~191 | Numeric gesture; no live map |
| `AppearanceColorField.vue` | ~96 | Colour; gesture commit on pointer up |
| `AppearanceFillSection.vue` | ~89 | Closed-path fill |
| `AppearanceStrokePatternSelect.vue` | ~29 | Discrete pattern |
| `GraphicPathAppearancePanel.vue` | ~130 | Single `path` prop; wires apply closures |
| `AppearancePathMarkersSection.vue` | ~222 | Single path; discrete shape/size/mode; size gestures |
| `StrokeAppearancePanel.vue` | ~69 | Single stroke |

Panels take **per-id `apply*` closures** from `graphicPathAppearanceApply(pathId)` — batching is a **Stage closure change**, not a core API change.

### 2.3 DiagramStage appearance bridge

| Mechanism | Role |
| --- | --- |
| `appearanceGestureHost` | `preview` / `commitGesture` / `transact` / live opacity map |
| `pathAppearanceGestures` | **Seven** separate `createAppearanceContinuousGesture` channels (incl. marker sizes) |
| `appearanceLiveOpacityByKey` | Map `kind:id` → opacity (**one key per control invocation**) |
| `graphicPathAppearanceApply(pathId)` | Closes over one id → `setGraphicPathStyle` |
| Selection `watch` | Cancels non-physical gesture + `clearAppearanceLiveOpacityPreviews` on id-set change |

**Stage growth context:** UA1c.3a added **+34** net lines to `DiagramStage.vue` vs docs `7fec7a9`; marker rendering uses `pathMarkers/*` + existing paint computeds.

### 2.4 Core edit and paint (multi-ready)

| API | Batch pattern |
| --- | --- |
| `setGraphicPathStyle(doc, id, patch)` | Loop selected ids inside **one** `transact` / gesture `preview` |
| `resetGraphicPathStyle(doc, id)` | Loop on reset |
| `setStrokeAppearance` / `resetStrokeAppearance` | Same |
| `mergeGraphicPathStyle` | Per-path; preserves closed-path fill semantics (D5) |

No `setGraphicPathStyleMany` helper exists; a one-line loop in the adapter is sufficient.

### 2.5 Marker presentation core (UA1c.3a)

| Piece | Multi impact |
| --- | --- |
| `buildGraphicPathMarkerPlan(path, linePaint, idPrefix)` | **Per path** — no change required |
| `paintMarkerCatalogContent` / `defKey(…)` | Dedup across sheet; N paths with same paint → shared defs |
| Stage marker defs loop | Already iterates paths; preview mutates only touched ids |

**Conclusion:** Multi-appearance does **not** require marker **rendering** architecture changes. Batch edits only need correct **style patches** per id and existing D2 paint inputs per path during preview.

### 2.6 Block appearance — parallel stack (not “immutable legacy”)

**Location:** `DiagramStage.vue` ~6911–7043 (`commitBlock*`), ~10362–10450 (template “Block style”), `transactBlockAppearance` → `executeSheetTransaction` (same transact spine as `appearanceGestureHost.transact`, **different** lifecycle).

| Aspect | Blocks today | GraphicPath / Stroke (UA1c.2+) |
| --- | --- | --- |
| UI | Inline colour inputs, number `%` on **`@change`** | `view/appearance/*` + gestures |
| Preview / live opacity | **None** | `appearanceGestureHost.preview` + live map |
| Single-select gate | `oneBlock` (`selected.size === 1`) | `appearanceGraphicPath` / `appearanceStroke` (`size === 1`) |
| Multi-select appearance | **None** | None yet (3b target) |
| Core API | `setBlockStyle` / `resetBlockStyle` ([`edit.ts`](diagram-lab/src/core/edit.ts)) | `setGraphicPathStyle` / `setStrokeAppearance` |
| Geometry side-effect | `stylePatchNeedsGeometryRefresh` → `refreshAll(doc)` on some patches | Path geometry unchanged on appearance |

**Schema:** `BlockStyle` (fill/stroke/opacity/pattern/**text**) is **similar but not identical** to `GraphicPathStyle` (markers, path-specific fill rules). **No** requirement to merge types for consolidation — **adapters** map fields to the right `set*` API.

**Prior “defer blocks” rationale (superseded):** That leaned on **risk avoidance** and **schedule**, not on external compatibility or irreducible semantic difference. Under Architecture First, the open question is **whether unification reduces long-term complexity** — repository evidence says **yes**, with bounded extra work (§7).

**Block-specific risks (real, manageable):**

- `refreshAll` after batch block style must run **at most once** per transact when any patch needs geometry refresh.
- **Text colour** (`style.text`) has no path analogue — stays a **block-only** capability on the block object adapter.
- P1/P2 block fields (display text, port visibility) stay **outside** appearance adapter — not part of 3b.

### 2.7 History / transaction (unchanged)

Sheet-local gesture baseline captures the **active sheet snapshot**. `preview` restores baseline then applies patches — **correct for per-object undo** when `apply` loops only selected ids.

`appearanceDiscrete` + numeric `finishGesture` already produce **one** `transact` after cancelling the open gesture — extend `apply` to loop N ids.

---

## 3. Target data flow (adapter pattern)

```mermaid
flowchart TB
  subgraph sel [Homogeneous selection]
    B[selected blocks]
    P[selectedGraphicPathIds]
    S[selectedStrokeIds]
  end
  subgraph obj [Object Appearance Adapter]
    BO[Block → setBlockStyle]
    PO[Path → setGraphicPathStyle]
    SO[Stroke → setStrokeAppearance]
  end
  subgraph selAd [Selection Appearance Adapter]
    CAP[Capabilities · mixed state]
    BATCH[batchApply]
  end
  subgraph ui [Shared appearance controls]
    CTRL[Color · Width · Opacity · Fill · Pattern · Markers]
  end
  subgraph host [appearanceGestureHost]
    PV[preview · transact · live opacity]
  end
  B --> BO
  P --> PO
  S --> SO
  BO --> selAd
  PO --> selAd
  SO --> selAd
  selAd --> ui
  ui --> host
```

**Single selection:** Adapter degenerates (mixed flags false; effective value = that object’s field). Panels receive the same props shape as today.

**Multi selection:** Adapter aggregates; controls show **Mixed** / indeterminate selects; user input calls `batchApply` with **absolute** final value.

---

## 4. Functional scope — GraphicPath

### 4.1 Properties

| Property | Homogeneous all-open | Homogeneous all-closed | Mixed open + closed |
| --- | --- | --- | --- |
| Line colour / width / opacity / pattern | ✓ | ✓ | ✓ line only |
| Fill / no-fill / fill colour / opacity | — | ✓ | **Hidden** — intersection: not all closed |
| Start / end marker shape / size / mode | ✓ | — | **Hidden** — intersection: not all open |
| Reset appearance | ✓ | ✓ | ✓ per-path reset in loop |

### 4.2 Locked paths (D1)

Include **locked** paths in selection (Alt+click, mixed lock checkbox already exists). Appearance batch `apply` **does not** check lock — geometry move remains blocked elsewhere. Matches UA1c.3a M3a-12 acceptance.

### 4.3 Stroke scope

Mirror path line attributes: colour → `color`, width → `size`, opacity, reset. One object adapter per category.

### 4.4 Block scope

| Property | Single / multi block | Notes |
| --- | --- | --- |
| Fill / transparent / fill opacity | ✓ | Same controls as path fill section (labels: “Fill” / “Border”) |
| Border colour / width / opacity / pattern | ✓ | Maps to `stroke*` fields on `BlockStyle` |
| Text colour | ✓ single + multi | **Block-only** field; mixed semantics per D9 |
| Markers | — | Not applicable |
| Reset appearance | ✓ | `resetBlockStyle` per id in loop |
| Live opacity on drag | ✓ (after migration) | May need `AppearanceLiveOpacityTarget` kind `block-fill` / `block-stroke` **or** preview-only via gesture without map — decide in implementation |

Typography (font size, label layout) remains **out of scope** for 3b.

---

## 5. Mixed-state semantics (D9)

### 5.1 Rules

| Rule | Behaviour |
| --- | --- |
| Open inspector | **No** model mutation |
| Display | Per-field: if all values equal → show value; else **Mixed** (opacity/width) or blank/indeterminate option (selects) |
| User sets absolute value | All **eligible** targets receive that value |
| No-op | `appearanceDiscrete` `unchanged` / numeric epsilon — **no** history entry |
| Undo one step | Restores **each** object’s pre-edit value |
| Esc / cancel gesture | Sheet baseline restore (already per-object) |

### 5.2 Per-control mixed representation

| Control type | Mixed display | Commit |
| --- | --- | --- |
| Opacity / width sliders | Label or placeholder **Mixed**; baseline for gesture = per-object in sheet snapshot, not slider position | Absolute percent/px on all targets |
| Colour | Swatch + “Mixed” text or dashed preview | Absolute hex |
| Stroke pattern `<select>` | Empty or “Mixed” option | Absolute pattern |
| Fill no-fill checkbox | Indeterminate | Absolute boolean on closed subset |
| Marker shape `<select>` | Mixed option | Shape only — **preserve** each target’s size/mode when changing shape (mirror single-object `onStartShape` partial patch) |
| Marker size | Mixed; gesture applies absolute size to **all open** targets that have a marker at that end | **Must not** auto-align shape or sizeMode |
| Marker size mode | Mixed option | Mode only — preserve size unless user also changes size |

### 5.3 Anti-patterns (forbidden)

- Relative “scale all opacities by 1.2×”.
- Changing marker **size** and implicitly normalizing **shape** across selection.
- Applying fill to open paths.
- Applying markers to closed polygons.
- Touching unselected objects during preview.

---

## 6. Transactional requirements (D10, D12)

| Requirement | Mechanism |
| --- | --- |
| One history entry per user operation | Single `transact` or one gesture `commit` with loop inside `apply` |
| Live preview all targets | `preview(draft => { for id of ids setGraphicPathStyle(...) })` |
| Live opacity N paths | Extend control API: `livePreviewTargets: AppearanceLiveOpacityTarget[]` or adapter callback `setLiveOpacityForAll(value)` |
| Selection change | Existing watch cancels gesture + clears map (**D10**) |
| Sheet / unmount | Panel `onBeforeUnmount` Esc per gesture channel (extend to multi panel) |
| Locked geometry | Unchanged — appearance adapter only |

**No** new `TransactionManager` or `EditSession` features.

---

## 7. Architecture variants (paths, strokes, blocks)

Comparison matrix — **product + test effort**, not “defer because old code exists”.

| Criterion | **A — Paths/strokes only** | **B — Adapter + block consolidation** (**recommended**) | **C — Schema / property-engine unification** |
| --- | --- | --- | --- |
| Scope | Multi path/stroke; block UI unchanged | Multi for **all three** categories; `BlockAppearancePanel` + drop `commitBlock*` cluster | Merge `BlockStyle` / `GraphicPathStyle` or descriptor engine |
| Product LOC | ~350–520 | ~550–800 (incl. ~180–280 block migration) | **~800–1200+** + migration uncertainty |
| Test LOC | ~200–350 | ~300–450 | High |
| Stage LOC delta | +80–120 | +100–150 (net **down** after removing ~130 block template handlers) | Similar + refactor churn |
| Duplication removed | Low | **~130–180** Stage handlers + duplicate transact entry | Theoretical max |
| Short-term regression risk | Medium | Medium (block chrome touched once) | **High** |
| Long-term maintainability | Leaves **three** inspector stacks | **One** control set + three **thin** object adapters | Best only if parametric engine **freigabe** |
| UA1e / Command API | Block batch still special-cased | `setAppearance` facade maps cleanly per kind | Overbuilt for 3b |
| UA1c.4 presets | OK | **Strong** — presets target shared fields | OK |
| Parametric / animation | Neutral | Shared field names ease bindings later | Hypothesis only — **no** 3b trigger |
| Educational authoring | Neutral | Consistent instructor UX across objects | N/A |

### Variant A — Paths and strokes only

Implement §3–§6 for paths/strokes; leave block inline inspector. **Minimizes** immediate touch surface; **maximizes** parallel stacks indefinitely.

### Variant B — Object adapters + selection adapter + block migration (**recommended**)

1. **Object adapters** (`blockAppearanceAdapter`, `graphicPathAppearanceAdapter`, `strokeAppearanceAdapter`) — map unified control events → correct `set*` patches + capabilities.
2. **Selection adapter** — aggregate N objects of **one** kind; mixed state; batch apply.
3. **`BlockAppearancePanel.vue`** — extract block style UI; wire `appearanceGestureHost` + shared controls (improves block UX: live opacity, one undo per completed gesture).
4. **Remove** `transactBlockAppearance` as separate concept — block panel uses same host as paths (host already calls `executeSheetTransaction`).
5. **Multi-block** in same slice family as multi-path (after 3b.1 proves adapter).

**Not** Variant C: keep distinct `BlockStyle` / `GraphicPathStyle` / stroke fields in `document.ts` unless a **later** parametric freigabe requires consolidation.

### Variant C — Data-model / property infrastructure

Unify persisted shapes or build descriptor-driven inspector. **Document only** as long-term option ([parametric vision](diagram-lab-parametric-graphics-and-presentation-vision.md)). **Reject** for UA1c.3b — no concrete 3b use case beyond what adapters solve.

### Consolidation note (UA1c.3.0)

`useAppearanceNumericGesture` already shipped. Remaining work: **adapters**, **mixed UI**, **block wiring**.

### Eliminable parallel structures (Variant B)

| Parallel today | After B |
| --- | --- |
| `commitBlockFillOpacity` … `commitBlockStrokePattern` (~130 LOC) | `AppearanceOpacityControl` / shared selects |
| `transactBlockAppearance` vs `appearanceGestureHost.transact` | Single host |
| Block `@change` number inputs vs path sliders | Unified numeric gesture |
| Three mental models for “appearance undo” | One gesture + discrete pattern |

---

## 8. Marker-specific findings

| Topic | Finding |
| --- | --- |
| Core reuse | **Yes** — presentation/export unchanged |
| Mixed shape + size | Normalize per id on commit; do not use one path’s `normalizePathMarkerInstance` as template for all |
| Partial `none` in selection | Mixed end state; user picking a shape applies to open ids that participate in marker editing |
| Size drag live preview | Call `setLiveOpacityPreview` only for opacity; marker size uses gesture `preview` loop — **N** `setGraphicPathStyle` updates |
| D2 / D7 | Each path’s `effectiveGraphicPathLinePaint` already drives def paint — heterogeneous colours in one selection remain correct |

---

## 9. Performance (qualitative)

| Scenario | Expected cost | Mitigation |
| --- | --- | --- |
| 2 paths, opacity drag | 2× style patch + 2 live map keys per frame | Already O(N); fine |
| 10 paths | 10 patches in preview | Same as collective path drag patterns |
| 50 paths | 50 patches; marker def regen | `defKey` dedup limits DOM defs; watch Vue recomputed fan-out |
| History | 1 entry | Independent of N |

No dedicated optimisation pass in 3b; avoid full-sheet `refreshAll` on appearance preview.

---

## 10. Recommended implementation slices

| Slice | Deliverable | Regression focus |
| --- | --- | --- |
| **3b.0** | Adapter types + batch apply wiring in Stage (hidden behind flag or paths only) | Unit-style pure tests on aggregator |
| **3b.1** | Multi **line** appearance (colour, width, opacity, pattern) open+closed mix | Gate: 3 paths mixed opacity → undo restores 3 values |
| **3b.2** | Multi **fill** with capability gating | Closed-only apply; open paths unchanged |
| **3b.3** | Multi **markers** (per-field mixed) | Shape change does not clobber size/mode — [3b.3 preflight](diagram-lab-ua1c.3b.3-architecture-preflight.md) |
| **3b.4** | Multi **stroke** | Parallel to 3b.1 |
| **3b.5** | **Block** — migrate single-block to `BlockAppearancePanel` + shared host | Parity with path live opacity; gate on block export/stage if needed |
| **3b.6** | Multi **block** appearance | Mixed border/fill/text; `refreshAll` once per transact |

Manual acceptance **M3b** matrix (draft):

| ID | Scenario |
| --- | --- |
| M3b-1 | 3 open paths, mixed width → absolute width → undo |
| M3b-2 | Mixed opacity, live preview all, Esc restores individuals |
| M3b-3 | Open + closed mix; fill UI; fill only affects closed |
| M3b-4 | Open + closed; markers hidden when all closed |
| M3b-5 | Mixed marker shapes; set end shape absolute; sizes unchanged |
| M3b-6 | Locked path in selection; appearance OK; move blocked |
| M3b-7 | 3 strokes mixed brush size |
| M3b-8 | Selection change during opacity drag (D10) |
| M3b-9 | No-op slider release → no history |
| M3b-10 | 3 blocks mixed fill opacity → undo restores individuals |
| M3b-11 | Block border width gesture matches path width UX |

Automated: extend suite with `d5d0-ua1c3b-multi-appearance-regression.ts` (new gate **22** after freigabe). **Gates 1–21** must remain **PASS**.

---

## 11. Quantitative estimate (UA1c.3b only)

**Variant B (recommended):**

| Area | New / changed LOC (estimate) |
| --- | ---: |
| Selection + object adapters | 200–280 |
| Path/stroke panel + marker refactors | 120–180 |
| `BlockAppearancePanel` + block migration | 120–180 |
| `DiagramStage.vue` | +100–150 net (add adapter wiring, **remove** ~130 block handlers) |
| Regression + selfcheck | 300–450 |
| **Product net (excl. tests)** | **~550–800** |
| **Tests** | **~300–450** |

**Variant A only:** ~350–520 product, ~200–350 tests (blocks untouched).

For comparison, UA1c.3a productive net (**corrected classification**): **709** product LOC (370 core + 209 UI + 130 touched files), **530** test LOC (440 gates + 90 export selfcheck), **34** Stage lines — see [ua1c.3a-acceptance.md](diagram-lab-ua1c.3a-acceptance.md) §5 (stakeholder reclassification).

---

## 12. Architecture decisions (3b-D1…D8)

| ID | Decision | Resolution (preflight recommendation) |
| --- | --- | --- |
| **3b-D1** | Module layout | `view/appearance/adapters/` — `selectionAppearance.ts` + `blockObjectAppearance.ts` / `graphicPathObjectAppearance.ts` / `strokeObjectAppearance.ts` |
| **3b-D2** | Panel structure | One panel per **object kind**; each fed by selection adapter view-model (single == multi with N=1) |
| **3b-D3** | Mixed slider UX | “Mixed” label + empty/indeterminate track until user input; first input sets **absolute** value (D9) |
| **3b-D4** | Open + closed path mix | **Intersection only:** line colour/width/opacity/pattern; **hide** fill and marker sections unless **all** selected paths have that capability (no subset edit) |
| **3b-D5** | Block appearance in 3b | **Include** — Variant B consolidation, not defer (Architecture First) |
| **3b-D6** | Block text colour | Block adapter field; mixed + batch absolute; not shared with path panels |
| **3b-D7** | `refreshAll` on block batch | After loop in one transact, call `refreshAll` **once** if any patch triggered `stylePatchNeedsGeometryRefresh` |
| **3b-D8** | Unified `BlockStyle` / `GraphicPathStyle` types | **No** in 3b — adapters only; revisit only with parametric schema freigabe |

**Additional (process):** **3b-D9** — Block live opacity: extend `AppearanceLiveOpacityTarget` with block kinds **or** rely on gesture preview without map (prefer extend map for parity with paths). **3b-D10** — Drop `transactBlockAppearance`; blocks use `appearanceGestureHost` exclusively.

---

## 13. Abgrenzung

| Item | Relation to 3b |
| --- | --- |
| UA1c.4 presets | Optional later — may seed multi-target apply |
| UA1d text appearance | Reuses numeric gesture + adapter pattern |
| UA1e universal selection | Cross-type adapter — **not** 3b; see [ua1e-universal-selection-architecture-review.md](diagram-lab-ua1e-universal-selection-architecture-review.md) |
| Command API / array copy | Benefits from batch transact pattern; vision docs only |
| Line trimming §30 | Independent presentation slice |
| Wire markers | Independent migration |

---

## 14. Legacy reclassification (blocks)

| Label | Old reading | Architecture First reading |
| --- | --- | --- |
| Block appearance “legacy” | Keep to avoid risk | **Parallel fork** — same transact spine, missing gestures/shared controls |
| `setBlockStyle` | Old API | **Canonical** core — keep; UI should converge on shared controls |
| Inline `commitBlock*` | Stable | **Replace** in 3b.5 — not protected by compatibility policy |
| HDL Designer import | — | **Unrelated** to block inspector structure |

---

## 15. Future compatibility freeze (no date)

When Diagram-Lab-native production documents and/or public extension APIs are freigabe’d, add explicit policy for: JSON **version** field, **migration** tools, stable **plugin** surface, backward compatibility tests. Until then, internal refactors that preserve **functional** regression contracts are **in scope**.

---

## 16. Checklist for future preflights

1. Long-term sound vs historical fork?  
2. Parallel structures eliminable?  
3. Model changes cheap **now** vs later?  
4. Short-term compromise cost in UA1e / Command API terms?  
5. Abstraction justified by **this** milestone’s use cases?  
6. Prefer best architecture within risk budget — not minimal diff.

(Anchored in [stability roadmap §1.1](diagram-lab-stability-and-safe-extensibility-roadmap.md).)

---

## 17. Preflight conclusion

Multi-appearance is **feasible without** a new history engine or marker rendering redesign.

Under **Architecture First**, the recommended delivery is **Variant B**: **Object Appearance Adapters** (block / path / stroke) + **Selection Appearance Adapter** (single/multi/mixed) + **shared controls** and **one** `appearanceGestureHost` lifecycle — including **block migration** (slices 3b.5–3b.6), not deferral.

Variant **A** remains valid only if schedule forces a **temporary** narrow scope; it knowingly leaves block/path/stroke inspector **forks** in place. Variant **C** is **out of scope** for 3b.

**UA1c.3.0** delivered numeric gesture sharing; **UA1c.3a** validated marker + transact persistence — 3b completes the **inspector uniformity** layer command/array-copy facades will call later.

**Next step after freigabe:** Slice **3b.1** (multi path line) + gate **22**; then fill/markers/stroke; then **3b.5** block single migration before multi-block.

---

*Repository analysis at HEAD `b85815f`, updated 2026-12-06 (Architecture First re-evaluation). Document **uncommitted** pending joint review. No product code changes in this assignment.*