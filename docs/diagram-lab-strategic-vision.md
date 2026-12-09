# Diagram-Lab — Strategic Vision and Future Specialisation Roadmap

**Status:** Vision / architectural orientation (26 Nov 2026; **§3.7 / Python Studio addendum accepted 27 Nov 2026**; **§7.1 AI-Resilient Engineering Education accepted 30 Nov 2026**; **ecosystem priority 4 Dec 2026**). **Not** an implementation specification. **Not** an extension of the approved D-series or HDL-Maker Studio roadmaps.  
**Related:** [adr-diagram-geometry-routing-style.md](adr-diagram-geometry-routing-style.md), [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md), [adr-executable-python-block-diagrams.md](adr-executable-python-block-diagrams.md), [adr-symbol-geometry-and-port-guides.md](adr-symbol-geometry-and-port-guides.md), [diagram-editor-roadmap.md](diagram-editor-roadmap.md), [diagram-lab-application-pilots.md](diagram-lab-application-pilots.md), [diagram-lab-pilot-a2-findings.md](diagram-lab-pilot-a2-findings.md), [scientific-content-authoring-architecture.md](scientific-content-authoring-architecture.md), [diagram-lab-pld-publishing-pilot-1.md](diagram-lab-pld-publishing-pilot-1.md), [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md) (affine/projective transforms, masks, effects — vision only), [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md) (graphic paths, motion paths, keyframes — vision only), [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md) (parametric properties, universal ops, presentation vs document — vision only), [diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md) (detail levels, visibility bindings, multi-level abstraction — vision only), [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md) (programmable drawing, command API facade, composable extensions, CAD hooks — vision only), [diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) (uniform object interaction, multimedia — vision only), [diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md) (services, jobs, AI agents — vision only), [diagram-lab-spatial-computing-and-xr-application-hosts-vision.md](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md) (XR hosts, spatial pilots — vision only).

### Ecosystem priority (Dec 2026)

**Diagram Lab remains the primary development project.** PLD, Quarto, Obsidian, Ginko, and PowerPoint migration are **supporting** capabilities that grow **incrementally** with concrete Diagram Lab needs (publication, education, reuse).

PLD baseline closeout (`eb2695b`): Quarto embed + layout **verified**. DLP1 export **not accepted** — blocker is **native D5e SVG** ([architecture](diagram-lab-d5e-native-svg-export-architecture.md)). Then DLP1 republication, then **DLP2** viewer. Not in parallel: monolithic Markdown editor, PowerPoint importer, or full Ginko transform.

---

## 1. Purpose of this document

This document describes the long-term strategic vision of Diagram-Lab beyond its current application in HDL-Maker Studio.

It is a vision document and architectural orientation, not an implementation specification or an extension of the currently approved development roadmap.

The central principle is:

**Implement only what is needed today, while avoiding architectural decisions that unnecessarily prevent useful applications tomorrow.**

The current development must not be burdened with speculative features, abstractions or infrastructure.

### Architecture First – Pre-Production Freedom (Dec 2026)

Diagram Lab has **no** production corpus of native designs that obliges long-term **internal** backward compatibility. External **HDL Designer library import** remains a functional requirement; that is **not** the same as preserving every historical internal API or parallel UI stack.

| Still binding | Not an architecture goal (pre-production) |
| --- | --- |
| Accepted functional behaviour, regression contracts, undo/transact semantics, data integrity, HDL net semantics, stage/export parity | Keeping older internal implementations alive in parallel “because they exist” |
| HDL Designer import | Mandating document-format migration layers before first production format freeze |

**Planning rule:** Prefer the **best long-term architecture** justified by real requirements and risk — not the smallest diff against yesterday’s code. Regression tests guard **behaviour**, not accidental preservation of obsolete implementation paths. Tests and fixtures may change when an architecture change is explicitly freigabe’d; tests must not be weakened merely to turn green.

When product adoption warrants it, a deliberate transition to **stable document versioning**, public APIs, and extension compatibility will be agreed separately — no fixed date in vision docs.

**Operational detail:** [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md) (§1.1); UA1c multi-appearance [diagram-lab-ua1c.3b-architecture-preflight.md](diagram-lab-ua1c.3b-architecture-preflight.md).

### Documentation layers (how to read the docs)

| Layer | Role | Examples |
| --- | --- | --- |
| **Strategic vision** | Long-term goals, possible applications, licensing posture, philosophy | This file |
| **ADRs** | Concrete architecture decisions, compatibility, deferred choices | `adr-diagram-*.md`, `adr-executable-python-block-diagrams.md`, `adr-symbol-geometry-and-port-guides.md` |
| **Operational roadmap** | Released milestones, implementation briefs, selfchecks, acceptance, measurements | D-series / S-slices, handoffs, prep specs |
| **Application pilots** | Practical usage evaluation (findings, not auto-implement) | [diagram-lab-application-pilots.md](diagram-lab-application-pilots.md) |

Long-term ideas in this file must **not** be treated as immediate work unless a separate freigabe opens a milestone.

---

## 2. Strategic vision

