# Diagram-Lab — UA1c.1 Paint Parity and Core Appearance APIs

**Status:** **ACCEPTED** (2026-12-05). Manual **7/7** + Fix1 Nachabnahme **5/5**. Final regression **13/13 PASS** (see §2). **Not pushed.**

**Scope:** Shared `LinePaint` / `InkPaint` resolution; stage + export parity for persisted `GraphicPathStyle` and stroke colour/opacity; core edit APIs; ink outline consolidation. **No** appearance inspector, sliders, fill/dash/markers (UA1c.2/3).

**Baseline parent:** `6228ee7` (UA1b.4). **Preflight:** [diagram-lab-ua1c-architecture-preflight.md](diagram-lab-ua1c-architecture-preflight.md) (D1–D8 resolved).

---

## 1. Manual acceptance

### 1.1 First pass (before Fix1)

| ID | Scenario | Result |
| --- | --- | --- |
| M1 | Open graphic path: persisted stroke colour/width/opacity visible on stage | **PASS** |
| M2 | Freehand: persisted colour + opacity match stage silhouette | **PASS** |
| M3 | Selected path/stroke: colour not overridden by blue CSS chrome | **PASS** |
| M4 | Geometric edit (move/resize) without corrupting appearance | **PASS** |
| M5 | Clipboard / duplicate preserve stroke `opacity` (+ path `style`) | **FAIL** |
| M6 | Save/reload preserves stroke `opacity` and path `style` | **PASS** |
| M7 | SVG export + legacy compatibility | **PASS** |

**Consolidated first pass:** **6/7 PASS.**

### 1.2 M5 failure description

Exported SVG (`Design Generic block.svg`): user duplicated the purple freehand stroke (`stk_purple`, `opacity: 0.55`). Visually, copies looked fully opaque; the inspector did not yet show appearance fields.

**Objective SVG evidence**

| Stroke ID | `fill` | `fill-opacity` |
| --- | --- | --- |
| `stk_purple` (original) | `#8e44ad` | `0.55` |
| `stk_749f79c126a9` (copy 1) | `#8e44ad` | *(missing)* |
| `stk_dbe6761156e6` (copy 2) | `#8e44ad` | *(missing)* |

Copies therefore render at effective 100 % opacity in SVG. Overlay of original + copy alone cannot explain missing attributes on spatially separate exports.

### 1.3 Confirmed root causes (repository)

1. **Fragment capture/paste** — stroke fragments were assembled from a subset of fields (`color`, `size`, …), so optional `opacity` did not reliably round-trip on clipboard/paste paths.
2. **`applyStrokeSnapshot`** — geometry-only snapshots without `opacity` **cleared** `stroke.opacity` when applied after resize/move edit flows.
3. **Collective stroke resize** — snapshots omitted `opacity`, triggering the same clearing behaviour.

Rendering (InkPaint resolver defaulting missing opacity to `1`) and export were **correct for the corrupted model**, not the primary bug.

### 1.4 Fix1 corrections (local)

| Area | Change |
| --- | --- |
| `captureStrokeFragment` / `pasteFragment` | Spread full stroke record (`{ ...stroke }`) including `opacity` / `locked` |
| `applyStrokeSnapshot` | Update `opacity` only when `'opacity' in snap` |
| `strokeCollectiveEdit` | Include `opacity` in resize snapshots |
| `DiagramStage.vue` | `data-stroke-id` on ink paths (export/stage parity) |
| Regression | `ua1c1AppearanceSelfcheck`: clipboard JSON, `opacity: 0`, export `fill-opacity` counts |
| Regression | `d5d0-ua1c1-stroke-opacity-clipboard-regression.ts`: duplicate, paste, clipboard, export |

**Why the first automated selfcheck missed user M5:** early coverage exercised core `pasteFragment` / `duplicateStrokes` without **clipboard JSON round-trip**, **`opacity: 0`**, or **export attribute counts**; see Fix1 additions above.

### 1.5 Fix1 Nachabnahme (user)

| ID | Scenario | Result |
| --- | --- | --- |
| N5-1 | Clipboard (Ctrl+C/V) — opacity in model + stage + export | **PASS** |
| N5-2 | Duplicate (Ctrl+D) | **PASS** |
| N5-3 | Shift+drag duplicate | **PASS** |
| N5-4 | Geometry + undo/redo after copy — appearance unchanged | **PASS** |
| N5-5 | Save/reload + SVG export on copies | **PASS** |

**Fix1 Nachabnahme:** **5/5 PASS.**

