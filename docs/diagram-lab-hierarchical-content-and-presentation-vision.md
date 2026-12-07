# Diagram Lab — Hierarchical Content and Presentation Vision

**Status:** Architecture documentation only — no implementation authorized.  
**Related:** [diagram-lab-viewer-obsidian-ginko-integration-roadmap.md](diagram-lab-viewer-obsidian-ginko-integration-roadmap.md), [parametric visibility and multi-level abstraction](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md), [spatial computing and XR hosts](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md) (presentation viewports in XR-2), UA1 planned text/artwork.

---

## 1. Principle

The same hierarchy mechanism that opens a Counter implementation also opens a **scientific chapter** or **lecture section**. One document model (`DiagramDocument`), one navigation (`navigate.ts`), one editor surface.

Non-electrical content uses the same blocks, assets, labels, and (future UA1) artwork/text primitives — **ports and nets optional**.

---

## 2. Content hierarchy (future pilot H2)

| Content type | Current support | After UA1 |
| --- | --- | --- |
| Formatted text / labels | Partial (`labels`, display text on blocks) | Independent text objects |
| LaTeX | Via math renderer on labels | Same |
| SVG / bitmap | L2a image assets on symbols | General artwork objects |
| Plain shapes | `SymbolShape`, ink | Unchanged |
| Nets / wires | Full | Optional (omit for pure content) |

**Make Hierarchy** on a graphics-only selection: reuse `extractComponent` only after eligibility rules accept zero crossing nets — **model extension**, not new engine.

---

## 3. Presentation mode (future)

**Concept (user prototype):** Overview diagram (vertical stack of section blocks) + **content viewport** showing active child document. The diagram *is* the presentation — no duplicated slide deck.

### Proposed state separation

| State | Owner | Persists? |
| --- | --- | --- |
| Overview geometry | `DiagramDocument` | Yes |
| Child documents | Project | Yes |
| Active block id | Presentation session | Optional |
| Step index / timeline | Presentation metadata | Optional |
| Highlight / animation | Runtime viewer | No engineering undo |

**WS1 constraint preserved:** Only one **interactive editing** canvas active; presentation may use **two read-only viewports** derived from canonical docs.

### Viewer reuse

Standalone browser viewer / export SVG already renders documents. Presentation = viewer layout + navigation chrome + (later) animation hooks — align with Obsidian/Ginko roadmap, not a new file format.

---

## 4. Pilot H3 (lecture sequence)

1. Root overview with hierarchical blocks (Signal Generation → … → BER).
2. Click block → `showLocation` equivalent in read-only mode in content pane.
3. Optional future: `presentation.json` sequence referencing block ids and steps.

No simulation or video in scope; architecture leaves hooks in component `implementation.kind` for future executables.

---

## 5. Dependencies

| Capability | Blocks presentation |
| --- | --- |
| WS1/WS2 workspace | Tab/context for authoring |
| UA1 text/artwork | Rich section bodies |
| Hierarchy ops | Section encapsulation |
| Viewer roadmap | Read-only dual viewport |
| Animation package | Step highlights, signal paths |

---

## 6. Explicit non-goals (this phase)

- PowerPoint export clone
- Automatic narration
- Executable code in imported libraries
- Second presentation document model