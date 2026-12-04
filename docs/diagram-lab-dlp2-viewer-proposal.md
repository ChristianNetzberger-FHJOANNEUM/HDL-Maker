# DLP2 — Interactive Diagram Lab viewer (proposal)

**Status:** Updated after DLP1 failure + D5e.0 — **not authorized for implementation**.  
**Parent:** [diagram-lab-pld-publishing-pilot-1.md](diagram-lab-pld-publishing-pilot-1.md) · **D5e:** [diagram-lab-d5e-native-svg-export-architecture.md](diagram-lab-d5e-native-svg-export-architecture.md)

## Goal

Embed a **read-only**, **offline-capable** Diagram Lab diagram in PLD HTML with zoom, pan, fit-to-view, and **hierarchical navigation** — reusing the **same** document model and renderer as the editor, without shipping the full editor chrome.

## Source inspection summary (Dec 2026)

| Area | Finding | Reuse for DLP2 |
| --- | --- | --- |
| **D5e sheet SVG export** | **D5e.1** headless `exportSheetSvg` implemented (user acceptance pending). DLP1 pilot (`foreignObject`) remains deprecated evidence. | DLP2 reuses `diagramPresentationBuild` + `exportPresentationCache` / `symbolFaceSvg` |
| **Document model** | `parseProject` / `serializeProject`, `DiagramDocument` in `diagram-lab/src/core/` | **Yes** — load JSON in viewer |
| **Presentation** | `diagramPresentationBuild.ts`, `buildAllFlowNodes`, wires/labels | **Yes** — same hooks as `DiagramStage` |
| **Live rendering** | `DiagramStage.vue` + `BlockNode.vue` + `SymbolFace.vue` + `svg.world` | **Extract**, not duplicate |
| **Math** | `mathRender.ts` + MathJax SVG cache on labels/blocks (A2-P3) | **Yes** — same pipeline |
| **Assets** | Base64 in JSON (`assets.ts`, `assetDataUrl`) | **Yes** — already offline |
| **Hierarchy** | `navigate.ts`, `DocumentSessions`, breadcrumbs in UI | **Viewer needs** sheet switch + drill-down API from `component.ts` |
| **Viewport** | Vue Flow + `FlowBridge`, `contentBounds`, fit token | **Yes** — read-only pan/zoom |
| **Benchmark driver** | `__C2E_DRIVER__` + `openProjectJson` | Dev/test only — not for PLD bundle |

**Anti-patterns (explicit):** second diagram schema, re-implementing wires in Canvas, embedding full `DiagramStage` toolbar/properties, or using KaTeX HTML where MathJax SVG is required for export parity.

## Proposed package: DLP2

### Scope (minimal V1)

**Prerequisite:** D5e presentation extraction (`symbolFaceSvg.ts` / theme constants) — same code path as native export where possible.

1. **`pld-diagram-viewer` custom element** (mirror `pld-ginko-quiz` pattern under `_PLD/widget-build/`).
2. **Vue submodule** `DiagramViewerShell.vue` — read-only: `buildAllFlowNodes`, wires, labels; **no** full `DiagramStage` toolbar/properties; **no** Playwright.
3. **Inputs:** `project-json` URL or inline `<script type="application/json" id="...">` (same pattern as quiz payloads).
4. **Features V1:** fit on load, wheel zoom, drag pan, resize observer on host width, **one** instance per CE.
5. **Hierarchy V1.1:** double-click / UI control to push child sheet; breadcrumb pop (reuse `navigate.ts` tree).

### Build and offline

- Vite IIFE bundle like `scientific-widgets.js` / `quiz-widgets.js`.
- MathJax chunk lazy-loaded or split (editor already ships ~1.6 MB gzip math chunk).
- `embed-resources: true` in Quarto inlines CE + JSON.

### Files likely touched (when authorized)

| Repo area | Change |
| --- | --- |
| `diagram-lab/src/view/` | `DiagramViewerShell.vue` (read-only façade) |
| `diagram-lab/src/core/` | Optional `loadProjectFromJson` helper (no schema change) |
| `_PLD/widget-build/` | `vite.diagram.config.ts`, `main-diagram.ts`, CE registration |
| `_PLD/RTC-Pilot/` | `diagram-demo.qmd` stage B embed, validators |

### Out of scope for DLP2 V1

Animation, signal-flow simulation, in-document editing, Obsidian/Ginko hosts, PowerPoint.

## Dependencies and ordering

1. **D5e** proper vector export remains valuable for print/PDF; DLP2 viewer is the interactive path.
2. Stabilize read-only mode guards in `DiagramStage` (gesture/edit hooks gated) before extraction.
3. Performance: reuse OPT-4.1 scoped presentation where possible for large sheets.

## Acceptance sketch (when freigabe)

| ID | Criterion |
| --- | --- |
| DLP2-01 | Load BPSK sender + full project JSON offline |
| DLP2-02 | Zoom/pan/fit match editor framing |
| DLP2-03 | Hierarchy drill on full reference |
| DLP2-04 | Math labels readable |
| DLP2-05 | Multiple CE instances on one QMD |
| DLP2-06 | `render.ps1` PASS + isolated `file://` |

## Blockers

- No read-only viewer module exists today — requires **authorized** Diagram Lab view-layer package (not DLP1).
- Bundle size budget for MathJax + Vue Flow in PLD HTML must be agreed (multi‑MB acceptable for lab pilots).