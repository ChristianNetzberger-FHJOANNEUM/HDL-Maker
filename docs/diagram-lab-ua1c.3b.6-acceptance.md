# Diagram Lab — UA1c.3b.6 Multi-Block Appearance

**Status:** **ACCEPTED** (2026-12-07) — manual **6 PASS**, **2 N/A**, **0** product defects; automated **28/28 PASS**. **Not pushed.**

**Architecture:** Variant B — deferred batch refresh ([preflight](diagram-lab-ua1c.3b.6-architecture-preflight.md))  
**Product baseline:** `5afcbc9` (UA1c.3b.5)  
**Docs parent:** `9c62d8a` (3b.6 preflight freigegeben)  
**Product checkpoint:** see §Git.

---

## Manual acceptance matrix M3b6

| ID | Concrete user action | Expected result | Result |
| --- | --- | --- | --- |
| **M3b6-1** | Select **3** blocks, mixed fill → `#cfe8ff` → **Undo** | One history step; per-block fill restored | **PASS** |
| **M3b6-2** | Select **3** blocks; border width **3**; topology check | All width 3; connectivity ok | **PASS** |
| **M3b6-3** | **2** blocks; fill opacity live → commit → **Undo** | Live on both; one commit; per-block undo | **PASS** |
| **M3b6-4** | Locked + unlocked; batch border colour; try move locked | Appearance on locked; lock/move unchanged | **PASS** |
| **M3b6-5** | Multi-select; border width preview → **Esc** before commit | No commit; baselines restored | **N/A** (manual) — **automated substitute: PASS** (Gate 28, see below) |
| **M3b6-6** | Fill vs opacity batch; wire route stability | Opacity/width stable; fill may normalize polylines | **N/A** (manual) — **automated substitute: PASS** (Gate 28 + Gate 27 core, see below) |
| **M3b6-7** | Multi-select **3**; **Reset appearance** | Reset **disabled** (OD-6.1) | **PASS** |
| **M3b6-8** | Save/reload, duplicate, clipboard, export after multi batch | Styles preserved; controls untouched | **PASS** |

**Manually verifiable:** **6/6 PASS**. **2 N/A** — not counted as manual PASS.

---

## Automated substitute evidence

### M3b6-5 (Gate 28)

- Multi-select with **distinct seed fill baselines** per block.
- Open border-width preview on **3** blocks (`gesturing === true`, history `past` unchanged).
- **Distinct per-block width baselines** (2 / 3 / 4) before preview; model moves to **~5** on all during preview.
- **Esc** before commit: `gesturing === false`, `past` unchanged, **per-block** committed widths restored individually; no lingering gesture.

### M3b6-6 (Gate 28 core + browser + Gate 27 lineage)

- Core: batch `strokeWidth` — polyline digest + functional topology unchanged.
- Core: batch `strokePattern` — polyline digest + topology unchanged (pattern-only).
- Core: batch fill colour — topology unchanged; polyline note if `refreshAll` normalizes points (expected).
- Browser: width-only increment — polyline digest stable vs pre-edit baseline on sheet.
- Browser: functional snapshot (endpoints, net ids) unchanged after full multi appearance session.
- Browser: `countEndpointGaps() === 0` after edits.
- Gate **27** already covers single-block wire stability for opacity/width-only block patches.

---

## Bilanz (product vs `5afcbc9`, excl. Gate 28 script)

| Metric | Value |
| --- | ---: |
| Tracked `diagram-lab/src` (`git diff 5afcbc9 --numstat`) | **+75 / −26** → **≈ +49** |
| `DiagramStage.vue` physical | **10 201 → 10 217** (**+16**) |
| New export selfcheck | `ua1c3b6BlockAppearanceSelfcheck.ts` (**35** LOC, excluded from product LOC above) |
| Gate 28 script | **~470** LOC (test) |
| Neue Zustandsvariablen / Parallel-Engines | **0** |

---

## Deferred batch refresh (verified)

| Scenario | `refreshAllCalls` (instrumentation) |
| --- | ---: |
| N=1, 10, 50 fill colour batch | **1** each |
| N=3 opacity / width batch | **0** |

---

## Automated regression — gates 1–28

**Verified (agent):** 2026-12-07 — gates **1–28** (**28/28 PASS**), including post-acceptance **stability close** (Gate **27** fill-opacity Esc, opacity redo, export 0%/100% selfcheck). See [appearance stability review](diagram-lab-ua1c-appearance-stability-review.md) (**CLOSED**).

---

## §Git

| Commit | Parent | Message |
| --- | --- | --- |
| `25b1c4e` | `9c62d8a` | `feat(diagram-lab): UA1c.3b.6 multi-block appearance` |