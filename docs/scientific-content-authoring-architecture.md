# Scientific Content Authoring Architecture

**Status:** Authoritative strategic architecture (2026-12-04; **priority clarified 2026-12-04**). **Documentation only** — not an implementation authorisation unless a named PLD/Diagram Lab package explicitly says otherwise.  
**Objective:** **Extreme Content Creation Efficiency** for scientific and engineering education.

## Development priority (authoritative)

| Role | Project | Policy |
| --- | --- | --- |
| **Primary** | **Diagram Lab** | Main engineering investment: editor, model, hierarchy, symbols, export, scientific visualization. |
| **Supporting** | **PLD / Quarto** | Publish Diagram Lab (and widgets, quizzes) as **standalone offline HTML** — extend only for **concrete Diagram Lab use cases**. |
| **Supporting** | Obsidian / Ginko | Future embed hosts — **not** on the immediate critical path. |
| **Supporting** | PowerPoint migration, visual document editor, full Ginko transform | **Documented future options** — not parallel top-level development tracks. |

PLD0.4b delivered portable HTML + quiz + layout controls (**verified**). The **next PLD work aligned with this priority** is [Diagram Lab PLD Publishing Pilot 1](diagram-lab-pld-publishing-pilot-1.md) (static SVG), after **PLD0.4b-Fix6a acceptance** and an authorized PLD checkpoint.

**Prerequisite:** Do not mix open PLD typography fixes with diagram pilot implementation.

**Related (cross-reference, do not duplicate as competing truths):**

| Document | Role |
| --- | --- |
| [diagram-lab-scientific-content-authoring-vision.md](diagram-lab-scientific-content-authoring-vision.md) | Diagram Lab peer pillar |
| [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) | HDL + roadmap context |
| [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md) | Workspace / host adapters |
| [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md) | Transforms, masks, effects (vision only) |
| [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md) | Paths, motion, keyframes (vision only) |
| [_PLD/docs/pld-document-layout.md](../_PLD/docs/pld-document-layout.md) | Portable HTML layout (verified) |
| [_PLD/docs/pld-powerpoint-content-migration-architecture.md](../_PLD/docs/pld-powerpoint-content-migration-architecture.md) | PPTX migration (proposed) |
| [_PLD/docs/pld0-acceptance.md](../_PLD/docs/pld0-acceptance.md) | Verified PLD milestones |

```mermaid
flowchart TB
  subgraph acquisition [1 Content acquisition and import]
    PPTX[PowerPoint PPTX]
    PDF[PDF reference]
    AI[AI-assisted paste]
    OBS[Obsidian / Markdown]
  end
  subgraph canonical [2 Canonical editable content]
    MD[Markdown / LaTeX]
    QUIZ[Quiz data JSON]
    DL[Diagram Lab JSON]
    MEDIA[Media assets]
    CODE[Python / HDL]
  end
  subgraph tools [3 Authoring tools]
    CUR[Cursor / VS Code]
    OBST[Obsidian]
    VIS[Future visual editor]
    DLAB[Diagram Lab]
  end
  subgraph transform [5 Transformation]
    GINKO[Ginko / Obsidian transforms]
    QUARTO[Quarto]
  end
  subgraph runtime [6 Runtime components]
    CE[PLD custom elements]
    VUE[Shared Vue widgets / quiz]
  end
  subgraph publish [7 Publishing]
    HTML[Portable HTML]
    NUXT[Nuxt / Ginko web]
    REVEAL[Reveal.js]
    PDFOUT[Static PDF]
  end
  acquisition --> canonical
  tools --> canonical
  canonical --> transform
  transform --> publish
  runtime --> publish
```

## Architectural layers (mandatory separation)

| Layer | Responsibility | Non-goals |
| --- | --- | --- |
| 1. Acquisition / import | Recover content from PPTX, PDF, clipboard, legacy hosts | Didactic rewriting during extraction |
| 2. Canonical source | Single authoritative editable project tree | Standalone HTML as source of truth |
| 3. Authoring tools | Edit canonical formats | Replacing Git or file workflows |
| 4. Specialized editors | Diagram Lab, quiz catalog tools, lab capture | Monolithic “one app does all” |
| 5. Transformation | Obsidian→Ginko, MDC, Quarto render | Second independent quiz parser |
| 6. Runtime | Vue CE, quiz engine, widgets | Embedded business logic in HTML only |
| 7. Publishing | Quarto, Ginko, PDF adapters | Identical interactivity on every target |
| 8. Distribution | Offline HTML, LMS, assignment packages | Forced cloud execution |

**Verified today:** PLD portable HTML (Quarto + widgets + offline quiz CE), Diagram Lab editor/viewer core.

