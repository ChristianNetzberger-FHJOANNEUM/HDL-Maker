# Diagram-Lab — UA1c.3a Generalized Path Markers

**Status:** **ACCEPTED** — 2026-12-06. Manual **M3a 12/12 PASS**; Fix2 **7/7 PASS**; automated regression **21/21 PASS**. Product checkpoint on `main` (see §8). **Not pushed.**

**Baseline:** Docs parent `7fec7a9`; product parent `c080e9c` (UA1c.3.0). **Architecture:** [diagram-lab-path-marker-architecture.md](diagram-lab-path-marker-architecture.md) (§30 trim future, §31 D2 Fix2).

---

## Delivered scope (summary)

| Topic | Delivery |
| --- | --- |
| Generalized marker catalog | `pathMarkers/catalog.ts` — shapes (arrow, circles, diamond, bar, …) with open/filled variants |
| Independent start/end | `markerStart` / `markerEnd` on `GraphicPathStyle`; inspector per end |
| Size modes | **Absolute** (scene units) and **stroke-relative** per end |
| D1 locked geometry | Marker appearance editable on locked paths; move/vertex edit blocked |
| D2 appearance inheritance | Line `stroke` + `stroke-opacity` on marker defs via `markerPaint.ts` (Fix2) |
| D7 export parity | `buildGraphicPathMarkerPlan` shared by stage + `sheetSvgExport` |
| Closed paths / wires | No marker UI or refs on closed polygons; wires remain `dl-arrow-*` only |
| Clipboard / persist | Copy, duplicate, shift-drag, save/reload preserve marker fields |

**Future (not acceptance defects):** line trimming / hollow marker interiors (§30), wire-marker migration, bus-width — documented only.

---

### UA1c.3a Fix1 — missing marker controls (2026-12-06)

| Finding | Detail |
| --- | --- |
| **Symptom** | Inspector showed line pattern through Reset only; no Path markers on dev **5174** after hard refresh. |
| **Root cause** | Marker UI lived only in the UA1c.3a product tree; committed `7fec7a9` `GraphicPathAppearancePanel` had no `AppearancePathMarkersSection`. Stale Vite dev server served old SFC bundle. |
| **Fix1** | Extended Gate **20** workflow (`d5d0-ua1c3a-path-marker-smoke.ts`): draw → select → configure; dev restart note. **No product code** for Fix1. |

---

### UA1c.3a Fix2 — D2 marker appearance (2026-12-06)

| Item | Detail |
| --- | --- |
| **Symptom (M3a-5)** | Orange paths with dark blue markers; 50 % opacity lines with opaque-looking markers. |
| **Root cause** | Marker defs used `currentColor`; SVG **`currentColor` follows CSS `color`**, not polyline **`stroke`** / **`stroke-opacity`**. |
| **Fix** | `pathMarkers/markerPaint.ts` — `paintMarkerCatalogContent()`; applied in `buildGraphicPathMarkerPlan` when registering defs. |
| **Stage** | **0** additional `DiagramStage.vue` lines for Fix2 (`effectiveGraphicPathLinePaint` + existing marker plan). |
| **Gate 21** | `npx tsx scripts/d5d0-ua1c3a-path-marker-d2-regression.ts` |

#### Fix2 manual re-check

| # | Check | Result |
| --- | --- | --- |
| F2-1 … F2-7 | Colour, 50 % opacity, 0 %, live slider, Esc, export, dual paths | **7/7 PASS** |

---

## 1. Automated regression — gates 1–21

**Verified:** 2026-12-06 immediately before product commit — fresh `npm run build` before gates **6–21**.

