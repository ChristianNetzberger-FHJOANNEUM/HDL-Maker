# Diagram Lab — Semantic Presentation Recording and Interactive Lecture Replay

**Status:** Architecture vision only (Dec 2026). **Not** an implementation authorization. Does **not** change the current appearance or UA1 roadmaps.

**Related:** [strategic vision](diagram-lab-strategic-vision.md), [parametric graphics and presentation](diagram-lab-parametric-graphics-and-presentation-vision.md), [parametric visibility and multi-level abstraction](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md), [programmable educational authoring](diagram-lab-programmable-educational-authoring-vision.md), [programmable drawing and Command API](diagram-lab-programmable-drawing-and-command-api-vision.md), [multilingual content and presentation](diagram-lab-multilingual-content-and-presentation-vision.md), [extensible objects and multimedia](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) §A6–A7.

---

## 1. Purpose

A presenter should be able to **teach live** in Diagram Lab: natural pointer/keyboard interaction on real diagrams while **spoken explanation** is captured from a microphone. The system records **semantic presentation events**, not a primary stream of screen pixels or raw mouse coordinates.

**Strategic alignment:** Extreme Content Creation Efficiency; Guided Engineering Design and Learning; Executable Educational Design Patterns; AI-Resilient Engineering Education ([strategic vision](diagram-lab-strategic-vision.md)).

**Comparative systems (conceptual, not feature parity claims):** Explain Everything (canvas + narration), Scrimba (code/video interleaving), PowerPoint Recording (slide + audio timeline), Livescribe Pencast (ink + audio sync). Diagram Lab’s differentiator is **engineering semantics** — stable object identities, sheet-local HDL/diagram structure, and replay that can branch into inspection and experimentation without corrupting the source document.

---

## 2. What is recorded

### 2.1 Semantic presentation events (examples)

| Category | Examples |
| --- | --- |
| Attention | Object selection, highlight, focus ring, callout |
| View | Zoom, pan, fit-selection, sheet tab change |
| Reveal | Show/hide layers, staged disclosure, parametric reveal steps |
| Annotation | Freehand overlay (presentation layer), pointer trail (optional) |
| Parameters | Slider/value changes bound to diagram parameters (when Parametric Graphics exist) |
| Simulation | Start/stop, probe, time step, signal inspect |
| Pedagogy | Comprehension check, pause-for-question marker |

Events reference **stable object IDs** (blocks, ports, wires, graphic paths, strokes, labels) and **sheet identity**. Coordinates appear only when needed (e.g. freehand annotation), still as structured geometry where possible.

### 2.2 Tracks

| Track | Role |
| --- | --- |
| **Semantic Event Track** | Ordered, editable presentation operations |
| **Audio Track** | Raw microphone capture (immutable source asset) |
| **Transcript Track** | Speech-to-text + human edits (see multilingual vision) |
| **Presentation Timeline** | Logical ordering; not identical to document undo history |

---

## 3. Architecture (conceptual)

```mermaid
flowchart TB
  subgraph capture [Capture mode]
    UI[Editor / presenter UI]
    REC[Presentation Recorder]
    UI --> REC
    MIC[Microphone] --> REC
  end
  subgraph store [Presentation package]
    EVT[Semantic Event Track]
    AUD[Audio Track]
    TR[Transcript Track]
    TL[Timeline]
    SNAP[Document revision / snapshot ref]
  end
  subgraph play [Playback]
    PL[Presentation Player]
    PS[Presentation State]
    DOC[Canonical source document]
  end
  REC --> EVT
  REC --> AUD
  REC --> TR
  REC --> TL
  REC --> SNAP
  PL --> PS
  PL --> DOC
  EVT --> PL
  AUD --> PL
  TR --> PL
```

### 3.1 Presentation Recorder

Subscribes to **editor semantic hooks** (selection changes, sheet switches, appearance commits where pedagogically relevant, future command API invocations with a `presentation` attribute). Writes append-only events with timestamps **relative to recording start** and optional **sync marks** (manual or transcript-derived).

### 3.2 Presentation Player

Replays events against a **fixed snapshot** (or pinned document revision). Maintains **Presentation State** (highlights, transient zoom, reveal flags) **separate** from `DiagramDocument` undo/redo.

### 3.3 Document vs presentation

| Rule | Rationale |
| --- | --- |
| Replay **must not** mutate the canonical teaching diagram | Learners may fork or experiment in a **branch context** |
| **Do not** use document undo stack as the presentation timeline | Editing history ≠ narration structure |
| If live edits are recorded for demo purposes, replay them in an **isolated playback transaction scope** or on a **copy** | Avoids silent corruption of authored source |

### 3.4 Editability

Recorded events should be **editable post hoc**: drag on timeline, retime to audio, insert/reorder steps, replace highlight targets, attach supplemental narration. Transcript edits re-align optional caption events without re-recording audio.

---

## 4. Learner experience

- **Pause** at any step; inspect selected objects (metadata, ports, equations).
- **Object-scoped explanations** — short text or audio clips keyed by stable ID (ties to multilingual vision).
- **Interactive lab mode** — fork snapshot → safe experimentation; return to presentation rail.
- Optional **comprehension gates** (non-grading or LMS-integrated later).

---

## 5. Output forms (future)

| Output | Description |
| --- | --- |
| Interactive lesson | In-app player + branches |
| Classic video | Rendered raster/video export from player |
| Quarto web script | Narrative + embedded player widgets |
| Static handout | Key frames + captions |
| Interactive lab | Packaged snapshot + exercise brief |
| Per-object audio | Micro-explanations on hover/focus |

---

## 6. Dependencies on other architecture

| Dependency | Use |
| --- | --- |
| [Command API](diagram-lab-programmable-drawing-and-command-api-vision.md) | Emit/consume semantic ops without pointer simulation |
| [Parametric graphics](diagram-lab-parametric-graphics-and-presentation-vision.md) | Parameter animation events |
| [Educational authoring](diagram-lab-programmable-educational-authoring-vision.md) | Exercise templates, checks |
| Stable IDs + export | Consistent targets across record/replay/export |
| Shared editor/viewer renderer | Player reuses presentation pipeline (D7-class rules) |
| [Interaction policies (future)](diagram-lab-ua1e-universal-selection-architecture-review.md) §10 | Presentation mode: protect base diagram, allow live annotation merge/discard — same selection/transaction spine |

**Universal Selection** and **appearance slices** are not prerequisites; recording can initially scope to single-domain teaching flows and expand. Long-term annotation protection aligns with review **§10** (not implemented).

---

## 7. Non-goals (this vision)

- Pixel-perfect screen capture as the **primary** artefact
- Replacing LMS gradebooks or proctoring
- Mandating cloud STT/TTS or a specific vendor stack
- Binding presentation format to one programming language