Diagram-Lab is intended to evolve into a reusable, general-purpose diagram editing and visualisation engine.

HDL-Maker Studio is its first specialised application and remains the primary development focus.

In the longer term, the same engine could provide the foundation for several independent applications, particularly in engineering, education, simulation and scientific visualisation.

The objective is not to develop a monolithic application containing every conceivable feature, but to establish a reliable common foundation that can be extended according to concrete application requirements.

### 2.1 One canonical document — multiple independent axes (long-term orientation)

Over time, a single canonical diagram is not only **geometry on a sheet** but an **interactive, multi-axis technical document** — closer to a live engineering publication than a static drawing or a linear slide deck.

**North star:** **One Canonical Document — Multiple Representations · Multiple Applications.**

Long-term orientation (vision only, roadmap unchanged): designs may evolve through **multiple stages of design maturity** orthogonal to representation—see [Semantic object evolution and progressive design refinement](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md) §16.

The vision stack describes several **largely independent control axes**. Runtime changes on one axis should not force document clones or duplicate functional semantics on another:

| Axis | What it controls | Illustrative sources (vision docs) |
| --- | --- | --- |
| **Space (X, Y)** | Position and geometric arrangement | Editor geometry, symbols, layout |
| **Z-order** | Graphical stacking and overlay | Render layer, path/stroke stacking |
| **Hierarchy** | Functional and organisational structure | Sheets, components, [hierarchical content](diagram-lab-hierarchical-content-and-presentation-vision.md) |
| **Time** | Animation and continuous change | [Path and animation](diagram-lab-path-and-animation-vision.md), [parametric presentation §5](diagram-lab-parametric-graphics-and-presentation-vision.md), [animation ADR](adr-diagram-animation-runtime.md) |
| **Presentation step** | Discrete didactic beats | [Educational authoring](diagram-lab-programmable-educational-authoring-vision.md), [semantic recording](diagram-lab-semantic-presentation-recording-vision.md) |
| **Abstraction level** | Visibility and alternate representations | [Parametric visibility](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md) (Dec 2026) |
| **Language** | Localised content and narration | [Multilingual presentation](diagram-lab-multilingual-content-and-presentation-vision.md) |
| **Parameter space** | Controllers, simulation, external data | [Application controllers](diagram-lab-application-controllers-dataflow-and-external-io-vision.md) |

**Example (vision only):** A learner pauses playback on the **time** axis, switches **language**, raises **detail level** (abstraction), and adjusts a **simulation parameter** — all within the same canonical diagram, without maintaining parallel copies per view.

These axes **compose** with shared rules already in the vision layer: one document history for **persistent** definitions; **transient** presentation/controller state without per-step undo spam ([parametric graphics §5](diagram-lab-parametric-graphics-and-presentation-vision.md)); presentation visibility ≠ functional removal ([application controllers §4](diagram-lab-application-controllers-dataflow-and-external-io-vision.md)).

**Implementability** of each axis must be judged later against the actual data model and rendering architecture. This subsection is **documentation only** — it does **not** authorise product work or reorder the binding roadmap (UA1e.1, UA1d, UA1e.2, D5e/DLP1, DLP2).

---

## 3. Potential future specialisations

### 3.1 HDL-Maker Studio

The primary application currently under development:

- Digital circuit design.
- Hierarchical block diagrams.
- Logical nets, ports and junctions.
- State machine editing.
- VHDL generation.
- Simulation integration.
- FPGA implementation workflows.
- Educational digital design projects.

### 3.1a Symbol libraries and Symbol Designer (orientation)

Domain packs (e.g. Communication Systems) and a future **Symbol Designer** should author declarative symbols: artwork + optional **port guides** + logical ports + optional derived leads — without special-casing each silhouette in the editor core. See [adr-symbol-geometry-and-port-guides.md](adr-symbol-geometry-and-port-guides.md). A2 exercises reuse first; Designer implementation requires a separate freigabe (SD0+).

### 3.2 General Diagram Editor

A general-purpose graphical editor inspired by applications such as Microsoft Visio and draw.io.

Potential capabilities:

- General block diagrams, flowcharts, network diagrams, UML-like diagrams, technical illustrations.
- Arbitrary graphical shapes, free text and annotations.
- Orthogonal and arbitrary-angle connections.
- Graphical grouping and alignment; object layering and Z-order.
- Flexible visual styling.
- Optional **signal & event runtime** (dashboard/HMI authoring): Qt-like bindings on graphical objects, external adapters outside the editor core — see [parametric graphics vision §5.3](diagram-lab-parametric-graphics-and-presentation-vision.md) and [application controllers, dataflow and external I/O](diagram-lab-application-controllers-dataflow-and-external-io-vision.md) (vision only; no implementation mandate).

General diagram objects must not necessarily be subject to HDL-specific net semantics.

### 3.3 Educational Animator

A specialised application for creating interactive and animated teaching materials.

Potential capabilities:

- Sequential presentation; motion along lines/paths; colour, transparency, visibility, rotation, scale.
- Animated text and numerical values; highlighting of active blocks.
- Interactive triggers; timeline-based animation; step-by-step explanation.