## Editor-independent authoring

### A. Markdown / QMD (Cursor, VS Code)

- Primary for configuration, CI, Python/HDL, AI-assisted drafting.
- Quarto live preview for PLD pilot (**verified**).

### B. Obsidian (strategic — investigation required)

- User-established workflow; internal links, Live Preview, LaTeX, media.
- **Not verified:** direct execution of Ginko scripts outside their environment.
- **PLD0.5a:** investigate existing Obsidian/Ginko transformation before adapters.

### C. Visual rich-text (future)

- Tiptap / ProseMirror / CKEditor-class — **no framework selection** in this document.

### D. Block-based editor (future)

- Typed blocks: text, math, table, diagram, code, quiz, lab task, media.
- Canonical source remains portable (Markdown + sidecar JSON), not opaque editor DB.

### E. Hybrid (long-term)

- Markdown source + visual editing of selected blocks; Git-friendly diffs preserved.

## Obsidian / Ginko / PLD quiz (staged)

| Representation | Status |
| --- | --- |
| Original Obsidian authoring syntax | **Not implemented** in PLD |
| Ginko-transformed Markdown/MDC | **Not implemented** in PLD |
| Structured quiz JSON + `pld-ginko-quiz` | **Verified** (PLD0.4b) |
| Shared Vue quiz runtime | **Verified** (vendored `fh_neu`) |

**Principle:** Author once → publish to multiple environments. Reuse **existing** Ginko transformation logic (PLD0.5a), not a parallel parser.

## Diagram Lab integration

- Specialized **visual** editor for hierarchical diagrams — not a full document editor.
- One canonical **diagram JSON**; SVG preview + optional interactive viewer in documents.
- Reuse Diagram Lab model, libraries, assets — **no second diagram schema for PLD.**

## Publishing targets

| Target | Status |
| --- | --- |
| Portable self-contained HTML | **Verified** (PLD) |
| Nuxt / Ginko web | Existing `fh_neu`; not PLD scope |
| Reveal.js / PDF | Proposed; static fallbacks for interactives |

## Scientific Authoring Studio (vision only)

Future convergence: project tree, Markdown/hybrid editor, Diagram Lab tabs, quiz tools, import wizards, publication preview. **Not authorized for implementation** in current packages.

## Relationship to educational objectives

Aligns with project themes: experimental documentation, guided engineering design, executable educational patterns, AI-resilient engineering education — via **reusable content**, not a new Markdown editor.

## Non-goals (explicit)

- Universal document JSON schema without requirements proof.
- PowerPoint importer implementation (see migration architecture doc).
- Block editor / visual editor / Studio implementation.
- Modifying `fh_neu` or Diagram Lab production code under this document alone.

## Reconciled roadmap (identifiers preserved)

| Package | Status | Objective |
| --- | --- | --- |
| PLD0.3 | **Accepted** | Scientific Vue widgets in portable HTML |
| PLD0.4b | **Accepted** 24/24 | Offline Ginko quiz pilot |
| PLD0.4b-Fix5 | **Accepted** 10/10 | Interactive width control |
| PLD0.4b-Fix6 | Not accepted | Typography (superseded by Fix6a) |
| PLD0.4b-Fix6a | **Accepted** (user font control + regression; partial manual waive) | Typography cascade + quiz readability |
| PLD0.4b-Closeout | **Complete** (local commit, no push) | PLD baseline checkpoint |
| **DLP1** | **Not accepted** | Quarto path OK; export failed — [report](../_PLD/docs/dlp1-diagram-publishing-pilot.md) |
| **D5e.0** | **Current** | Native SVG export architecture — [spec](diagram-lab-d5e-native-svg-export-architecture.md) |
| **D5e.1–D5e.3** | Proposed | Native export → editor action → DLP1 re-open |
| **DLP2** | After D5e + DLP1 | Interactive viewer — [proposal](diagram-lab-dlp2-viewer-proposal.md) |
| Diagram Lab core | **Primary** | Editor, hierarchy, export — drives ecosystem needs |
| PLD0.4c+ | Backlog | Match/blank quiz; KaTeX subset |
| PLD0.5a/b/c | Deferred | Obsidian/Ginko quiz syntax |
| PLD0.6a/b/c | Deferred | RTC PowerPoint migration |
| PLD1.0 | Proposed | First productive RTC learning document (with real diagrams) |

**Backlog preserved:** Basin, additional media, widget resize, match/blank types, shared Vue chunk.

## Unresolved questions

- Canonical document convention (Markdown vs QMD single source) — after Ginko investigation.
- Obsidian plugin vs batch transform for PLD.
- PDF vs PPTX when only PDF exists.
- Plot widget dynamic resize in PLD integration layer.