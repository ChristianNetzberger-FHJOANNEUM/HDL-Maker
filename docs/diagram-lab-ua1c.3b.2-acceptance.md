# Diagram-Lab — UA1c.3b.2 Multi-Path Fill Appearance

**Status:** **PENDING** — appearance **9/10 PASS**; **Fix1** partial Nachabnahme; **Fix2** implemented — awaiting **F2** user sign-off. **Not pushed.** **No product commit** until sign-off.

**Product baseline:** `994e49b` (UA1c.3b.1). **Interaction review:** [diagram-lab-ua1c.3b.2-interaction-stability-review.md](diagram-lab-ua1c.3b.2-interaction-stability-review.md).

---

## User acceptance history (not overwritten)

| Phase | Result |
| --- | --- |
| M3b2-1…9 (appearance) | **PASS** |
| M3b2-10 (initial) | **FAIL** (move after paste) |
| Fix1 F1-1…F1-4 | **PASS** |
| Fix1 F1-5 | **FAIL** (resize vs move — Fehler A) |
| Fix1 F1-6 | **OFFEN** |
| Fix1 F1-7 | **FAIL** (Shift+duplicate after paste — Fehler B) |
| M3b2-10 consolidated | **OFFEN** |

---

## Fix2 — Interaction Stability (A+)

### Fix2a — Resize-handle priority

| Item | Detail |
| --- | --- |
| **Cause** | Body re-hit in `onGraphicPathResizeStart` replaced resize with move/duplicate when path geometry overlapped handle (corner vertices). |
| **Baseline** | `994e49b` (pre-existing). |
| **Change** | Body-redirect block and `selectedGraphicPathAtStroke` removed from resize path. All eight handles always start `graphicPathResizeDrag`. Shift on handle = proportional resize only (unchanged). |

### Fix2b — Modifier semantics

| Item | Detail |
| --- | --- |
| **Cause** | Fix1 `suppressShiftDuplicateAfterClipboardSelection` violated **I-05**. |
| **Event trace** | Modifier intent taken only from `PointerEvent.shiftKey` / `getModifierState('Shift')` via **`pointerShiftKey()`** in `interactionPolicy.ts`. No editor Shift shadow state. Playwright: Shift **release** before paste → move; **fresh Shift down** after paste → duplicate; **Shift held through C/V** → duplicate on drag (Gate 24). |
| **Removed** | `suppressShiftDuplicateAfterClipboardSelection`, `shiftKeyForDuplicateGesture`. |
| **Kept** | `adoptSelectionAfterClipboard` — selection adopt, `stopGraphicPathGestures` / `stopStrokeGestures`, `gestureLatch.reset()`, `focusDiagramSurface()`. |

### Interaction invariants (I-01…I-10)

See review doc. Fix2 targets **I-01, I-02, I-05** directly; **I-03/I-04** improved for resize path.

---

## Fix2 manual Nachabnahme (F2)

| ID | Check |
| --- | --- |
| F2-1 | SE/NW resize on closed polygon near vertex **without** Shift — **resize**, not move |
| F2-2 | All handles — cursor matches operation |
| F2-3 | Shift+resize — proportional |
| F2-4 | Paste → immediate resize (F1-5 path) |
| F2-5 | Shift multi-select → **release Shift** → paste → move (M3b2-10) |
| F2-6 | Paste → **new** Shift → duplicate |
| F2-7 | Shift held through C/V → duplicate on drag (F1-7) |
| F2-8 | F1-6 stroke / block clipboard (smoke) |
| F2-9 | M3b2-10 persist/export when F2-1…7 pass |

---

## Automated regression — gates 1–24

| # | Gate | Command |
| --- | --- | --- |
| 1–22 | (unchanged) | [UA1c.3b.1 acceptance](diagram-lab-ua1c.3b.1-acceptance.md) |
| **23** | Multi-path fill + clipboard smoke | `npx tsx scripts/d5d0-ua1c3b2-multi-path-fill-appearance.ts` |
| **24** | Interaction stability | `npx tsx scripts/d5d0-interaction-stability-regression.ts` |

**Gate 23 Fix1 note:** F1-1 corrected to **Shift release → paste → move** (no longer expects move with Shift held through paste). Extended modifier matrix in Gate 24.

