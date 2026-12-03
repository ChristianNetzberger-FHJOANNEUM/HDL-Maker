# PLD0 — Acceptance record

**Diagram Lab baseline (frozen for PLD work):** `6e04a88`  
**PLD packages:** uncommitted until PLD0.3 closeout checkpoint.

---

## PLD0.1 — Quarto pilot (RTC)

| Area | Result |
| --- | --- |
| Quarto project, `lab01.qmd`, offline HTML | **Accepted** |
| SVG validation gate (`validate_svgs.py`) | **Accepted** (Fix1 — XML invalid arrow in fixture) |
| Live Preview | **Confirmed** via PLD0.3 **F2-09** |

Manual checklist **P01–P09:** accepted with user PLD0.1 session (see `_PLD/README.md` workflow).

---

## PLD0.3 — Vue widgets in portable HTML

**User acceptance:** 2026-12-03 — **9/9 PASS**, 0 failures, 0 open.

| ID | Test | Result |
| --- | --- | --- |
| F2-01 | Plot fully visible, readable text | PASS |
| F2-02 | Sliders, log axis, independent plot instances | PASS |
| F2-03 | Matrix animation | PASS |
| F2-04 | Codetree animation | PASS |
| F2-05 | Morse generator + audio (user gesture) | PASS |
| F2-06 | Browser console clean | PASS |
| F2-07 | Isolated offline `file://` | PASS |
| F2-08 | `lab01.html` RTC content intact | PASS |
| F2-09 | Quarto Live Preview | PASS |

Technical detail: [pld0.3-vue-widgets-pilot.md](pld0.3-vue-widgets-pilot.md).

---

## PLD0.4a — Quiz investigation

**Investigation only** — not accepted for implementation.  
See [pld0.4a-quiz-architecture-investigation.md](pld0.4a-quiz-architecture-investigation.md).

---

## Architecture principles (accepted)

| Principle | Implementation |
| --- | --- |
| Reuse original Vue SFCs | `_PLD/components/*.vue` unchanged |
| Offline single HTML | Quarto `embed-resources` + inlined IIFE |
| Widget build | Isolated `_PLD/widget-build` (not Diagram Lab) |
| Runtime | Vue custom elements, **light DOM** (`shadowRoot: false`) |
| Production bundle | Vite `define` for `process.env.NODE_ENV` + `validate_widget_bundle.py` |
| Integration CSS | `pld-integration.css` + Quarto `styles.css` hosts |
| Diagrams | Validated SVG; Diagram Lab export path documented |

**Future consideration:** Light DOM allows Quarto/Typography CSS to interact with widget DOM — review per new widget.