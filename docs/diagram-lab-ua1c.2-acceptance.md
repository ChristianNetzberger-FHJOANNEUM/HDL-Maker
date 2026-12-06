# Diagram-Lab — UA1c.2 Appearance Inspector

**Status:** **ACCEPTED** (2026-12-06). Manual **M1–M8: 8/8 PASS**; Fix6-N **6/6 PASS**. Automated regression **18/18 PASS** (see §5). **Not pushed.**

**Parent:** UA1c.1 **ACCEPTED** (`43f4973`). **Preflight:** [diagram-lab-ua1c-architecture-preflight.md](diagram-lab-ua1c-architecture-preflight.md) (D1–D8).

**Checkpoint parent (pre–UA1c.2 commit):** `6382c17`.

---

## 1. Milestone map (UA1c)

| Milestone | Status |
| --- | --- |
| UA1c.1 — Shared paint | **ACCEPTED** |
| UA1c.2 — Appearance inspector (object editing) | **ACCEPTED** (this document) |
| UA1c.3 — Markers and multi-object appearance | Planned — not started |
| UA1c.4 — Drawing appearance presets | **Proposed only** — not approved (see preflight §9) |

---

## 2. Consolidated manual acceptance (M1–M8)

| ID | Scenario | Final result | Fix trail |
| --- | --- | --- | --- |
| M1 | Open graphic paths: stroke colour, width, opacity, pattern | **PASS** | Fix1–Fix4 |
| M2 | Closed graphic paths: stroke + fill + no fill | **PASS** | Fix1–Fix4 |
| M3 | Freehand strokes: brush colour, size, opacity | **PASS** | Fix1–Fix4 |
| M4 | Transactions and history (live preview, undo/redo, Esc) | **PASS** | Fix3–Fix6 |
| M5 | Locked objects: appearance editable; selection chrome | **PASS** | Fix5–Fix6 |
| M6 | Clipboard, duplicate, persistenz | **PASS** | UA1c.1 + inspector |
| M7 | SVG export and WYSIWYG | **PASS** | UA1c.1 + Fix1 |
| M8 | Block appearance unchanged | **PASS** | No forced migration |

**Additional edge cases (user, Fix6 closeout):** fully transparent objects, **No Fill**, **Esc** during an in-progress control gesture followed by pointer release — **PASS**.

### Capability matrix (UA1c.1 + UA1c.2)

| Property | Block | Line / polyline | Polygon | Freehand |
| --- | --- | --- | --- | --- |
| Line colour | ✓ | ✓ | ✓ | — |
| Line width | ✓ | ✓ | ✓ | — |
| Line opacity | ✓ | ✓ | ✓ | — |
| Line pattern | ✓ | ✓ | ✓ | — |
| Fill colour | ✓ | — | ✓ | — |
| Fill opacity | ✓ | — | ✓ | — |
| No fill | ✓ | — | ✓ | — |
| Brush colour | — | — | — | ✓ |
| Brush size | — | — | — | ✓ |
| Brush opacity | — | — | — | ✓ |
| Appearance undo/redo | ✓ | ✓ | ✓ | ✓ |
| Persistenz | ✓ | ✓ | ✓ | ✓ |
| SVG export | ✓ | ✓ | ✓ | ✓ |

Freehand remains an ink silhouette (not reduced to a plain SVG centreline).

---

## 3. Initial failures and Fix1–Fix6 (traceability)

### Initial manual block (2026-12-05)

| ID | First result | Symptom |
| --- | --- | --- |
| M1, M2 | **FAIL** | CSS / stage ignored persisted paint; polygon fill not visible |
| M3+ | blocked | Follow-on fixes |

### Fix summary

