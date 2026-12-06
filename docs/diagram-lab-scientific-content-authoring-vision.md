# Scientific Content Authoring & Universal Multimedia — Product Vision

**Status:** Strategic planning (2026-12-02). **Not** an implementation authorisation. **Does not** modify INT-1 acceptance or production code.  
**Authoritative cross-layer architecture:** [scientific-content-authoring-architecture.md](scientific-content-authoring-architecture.md) (PLD + Diagram Lab + migration — **Diagram Lab primary**, ecosystem incremental, 2026-12-04).  
**Next publication pilot (after PLD Fix6a closeout):** [diagram-lab-pld-publishing-pilot-1.md](diagram-lab-pld-publishing-pilot-1.md).  
**Parity with:** Diagram Lab is the **primary** development project; authoring/migration tracks follow concrete Diagram Lab needs.  
**Related:** [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) (incl. Architecture First – Pre-Production Freedom), [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md), [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md), [component-library-system-architecture.md](component-library-system-architecture.md), [adr-universal-symbol-artwork-and-asset-architecture.md](adr-universal-symbol-artwork-and-asset-architecture.md), [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md), [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md), [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md).

Legend: **Verified** = code or accepted milestone; **Strategic** = user direction; **Proposed** = planning; **Deferred** = explicit non-goal for now.

---

## 1. Purpose

Document **Scientific Content Authoring & Universal Multimedia Architecture** as a **peer strategic pillar** next to HDL engineering design — without turning this file into a second implementation backlog.

**Evidence today:** BPSK Demonstrator shows that the **existing** browser stack (Vue, TypeScript, Vue Flow, embedded assets, math labels) can deliver scientific diagrams suitable for teaching.

**Performance target (strategic):** typically **≤50 blocks per active sheet**; hierarchy (e.g. 167 blocks / project, max ~45 per sheet) is the natural scale mechanism — not a hard document-size cap.

---

## 2. One core, three application domains

```mermaid
flowchart TB
  subgraph core [Shared hierarchical diagram core]
    M[Canonical document model]
    T[TransactionManager / EditSession]
    H[Project + component hierarchy]
    S[SymbolDefinition + embedded libraries]
    A[Asset records checksum-based]
    P[Presentation / export hooks]
  end
  subgraph eng [A Engineering Design]
    VHDL[VHDL generation]
    PAT[Design patterns / guided edits]
  end
  subgraph auth [B Scientific Content Authoring]
    SYM[Reusable symbols]
    MATH[LaTeX / Markdown labels]
    LIB[Library manager workflow]
    MD[Obsidian / Ginko hosts]
  end
  subgraph exp [C Experimental Documentation]
    CAP[Capture workflows]
    LAB[Student laboratory packages]
    MED[Future audio/video]
  end
  core --> eng
  core --> auth
  core --> exp
```

| Domain | Primary users | Must **not** become |
| --- | --- | --- |
| **A. Engineering** | HDL courses, FPGA labs | The only semantics hard-coded in core |
| **B. Authoring** | Lecturers, technical writers | A separate diagram editor fork |
| **C. Experiments** | Students, lab reviewers | Auto-executing untrusted media code |

---

## 3. Shared infrastructure (preserve)

| Concern | Verified today | Proposed extensions |
| --- | --- | --- |
| Canonical model | `DiagramDocument`, `DiagramProject`, nets, hierarchy | Media descriptors as **optional** block/symbol fields — not a second document |
| History | Sheet `TransactionManager`, project undo (dual stack — known P1 gap) | Asset insert/delete = **one** transaction; playback state **excluded** |
| Symbols | `SymbolDefinition`, embed-on-place, `portPolicy` | Categories, “save block as symbol”, parametric metadata |
| Artwork | Primitives + `image` shape, `ImageAsset` base64 | Generalized **AssetRecord** facade (see ADR); video/audio later |
| Libraries | Built-in + user `SymbolLibrary`, explicit compare/update | Project libraries, import/export, search UI |
| Text | Block display LaTeX/Markdown, wire/net labels | Symbol-internal math; export parity in D5e |
| Storage abstractions | `DiagramStorage`, `LibraryStorage`, JSON project | IndexedDB / directory / ZIP adapters **behind same parse API** |
| Presentation | Vue lab + scoped presentation (OPT-4.1x) | Shared viewer module (D5f), static export (D5e) |
| Hosts | HDL-Maker, diagram-lab | Obsidian, Ginko, student viewer — **host adapters** only |

