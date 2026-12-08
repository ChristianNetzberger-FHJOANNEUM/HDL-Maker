# Diagram Lab — UA1e.1b Mixed-Type Click Selection

**Status:** **ACCEPTED** — 2026-12-08 (manual **10/10** + **1 N/A**; Fix 2 **5/5**; automated Gates **1–30** + Gate **30b** fresh PASS).  
**Preflight:** [UA1e.1b architecture preflight](diagram-lab-ua1e.1b-architecture-preflight.md) (`a6b02dd`).  
**Parent baseline:** UA1e.1a product `17f3f69`.  
**No push.**

---

## 1. Manual acceptance

| ID | Result | Notes |
| --- | --- | --- |
| **F2-1…F2-5** | **PASS** | Selection chrome, toolbar/inspector, no mixed handles, replace, homogeneous resize |
| **M-b1…M-b8** | **PASS** | Mixed click selection core |
| **M-b9** | **N/A** | Appearance during mixed — automated **G30-C4a** (see §2) |
| **M-b10** | **PASS** | |
| **M-b11** | **PASS** | Domain-homogeneous marquee/Ctrl+A **expected in e1.1b**; cross-kind in **e1.1c** |

---

## 2. Automated substitution (M-b9)

**Gate 30 — G30-C4a** (`d5d0-ua1e1-universal-selection-smoke.ts`):

- Live block fill-opacity preview during slider drag.
- Shift+add graphic path → mixed selection while gesture active.
- Baseline fill opacity restored (±0.06).
- `history().gesturing` false after mixed shift-click.

M-b9 is **not** recorded as manual PASS.

---

## 3. Product scope delivered

- Canonical **mixed-kind** selection via Shift/Alt click algebra (`canonicalObjectClick.ts`).
- Mixed-operation guards (nudge, delete, copy, duplicate, resize handles, drag).
- **Fix 2:** Independent selection visualization (path/stroke chrome without edit UI); consistent toolbar count; block handle suppression when mixed.
- **Gate 30b:** `d5d0-ua1e1b-mixed-selection-user-path.ts` — regular `/` entry, real pointer/keyboard, visible chrome + CSS checks.

---

## 4. QA principles (binding for later slices)

See [implementation review § QA](diagram-lab-ua1e.1b-implementation-review.md) — C1–C4 (single owner, visualization ≠ edit, consistent feedback, user-path regression).

---

## 5. Transitional structures (not defects)

- Legacy id sets (`selected`, `selectedGraphicPathIds`, `selectedStrokeIds`) remain **derived** until UA1e.1g cutover.
- `selectionDomain` remains **interaction context** (marquee zone), not ownership.
- Cross-kind marquee / Select All → **UA1e.1c** only.

---

## 6. Regression (acceptance run)

Executed **2026-12-08** after diagnostic cleanup (no trace hooks; Gate 30 harness uses viewport nudge + stage-safe path clicks, no click retries):

- `npm run check`, `selfcheck`, `build` — PASS
- `scripts/run-gates-1-30-ua1e1b.ps1` — Gates **1–30** + Gate **30b** (preview) PASS
- Gate **30b** with `UA1E1_DEV_URL=http://localhost:5174` — PASS

**M-b9:** Gate **30 — G30-C4a** (appearance preview restore on mixed shift-add) — PASS in Gate 30 smoke.

---

## 7. Product checkpoint

Local product commit **`780668e`** (`UA1e.1b: mixed click selection, selection chrome, and Gate 30b user-path`). **No push.**