| Fix | Focus | Outcome |
| --- | --- | --- |
| **Fix1** | Remove selection CSS paint override; bind stage to resolvers; discrete colour commits | Visible paint on stage |
| **Fix2** | Controlled inputs; local control state sync with document | Inspector matches model |
| **Fix3** | `appearanceDiscrete` on release; preview vs persisted baseline | Opacity persists |
| **Fix4** | Same transaction path for **width** / brush size as opacity | Width persists |
| **Fix5** | `setLiveOpacityPreview` for **stroke** live; locked selection frame without handles; gate 18 (line stroke); `gestureCancelled` on Esc + trailing pointerup | M5 **PASS**; M4 partial (stroke live only) |
| **Fix6** | Fill + ink live on same host; fill presentation merge; gate 18 extended to five opacity targets | M4 **PASS** |

### Architecture lessons (from correction iterations)

| Fix | Lesson |
| --- | --- |
| Fix1 | CSS must not override semantic paint properties. |
| Fix2 | Local control state and document state must stay in sync. |
| Fix3 | Preview value and persisted start value must be distinct. |
| Fix4 | Numeric controls need the same reliable transaction flow. |
| Fix5 | Live rendering and final commit must be tested separately; selection ≠ lock. |
| Fix6 | Regression must cover every supported parameter × object type. |

---

## 4. Fix6-N — final user re-test (2026-12-06)

| # | Check | Result |
| --- | --- | --- |
| N1 | Polygon **fill** opacity: stage updates while dragging | **PASS** |
| N2 | Freehand **ink** opacity: stage updates while dragging | **PASS** |
| N3 | Line / poly **stroke** opacity: no regression | **PASS** |
| N4 | Undo / Redo / **Esc** for stroke, fill, and ink opacity | **PASS** |
| N5 | M5 locked selection chrome unchanged | **PASS** |
| N6 | **No fill** and opacity / value limits at edges | **PASS** |

**Fix6-N:** **6/6 PASS.**

### Fix5-N record (superseded for M4 only)

| Case | Live preview | Fix5-N | After Fix6 |
| --- | --- | --- | --- |
| Line stroke opacity | Dynamic | **PASS** | **PASS** |
| Polyline stroke opacity | Dynamic | **PASS** | **PASS** |
| Polygon stroke opacity | Dynamic | **PASS** | **PASS** |
| Polygon fill opacity | Release only | **FAIL** | **PASS** |
| Freehand ink opacity | Release only | **FAIL** | **PASS** |
| Locked selection chrome | Frame, no handles | **PASS** | **PASS** |

---

## 5. Automated regression (18/18)

Fresh **`npm run build`** before browser gates. Run from `diagram-lab/` on the Fix6 tree at UA1c.2 checkpoint.

| # | Gate | Result |
| --- | --- | --- |
| 1 | `npm run check` | **PASS** |
| 2 | `npm run selfcheck` (+ `ua1c2AppearanceSelfcheck`) | **PASS** |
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
| 14 | `npx tsx scripts/d5d0-ua1c2-appearance-inspector-smoke.ts` | **PASS** |
| 15 | `npx tsx scripts/d5d0-ua1c2-appearance-pointer-regression.ts` | **PASS** |
| 16 | `npx tsx scripts/d5d0-ua1c2-opacity-commit-regression.ts` | **PASS** |
| 17 | `npx tsx scripts/d5d0-ua1c2-width-commit-regression.ts` | **PASS** |
| 18 | `npx tsx scripts/d5d0-ua1c2-fix5-regression.ts` (opacity live suite) | **PASS** |

### Why gate 18 missed Fix6-class bugs before Fix6

| Before Fix6 | After Fix6 |
| --- | --- |
| One scenario: line `stroke-opacity` mid-drag | Five scenarios: line / poly / polygon stroke, **polygon fill**, **freehand ink** |
| No polygon fill enable before fill slider | Unchecks no-fill; asserts `polygon.graphic-path` |
| — | Per-case undo + Esc history checks |

---

## 6. Fix6 — technical record (confirmed causes)

Single mechanism **`setLiveOpacityPreview`** — no second preview system.

