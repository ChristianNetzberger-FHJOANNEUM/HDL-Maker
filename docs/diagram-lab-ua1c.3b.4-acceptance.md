# Diagram Lab — UA1c.3b.4 Multi-Stroke Appearance

**Status:** **ACCEPTED** (2026-12-07) — manual **8/8 PASS**, **0** produktive Korrekturschleifen, **0** manuelle Fehler. **Not pushed.**

**Architecture:** Variant B — [`freehandStrokeAppearance.ts`](../diagram-lab/src/core/appearance/freehandStrokeAppearance.ts) ([preflight](diagram-lab-ua1c.3b.4-architecture-preflight.md))  
**Docs parent at implementation:** `8bb7cf9` (3b.4 preflight)  
**Product checkpoint:** see §Git after close.

---

## Manual acceptance matrix M3b4

| ID | Concrete user action | Expected result | Result |
| --- | --- | --- | --- |
| **M3b4-1** | Select **3** freehand strokes with different brush colours. Inspector shows **Mixed** on colour. Pick a new brush colour (e.g. red `#cc0000`). **Undo** once. | All three strokes receive the new colour in one history step. **Undo** restores each stroke’s previous colour individually. | **PASS** |
| **M3b4-2** | Select **3** strokes with different brush sizes. Inspector shows mixed size. Set brush size to **12** (Enter or blur to commit). Inspect model or silhouette. | All three `size` fields become **12**; ink outline widens/narrows accordingly. **`points` and `pressure` arrays unchanged** per stroke. | **PASS** |
| **M3b4-3** | Select **3** strokes with different opacities. Drag opacity slider with live preview. Release to commit. | All three strokes preview during drag; **one** history step on commit; individual baselines restored on undo. | **PASS** |
| **M3b4-4** | Multi-select including a **locked** stroke (Fix1). Batch-change opacity or colour. Try **move** locked stroke. | Locked stroke receives appearance batch; **lock** unchanged; **move/delete** policies unchanged for locked geometry. | **PASS** |
| **M3b4-5** | Begin brush-size or opacity edit (preview visible). Press **Esc** before commit; alternatively switch selection mid-opacity drag. | **Esc** cancels open gesture only (`gesturing` false, no history step). Committed values need **Undo**, not Esc. Selection change aborts in-flight opacity preview without commit. | **PASS** |
| **M3b4-6** | After editing appearance, **Duplicate** (Ctrl+D) and **clipboard** paste (Ctrl+C/V). | New strokes copy **colour, size, opacity** from sources. | **PASS** |
| **M3b4-7** | Save/reload project JSON; **Export SVG** for sheet with edited strokes. | Reload preserves fields; exported ink `fill` / `fill-opacity` matches stage effective paint. | **PASS** |
| **M3b4-8** | **Single** stroke selected → **Reset appearance**. Multi-select **3** strokes. | Single reset restores defaults for that stroke only. **No** reset button effect for N>1 (unchanged policy). | **PASS** |

No additional manual cases beyond M3b4-1…8 are required for this slice.

---

## Bilanz

| Metric | Value |
| --- | ---: |
| Manuell bestanden | **8/8** |
| Funktionale Fehler | **0** |
| Produktive Korrekturschleifen | **0** |
| Automated gates | **26/26 PASS** |
| Neue Zustandsvariablen | **0** |
| Neue Parallel-Engines | **0** |
| `DiagramStage.vue` (physical) | **10 303 → 10 320** (**+17**) |

---

## Automated regression — gates 1–26

**Verified (agent):** 2026-12-06 — fresh `npm run build`; gates **1–26** **26/26 PASS**.  
**Verified (user acceptance):** 2026-12-07 — manual sign-off; gates unchanged.

| # | Gate | Result |
| ---: | --- | --- |
| 1 | `npm run check` | **PASS** |
| 2 | `npm run selfcheck` | **PASS** |
| 3 | `npm run build` | **PASS** |
| 4 | `npm run verify:d5e` | **PASS** |
| 5 | `npm run verify:d5e-visual` | **PASS** |
| 6–21 | [UA1c.3a](diagram-lab-ua1c.3a-acceptance.md) scripts | **PASS** |
| 22 | `d5d0-ua1c3b1-multi-path-line-appearance.ts` | **PASS** |
| 23 | `d5d0-ua1c3b2-multi-path-fill-appearance.ts` | **PASS** |
| 24 | `d5d0-ua1c3b3-multi-path-marker-appearance.ts` | **PASS** |
| 25 | `d5d0-interaction-stability-regression.ts` | **PASS** |
| 26 | `d5d0-ua1c3b4-multi-stroke-appearance.ts` | **PASS** |

Gate **26** includes open-preview **Esc** on brush size, selection-change abort during opacity drag, opacity **0**, geometry preservation, control stroke, reload, clipboard, duplicate, export.

---

## §5 Quantitative closure (vs product parent `69fc81e`)

| Class | Detail |
| --- | ---: |
| **New core** | `freehandStrokeAppearance.ts` — **53** LOC |
| **New adapter** | `strokeSelectionAppearance.ts` — **8** LOC |
| **Changed product** | `DiagramStage.vue` **+32 / −14** (physical **10 303 → 10 320**, **+17**) |
| | `StrokeAppearancePanel.vue` **+37 / −7** |
| **Net product (tracked delta + new core)** | **≈ +107** LOC |
| **New test** | Gate 26 script **242**; `ua1c3b4FreehandStrokeAppearanceSelfcheck.ts` **47** |
| **selfcheck wiring** | **+3** |
| **New state variables** | **0** |
| **New parallel engines** | **0** |

**Preflight:** core **70–110** → **61** (core+adapter); Stage **+10–20** → **+17**; tests **280–400** → **~289** — within band.

**Reused:** `appearanceScalar.ts`, `AppearanceColorField`, `AppearanceWidthControl`, `AppearanceOpacityControl`, `useAppearanceNumericGesture`, `appearanceGestureHost`, `setStrokeAppearance`, `inkPaintFromStroke`, live-opacity map (extended to N stroke targets).

---

## §Git

| Commit | Parent | Message |
| --- | --- | --- |
| `6c93670` | `8bb7cf9` | `feat(diagram-lab): UA1c.3b.4 multi-stroke appearance` |