Potential educational domains: digital logic, communication systems, computer architecture, embedded systems, signal processing, algorithms, control engineering, physics and mathematics.

Objective: structural clarity of technical diagrams plus presentation-class animation — without requiring the static HDL editor to load an animation engine.

### 3.4 Simulation Visualisation

Visualising external simulation results inside diagrams.

Potential capabilities:

- HDL signal values, colour-coded logic states, active FSM highlighting, transitions.
- Register/bus values; waveform synchronisation; VCD-style playback; stepwise or continuous view.

Illustrative educational workflow: **Design → Generate HDL → Simulate → Visualise → Implement**.

Simulation-driven visualisation must remain distinct from purely illustrative animation (see animation ADR).

### 3.5 Presentation and Interactive Documentation

A lightweight diagram-based presentation environment: sequential appearance, animated explanations, click triggers, reusable teaching examples, export of static and dynamic content.

Not a mandate to replace PowerPoint; aim for strengths in technical/scientific explanation.

### 3.6 Live Monitoring and Process Visualisation

Future possibility for external runtime data: sensors, device/FPGA/embedded state, network activity, industrial process indicators, live overlays.

The engine provides graphics; hosts provide acquisition and interpretation.

### 3.7 Python Simulation Studio (future specialisation)

A possible specialised host for **executable software block diagrams**: blocks with Python implementations, typed or loosely typed ports, parameters, hierarchical subsystems, a model compiler, a controlled runtime, signal probes and plots.

**Working title:** Python Simulation Studio.

Motivation: freely available, Python-first teaching alternative to parts of the MATLAB/Simulink workflow — without turning Diagram-Lab into a simulation kernel.

Conceptual product family on one editor core:

| Application | Semantics / backend |
| --- | --- |
| **HDL Studio** | VHDL, GHDL, GTKWave, Vivado workflows |
| **Python Studio** | NumPy / SciPy, optional BDSim or other adapters, local execution |
| **Education Studio** | Illustrative / animated teaching diagrams (may later embed executable models) |

Related external systems (study only): Peter Corke’s **BDSim** / **bdedit**, **GNU Radio Companion**, Scilab Xcos, Ptolemy II, MATLAB/Simulink.

**First execution class (if ever released):** simple **array-based acyclic dataflow** (e.g. BPSK/AWGN from A2). Continuous/hybrid dynamics → evaluate a **BDSim adapter** before inventing a full continuous kernel. Streaming/SDR → GNU Radio-class effort, not an early goal.

A2 remains a **symbol-library** pilot first; the same BPSK drawing is only a *candidate* later executable prototype. Details, security rules, MoC ladder, and non-goals: [adr-executable-python-block-diagrams.md](adr-executable-python-block-diagrams.md).

**Do not** implement a simulator, executable schema, or new dependencies from this vision section.

---

## 4. Long-term conceptual architecture

Preserve clear separation (aligned with the ADRs):

| Layer | Responsibility |
| --- | --- |
| **1. Semantics** | What objects and connections mean (HDL nets, FSM edges, general relationships, pure graphics, *optional* executable bindings in a host) |
| **2. Canonical geometry** | Persistent space (positions, sizes, polylines, anchors, labels) |
| **3. Routing / edit policy** | How connections are created and edited (orthogonal, free, …) — not an unconditional document invariant |
| **4. Persistent visual styling** | Appearance; must not redefine connectivity or HDL direction |
| **5. Optional animation / runtime** | Temporary time- or data-driven presentation overrides (including *display* of simulation results) |

**Executable Python / simulation control planes** (compiler, scheduler, worker process, signal store) are **host backends**, not a sixth mandatory Lab document layer. They may *feed* layer 5 for visualisation. See Python ADR.

Application-specific semantics should not unnecessarily constrain the generic engine. Details and non-goals: companion ADRs.

---

## 5. Animation architecture principles

Future optional animation may use:

- **Timeline-driven** — teaching, presentations, documentation.
- **Data-driven** — HDL sim, FSM execution, sensors, live events.

Shared principles: one canonical document; one document history; no history spam or full-document clones during playback; shared clock; dirty updates only; edit vs playback separation; zero cost when inactive. Animation *definitions* may later persist; *playback state* stays temporary. See [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md).

---

## 6. Future semantic extensibility

The generic engine should remain compatible with categories such as logical wires, general connectors, graphical polylines, shapes/annotations, and dynamic visualisation objects — sharing geometry, style, render, and interaction without identical semantics.

**Do not** refactor the existing object model merely to anticipate these categories.

---

## 7. Educational and open-source strategy

A major long-term objective is freely available engineering and educational software: no student licence treadmill, local execution, reproducible examples, transparent formats, extensibility, possible community contributions, independence from discontinued proprietary teaching tools.

Vision includes a reusable, freely licensed Diagram-Lab engine and specialised applications on top.

Permissive licences (e.g. MIT, BSD-3-Clause, Apache 2.0) **may** be considered. **No final licence decision** is made here.