| # | Gate | Command | Result |
| --- | --- | --- | --- |
| 1 | TypeScript | `npm run check` | **PASS** |
| 2 | Selfcheck (incl. `runUa1c3aPathMarkerSelfcheck`) | `npm run selfcheck` | **PASS** |
| 3 | Production build | `npm run build` | **PASS** |
| 4 | D5e structural | `npm run verify:d5e` | **PASS** |
| 5 | D5e visual | `npm run verify:d5e-visual` | **PASS** |
| 6 | UA1b graphic path smoke | `npx tsx scripts/d5d0-ua1b-graphic-path-smoke.ts` | **PASS** |
| 7 | UA1b.2 path edit | `npx tsx scripts/d5d0-ua1b2-graphic-path-edit-smoke.ts` | **PASS** |
| 8 | UA1b.3 path ops | `npx tsx scripts/d5d0-ua1b3-graphic-path-ops-smoke.ts` | **PASS** |
| 9 | UA1b.4 stroke ops | `npx tsx scripts/d5d0-ua1b4-stroke-ops-smoke.ts` | **PASS** |
| 10 | Freehand | `npx tsx scripts/d5d0-freehand-regression.ts` | **PASS** |
| 11 | Groups G1/G2 | `npx tsx scripts/d5d0-g1g2-group-workflow-check.ts` | **PASS** |
| 12 | UA1c.1 appearance | `npx tsx scripts/d5d0-ua1c1-appearance-smoke.ts` | **PASS** |
| 13 | UA1c.1 stroke clipboard | `npx tsx scripts/d5d0-ua1c1-stroke-opacity-clipboard-regression.ts` | **PASS** |
| 14 | UA1c.2 inspector | `npx tsx scripts/d5d0-ua1c2-appearance-inspector-smoke.ts` | **PASS** |
| 15 | UA1c.2 pointer | `npx tsx scripts/d5d0-ua1c2-appearance-pointer-regression.ts` | **PASS** |
| 16 | UA1c.2 opacity commit | `npx tsx scripts/d5d0-ua1c2-opacity-commit-regression.ts` | **PASS** |
| 17 | UA1c.2 width commit | `npx tsx scripts/d5d0-ua1c2-width-commit-regression.ts` | **PASS** |
| 18 | UA1c.2 Fix5 live opacity | `npx tsx scripts/d5d0-ua1c2-fix5-regression.ts` | **PASS** |
| 19 | UA1c.3.0 numeric lifecycle | `npx tsx scripts/d5d0-ua1c3.0-appearance-numeric-lifecycle.ts` | **PASS** |
| 20 | UA1c.3a path markers workflow | `npx tsx scripts/d5d0-ua1c3a-path-marker-smoke.ts` | **PASS** |
| 21 | UA1c.3a Fix2 D2 inheritance | `npx tsx scripts/d5d0-ua1c3a-path-marker-d2-regression.ts` | **PASS** |

---

## 2. Automated coverage — visual vs structural (markers)

| Topic | Automated | Kind |
| --- | --- | --- |
| Marker defs + URLs (stage) | Gates 20–21, selfcheck | **DOM** |
| Explicit painted marker attrs (not `currentColor`) | Gate 21, selfcheck | **DOM / export string** |
| Dual path colours, no def bleed | Gate 21 | **Browser** |
| Live opacity on markers | Gate 21 | **Browser** |
| Opacity 0 → no markers | Gate 21 | **DOM** |
| Export `idPrefix` isolation | Selfcheck, Gate 21 | **Structural** |
| Draw → inspector → configure | Gate 20 | **Workflow** |
| **Line trim / hollow interiors** | — | **Future (§30)** |

---

## 3. Manual acceptance — M3a-1…M3a-12

**User sign-off:** 2026-12-06. No additional findings.

| ID | Expected | Result |
| --- | --- | --- |
| **M3a-1** Marker shapes at open-path ends | **PASS** |
| **M3a-2** Independent start/end configuration | **PASS** |
| **M3a-3** Absolute vs stroke-relative size modes | **PASS** |
| **M3a-4** Size gesture, Esc, undo | **PASS** |
| **M3a-5** Colour + opacity (Fix2) | **PASS** |
| **M3a-6** Geometry ops; markers follow | **PASS** |
| **M3a-7** Clipboard, duplicate, save/reload | **PASS** |
| **M3a-8** Reset appearance clears markers | **PASS** |
| **M3a-9** Large markers; export WYSIWYG | **PASS** |
| **M3a-10** Closed polygon: no marker UI/refs | **PASS** |
| **M3a-11** Wires vs graphic paths isolated | **PASS** |
| **M3a-12** Locked path: marker edit OK, move blocked | **PASS** |

