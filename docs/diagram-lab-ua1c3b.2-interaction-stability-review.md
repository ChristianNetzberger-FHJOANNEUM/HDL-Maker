# Diagram-Lab — UA1c.3b.2 Interaction Stability Review (UA1e input)

**Status:** Accepted as architecture basis for **Fix2** (2026-12-06). **Not** a UA1e implementation charter.

**Related:** [diagram-lab-ua1c.3b.2-acceptance.md](diagram-lab-ua1c.3b.2-acceptance.md), [diagram-lab-ua1e-universal-selection-architecture-review.md](diagram-lab-ua1e-universal-selection-architecture-review.md) (US-01…12), [diagram-lab-mixed-selection-architecture.md](diagram-lab-mixed-selection-architecture.md).

---

## Summary for UA1e

Graphic-path interaction today is **handler-local** in `DiagramStage.vue`: pointer targets set DOM cursors; gesture handlers may **re-hit-test** geometry and override intent (resize→move). Modifier semantics use **`interactionPolicy.pointerShiftKey`** (DOM-only) plus **`blockDragMode`**. There is **no** canonical `EditorSelection` or single gesture-arbitration module yet (US-01, US-02).

Fix2 removes the worst override (resize body-redirect) and **eliminates** clipboard one-shot Shift suppression in favour of **native modifier state**.

---

## Confirmed defect A — Resize vs move

| Item | Detail |
| --- | --- |
| **Symptom** | Resize cursor on handle; drag translates (move/duplicate). |
| **Cause** | `onGraphicPathResizeStart` body-redirect via `selectedGraphicPathAtStroke` + `graphicPathAtPoint` (16 px screen corridor). |
| **Baseline** | Present on product checkpoint `994e49b`; not introduced by 3b.2 fill. |
| **Fix2a** | Body-redirect removed from resize-handle `pointerdown`; handle always starts `graphicPathResizeDrag`. |

**Invariant impact:** I-01, I-02, I-03, I-04 failed before Fix2a.

---

## Confirmed defect B — Modifier semantics after paste (Fix1)

| Item | Detail |
| --- | --- |
| **Symptom** | F1-7: intentional Shift+duplicate after paste became move. |
| **Cause** | `suppressShiftDuplicateAfterClipboardSelection` one-shot flag (editor state), **not** Chromium-only sticky Shift. |
| **Fix1 role** | Masked duplicate when Shift remained down through paste+drag; violated **I-05**. |
| **Fix2b** | Flag and `shiftKeyForDuplicateGesture` **removed**; `pointerShiftKey(event)` in policy; clipboard adopt keeps gesture reset only. |

**Event-trace conclusion:** In headless Playwright, `PointerEvent.shiftKey` / `getModifierState('Shift')` match keyboard `down`/`up` when sequenced correctly. Gate 23 **F1-1** was corrected to **Shift release → paste → move** (M3b2-10 user repro). Gate 24 covers **fresh Shift after paste → duplicate** and **Shift held through C/V → duplicate**.

---

## IST architecture map (abbreviated)

| Area | Modules | SoT | Risk |
| --- | --- | --- | --- |
| Pointer/keyboard | `DiagramStage`, `interactionPolicy` | DOM events + `spaceHeld` | No Shift keyup tracking |
| Hit-test | SVG targets + `graphicPathAtPoint` | Dual (DOM + geometry) | Override paths |
| Gestures | Per-handler state machines | Many `*Drag` refs | No shared intent |
| Lifecycle | `gestureLatch`, `adoptSelectionAfterClipboard` | View | Good reset on paste |
| Transactions | `edits()`, `edit.ts` | Core | Stable |

**Existing assets to extend in UA1e:** `interactionPolicy.ts`, `gestureGuard.ts`, `adoptSelectionAfterClipboard` pattern (without paste-only move).

---

## Interaction invariants I-01…I-10 (target)

| ID | Post-Fix2 expectation |
| --- | --- |
| I-01 | Resize handle cursor ↔ resize gesture |
| I-02 | Handle priority over body re-hit at same point |
| I-03 | Intent fixed at gesture start |
| I-04 | No mid-gesture intent swap |
| I-05 | Clipboard does not remap Shift meaning |
| I-06 | Same ops after auto/manual select (gesture + eligibility) |
| I-07 | Lock = eligibility not alternate gesture stack |
| I-08 | Cancel/focus/paste leave clean latch |
| I-09 | Single history engine |
| I-10 | HDL semantics untouched |

---

## Regression

**Gate 24:** `npx tsx scripts/d5d0-interaction-stability-regression.ts` — standing interaction matrix (resize, clipboard/modifier, stroke/block smoke, vertex).

**Gate 8 interaction (UA1b.3):** Classification **B** — the legacy multi Shift+duplicate anchor `worldToClient(path0 midpoint)` coincided with the collective **`n` resize handle** on fixture `ua1b3/graphic-path-ops`. Baseline `994e49b` **PASS** relied on **resize→body redirect** (non-corner handles included). Fix2 **FAIL** at that anchor was **correct product semantics** (I-01). Gate 8 multi duplicate re-anchors to validated **path body**; Gate 24 adds **overlap N+Shift → resize, not duplicate** on the same fixture geometry.

**UA1e test rule:** Ambiguous geometry requires asserting the **top** pointer target before `pointerdown`, not merely that a desired target exists deeper in `elementsFromPoint`.

**Diagnostic note:** `graphicPathShiftPhase=toggle` observed at the old handle anchor under Fix2 is consistent with sub-threshold / wrong-intent duplicate cancellation; not treated as a product defect when body-targeted duplicate passes Gates 8 and 24.

---

*End of interaction stability review (durable UA1e reference).*