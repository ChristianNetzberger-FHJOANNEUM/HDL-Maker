# Diagram-Lab — UA1b.4 Freehand Object Editing

**Status:** **ACCEPTED** (manual + automated regression complete). **Not pushed.**

**Scope:** Whole-`Stroke` object operations — move, resize, multi-select (`selectionDomain: 'strokes'`), clipboard, duplicate, nudge, lock, delete, undo — while preserving pressure samples and constant brush `size` on geometry resize.

**Checkpoint:** Local commits prepared (docs signal-runtime addendum + feature); see §8. Parent chain includes `4ed17f1` (parametric vision base) and `5583e38` (UA1b.3).

---

## 1. Manual acceptance — **ACCEPTED**

### 1.1 Hauptmatrix M1–M8 (8/8 PASS)

| ID | Scenario | Original | Final |
| --- | --- | --- | --- |
| M1 | Move + Undo | PASS | **PASS** |
| M2 | Shift+drag duplicate | PASS | **PASS** |
| M3 | Multi-select move | PASS | **PASS** |
| M4 | Resize (brush constant) | PASS | **PASS** |
| M5 | Keyboard nudge + grid | **FAIL** | **PASS** (Fix A) |
| M6 | Clipboard Ctrl+C/V | **FAIL** | **PASS** (Fix B) |
| M7 | Lock + wire convert | **FAIL** | **PASS** (Fix C, incl. C3 wire) |
| M8 | Cancel / delete / persist | PASS | **PASS** |

### 1.2 Fix A — Grid nudge (6/6 PASS) **ACCEPTED**

| ID | Scenario | Result |
| --- | --- | --- |
| A1 | Off-grid stroke, snap on | **PASS** |
| A2 | Four arrow directions | **PASS** |
| A3 | Repeated nudge | **PASS** |
| A4 | Multi-select relative layout | **PASS** |
| A5 | Undo/Redo | **PASS** |
| A6 | Body-move, snap on (control) | **PASS** |

**Failure (original):** `nudgeStrokes` applied `snapValue` per sample → ink distortion.  
**Fix:** `nudgeStrokeSnapshotsWithObjectSnap` — object translation; shared `collectiveTranslateStrokeSnapshots`.

### 1.3 Fix B — Clipboard (4/4 PASS) **ACCEPTED**

| ID | Scenario | Result |
| --- | --- | --- |
| B1 | Ctrl+C / Ctrl+V single stroke | **PASS** |
| B2 | Multi-stroke copy/paste | **PASS** |
| B3 | OS clipboard round-trip | **PASS** |
| B4 | Paste copy again / stacking | **PASS** |

**Failure (original):** `onWindowCopy` / Ctrl+C ignored stroke-only selection.  
**Fix:** Include `selectedStrokeIds` in copy guards; `Fragment.strokes` pipeline unchanged.

### 1.4 Fix C — Lock inspector (6/6 PASS) **ACCEPTED**

| ID | Scenario | Result |
| --- | --- | --- |
| C1 | Inspector on stroke select | **PASS** |
| C2 | Lock blocks move/resize/nudge/delete | **PASS** |
| C3 | Lock blocks wire convert | **PASS** |
| C4 | Alt+click locked stroke | **PASS** |
| C5 | Mixed lock toggle | **PASS** |
| C6 | Lock persists save/reload | **PASS** |

**Failure (original):** Lock only in toolbar; no Properties inspector.  
**Fix:** `strokeInspector` panel + existing `setStrokesLocked` / gesture guards.

**Nachabnahme gesamt:** 16/16 PASS. **Keine offenen funktionalen Abnahmepunkte.**

---

## 2. Automated regression — **11/11 PASS**

Last agent run after Fix B/C code (no product-code changes after that run; acceptance doc only).