---

## 4. Strategic objectives preserved

From [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) and user direction:

- **Extreme Content Creation Efficiency** — libraries + composite commands, not repetitive manual styling.
- **Guided Engineering Design and Learning** — patterns as transactional composites (future).
- **Executable Educational Design Patterns** — HDL/Python backends, not in authoring milestone L0.
- **AI-Resilient Engineering Education** — laboratory evidence (photos, plots, timestamps) as **supporting** artefacts, not proof alone.

---

## 5. What we do **not** authorise from this vision

- Parallel symbol model, parallel document format, parallel undo engine.
- Mandatory cloud storage or automatic Python execution of student/imported generators.
- Full Visio-class vector editor before **First Scientific Authoring Vertical Slice** (see §7).
- Technology migration (desktop, alternate renderer) or Package B/C performance work.
- Implementation of multimedia, webcam, or Obsidian/Ginko plugins in this planning phase.

---

## 6. Relationship to optimization track

| Package / phase | Strategic disposition (user 2026-12-02) |
| --- | --- |
| OPT-1 – OPT-3.2, OPT-4.1a, OPT-4.1b, OPT-4.1c.3-A | **Retain** |
| OPT-4.1c.3-B | **Archive**; not in stable baseline |
| OPT-4.1c.3-C, further perf | **Suspended** |
| Benchmark infrastructure | **Keep** for functional regressions |

Spatial wire defect predates OPT-4 — not a rollback driver. INT-1 manual acceptance **pending** ([d5d0-spatial-wire-interaction-correction.md](d5d0-spatial-wire-interaction-correction.md)).

---

## 7. First Scientific Authoring Vertical Slice (proposed milestone after Phase S)

**Not authorised for implementation** until INT-1 accepted and checkpoint committed.

| # | Capability | Reuse |
| --- | --- | --- |
| 1 | Save configured block as reusable symbol | `saveSymbolToLibrary`, embed defs |
| 2 | Import SVG (external matplotlib/Inkscape) | `storeAsset`, SVG audit |
| 3 | Import photo/bitmap | D3d pipeline |
| 4 | Library browse/search/instantiate | Partial palette + user lib |
| 5 | Portable save (defs + assets in doc) | **Verified** embed model |
| 6 | View + static export path | **Unblocks** D5e + Viewer V1 slice |

Deliverable: one scientific sheet reopening on another machine **without** external library files — already how embedded symbols work; productise workflow.

---

## 8. Document map

| Topic | Document |
| --- | --- |
| Symbol / artwork / asset contracts | [adr-universal-symbol-artwork-and-asset-architecture.md](adr-universal-symbol-artwork-and-asset-architecture.md) |
| Multimedia + capture | [diagram-lab-multimedia-and-live-capture-roadmap.md](diagram-lab-multimedia-and-live-capture-roadmap.md) |
| Viewer, D5e/D5f, Obsidian, Ginko | [diagram-lab-viewer-obsidian-ginko-integration-roadmap.md](diagram-lab-viewer-obsidian-ginko-integration-roadmap.md) |
| Pilots A3–A6, RTC lab | [diagram-lab-scientific-authoring-and-laboratory-pilots.md](diagram-lab-scientific-authoring-and-laboratory-pilots.md) |
| Stability / wire maturity | [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md) |
| CL stream (overlaps library manager) | [component-library-system-architecture.md](component-library-system-architecture.md) |

---

## 9. Open strategic decisions (user table)

| Question | Status |
| --- | --- |
| Internal artwork model evolution | Review [adr-symbol-geometry-and-port-guides.md](adr-symbol-geometry-and-port-guides.md) + proposed ADR |
| Asset identity / references | Proposed in ADR; not decided |
| Library versioning semantics | Partial (`libraryVersion`); update flow **explicit** today |
| Instance refresh from library | **Verified:** compare/update only on user confirm |
| IndexedDB vs OPFS vs files | Evaluate at storage adapter milestone |
| Large media in JSON vs sidecar | Evaluate at ZIP package spec |
| ZIP package format | Deferred specification |
| Shared SVG/HTML presentation | D5e + viewer ADR alignment |
| Obsidian plugin shape | Open |
| Ginko directive syntax | **No source in this repo** — see viewer roadmap |
| Python generator API | Deferred (Stage A = manual import) |
| Desktop port | Deferred strategic option |