# PLD0 — Acceptance record

**Diagram Lab baseline (frozen for PLD work):** `6e04a88`  
**PLD0.4b closeout checkpoint:** `eb2695b` (2026-12-04, local only — not pushed).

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

## PLD0.4b — Offline Ginko quiz pilot

**User acceptance (manual):** 2026-12-04 — **24 / 24 PASS**, **0 failures**, **0 open**.

| Area | Result |
| --- | --- |
| Layout and presentation | 6 / 6 PASS |
| Quiz functionality | 10 / 10 PASS |
| Portability | 4 / 4 PASS (incl. **C02** isolated offline HTML) |
| Regression and authoring | 4 / 4 PASS |

**Fix5 (manual):** F5-01…F5-10 **10 / 10 PASS** — width control, quiz state, widgets, offline.

Technical detail: [pld0.4b-offline-quiz-pilot.md](pld0.4b-offline-quiz-pilot.md), [pld-document-layout.md](pld-document-layout.md).

**Fix6:** not accepted — slider did not change visible typography (superseded by Fix6a).

### PLD0.4b-Fix6a — typography cascade + quiz readability

**User confirmation (2026-12-04):** interactive font-size control works; prior Fix6 defect resolved. User defers further typography polish to real teaching-material needs. Current PLD is sufficient for the Diagram Lab publishing pilot.

| Evidence | Result |
| --- | --- |
| User — font slider visible effect | **Confirmed** |
| Agent — prior root-cause analysis + cascade fix | **Verified** (Bootstrap `:root` override) |
| `render.ps1` (Quarto, layout, quiz structure, self-contained) | **PASS** |
| F6a fine-grained manual matrix (F6a-01…12) | **Not re-run** — user waived full manual series; residual items listed in [pld0.4b-offline-quiz-pilot.md](pld0.4b-offline-quiz-pilot.md) |

**Fix6a accepted for closeout** on user confirmation + regression PASS (not a literal 12/12 manual sign-off).

**Next:** [Diagram Lab PLD Publishing Pilot 1](../../docs/diagram-lab-pld-publishing-pilot-1.md) after PLD0.4b Git checkpoint.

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