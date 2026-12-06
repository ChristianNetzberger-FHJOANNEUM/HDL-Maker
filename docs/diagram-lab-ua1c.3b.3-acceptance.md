# Diagram Lab — UA1c.3b.3 Multi-Path Marker Appearance

**Status:** **ACCEPTED** (2026-12-06) — manual **10/10** prüfbar **PASS**, **1** nicht prüfbar, **0** Fehler, **0** produktive Korrekturschleifen. **Not pushed.**

**Architecture:** Variant B — `graphicPathMarkerAppearance.ts`  
**Product parent:** `605e8c0` (`docs(diagram-lab): UA1c.3b.3 preflight and universal selection roadmap`)  
**Product checkpoint:** see §Git after close.

---

## Manual acceptance matrix M3b3

| ID | User action | Expected result | Result |
| --- | --- | --- | --- |
| **M3b3-1** | 3 open paths, mixed start shapes → **Diamond** → Undo | Batch diamond; individual size/mode preserved; undo restores three individuals | **PASS** |
| **M3b3-2** | Mixed start sizes → live preview + commit | All markers update; one history step | **PASS** |
| **M3b3-3** | Mixed start size modes → **Stroke-relative** all | Modes change; numeric sizes unchanged | **PASS** |
| **M3b3-4** | Partial start markers → **Circle** | Shape on all; size/mode when all have marker; prior params kept | **PASS** |
| **M3b3-5** | Multi → Start **None** | All start markers removed; end unchanged | **PASS** |
| **M3b3-6** | Edit **start** only | **End** markers unchanged per path | **PASS** |
| **M3b3-7** | Open + closed selection | No marker UI; closed markers unchanged | **PASS** |
| **M3b3-8** | Locked path in multi → marker size | Appearance OK; lock/geometry preserved | **PASS** |
| **M3b3-9** | **Esc** during marker size spinbox | *See §M3b3-9 below* | **NICHT PRÜFBAR** |
| **M3b3-10** | Duplicate, paste, export SVG | Marker fields preserved; export consistent | **PASS** |
| **M3b3-11** | Distinct stroke colours/opacities | Marker paint follows each line (D2) | **PASS** |

### M3b3-9 — user observation and policy

Once a value is entered in the marker **size** spinbox, the change is **visually immediate** (sheet-local **preview** via `@input` → `appearanceGestureHost.preview`). In normal use, **Esc** after the field has already applied preview is hard to distinguish from **Undo** after an implicit **Enter** / **blur** commit (`finishGesture`).

**Binding policy:** No additional spinbox Esc semantics for already-committed numeric edits. **Undo** is the natural reversal for completed operations. **Esc** remains for **in-flight** gestures (preview active, `history.gesturing === true`).

### Automated cancellation check (Gate 25)

Gate 25 **Esc** block (post–acceptance tightening) asserts a **real open preview**, not a post-commit undo substitute:

1. Baseline committed size **9** on all selected starts.
2. Focus spinbox, **Ctrl+A**, type **11** — must leave `history.gesturing === true`, `history.past` unchanged, doc preview size **~11**.
3. **Esc** — `gesturing === false`, `past` unchanged, doc size back to **9**.

**Result:** **PASS** — automated test matches intended lifecycle (`AppearanceWidthControl` + `useAppearanceNumericGesture` + `createAppearanceContinuousGesture`). Manual M3b3-9 remains **nicht prüfbar** without changing product behaviour.

---

## Bilanz

| Metric | Value |
| --- | ---: |
| Manuell prüfbar bestanden | **10/10** |
| Nicht prüfbar | **1** (M3b3-9) |
| Funktionale Fehler | **0** |
| Produktive Korrekturschleifen | **0** |
| Automated gates | **25/25 PASS** |
| Neue Zustandsvariablen | **0** |
| `DiagramStage.vue` (physical vs `726d729`) | **+22** |

---

## Automated regression — gates 1–25

**Verified:** 2026-12-06 — fresh `npm run build`; gates **1–25** **25/25 PASS**.

| # | Gate | Result |
| ---: | --- | --- |
| 1 | `npm run check` | **PASS** |
| 2 | `npm run selfcheck` | **PASS** |
| 3 | `npm run build` | **PASS** |
| 4 | `npm run verify:d5e` | **PASS** |
| 5 | `npm run verify:d5e-visual` | **PASS** |
| 6–21 | [UA1c.3a](diagram-lab-ua1c.3a-acceptance.md) scripts | **PASS** |
| 22 | `d5d0-ua1c3b1-multi-path-line-appearance.ts` | **PASS** (multi-open marker UI — 3b.3 alignment) |
| 23 | `d5d0-ua1c3b2-multi-path-fill-appearance.ts` | **PASS** |
| 24 | `d5d0-interaction-stability-regression.ts` | **PASS** |
| 25 | `d5d0-ua1c3b3-multi-path-marker-appearance.ts` | **PASS** (incl. open-preview Esc) |

---

## §5 Quantitative closure (vs product parent `726d729`)

Physical lines / `git diff 726d729` on product checkpoint (commit `feat(diagram-lab): UA1c.3b.3 …`).

| Class | Detail |
| --- | ---: |
| **New core** | `graphicPathMarkerAppearance.ts` — **156** LOC |
| **New export selfcheck** | `ua1c3b3GraphicPathMarkerSelfcheck.ts` — **65** LOC (test) |
| **Gate 25 script** | **~375** LOC (test; includes Esc assertions) |
| **Gate 22 delta** | **+3 / −1** (expectation only) |
| **Changed product** | `DiagramStage.vue` **+26 / −4** (physical **10 281 → 10 303**) |
| | `AppearancePathMarkersSection.vue` **+110 / −83** |
| | `GraphicPathAppearancePanel.vue` **+33 / −2** |
| | `graphicPathSelectionAppearance.ts` **+12 / −1** |
| **Net product (numstat sum)** | **+337 / −90 → +247** |
| **Test LOC (new + gate 22)** | **~443** |
| **New state variables** | **0** |
| **New parallel engines** | **0** |

**Preflight Variant B:** core **156** (estimate 90–130); Stage **+22** (estimate +12–25); tests **~443** (estimate 320–480); state **0**.

**Reused:** `appearanceScalar.ts`, line/fill adapter pattern, `GraphicPathAppearancePanel`, `AppearancePathMarkersSection`, `useAppearanceNumericGesture`, `appearanceGesture`, `setGraphicPathStyle`, transactions/history, `buildGraphicPathMarkerPlan` / SVG export.

---

## Not in scope

Marker line trimming, new marker shapes, user SVG markers, wire-marker migration, bus-width markers, mid/repeated markers, universal selection, object groups, text objects, drawing presets, property engine, animation, UA1c.3b.4+.