Before any public distribution, review: ownership/IP, institutional obligations, dependency licences, legacy HDL-Designer import/examples, proprietary toolchain compatibility, attribution/distribution rules. Free licensing of Diagram-Lab does not free external proprietary tools.

---

## 7.1 Strategic research vision — AI-Resilient Engineering Education

**Classification:** Strategic research direction only. **Does not** authorise educational AI agents, assessment frameworks, guided exercise runtimes, or changes to Diagram-Lab scope during the current performance optimisation phase (D5d) or other released milestones unless separately freigegeben.

### Motivation

The widespread availability of generative AI and autonomous coding agents fundamentally changes the conditions of engineering education.

Students can increasingly obtain complete implementations of engineering assignments without necessarily understanding the underlying scientific principles, design methods or engineering decisions.

Consequently, the correctness of a submitted solution is no longer a sufficient indicator of acquired engineering competence.

However, excluding AI from engineering education is neither a sustainable nor a desirable long-term strategy.

### Central research objective

The objective is to develop **AI-supported educational engineering environments** that **preserve and strengthen** fundamental engineering competencies rather than replace them through automation.

The central research question:

**How can AI-supported engineering design environments be structured so that students acquire fundamental scientific knowledge, conceptual understanding and independent engineering design competence despite the availability of powerful AI agents?**

### Outcome-oriented vs competence-oriented learning

| **AI as problem solver** | **AI as learning partner** |
| --- | --- |
| Task → AI agent → finished solution → submission | Task → student draft → analysis & reflection → **guided transformation** → verification → competence |
| A correct submission may require **no** understanding of underlying methods | AI supports the process; the student retains **essential design decisions** |

A diagram-based design environment is well suited to the second path because engineering design can be decomposed into **inspectable, undoable steps** (canonical transactions, executable transformations, simulation checkpoints) instead of opaque end-to-end generation.

### Illustrative exercise: external button synchronisation and debouncing

A blunt prompt (e.g. “synthesisable VHDL for sync + debounce at 100 MHz”) may yield a working circuit without demonstrating understanding of metastability, synchroniser structure, or debounce timing.

A **guided circuit design** exercise could instead require, step by step:

| Learning step | Student must demonstrate |
| --- | --- |
| Problem recognition | Explain metastability / async input hazard |
| Strategy selection | Choose an appropriate synchroniser topology |
| Design transformation | Insert synchroniser; justify clock domain |
| Debouncing | Recognise need for debounce; place debounce structure |
| Parameterisation | Derive counter width and debounce interval |
| Simulation | Predict waveforms before running |
| Verification | Interpret simulation vs prediction |
| Transfer | Apply the same method to a **new** input |

Mechanical drawing and HDL boilerplate may be **partially automated**; intellectual work remains **explicit** in the task specification.

**Predict–Observe–Explain** (example: two-flop synchroniser): the student predicts when FF2 captures the new value, **then** observes simulation, **then** explains any mismatch. The same pattern generalises across introductory digital design topics.

### Automatable work vs competencies to preserve

| AI may assist | Student should master |
| --- | --- |
| VHDL syntax generation | Combinational and sequential logic |
| Drawing circuits | Analysing signal flow |
| Testbench scaffolding | Determining expected results |
| Inserting registers **after** the student identified the need | Recognising **when** a register is required |
| Implementing counters | **Sizing** counters |
| Generating state machines | Modelling states and transitions |
| Explaining timing reports | Setup, hold, critical paths |
| Inserting CDC structures | Recognising clock-domain crossing problems |
| Suggesting fixes | **Diagnosing** root causes |
| Optimising implementations | Evaluating technical trade-offs |

The educational emphasis shifts from manual implementation toward **designing, understanding, evaluating and verifying** technical solutions. Fundamentals become prerequisites for **competent** AI use—not optional decoration.

### Configurable AI assistance

Future hosts may expose **instructor-configurable** assistance levels:

| Mode | Role of AI |
| --- | --- |
| Independent learning | No integrated solution generation |
| Socratic assistance | Questions and prompts only |
| Conceptual assistance | Theory and definitions |
| Guided design | Suggest applicable **design patterns** |
| Collaborative design | Co-design with the student |
| Full automation | Generate implementation; student verifies |

Modes are chosen to match **learning objectives**, not the maximum capability of the underlying model.

No in-product mode can prevent parallel use of external agents; exercises must therefore include **transfer**, oral explanation, interactive redesign, and behaviour **prediction** so that copying a finished artefact is insufficient.

### Three connected research and development goals

These align with directions already present in this vision document:

| Pillar | Intent |
| --- | --- |
| **AI-Resilient Engineering Education** | Preserve fundamental competencies in the age of AI |
| **Guided engineering design and learning** | Teach methods through **executable educational design patterns** |
| **Extreme content creation efficiency** | Produce high-quality interactive teaching material at scale |

#### Workspace and diagrams (Ist-Analyse, Dec 2026 — vision only)

Supports **efficiency at scale** (reuse across exercises, side-by-side versions, example libraries). **Not** on the current roadmap; no implementation mandate.