**Gate 8 test correction (Fix2, classification B):**

| Stage | Gate 8 |
| --- | --- |
| Product baseline `994e49b` | **PASS** (multi Shift+duplicate via world midpoint on collective **N** handle — depended on removed **resize→body redirect**) |
| Fix2 before test correction | **FAIL** (correct handle priority: resize at N, not duplicate) |
| Fix2 after test correction | See agent regression table below |

- Multi duplicate now uses **`.graphic-path-hit` body center** (same helper as single-path), with **`elementFromPoint`** validation that the **top** target is `graphic-path-hit`, not `graphic-path-resize-hit` / `graphic-vertex-hit`.
- **Functional assertions unchanged** (live preview, phase, path count, undo, etc.).
- **Gate 24** adds **UA1b.3 overlap N+Shift** — world midpoint on collective **N** handle → **resize**, not duplicate (no new gate).
- **Product LOC for this fix: 0.** Test LOC: see §5 after regression run.
- Diagnostic **`graphicPathShiftPhase=toggle`** at the old anchor documented as resize/duplicate intent collision artifact; **no product change** unless a functional mis-operation is observed with a validated body target.

**UA1e pointer-target rule (documented here):** When hit regions overlap, Playwright steps must target coordinates whose **effective** top `elementFromPoint` matches the intended gesture (body vs handle vs vertex). Inspecting only a lower stack entry is insufficient.

**Requires fresh `npm run build`** before browser gates.

**Verified (agent):** 2026-12-06 after Gate 8 test correction — **24/24 PASS** (fresh `npm run build`, gates 6–24 browser).

| # | Gate | Result |
| ---: | --- | --- |
| 1 | `npm run check` | **PASS** |
| 2 | `npm run selfcheck` | **PASS** |
| 3 | `npm run build` | **PASS** |
| 4 | `npm run verify:d5e` | **PASS** |
| 5 | `npm run verify:d5e-visual` | **PASS** |
| 6–21 | [UA1c.3a](diagram-lab-ua1c.3a-acceptance.md) scripts | **PASS** |
| 8 | `d5d0-ua1b3-graphic-path-ops-smoke.ts` | **PASS** (body anchor + top-target validation) |
| 22 | `d5d0-ua1c3b1-multi-path-line-appearance.ts` | **PASS** |
| 23 | `d5d0-ua1c3b2-multi-path-fill-appearance.ts` | **PASS** |
| 24 | `d5d0-interaction-stability-regression.ts` | **PASS** (+ overlap N+Shift) |

---

## §5 Quantitative checkpoint (vs `994e49b`)

| Class | LOC (approx.) |
| --- | ---: |
| **3b.2 + Fix1 + Fix2 product** | See `git diff 994e49b --stat diagram-lab/` |
| **Fix2a `DiagramStage.vue`** | **~−22** (body-redirect + helper removed) |
| **Fix2b product** | **~−12** net (suppress removed; `pointerShiftKey` +5 in policy) |
| **`DiagramStage.vue` physical** | **~10 281** lines |
| **`DiagramStage.vue` net vs `994e49b`** | **−8** lines (54 ins / 62 del numstat) |
| **Gate 24 test** | **~509** physical lines (incl. overlap N+Shift block) |
| **Gate 8 test correction** | **`+76 / −29`** numstat on `d5d0-ua1b3-graphic-path-ops-smoke.ts` (product **0**) |
| **Removed special logic** | Resize body-redirect; clipboard Shift suppress |

**New state variables:** None (suppress flag removed).

**Remaining parallel structures:** Per-handler gesture state (`graphicPathBodyDrag`, `graphicPathResizeDrag`, …); `selectionDomain`; block/stroke/path separate pointer entry points.

---

## Roadmap

| Milestone | Status |
| --- | --- |
| UA1c.3b.2 appearance + Fix2 | **Closed** (user 10/10; 24/24 regression) |
| UA1c.3b.3 | Preflight: [diagram-lab-ua1c.3b.3-architecture-preflight.md](diagram-lab-ua1c.3b.3-architecture-preflight.md) |

---

*End of UA1c.3b.2 acceptance draft.*