| # | Gate | Result |
| --- | --- | --- |
| 1 | `npm run check` | **PASS** |
| 2 | `npm run selfcheck` (+ `ua1b4StrokeSelfcheck`) | **PASS** |
| 3 | `npm run build` | **PASS** |
| 4 | `npm run verify:d5e` | **PASS** |
| 5 | `npm run verify:d5e-visual` | **PASS** |
| 6 | `d5d0-ua1b-graphic-path-smoke.ts` | **PASS** |
| 7 | `d5d0-ua1b2-graphic-path-edit-smoke.ts` | **PASS** |
| 8 | `d5d0-ua1b3-graphic-path-ops-smoke.ts` | **PASS** |
| 9 | `d5d0-freehand-regression.ts` | **PASS** |
| 10 | `d5d0-g1g2-group-workflow-check.ts` | **PASS** |
| 11 | `d5d0-ua1b4-stroke-ops-smoke.ts` | **PASS** |

---

## 3. Quantitative architecture observation (UA1b.4 closeout)

Measured on accepted tree (2026-12-05). Preflight estimate was ~250–400 lines **core** + ~350–550 **DiagramStage** if mirrored from UA1b.3 — not independently verified at preflight time.

### 3.1 New / extended modules

| Area | Files | ~Lines | Role |
| --- | --- | ---: | --- |
| Stroke geometry | `strokeObjectEdit.ts` | 211 | Snapshots, bounds, resize, **object-snap nudge** |
| Collective | `strokeCollectiveEdit.ts` | 157 | Multi-stroke resize / translate |
| Regression | `ua1b4StrokeSelfcheck.ts` | 202 | Core + clipboard + nudge rigidity |
| Browser | `d5d0-ua1b4-stroke-ops-smoke.ts` | ~115 | Move + undo smoke |
| **Core subtotal (new)** | | **~570** | Within preflight core band |

| Touch | Files | Δ lines (git stat) |
| --- | --- | ---: |
| Stage integration | `DiagramStage.vue` | **+828** / −65 (mirror graphic-path gestures) |
| Fragment / commands | `edit.ts`, `commands.ts`, … | **~80** |
| Styles | `style.css` | +24 (resize chrome) |

`DiagramStage.vue` **~9 900** physical lines post-UA1b.4 (was ~8k at UA1b architecture note). Stroke object ops added **parallel** gesture blocks (`strokeBodyDrag`, `strokeResizeDrag`) alongside graphic-path equivalents — intentional UA1b pattern, not a shared abstraction.

### 3.2 What modularization already buys us

| Mechanism | Stroke reuse |
| --- | --- |
| `TransactionManager` + `edits().preview` / `execute` | Yes — move/resize/nudge |
| `blockDragMode`, `duplicateDragMoved`, document gesture latch | Yes — body + Shift duplicate |
| `Fragment` + `pasteFragment` / `capture*Fragment` | Yes — `strokes[]` payload |
| `resizeBox` / `scaleWorldVerticesFromInteractionBox` | Yes — collective resize |
| `selectionDomain` | **Third** domain (`strokes`) — same pattern as `graphicPaths` |
| Pure core selfchecks | Yes — no browser required for nudge/clipboard |

### 3.3 UA1e implications (observation only — no work authorized)

| Topic | UA1b.4 state | UA1e pressure |
| --- | --- | --- |
| Selection | Mutually exclusive domains (blocks / paths / strokes) | Must merge hit-testing + marquee + clipboard |
| Gestures | ~2× Vue wiring (path + stroke) | Candidate for **typed handlers**, not necessarily one mega-class |
| Snapping | **Object-snap** for strokes/paths/blocks; **point-snap** for vertices/wires | Documented distinction; mixed move must use object-snap |
| Lock | Per-type inspector + `set*Locked` | Could share mixed lock UI later |
| Duplicate code | `collectiveTranslateStrokeSnapshots` duplicated in `strokeObjectEdit` + `strokeCollectiveEdit` | Low-cost dedupe possible; not required for UA1b.4 |