### 1.6 Consolidated user acceptance

After Fix1: **7/7 PASS** on matrix M1–M7. Functional UA1c.1 acceptance **complete**.

### 1.7 Shift+drag duplicate — automation coverage

| Gesture | Automated? | Notes |
| --- | --- | --- |
| **Graphic path** Shift+drag duplicate | **Yes** | `d5d0-ua1b3-graphic-path-ops-smoke.ts` |
| **Freehand stroke** Shift+drag duplicate | **No** | No stable Playwright gesture test on final Fix1 stand; **N5-3** secured by **manual** Nachabnahme |
| Stroke duplicate semantics | **Partial** | `duplicateStrokes`, fragment paste, clipboard JSON — `d5d0-ua1c1-stroke-opacity-clipboard-regression.ts` + selfcheck (core/export, not pointer gesture) |
| `d5d0-ua1b4-stroke-ops-smoke.ts` | — | Move + undo only; not Shift+drag |

---

## 2. Final automated regression (2026-12-05, Fix1 tree)

Fresh runs on closeout (not reused from earlier sessions):

| # | Gate | Result |
| --- | --- | --- |
| 1 | `npm run check` | **PASS** |
| 2 | `npm run selfcheck` (+ `ua1c1AppearanceSelfcheck`) | **PASS** |
| 3 | `npm run build` | **PASS** |
| 4 | `npm run verify:d5e` | **PASS** |
| 5 | `npm run verify:d5e-visual` | **PASS** |
| 6 | `npx tsx scripts/d5d0-ua1b-graphic-path-smoke.ts` | **PASS** |
| 7 | `npx tsx scripts/d5d0-ua1b2-graphic-path-edit-smoke.ts` | **PASS** |
| 8 | `npx tsx scripts/d5d0-ua1b3-graphic-path-ops-smoke.ts` | **PASS** |
| 9 | `npx tsx scripts/d5d0-ua1b4-stroke-ops-smoke.ts` | **PASS** |
| 10 | `npx tsx scripts/d5d0-freehand-regression.ts` | **PASS** |
| 11 | `npx tsx scripts/d5d0-g1g2-group-workflow-check.ts` | **PASS** |
| 12 | `npx tsx scripts/d5d0-ua1c1-appearance-smoke.ts` | **PASS** |
| 13 | `npx tsx scripts/d5d0-ua1c1-stroke-opacity-clipboard-regression.ts` | **PASS** |

Fixture: `diagram-lab/fixtures/ua1c1/paint-parity.diagram.json`.

---

## 3. Quantitative architecture observation (Fix1 closeout)

**Line-count method:** physical lines (`Measure-Object -Line`), same approach as [UA1b.4 acceptance §3](diagram-lab-ua1b.4-acceptance.md).

| Metric | Value |
| --- | --- |
| `DiagramStage.vue` @ `6228ee7` | **9 900** lines |
| `DiagramStage.vue` after UA1c.1 + Fix1 | **9 922** lines |
| **Net Δ `DiagramStage.vue`** | **+22** |
| Touched product paths (vs `6228ee7`, excl. new files) | +153 / −73 in 10 files (`git diff --stat`) |

**New productive core / export**

| Module | ~Lines | Role |
| --- | ---: | --- |
| `graphicPathPaint.ts` | 35 | `LinePaint` + graphic-path resolver |
| `strokeInkPaint.ts` | 35 | `InkPaint` + stroke resolver |
| `core/inkOutline.ts` | 25 | Single `perfect-freehand` ink path |
| `ua1c1AppearanceSelfcheck.ts` | 107 | Clipboard + export rigidity |
| **Subtotal (new core/export)** | **202** | |

**Ink outline consolidation:** stage + export call `../core/inkOutline`; `export/inkOutline.ts` is a **re-export** shim for existing import paths.

**Test / regression LOC (new scripts):** 139 lines (`appearance-smoke` 89 + `stroke-opacity-clipboard-regression` 50).

### Architecture lesson (observation — not a refactor mandate)

**Geometric edit operations must not mutate appearance.** Snapshots taken for move/resize/undo should treat appearance fields as **optional carries**: when a field is **absent** from a geometry-only snapshot, the apply path must **not** delete persisted appearance (e.g. `stroke.opacity`). Fix1 enforced this for stroke opacity; the same principle applies as UA1c.2 adds more appearance properties.

---

## 4. Architecture decisions (binding)

See preflight §12 — D1–D8 as approved by stakeholder (2026-12-05).