| Capability | Today (Diagram-Lab editor) |
| --- | --- |
| **Multi-sheet (one project)** | **Yes** — `DiagramProject.documents[]`, hierarchy navigation, **sheet tabs** (`sheetTabs`: multiple implementation documents open as tabs in one project). |
| **Multi-tab UI (same project)** | **Yes** — tab bar in `DiagramStage.vue`; one **shared project graph** and **one** `TransactionManager` / undo stack per editor instance. Multiple tabs must **not** fork competing document copies or history. |
| **View state per sheet** | **Partial** — `viewMemory` stores viewport (pan/zoom) and block `selection[]` per sheet key; graphic-path/stroke selection not fully isolated in view memory. |
| **Multi-project (one editor instance)** | **No** — single `project` ref; opening another project **replaces** the current one (tabs/view memory/selection reset for that instance). |
| **Multiple browser tabs / windows** | **Yes** — independent app instances; OS clipboard can carry `application/vnd.diagram-lab.fragment+json` between same-origin tabs when supported. |
| **Cross-project copy/paste (in-app)** | **No** — session `clip` targets the **active** project only. |

**Long-term workspace direction (architecture sketch, not a spec):** an optional **workspace** layer above projects — several independent projects open as tabs, each with **separate** dirty state, persistence, and undo history; **project-scoped** clipboard; shared generic core. Same-project multi-tab remains **one** document + **one** history (view/zoom/selection per tab only).

**Executable educational design patterns** connect theory, diagram edit, transformation, simulation and verification. See also §3.12 (composite domain commands such as *Insert Register* as future **inspectable** transformations—not autonomous black boxes).

**Stack (conceptual):** Diagram-Lab core (canonical model, hierarchy, transactions, editor) → HDL-Maker / Python Studio / Ginko hosts → domain exercises, patterns, and optional AI policy in the **application layer**.

The **generic diagram core** remains independent of educational policy and assessment rules.

### Learning-oriented design automation

Distinguish **implementation automation** from **intellectual automation**.

Students should remain actively involved in: identifying problems; understanding principles; selecting strategies; justifying decisions; predicting behaviour; deriving parameters; interpreting simulations; evaluating trade-offs; verifying results; and **transfer** to unfamiliar problems.

Guided environments should offer **sequences of understandable, inspectable, verifiable transformations**—each paired with conceptual checkpoints—not a single opaque solution dump.

### Active learning and competence verification

Mechanisms may include: Predict–Observe–Explain cycles; incremental design transformations; conceptual quizzes; parameter derivations; individualised variants; interactive simulation; design justification; and **transfer tasks without assistance**.

Assessment must separate **task completion** from **competence acquisition**, including independent application to novel problems.

### Scientific evaluation (research proposal)

Educational effectiveness should be studied empirically. Candidate dimensions: conceptual understanding; independent problem-solving; transfer; retention; design quality; learning efficiency; reliance on AI; critical evaluation of AI-generated work.

**Illustrative study design (hypothesis to be validated, not a committed project):**

| Group | Treatment |
| --- | --- |
| A | Classical manual design |
| B | Design with unrestricted external generative AI |
| C | Guided circuit design with learning-oriented in-environment assistance |

All groups then receive a **comparable transfer task** without AI support. Comparison tests whether guided design improves **understanding**, not only **speed**.

Terminology and methodology here are **research drafts**; novelty and efficacy require literature review and empirical study.

### Publication orientation (working title)

*Engineering Education in the Age of Generative AI: Learning Fundamental Design Competencies through Executable Educational Design Patterns*

The graphical editor is then an **instrument** for a learning methodology—and for its evaluation—not the primary research object in isolation.

### Long-term vision

The aim is not to train engineers who must avoid AI, but engineers with **sufficient fundamentals to use AI responsibly**: to understand, critique, adapt and justify solutions they did not entirely hand-craft.

Fundamental engineering knowledge remains a **central** educational objective in an increasingly automated environment.

---

## 8. Conceptual future development roadmap (non-binding)

Orientation only — **not** approved milestones, **not** a renumbering of the D-series:

| Stage | Strategic direction |
| --- | --- |
| F0 | Stable and performant Diagram-Lab foundation |
| F1 | Reusable diagram editing library |
| F2 | General geometry and routing capabilities |
| F3 | Persistent visual styling |
| F4 | General diagram objects and connectors |
| F5 | Optional runtime visualisation interface |
| F6 | Basic animation playback |
| F7 | Property tracks, keyframes and motion paths |
| F8 | Interactive animation authoring and timeline UI |
| F9 | Simulation and external data binding (incl. possible Python Studio runtime *interfaces*) |
| F10 | Specialised educational and technical applications (HDL / Python / Education hosts) |
| F11 | Open-source distribution and ecosystem development |

Stages may overlap, reorder, shrink, or never happen. They must not replace D-series, A2, S5b, D5d, or Studio milestones. A Python dataflow prototype would require its **own freigabe**, not an F-stage auto-start.

---

## 3.12 Composite domain commands (future — strategic, not freigegeben)

