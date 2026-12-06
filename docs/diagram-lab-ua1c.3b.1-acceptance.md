# Diagram-Lab — UA1c.3b.1 Multi-Path Line Appearance (+ Fix1)

**Status:** **ACCEPTED** — 2026-12-06. Manual **M3b1 10/10 PASS**; **Fix1 6/6 PASS**; automated regression **22/22 PASS**. Product checkpoint on `main` (see §8). **Not pushed.**

**Fix1:** [diagram-lab-ua1c.3b.1-fix1-locked-selection-ist.md](diagram-lab-ua1c.3b.1-fix1-locked-selection-ist.md). **UA1e review:** [diagram-lab-ua1e-universal-selection-architecture-review.md](diagram-lab-ua1e-universal-selection-architecture-review.md) (US-01…US-12).

**Architecture parent:** [diagram-lab-ua1c.3b-architecture-preflight.md](diagram-lab-ua1c.3b-architecture-preflight.md). **Docs parent:** `9e2c0a2`. **Product parent:** `b85815f` (UA1c.3a).

---

## Delivered scope

| Topic | Delivery |
| --- | --- |
| Multi-select graphic paths (N≥1) | Inspector `paths[]` + batch `pathIds[]` applies |
| Line colour / width / opacity / pattern | `graphicPathLineAppearance` + shared controls |
| Mixed scalar (D9) | “Mixed” hints; absolute commit; width `forceCommit` |
| Open + closed (D4) | Line intersection; hide fill/markers unless all capable |
| Live stroke opacity | `livePreviewTargets` for all selected paths |
| History | One transact per completed batch |
| Fix1 selection | Alt+Shift toggle locked; Alt+marquee; shared lock policy (paths/strokes/blocks marquee) |
| **Not in scope (not defects)** | Multi stroke appearance → **UA1c.3b.4**; cross-type selection → **UA1e** |

---

## Consolidated acceptance (final)

| Track | Result |
| --- | --- |
| **M3b1-1 … M3b1-10** | **10/10 PASS** (2026-12-06 final sign-off) |
| **Fix1 F1-1 … F1-6** | **6/6 PASS** |
| **Gates 1–22** | **22/22 PASS** (final run before product commit) |

No open acceptance issues within freigegeben scope.

### M3b1 matrix (final)

| ID | Scenario | Result |
| --- | --- | --- |
| M3b1-1 | Single-selection regression | **PASS** |
| M3b1-2 | Mixed state display / no implicit model change | **PASS** |
| M3b1-3 | Multi colour and pattern | **PASS** |
| M3b1-4 | Multi width | **PASS** |
| M3b1-5 | Multi opacity / live-preview | **PASS** |
| M3b1-6 | Undo/redo individual baselines | **PASS** |
| M3b1-7 | Esc and selection change / preview cleanup | **PASS** |
| M3b1-8 | Locked paths + control objects | **PASS** |
| M3b1-9 | Open/closed mix (capability intersection) | **PASS** |
| M3b1-10 | Persistenz and SVG export | **PASS** |

### Fix1 matrix (final)

| ID | Scenario | Result |
| --- | --- | --- |
| F1-1 | Additive click / Alt modifiers | **PASS** |
| F1-2 | Multiple locked in one selection | **PASS** |
| F1-3 | Marquee / Alt+marquee | **PASS** |
| F1-4 | Appearance + geometry lock | **PASS** |
| F1-5 | Open/closed mix (M3b1-9) | **PASS** |
| F1-6 | Blocks & strokes Alt selection | **PASS** |

---

## Historical baseline (pre–Fix1, preserved)

First user pass before Fix1 — **not** claimed as full re-test of all scenarios:

| Summary | Count |
| --- | ---: |
| PASS | 7 |
| FAIL | 2 (M3b1-8, M3b1-9 — selection) |
| OFFEN | 1 (M3b1-5) |

Fix1 root cause: Alt+click replaced multi-selection; marquee excluded locked; see Fix1 ist doc.

---

## Architecture outcomes (3b.1)

| Building block | Reuse |
| --- | --- |
| Selection / line appearance aggregation | 3b.2–3b.6, UA1e |
| Mixed-state scalars + batch transact | Command API, further properties |
| Live-preview map (multi targets) | Other numeric appearance fields |
| Lock eligibility helpers | Universal selection |
| Capability intersection (D4) | Cross-type inspector |
| Gate 22 pointer gestures | GUI regression pattern |

