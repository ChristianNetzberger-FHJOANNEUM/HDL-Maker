# Viewer, Export, Obsidian, and Ginko — Integration Roadmap

**Status:** Planning (2026-12-02). **No implementation.**  
**Preserves:** Existing **D5e** (export) and **D5f** (Vue library / viewer) milestones in [diagram-editor-roadmap.md](diagram-editor-roadmap.md).

**Related (vision only, no implementation):** [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md), [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md).

---

## 1. Principle

**One presentation pipeline** for editor, standalone viewer, SVG export, and host embeds — geometry, labels, LaTeX, symbol artwork, arrowheads aligned ([diagram-lab-application-pilots.md](diagram-lab-application-pilots.md)).

Avoid parallel arrow/label renderers per host.

Future **hierarchical presentation mode** (overview + content viewport, no duplicate slide deck) — [diagram-lab-hierarchical-content-and-presentation-vision.md](diagram-lab-hierarchical-content-and-presentation-vision.md).

---

## 2. Viewer capabilities (incremental)

| Version | Features | Hosting |
| --- | --- | --- |
| **V1** | Static diagram, symbols, wires, labels, math, embedded images | Browser bundle from D5f; no FastAPI |
| **V2** | Pan/zoom, hierarchy nav, optional muted media playback | Same |
| **V3** | Interactive sim hooks | Post-executable ADR work |

**Export note:** Ordinary SVG/PDF may **not** preserve video/audio playback — use poster snapshots (proposed).

---

## 3. D5e / D5f alignment

| Milestone | Role in scientific authoring |
| --- | --- |
| **D5e** | Sheet SVG (+ manifest metadata) for scriptum/Webskriptum |
| **D5f** | Packaged read-only surface + shared presentation module |

**Verified dependency:** Math labels already route through render service (A2-P3 selfcheck).

**Open:** SVG embedding of base64 images vs external refs in export — decide at D5e freigabe.

---

## 4. Obsidian integration stages

| Stage | Deliverable | Model |
| --- | --- | --- |
| 1 | Export SVG/PNG for `![[]]` embed | Static |
| 2 | Obsidian plugin/component renders **canonical JSON** | Read-only V1 |
| 3 | Open JSON in editor; save back to vault file | Same `parseProject` |
| 4 | Multimedia + hierarchy in-note | V2 + host adapters |

**Host adapter responsibilities:** vault path resolution, asset file I/O, lifecycle (no global state in core).

---

## 5. Ginko integration

**Repository status:** **No Ginko source or directive specification present** in HDL-Maker workspace. References in [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) are conceptual only.

**Course libraries (planning):** Static `SymbolLibrary` JSON co-published with the scriptum (same origin) is documented in [diagram-lab-library-publication-education.md](diagram-lab-library-publication-education.md). Illustrative `::hdl-editor` directives are **not** validated against any Ginko parser in this repo.

**Before implementation:**

1. Obtain authoritative Ginko block/directive contract from Ginko maintainers or student app repo.
2. Map to existing JSON path: likely `![diagram](path.json)` + lazy viewer script.
3. **Do not invent** incompatible directive syntax.

**Proposed pattern (hypothesis until confirmed):** Host loads JSON → calls viewer mount API → resolves assets relative to note path.

---

## 6. Architecture sketch

```mermaid
flowchart LR
  JSON[Canonical JSON]
  CORE[diagram-lab core parse]
  PRES[Presentation module]
  ED[DiagramStage editor]
  VW[Viewer V1]
  EXP[D5e SVG export]
  OBS[Obsidian adapter]
  GIN[Ginko adapter]
  JSON --> CORE
  CORE --> PRES
  PRES --> ED
  PRES --> VW
  PRES --> EXP
  VW --> OBS
  VW --> GIN
```

---

## 7. Storage by host

| Host | Asset resolution |
| --- | --- |
| Editor | Embedded base64 + future sidecar |
| Obsidian | Vault-relative paths in directory mode |
| Ginko | TBD — requires Ginko file API |
| Student static | ZIP package |

---

## 8. Dependencies

1. Phase **S** stabilization.
2. First authoring vertical slice (symbols + assets portable).
3. D5f extraction boundary drawn (which components are public API).

---

## 9. Risks

- Duplicating LaTeX layout between editor and export.
- Obsidian Electron vs mobile codec differences for future media.
- Ginko contract unknown — **schedule Stage 2+ after external spec**.