HDL-Maker and future hosts need **compound editing operations** that change topology, geometry, and hierarchy in one logical step — for example **Insert Register** on a selected data path: instantiate a register, split a logical data net, reattach D/Q receivers, connect CLK to an existing clock net, update geometry and labels — **one undo/redo entry**.

This section records **architecture direction only**. No command framework, HDL schema, or Insert Register implementation is authorised here.

### Reference use case: Insert Register

| Phase | Intent |
| --- | --- |
| Resolve selection | Selected segment + logical net, signal direction, affected receivers |
| Component choice | Compatible register symbol, width/type parameters |
| Topology | Split data net; new block/ports; new or rewired segments; optional junctions |
| Clock | Bind CLK to an appropriate clock net (domain-aware — **not** by display name alone) |
| Geometry | Placement and routing via canonical geometry core |
| Validation | HDL/net semantics in application layer |
| Commit | **One** transaction / history label |

**Fan-out modes (must be explicit in the command, not inferred from one segment):**

- **Insert into branch** — only the chosen downstream branch is registered; other same-net receivers stay on the original source.
- **Insert before fan-out** — all intended downstream receivers take the registered signal; requires explicit receiver set (including disconnected by-name fragments where relevant).

Ambiguous partitions must **fail or ask** — no silent changes to unrelated receivers.

### Layering (application → core)

```
UI / context menu / keyboard / macro / Python API / AI agent
  → Domain Command Layer (HDL-Maker, Python Studio, …)
  → Canonical editing operations (topology, geometry, hierarchy)
  → Shared TransactionManager (atomic gesture / transact)
  → Canonical DiagramDocument model
  → Derived GDI (runtime, non-persistent)
  → Renderer (view only)
```

Domain commands **compose** core operations; they do **not** own renderer state, parallel document models, or connectivity inferred from geometry alone.

Illustrative future commands (not a registry): `insertRegister`, `insertPipeline`, `insertMultiplexer`, `insertFifo`, `replaceComponent`, `connectClock`, `extractHierarchy`, `flattenHierarchy`, `insertFilter`, paste-as-hierarchical-content, AI-generated subgraph paste.

### Atomic composite operations

A successful composite command should:

- Run multiple elementary mutations inside **one** transaction owner.
- Produce **one** history entry on success; **no** partial commit.
- Roll back completely on failure or cancel.
- Avoid nested independent undo steps for internal substeps.

Macros, Python scripts, and agents should use the same entry points — not uncontrolled direct graph mutation.

### GDI and geometry optimisation (cross-ref)

The derived **Geometry Dependency Index** (OPT-3.1b) and incremental geometry path (OPT-3.2+) classify work by **operation kind**:

| Class | Example | GDI treatment |
| --- | --- | --- |
| Geometry-only | Block drag, resize, port drag | Reuse topology maps across previews |
| Presentation-only | Colour, font | No topology rebuild |
| Elementary topology | Wire connect | Invalidate or rebuild index |
| Composite topology | Insert Register | Controlled refresh — not full rebuild after every micro-step unless a sub-step needs a current index |
| Hierarchy | Extract subdiagram | Invalidate per affected document |

See [`d5d0-opt3-incremental-geometry-architecture.md`](d5d0-opt3-incremental-geometry-architecture.md) and [`d5d0-opt3-1-geometry-dependency-index.md`](d5d0-opt3-1-geometry-dependency-index.md). **Future work** — strategic compatibility only; no incremental index-maintenance framework in advance.

### Applicability

Same pattern supports HDL-Maker, Python diagram Studio, Ginko-style knowledge diagrams, and automated content creation: **powerful domain commands on a stable generic core**, not editor fork per application.

---

## 9. Development philosophy

- **YAGNI** — no speculative features before need.  
- **Separation of concerns** — semantics / geometry / routing / style / runtime.  
- **Composition over inheritance** — small reusable pieces, not speculative hierarchies.  
- **Single source of truth** — one canonical document, one shared history.  
- **Progressive extensibility** — interfaces when requirements justify them; no speculative plugin framework.  
- **Application independence** — keep HDL-specific behaviour out of generic editor core where practical.  
- **Backward compatibility** — preserve existing documents and behaviour wherever practical.  
- **Measure before optimising** — reproducible measurements (D5d).  
- **Optional complexity** — hosts load only what they need (e.g. static HDL without animation).

---

## 10. Explicit non-goals

This vision does **not** authorise: animation/style/new object types/new routing/schema changes/renderer refactor/plugin infrastructure/simulation integration/**Python executor or BDSim/GNU Radio dependencies**/general-purpose editor implementation/licence changes/public repo publication/performance optimisations/roadmap reordering/**educational AI agents, competence assessment frameworks, or guided exercise products (see §7.1)**/commit or push.

Do not add empty interfaces, placeholder classes, or unused abstractions merely to anticipate the future.

---

## 3.12 Scientific Content Authoring & Universal Multimedia (2026-12-02)