---

## D7 / `refreshAll`

Deferred to **UA1c.3b.5** — `setBlockStyle` triggers `refreshAll` only for fill/stroke/text patches, not opacity/width/pattern alone (see § in prior draft; unchanged).

---

## Automated regression — gates 1–22

**Verified:** 2026-12-06 immediately before product commit — fresh `npm run build` before gates **6–22**.

| # | Gate | Command | Result |
| --- | --- | --- | --- |
| 1 | TypeScript | `npm run check` | **PASS** |
| 2 | Selfcheck | `npm run selfcheck` | **PASS** |
| 3 | Build | `npm run build` | **PASS** |
| 4 | D5e structural | `npm run verify:d5e` | **PASS** |
| 5 | D5e visual | `npm run verify:d5e-visual` | **PASS** |
| 6–21 | (unchanged from UA1c.3a acceptance) | see [ua1c.3a-acceptance.md](diagram-lab-ua1c.3a-acceptance.md) | **PASS** |
| 22 | Multi path line + Fix1 pointer | `npx tsx scripts/d5d0-ua1c3b1-multi-path-line-appearance.ts` | **PASS** |

---

## §5 Quantitative closure (vs product parent `b85815f`)

Physical lines; `git diff b85815f --numstat` on modified; `Measure-Object -Line` on new files.

### New files

| File | LOC | Class |
| --- | ---: | --- |
| `core/appearance/graphicPathLineAppearance.ts` | 92 | Product |
| `view/appearance/adapters/graphicPathSelectionAppearance.ts` | 29 | Product |
| `export/ua1c3b1GraphicPathLineSelfcheck.ts` | 62 | Test |
| `scripts/d5d0-ua1c3b1-multi-path-line-appearance.ts` | 409 | Test |
| **Product subtotal (new)** | **121** | |
| **Test subtotal (new)** | **471** | |

### Modified product (net)

| File | + | − |
| --- | ---: | ---: |
| `DiagramStage.vue` | 112 | 51 |
| `GraphicPathAppearancePanel.vue` | 53 | 17 |
| `AppearanceOpacityControl.vue` | 24 | 10 |
| `interactionPolicy.ts` | 14 | 0 |
| `AppearanceWidthControl.vue` | 10 | 1 |
| `AppearanceColorField.vue` | 3 | 1 |
| `AppearanceStrokePatternSelect.vue` | 5 | 2 |
| `useAppearanceNumericGesture.ts` | 3 | 1 |
| `selfcheck.ts` | 8 | 0 |
| **Net modified** | **232** | **83** → **+149** |

### Totals

| Metric | Value |
| --- | ---: |
| **Product LOC delta** | **270** (121 + 149) |
| **Test LOC delta** | **471** |
| Test / product ratio | **1,74 : 1** |
| `DiagramStage.vue` @ `b85815f` | **10 229** lines |
| `DiagramStage.vue` @ 3b.1 | **10 289** lines (**+60** net) |
| Stage share of product delta | **60 / 270 ≈ 22,2 %** |

**Reused (not new):** `appearanceGestureHost`, `createAppearanceContinuousGesture`, shared `Appearance*Control.vue`, `setGraphicPathStyle`, `TransactionManager` / sheet transacts.

**Parallel structures (unchanged, UA1e retire):** `selectionDomain`, per-kind selection sets, triple marquee branches.

---

## §8 Product checkpoint

| Field | Value |
| --- | --- |
| Commit message | `feat(diagram-lab): UA1c.3b.1 multi-path line appearance and locked selection` |
| Git parent | `9e2c0a2` |
| Product LOC baseline | `b85815f` (UA1c.3a) |
| Commit | `994e49b` |

---

## Roadmap (context)

| Milestone | Status |
| --- | --- |
| UA1c.3b.1 | **ACCEPTED** |
| **UA1c.3b.2** multi-path fill | **Next** |
| UA1c.3b.3 markers · 3b.4 stroke · 3b.5–3b.6 block | Planned |
| UA1e universal selection | After 3b program per freigabe |

---

*End of UA1c.3b.1 acceptance.*