**Conclusion:** UA1b.4 validates the **core-first + thin stage mirror** strategy. All three Fix1 issues were **local** (nudge snap, copy guards, inspector UI). No schema revolution. UA1e will mainly stress **selection union** and **DiagramStage** size — not stroke geometry in core.

---

## 4. Implementation summary

| Area | Behaviour |
| --- | --- |
| Hit-test | Ink `.ink` silhouette; bbox for marquee/resize only |
| Resize | Sample coordinates only; `size` / `pressure` unchanged |
| Nudge | `nudgeStrokeSnapshotsWithObjectSnap` |
| Clipboard | `captureStrokeFragment`; OS + in-memory clip |
| Lock | `Stroke.locked`; inspector + toolbar; convert/move guards |
| Wire convert | Single selection; locked rejected |

---

## 5. Sign-off

| Party | Result | Date |
| --- | --- | --- |
| User manual (M1–M8, A1–A6, B1–B4, C1–C6) | **ACCEPTED** | 2026-12-05 |
| Agent regression 11/11 | **PASS** | 2026-12-05 |
| **UA1b.4 milestone** | **ACCEPTED** | 2026-12-05 |

---

## 6. Next milestone

**UA1c — Appearance** (preflight first): semantic stroke/fill, widths, patterns, transparency, markers — see [parametric graphics vision](diagram-lab-parametric-graphics-and-presentation-vision.md). No animation engine in UA1c scope.

---

## 7. Git hygiene (checkpoint prep)

**Exclude from commits:** `.worktrees/`; `diagram-lab/fixtures/ua1b3/ua1b3-editing-workcopy.diagram.json`; `diagram-lab/fixtures/d5e-fix3/artwork-completeness.diagram.json` (regenerated IDs from `materialize:d5e-fix3` during gate runs — not UA1b.4).

**Already on `main` (not pushed):** `5583e38` UA1b.3; `4ed17f1` parametric vision **base**.

---

## 8. Prepared commits (not executed)

### Commit 1 — docs: signal & event runtime vision addendum

| File |
| --- |
| `docs/diagram-lab-parametric-graphics-and-presentation-vision.md` |
| `docs/diagram-lab-strategic-vision.md` |

```
docs: add optional signal and event runtime vision (§5.3)

Qt-like signals/slots and external adapters as presentation-stack specialization only. No implementation scope. Cross-reference from strategic vision.
```

### Commit 2 — feat: UA1b.4 freehand object editing

| File |
| --- |
| `diagram-lab/src/core/strokeObjectEdit.ts` |
| `diagram-lab/src/core/strokeCollectiveEdit.ts` |
| `diagram-lab/src/core/arrangement.ts` |
| `diagram-lab/src/core/clipboardFragment.ts` |
| `diagram-lab/src/core/commands.ts` |
| `diagram-lab/src/core/document.ts` |
| `diagram-lab/src/core/edit.ts` |
| `diagram-lab/src/core/selfcheck.ts` |
| `diagram-lab/src/export/ua1b4StrokeSelfcheck.ts` |
| `diagram-lab/src/style.css` |
| `diagram-lab/src/view/DiagramStage.vue` |
| `diagram-lab/fixtures/ua1b4/stroke-ops.diagram.json` |
| `diagram-lab/scripts/d5d0-ua1b4-stroke-ops-smoke.ts` |
| `docs/diagram-lab-ua1b.4-acceptance.md` |
| `docs/diagram-lab-ua1b-graphic-path-architecture.md` |

```
feat(diagram-lab): UA1b.4 freehand stroke object editing and Fix1

Stroke-only selection domain, move/resize, clipboard, lock inspector, object-snap nudge. Core strokeObjectEdit/strokeCollectiveEdit, Fragment.strokes, regression selfcheck and browser smoke. Manual acceptance 24/24 including Fix A/B/C.
```

**After both commits:** `main` will be **4 commits** ahead of `origin/main`. Push only when explicitly requested.