Peer strategic pillar alongside HDL engineering: reusable symbols, scientific artwork, multimedia, classroom capture, and Obsidian/Ginko publication — **on the same hierarchical diagram core** (≤50 blocks/sheet target; hierarchy for larger projects).

**Planning only** until Phase **S** (INT-1 manual acceptance) completes. Does **not** authorise implementation or re-open the OPT-4 performance campaign.

| Document | Role |
| --- | --- |
| [diagram-lab-scientific-content-authoring-vision.md](diagram-lab-scientific-content-authoring-vision.md) | Product vision, vertical slice |
| [adr-universal-symbol-artwork-and-asset-architecture.md](adr-universal-symbol-artwork-and-asset-architecture.md) | Symbol / artwork / asset ADR |
| [diagram-lab-multimedia-and-live-capture-roadmap.md](diagram-lab-multimedia-and-live-capture-roadmap.md) | Media, capture, storage, packages |
| [diagram-lab-viewer-obsidian-ginko-integration-roadmap.md](diagram-lab-viewer-obsidian-ginko-integration-roadmap.md) | D5e/D5f, hosts |
| [diagram-lab-scientific-authoring-and-laboratory-pilots.md](diagram-lab-scientific-authoring-and-laboratory-pilots.md) | Pilots A3–A6, phases L/M/V/P |

Cross-reference stability baseline: [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md).

---

## 11. Relationship to the current roadmap

Current priorities remain unchanged:

- Finish approved wire-editing work (including remaining S-gates as freigegeben).  
- **Complete INT-1 manual acceptance** before treating stabilization as closed.  
- Preserve architectural invariants (shared history, gesture preview from baseline, sheet net-name identity, toolbar as chrome).  
- Complete application pilot **A2** (symbol library) as released — findings first, no auto-implement.  
- **D5d performance campaign suspended** for C50 stability-first target; benchmark infra retained.  
- Continue Diagram-Lab D-series and HDL-Maker Studio per their own roadmaps.  
- Prepare reusable Vue library per D5f when due.  
- Scientific authoring / multimedia docs above are **orientation** until a separate freigabe opens L0/L1.

Future specialisations — including Python Simulation Studio — must **not** delay stabilization activities.

---

## 12. Guiding statement

Diagram-Lab should grow into a reliable, reusable and potentially freely licensed foundation for technical diagram editing, interactive education, simulation visualisation, specialised graphical applications, and — if separately justified — executable Python teaching models on specialised backends.

Its long-term potential should be preserved through sound architectural decisions, not through premature implementation.

**Build what is needed today. Preserve the possibilities of tomorrow.**  
**One diagram core; specialised backends for meaning and execution.**

---

## 13. Shared architecture principles (extended vision stack)

The Dec 2026 extended vision documents ([extensible objects](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md), [backend services](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md), [spatial computing](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md), [extensible geometric authoring](diagram-lab-extensible-geometric-authoring-architecture-supplement.md)) consolidate these principles — **orientation only**:

1. One canonical document.  
2. Multiple representations.  
3. Multiple applications.  
4. Multiple interaction environments.  
5. Uniform object interaction.  
6. Specialized object semantics.  
7. Capability-based operations.  
8. Separation of object, resource, runtime, and presentation state.  
9. Shared command and transaction architecture.  
10. Explicit runtime activation.  
11. Shared service and communication infrastructure.  
12. Server-owned long-running jobs.  
13. No parallel selection or history engines.  
14. No uncontrolled external side effects.  
15. Host-specific rendering and interaction.  
16. Architecture First — pre-production freedom ([§1](diagram-lab-strategic-vision.md#architecture-first--pre-production-freedom-dec-2026)).

They **extend** existing visions; they do **not** replace ADRs or supersede binding preflights.

---

## 14. Binding implementation path (unchanged)

The **currently authorised** Diagram Lab editing sequence remains as documented in operational preflights and acceptance records — **not** reordered by §15–§17.

| Step | Milestone | Authority |
| --- | --- | --- |
| Completed | **UA1e.1b** mixed-type click selection | [UA1e.1b acceptance](diagram-lab-ua1e.1b-acceptance.md) — **ACCEPTED** (`780668e`) |
| Completed | **UA1e.1c** universal marquee / select-all / view memory | [UA1e.1c acceptance](diagram-lab-ua1e.1c-acceptance.md) — **ACCEPTED** (`9d9f1a9`) |
| In progress | **UA1e.1d** universal object ops — architecture preflight | [UA1e.1d preflight](diagram-lab-ua1e.1d-architecture-preflight.md) — **docs only** |
| Next slices | **UA1e.1d** product · **UA1e.1e** mixed geometry · **UA1e.1f** mixed appearance · **UA1e.1g** final cutover | [UA1e.1 preflight D10](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) |
| Parallel track (order per existing freigabe) | **UA1d** professional text · **UA1e.2** object groups | [Text vision](diagram-lab-professional-text-authoring-and-scientific-text-objects-vision.md); UA1e.1 preflight |
| Publication | **D5e** native SVG export · **DLP1** publication · **DLP2** viewer | [D5e architecture](diagram-lab-d5e-native-svg-export-architecture.md), [PLD pilot](diagram-lab-pld-publishing-pilot-1.md), [DLP2 proposal](diagram-lab-dlp2-viewer-proposal.md) |

§8 **F0–F11** conceptual stages remain **non-binding** and separate from the table above.

---

## 15. Future capability map (non-binding)

Long-term development **candidates** — not milestones, not IMPLEMENTATION AUTHORIZED:

### Object and resource foundation

Extensible object capabilities · shared asset management · image objects · multimedia objects · scientific plot objects · specialized object adapters ([extensible objects vision](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md))

### Programmable and dynamic content

Command API · property bindings · application controllers · appearance states · parametric visibility · presentation runtime · semantic recording and replay

### Backend and distributed execution

Service definitions · bindings · job manager · dataset references · communication gateway · scientific computing · HDL toolchain integration · external device services ([backend vision](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md))

### Intelligent automation

Local AI inference · structured AI proposals · AI-assisted authoring · agent workflows · validated command execution

### Spatial computing

XR virtual screen · spatial workspace · 360° panorama integration · Astro-VR reference pilot · remote laboratory · optional native spatial objects ([spatial vision](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md))

---

## 16. Dependencies and architecture decision gates

No linear schedule for §15. Illustrative **dependencies** and **gates** (prototypes inform decisions; docs alone do not authorize):

| Candidate | Typically requires |
| --- | --- |
| Multimedia objects | Resource model, runtime lifecycle, export packaging |
| Scientific plots | Dataset references, decimation, render path |
| Backend execution | Service contracts, permissions, job owner |
| AI agent editing | Validated [command API](diagram-lab-programmable-drawing-and-command-api-vision.md), approval UI |
| XR host | Viewer/host adapter, interaction mapping, performance budget |
| Astro-VR integration | Stable device/capture service contracts |
| Native spatial objects | Spatial transform and coordinate architecture beyond XR-1/2 |

**Gate pattern:** preflight → pilot → acceptance — same as UA slices. Future features appear here as **candidates** only.

### Proposed gate: Diagram-Lab Core — Architecture Baseline 1.0

**Distinct from** a full “Core Product 1.0” release. Decision gate **after** UA1e.1g (not automatic, roadmap unchanged).

| Criterion (proposed) | Intent |
| --- | --- |
| UA1e.1e **ACCEPTED** | Universal geometry + connectivity evidence (P1–P3) |
| UA1e.1f Universal Appearance **ACCEPTED** | Shared appearance infrastructure |
| UA1e.1g Final Universal Selection Cutover **ACCEPTED** | Single canonical selection owner |
| Shared spine proven | Object ops, geometry, appearance, transaction/history, connectivity integrity |
| Regression + checkpoint | Documented risks; git milestone |
| P5 Consolidation & Stability Review | Generic sheet restore + lifecycle depth + bench modularization — **investigation**, not a mandated Restore Registry or plugin system |

**Principle:** *Education First – Engineering Capable.* Post-baseline, prefer extending the shared spine for didactic/scientific pilots rather than parallel stacks.

**Optional vertical pilot (decision only after baseline):** [Real-Time Audio Processing Laboratory](diagram-lab-real-time-audio-processing-laboratory-vertical-pilot-vision.md) — stages **AP0–AP7** from architecture preflight through passive audio objects (**AP1**, legacy passive scope), executable graph, real-time DSP, virtual instrumentation, communications lab, performance validation, and a complete educational application. Browser Web Audio / AudioWorklet is the preferred first runtime candidate; **no** auto-start on document open; **no** audio samples via Vue/Pinia reactivity. Passive-only scope remains [extensible object A8](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md#a8--architecture-validation-pilot-passive-audio-objects); generic-block specialization: [semantic object evolution §15](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md). **No** pilot auto-authorization.

Independent editor roadmap unchanged: UA1d, UA1e.2, D5e, DLP1, DLP2 ([§Ecosystem priority](#ecosystem-priority-dec-2026)).

Baseline 1.0 does **not** freeze internal APIs or file formats; binding semantics remain undo/transact, data integrity, HDL semantics ([Architecture First](#architecture-first--pre-production-freedom-dec-2026)).

---

## 17. Long-term reference pilots (validation, not separate products)

| # | Pilot | Validates |
| ---: | --- | --- |
| 1 | Interactive BPSK teaching document | Mixed content, presentation, controllers |
| 2 | FIR filter design and simulation | Service binding, plots, jobs |
| 3 | HDL-Maker GHDL/Vivado workflow | Toolchain jobs, result binding |
| 4 | AI-assisted engineering authoring | Proposal → command → transaction |
| 5 | Scientific measurement dashboard | Streaming, datasets, dashboards |
| 6 | Zybo remote laboratory | Device permissions, server-owned sessions |
| 7 | Astro-VR virtual observatory | Spatial workspace, capture ownership |
| 8 | CAD projection and technical documentation | Derived assets, regeneration |
| 9 | Multilingual interactive lecture replay | Recording, language axis, viewports |

Pilots should **reuse** the mechanisms in §13, not fork parallel stacks.
