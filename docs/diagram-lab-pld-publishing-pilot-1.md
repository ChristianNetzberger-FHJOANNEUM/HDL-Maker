# Diagram Lab — PLD Publishing Pilot 1 (DLP1)

**Status:** **Not accepted** (2026-12-04) — pilot Playwright/`foreignObject` export failed visually; Quarto embed OK. Report: [`_PLD/docs/dlp1-diagram-publishing-pilot.md`](../_PLD/docs/dlp1-diagram-publishing-pilot.md). **No commit.** Next: **D5e.0** [architecture](diagram-lab-d5e-native-svg-export-architecture.md); republication after **D5e.3**.  
**Priority:** Supports **primary** Diagram Lab; does not expand unrelated PLD scope.  
**Parent:** [scientific-content-authoring-architecture.md](scientific-content-authoring-architecture.md)

## Prerequisite

1. PLD0.4b-Fix6a user acceptance (typography + quiz readability).
2. Authorized Git checkpoint for PLD0.4b baseline.
3. **Do not** mix Fix6a typography work with DLP1 in one change set.

## Objective

End-to-end workflow: **Diagram Lab authoring → SVG → Quarto/PLD → standalone offline HTML**, using existing capabilities where possible.

### Integration stages

| Stage | Description | DLP1 scope |
| --- | --- | --- |
| **A** | Static SVG in PLD (`![...](diagrams/foo.svg){#fig-...}`) | **Implement** |
| **B** | Interactive read-only Diagram Lab viewer (Vue CE) | **Investigate only** in DLP1 |
| **C** | In-document diagram editing | Deferred |

## Phase 1 — Source inspection (before build)

Inspect Diagram Lab codebase and docs for **implemented** vs **roadmap**:

- SVG export path (D5e / presentation layer).
- Diagram JSON / project JSON.
- BPSK or other reference diagrams on disk.
- Math labels, embedded images, hierarchy in export.
- Existing viewer / presentation components reusable for stage B.

If SVG export is **missing or incomplete**, report blocker and propose a **narrow** Diagram Lab package — do not guess.

## Phase 2 — Static SVG pilot (when authorized)

1. Select **real** reference diagram (prefer BPSK demonstrator if export quality sufficient).
2. Preserve canonical `.diagram.json` (or project JSON) in repo.
3. Export/regenerate `.svg` via existing tooling.
4. Add `_PLD/RTC-Pilot/diagram-demo.qmd` (or dedicated doc — not mixed into unrelated lab narrative without user request).
5. Quarto: caption, `@fig-*` cross-ref, `width="100%"`, optional `.lightbox`.
6. `render.ps1`; validate embedded SVG (existing gates).

### Example authoring

```markdown
![BPSK communication system](diagrams/bpsk.svg){#fig-bpsk width="100%"}

The communication system shown in @fig-bpsk consists of a transmitter, a channel, and a receiver.
```

With `embed-resources: true`, SVG should inline into HTML (same pattern as `lab01` timing SVG).

## Workflow to document

1. Open diagram in Diagram Lab.  
2. Edit and save canonical source.  
3. Export SVG.  
4. Reference from QMD.  
5. `render.ps1` → open `dist/*.html`.  
6. Note whether Quarto live preview picks up SVG file changes (observational).

## Offline / PLD validation (DLP1-01 … 10)

| ID | Criterion |
| --- | --- |
| DLP1-01 | Real Diagram Lab diagram published in PLD |
| DLP1-02 | Appearance preserved |
| DLP1-03 | Math labels readable |
| DLP1-04 | Caption + `@fig` cross-reference |
| DLP1-05 | Responsive sizing |
| DLP1-06 | PLD width control still works |
| DLP1-07 | Isolated `file://` HTML |
| DLP1-08 | Canonical JSON retained |
| DLP1-09 | Workflow documented |
| DLP1-10 | `render.ps1` regression PASS |

Also verify: typography slider does not corrupt SVG; no external image deps when embedded.

## Stage B — Viewer investigation (documentation only in DLP1)

Deliverable: short design note (in this doc or appendix) covering:

- Reuse of Diagram Lab renderer vs duplicate engine.
- JSON load, fit/zoom/pan, hierarchy navigation, math, assets.
- Offline IIFE bundle constraints (compare `scientific-widgets` / PLD patterns).
- **No implementation** in DLP1.

Propose minimal package id (e.g. **DLP2**) with scope and dependencies from code inspection.

## Out of scope (DLP1)

- Markdown editor, PowerPoint importer, Ginko transform, new quiz types, Basin, new serialization format, broad Diagram Lab refactors, interactive viewer implementation.

## After DLP1 (user direction)

| Priority | Package |
| --- | --- |
| High | DLP2 interactive viewer + hierarchical navigation |
| High | Diagram Lab editor features |
| As needed | Obsidian/Ginko, PowerPoint migration |
| Deferred | Visual document editor |