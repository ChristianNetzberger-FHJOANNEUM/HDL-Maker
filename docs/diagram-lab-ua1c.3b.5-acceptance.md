# Diagram Lab — UA1c.3b.5 Block Appearance Migration

**Status:** **ACCEPTED** (2026-12-07) — manual **8/8 PASS**, automated **27/27 PASS**, **0** produktive Korrekturschleifen, **0** manuelle Fehler. **Not pushed.**

**Architecture:** Variant B — [`blockAppearance.ts`](../diagram-lab/src/core/appearance/blockAppearance.ts) ([preflight](diagram-lab-ua1c.3b.5-architecture-preflight.md))  
**Docs parent at implementation:** `141468c` (3b.5 preflight)  
**Product checkpoint:** see §Git.

---

## Manual acceptance matrix M3b5

| ID | Concrete user action | Expected result | Result |
| --- | --- | --- | --- |
| **M3b5-1** | Select **one** block (plain or symbol). Change **fill**, **border**, and **text** colours. **Visually compare wired routes** on the same sheet before/after each colour change (especially fill). | Colours update; **block ids, positions, ports, net membership** unchanged. **Wire polylines** stable for **opacity/width/pattern-only** edits; **fill/border/text colour** may run `refreshAll` and normalize polylines without changing topology (Gate 27 / OD-3). | **PASS** |
| **M3b5-2** | Toggle **Transparent fill**. Observe fill colour control. | Transparent body; fill colour disabled when transparent; clearing transparent restores fill UI. | **PASS** |
| **M3b5-3** | **Fill opacity:** live drag → commit → **Undo**. **Border opacity:** same sequence independently. | Each channel: live preview; **one** history step per completed drag; undo restores **that channel only** without changing the other opacity. | **PASS** |
| **M3b5-4** | **Border width:** start drag (preview visible) → **Esc** before release/commit. Separately: commit a width change → confirm **Esc does not undo** committed value (use **Undo**). | **Esc** only cancels **open** gesture (`gesturing` false, no new history). Committed width needs **Undo**, not Esc. | **PASS** |
| **M3b5-5** | **Border pattern** dashed → dotted; **Export SVG**. | Pattern on body; export matches `closedBodyPaintFromStyle`. | **PASS** |
| **M3b5-6** | Custom appearance → **Reset appearance**. | P3 `style` cleared; P1/P2/geometry/connectivity unchanged. | **PASS** |
| **M3b5-7** | **Locked** block (Alt+click): appearance edit; attempt **move**. | Appearance applies; lock and move policy unchanged. | **PASS** |
| **M3b5-8** | Save/reload, Duplicate, clipboard, SVG export after edits. | `style` preserved; other blocks untouched; export parity. | **PASS** |

---

## Bilanz

| Metric | Value |
| --- | ---: |
| Manuell bestanden | **8/8** |
| Automated gates | **27/27 PASS** |
| Produktkorrekturschleifen | **0** |
| Neue Zustandsvariablen | **0** |
| Neue Parallel-Engines | **0** (legacy stack **removed**) |
| `DiagramStage.vue` (physical) | **10 320 → 10 201** (**−119**) |

---

## Automated regression — gates 1–27

**Verified (agent):** 2026-12-07 — fresh `build`; gates **1–27** sequentially (**27/27 PASS**).  
**Verified (user acceptance):** 2026-12-07 — manual sign-off; gates unchanged (Gate 27 extensions included).

| # | Gate | Result |
| ---: | --- | --- |
| 1 | `npm run check` | **PASS** |
| 2 | `npm run selfcheck` | **PASS** |
| 3 | `npm run build` | **PASS** |
| 4 | `npm run verify:d5e` | **PASS** |
| 5 | `npm run verify:d5e-visual` | **PASS** |
| 6 | `d5d0-ua1b-graphic-path-smoke.ts` | **PASS** |
| 7 | `d5d0-ua1b2-graphic-path-edit-smoke.ts` | **PASS** |
| 8 | `d5d0-ua1b3-graphic-path-ops-smoke.ts` | **PASS** |
| 9 | `d5d0-ua1b4-stroke-ops-smoke.ts` | **PASS** |
| 10 | `d5d0-freehand-regression.ts` | **PASS** |
| 11 | `d5d0-g1g2-group-workflow-check.ts` | **PASS** |
| 12 | `d5d0-ua1c1-appearance-smoke.ts` | **PASS** |
| 13 | `d5d0-ua1c1-stroke-opacity-clipboard-regression.ts` | **PASS** |
| 14 | `d5d0-ua1c2-appearance-inspector-smoke.ts` | **PASS** |
| 15 | `d5d0-ua1c2-appearance-pointer-regression.ts` | **PASS** |
| 16 | `d5d0-ua1c2-opacity-commit-regression.ts` | **PASS** |
| 17 | `d5d0-ua1c2-width-commit-regression.ts` | **PASS** |
| 18 | `d5d0-ua1c2-fix5-regression.ts` | **PASS** |
| 19 | `d5d0-ua1c3.0-appearance-numeric-lifecycle.ts` | **PASS** |
| 20 | `d5d0-ua1c3a-path-marker-smoke.ts` | **PASS** |
| 21 | `d5d0-ua1c3a-path-marker-d2-regression.ts` | **PASS** |
| 22 | `d5d0-ua1c3b1-multi-path-line-appearance.ts` | **PASS** |
| 23 | `d5d0-ua1c3b2-multi-path-fill-appearance.ts` | **PASS** |
| 24 | `d5d0-ua1c3b3-multi-path-marker-appearance.ts` | **PASS** |
| 25 | `d5d0-interaction-stability-regression.ts` | **PASS** |
| 26 | `d5d0-ua1c3b4-multi-stroke-appearance.ts` | **PASS** |
| 27 | `d5d0-ua1c3b5-block-appearance-migration.ts` | **PASS** |

Gate **27** (extended): core wire-point stability for opacity/width-only `setBlockStyle`; browser polyline stability after stroke-only edits; documented `refreshAll` on fill colour; block-fill / block-stroke live preview, Esc (stroke), undo, 0/100%, cross-channel isolation; no-op preset; selection-change abort; topology snapshot; reload, clipboard, export.

---

## §5 Quantitative closure (vs product parent `e11beb9`)

| Class | Detail |
| --- | ---: |
| **Tracked delta** (`git diff e11beb9 --numstat` under `diagram-lab/src`, excl. new files) | **+131 / −248** → **net −117** |
| **New product files** | `blockAppearance.ts` **125**, adapter **27**, panel **161** → **313** |
| **Net product LOC (tracked −117 + new 313)** | **≈ +196** |
| **New test / selfcheck** | Gate 27 **480**; `ua1c3b5BlockAppearanceSelfcheck.ts` **25**; `selfcheck.ts` **+1** |
| **DiagramStage.vue** | **10 320 → 10 201** (**−119**) |
| **Removed legacy** | `transactBlockAppearance`, `commitBlock*` cluster, inline block-style template |
| **Preflight vs actual** | Preflight hinted net −60…+25; actual **+196** product — **accepted** (Stage **−119**, shared stack, no parallel engine) |
| **New state variables** | **0** |

**Reused:** `appearanceScalar.ts`, shared fill/stroke/opacity/width controls, `appearanceGestureHost`, `overlayBlockLiveOpacityPreview`, `closedBodyPaintFromStyle`, `setBlockStyle` / `resetBlockStyle`.

---

## §Git

| Commit | Parent | Message |
| --- | --- | --- |
| `f619a55` | `58bee20` | `feat(diagram-lab): UA1c.3b.5 block appearance migration` |