---

## 4. Reused mechanisms (architecture)

| Mechanism | UA1c.3a use |
| --- | --- |
| `useAppearanceNumericGesture` | Marker size drags (per end, per mode) with Esc / single undo step |
| `graphicPathPaint` / `effectiveGraphicPathLinePaint` | D2 inputs to `buildGraphicPathMarkerPlan` (line paint + live preview) |
| `linePaintPresentation` | Unchanged polyline stroke presentation; markers are parallel SVG `<marker>` refs |
| `TransactionManager` / appearance transacts | Marker schema updates via existing `setGraphicPathStyle` paths |
| `edit.ts` clipboard / duplicate | Marker fields in style spread and fragment copy |
| Export bounds | `pathMarkers/bounds.ts` extends graphic-path bbox for large markers |

---

## 5. Quantitative summary (vs docs checkpoint `7fec7a9`)

Measured at acceptance commit prep (physical lines, PowerShell `Measure-Object -Line`).

### 5.1 New files (functional split)

| Area | Files | LOC | Class |
| --- | --- | ---: | --- |
| Core `pathMarkers/*` | 5 | **370** | Product |
| UI `AppearancePathMarkersSection.vue` | 1 | **209** | Product |
| Export selfcheck | `ua1c3aPathMarkerSelfcheck.ts` | **90** | **Test** |
| Regression gates 20–21 | 2 scripts | **440** | Test |
| **Product subtotal** | 6 | **709** | |
| **Test subtotal** | 3 | **530** | |

### 5.2 Modified product files (net vs `7fec7a9`)

| File | + | − |
| --- | ---: | ---: |
| `document.ts` | 29 | 0 |
| `edit.ts` | 24 | 2 |
| `graphicPathGeometry.ts` | 9 | 5 |
| `selfcheck.ts` | 1 | 0 |
| `exportBounds.ts` | 2 | 1 |
| `sheetSvgExport.ts` | 23 | 4 |
| `DiagramStage.vue` | 60 | 23 |
| `GraphicPathAppearancePanel.vue` | 17 | 0 |
| **Net on modified** | | **+130** |

### 5.3 Totals (no double-count)

| Metric | Value |
| --- | ---: |
| New product LOC | **709** |
| Net delta on existing product files | +130 |
| **UA1c.3a product LOC delta (approx.)** | **~709** (130 net on touched files included in accounting via 370+209+130) |
| New test LOC | **530** |
| Stage share of product net | **34 / 709 ≈ 4,8 %** |
| `DiagramStage.vue` @ `7fec7a9` | 10 195 |
| `DiagramStage.vue` @ UA1c.3a | 10 229 (**+34** net) |
| Fix2-only `DiagramStage.vue` | **0** |
| Fix2 core | `markerPaint.ts` ~22 LOC + `presentation.ts` wiring |

Cumulative Stage growth (prior slices, net reports): UA1c.2 **+265**, UA1c.3.0 **+10**, UA1c.3a **+34**, Fix1/Fix2 **+0**.

---

## 6. Abgrenzung

Not in UA1c.3a: line trimming (§30), wire-marker migration, bus-width, UA1c.3b multi-appearance, UA1c.4 presets, Command API / array copy (vision docs only).

---

## 7. Stakeholder acceptance record

| Item | Value |
| --- | --- |
| **UA1c.3a** | **ACCEPTED** |
| Date | 2026-12-06 |
| M3a | 12/12 PASS |
| Fix2 | 7/7 PASS |
| Regression | 21/21 PASS |

---

## 8. Product checkpoint

| Item | Value |
| --- | --- |
| Message | `feat(diagram-lab): UA1c.3a generalized path markers with shared appearance resolution` |
| Parent | `7fec7a9` |
| Branch | `main` |
| Push | **No** |

Locate commit: `git log -1 --grep "UA1c.3a generalized path markers"` on `main` (2026-12-06 acceptance).