1. **`pinLive` gating** — Live map updated only when `capturing`; fill/ink paths needed `capturing || gestureMoved || isGesturing`.
2. **Fill presentation** — `fill-opacity` ineffective without visible `fill`; live merge forces fill from `graphicPathFillState` / defaults.
3. **SVG export rule** — `linePaintPresentation` emits `fill-opacity` only when `fill !== 'none'` and opacity &lt; 1 (stage/export parity).
4. **Gate 18** — Extended coverage (see §5).

| Area | Change |
| --- | --- |
| `AppearanceOpacityControl` | Pin live when `capturing \| gestureMoved \| isGesturing`; native `input` on range and number |
| `AppearanceFillSection` | Fill slider `data-attr="path-fill-opacity"` |
| `DiagramStage.vue` | `fillLive` merge; presentation computeds; locked chrome (Fix5) |
| `graphicPathPaint.ts` | Fill-opacity presentation aligned with stroke rule |
| Gate 18 | Five opacity live scenarios + locked smoke |

Fix3/Fix4 persist paths and Fix5 locked chrome unchanged in spirit.

---

## 7. Quantitative architecture (Fix6 / ACCEPTED tree)

**Method:** physical lines (`Measure-Object -Line` / `git show`), same approach as [UA1c.1 acceptance §3](diagram-lab-ua1c.1-acceptance.md).

| Metric | Value |
| --- | --- |
| `DiagramStage.vue` @ `6382c17` (pre–UA1c.2 work on this branch) | **9 922** |
| `DiagramStage.vue` after Fix6 (pre-commit working tree) | **10 187** |
| **Net Δ `DiagramStage.vue` (UA1c.2 + Fix1–Fix6)** | **+265** |
| `git diff 6382c17 --stat diagram-lab/` (tracked delta, 13 files) | **+477 / −75** |

### New / extended productive modules

| Module | ~Lines | Role |
| --- | ---: | --- |
| `view/appearance/*` (8 files) | **845** | Shared inspector UI + `appearanceGesture.ts` |
| `ua1c2AppearanceSelfcheck.ts` | **104** | Style merge, export, gesture rigidity |
| Core/export touched (`6382c17…`) | **+148 / −27** | Paint, edit APIs, export parity, bench driver hooks |
| **Appearance UI subtotal** | **845** | Not in `DiagramStage` line count |

### Regression LOC (new scripts)

| Script | Role |
| --- | --- |
| Five `d5d0-ua1c2-*.ts` | Gates 14–18 |
| **~949** lines total (scripts only) | Pointer, commit, live opacity |

---

## 8. Architecture observations (no refactor in UA1c.2)

| Topic | Observation |
| --- | --- |
| **Shared paint** | Stage and standalone SVG export use the same resolvers (`graphicPathPaint`, ink paint, `linePaintPresentation`). |
| **History** | Existing project `TransactionManager` + sheet gesture preview; `appearanceDiscrete` commits one undo step per completed control interaction. |
| **Live opacity host** | One `setLiveOpacityPreview` map serves line stroke, path fill, and ink (`path-stroke`, `path-fill`, `stroke` targets). |
| **Duplication** | Continuous preview / commit / cancel logic is still parallel between **opacity** and **width** controls. |
| **Pre–UA1c.3** | Continuous appearance controls are a **consolidation candidate** (investigation only; not implemented here). |

**Out of scope (unchanged):** UA1c.4 drawing presets, property engine, general `DiagramStage` refactor.

---

## 9. Control pattern (retained)

Live overlay + sheet preview during drag; **`appearanceDiscrete`** persist on release / Enter / blur; **Esc** sets `gestureCancelled` so trailing pointerup must not commit. Object appearance only — draw-time defaults remain **UA1c.4 (proposed)**.

Fix4 manual matrix N1–N9: **PASSED** (record retained in git history / prior revisions).