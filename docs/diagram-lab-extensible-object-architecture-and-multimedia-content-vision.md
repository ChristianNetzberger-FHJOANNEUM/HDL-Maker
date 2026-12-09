# Diagram Lab — Extensible Object Architecture and Multimedia Content Vision

**Status:** Architecture vision / documentation only (Dec 2026). **Not** implementation authorization. **Does not** change the canonical document model, introduce new dependencies, or alter the binding implementation roadmap. **UA1e.1b** mixed click selection is **ACCEPTED** (product **`780668e`**); universal selection continues through **UA1e.1c–g** before any pilot implementation.

**Parent principles:** [Strategic vision](diagram-lab-strategic-vision.md) (§2.1 axes, Architecture First); shared principles in [§D below](#d-shared-architecture-principles-cross-cutting).

**Related:** [Semantic object evolution & progressive design refinement](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md) (evolutionary design, semantic promotion concept—future only), [UA1e.1 universal selection preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md), [selection capabilities in product](diagram-lab-ua1e.1b-architecture-preflight.md) (binding slice only), [parametric graphics](diagram-lab-parametric-graphics-and-presentation-vision.md), [appearance and presentation states](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md), [professional text](diagram-lab-professional-text-authoring-and-scientific-text-objects-vision.md), [semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md), [multilingual content](diagram-lab-multilingual-content-and-presentation-vision.md), [universal symbol and asset ADR](adr-universal-symbol-artwork-and-asset-architecture.md), [backend services vision](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md), [spatial computing vision](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md).

---

## A1 — Motivation

Universal selection and mixed-type operations are not merely convenience for blocks, graphic paths, and freehand strokes. They are the **footprint** of a long-term **extensible object architecture** for heterogeneous technical, scientific, graphic, multimedia, and interactive content.

**North star (this document):**

**Uniform Object Interaction — Specialized Object Semantics.**

Shared interaction, capability, history, and persistence **mechanisms**; **specialized** per-kind data models, properties, renderers, and domain operations.

**Long-term evolution:** Objects may gain semantics over time (sketch → typed block → implementation) without a new editor per course. That trajectory is developed in [Semantic object evolution and progressive design refinement](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md) (including **capability preservation** §2.1). **UA1e.1d** delivers universal **object operations**; **UA1e.1e** preflight covers universal **translation** — neither implements kind transformation or semantic promotion.

**Not a goal:** one monolithic `UniversalObject` record containing every conceivable field.

**Not a goal:** combinatorial selection systems per type-pair; a new selection domain per object kind; a second edit engine or parallel undo stack.

---

## A2 — Shared object mechanisms (long-term)

Over time, the same **interaction spine** can apply across object kinds where semantically valid:

| Mechanism | Notes |
| --- | --- |
| Object identity | Stable ids; typed **ObjectRef** (`kind` + `id`) |
| Selection | Single canonical selection owner; capability intersection for mixed sets |
| Capabilities and permissions | Operation supported? vs participant allowed? (locks) |
| Move and transform | Homogeneous and, later, mixed subsets with explicit closure rules |
| Resize | Per-kind; mixed resize only where transform shell exists |
| Copy, paste, duplicate | Fragment model; asset-aware duplication |
| Delete | Transactional; no partial mixed delete without explicit rules |
| Lock and unlock | Per-instance |
| Groups | Object groups (UA1e.2+); not conflated with HDL hierarchy |
| Z-order and render layer | Presentation stacking |
| Visibility | Distinct from lock, playback, and functional removal |
| Appearance | Shared attribute channels where semantics align |
| Property bindings | Controllers, simulation, external data |
| Transactions and history | One chronological stack for **document** mutations |
| Persistence | Canonical diagram + project resources |
| Export and presentation | Host-specific renderers; D5e and successors |

**No kind is required to implement every row.** Unsupported operations fail closed without side effects (see UA1e.1b mixed-op safety pattern as directional precedent).

**Education First — Engineering Capable:** students should reuse the same selection, transform, appearance, and property-editing vocabulary across courses; engineering depth comes from specialized semantics and libraries, not from a different editor per lab.

---

## A2b — Domain specialization vs geometric object class

Extensions can arrive along **six independent dimensions** (not all require new geometry):

1. New symbols and graphic representations.
2. New **domain block types** (libraries).
3. New geometric object classes (paths, strokes, text, media shells, …).
4. New per-type property schemas.
5. New runtime adapters.
6. New functional connection semantics.

**Architecture hypothesis (to validate, not preset):** a domain block type such as Audio Input, TCP Receiver, or Measurement Device can share **block geometry and editor infrastructure** while differing in **property schema, capabilities, ports, and adapters**. Composition of shared instance structure + type definition is preferred over premature class inheritance, global registries, or plugin manifests.

---

## A3 — Conceptual architecture layers

| Layer | Responsibility |
| --- | --- |
| **Object type definition** | Stable type id, library category, symbol reference, default geometry/appearance, property schema, capabilities, optional ports, optional runtime adapter id |
| **Canonical object instance** | Stable instance id, type reference, geometry, appearance, lock, domain parameter values, other persistent fields |
| **Shared editor infrastructure** | Selection, geometry ops, appearance, transactions, history, persistence (UA1e.1 spine; extensible object pilots reuse — no parallel engines) |
| **Property inspector** | Universal fields + domain fields; long-term: declarative property descriptions, validation, generic controls, optional specialized inspector widgets — all via existing transactions |
| **Runtime adapter** | Optional execution; objects must remain editable, storable, and renderable **without** an active runtime |

Inspector and property-engine design remain **open** (declarative schema, enums, units). No authorization to implement a registry or property engine in advance of a pilot decision.

---

## A3c — Potential future object kinds (candidates, not registry)

Illustrative concepts — **not** a binding list of `UniversalObjectKind` values. Some may be realized as **blocks**, **resources**, **viewports**, **controllers**, or **runtime panels** instead of new persistent kinds.

### Graphics and authoring

Block · Graphic path · Freehand stroke · Professional text object · Formula object · Image object · Table object · Audio object · Video object

### Scientific and engineering

Plot object · Spectrum object · Constellation plot · Measurement object · Simulation object · Dataflow object · Controller object · Device object · Communication object

### Interactive and educational

Interactive exercise · Presentation viewport · Parameter control · AI inference object · AI agent object · Workflow object

### Spatial and CAD

CAD projection object · 3D model object · Panorama object · Spatial panel · Spatial marker · Spatial audio object

**Deferred decisions:** object registry, plugin manifest, universal property schema — prototypes must justify any of these.

---

## A4 — Capability-based architecture

| Concept | Meaning |
| --- | --- |
| **Shared operation** | Move, nudge, delete, copy — resolved via capability intersection across selected kinds |
| **Specialized operation** | Vertex edit (paths), port wiring (blocks), playback/seek (media), FFT job (plots) |
| **Capability** | Whether the **current selection configuration** supports an operation class |
| **Permission** | Whether each **participant** may execute (locks, roles) |
| **Semantic compatibility** | Appearance or binding channels that may be edited together without lying in the inspector |
| **Unsupported ops** | Explicit no-op: no document/history/connectivity mutation; no clipboard overwrite on reject; no selection reduction as workaround |
| **Adapters** | Per-kind code paths behind the same command entry points |

**Example:** Audio and video may expose playback and seek; a graphic path exposes vertex editing; an HDL block exposes functional ports. These must not spawn parallel selection or history engines.

**Cross-ref:** UA1e.1 capability sketch → future extensible kinds in [UA1e.1 preflight OD-3/OD-4](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md).

---

## A5 — Object, asset, runtime, presentation (binding vision principle)

| Layer | Role |
| --- | --- |
| **Resource / asset** | Original bytes or canonical source (video file, CAD model, dataset, font) |
| **Object instance** | Placement on sheet, properties, reference to asset(s) |
| **Runtime instance** | Decoder state, stream buffers, simulation clock, network session — **non-persistent** |
| **Presentation state** | What the user sees now (live preview, presentation step, visibility binding) |

**Examples:**

- Multiple video objects → one video asset; duplicate instance ≠ duplicate file.
- Multiple CAD projections → one STEP/FCStd-derived asset.
- Multiple plots → one scientific dataset with distinct view ranges.

**Rules:**

- Ordinary object duplicate must not silently clone large assets.
- Running decoders, sockets, and sim state do not belong in normal undo history entries.

**Open questions (document, decide per pilot):** resource identity and deduplication; lifecycle and garbage collection; reference counting across sheets; copy/paste between projects; packaging for offline export; immutable vs regenerable assets ([parametric graphics §6](diagram-lab-parametric-graphics-and-presentation-vision.md)).

---

## A6 — Multimedia content

Audio and video may become first-class **document citizens** in technical and scientific works.

| Property class | Examples |
| --- | --- |
| Asset reference | Pointer into project package or external URI policy |
| Playback | Range, speed, volume, loop |
| Accessibility | Language, transcript, subtitles |
| Synchronisation | Marks tied to [presentation steps](diagram-lab-semantic-presentation-recording-vision.md) or [time axis](diagram-lab-parametric-graphics-and-presentation-vision.md) |
| Bindings | [Visibility](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md); enabled vs visible vs locked |

**Distinct concepts:** hiding an audio object ≠ stopping playback; locking ≠ muting; presentation visibility ≠ functional net removal ([application controllers §4](diagram-lab-application-controllers-dataflow-and-external-io-vision.md)).

**Safety:** no autoplay without explicit runtime policy and user consent; no microphone/camera activation from document open alone.

**Cross-ref:** [Multilingual narration](diagram-lab-multilingual-content-and-presentation-vision.md) for alternate language tracks and recorded explanations.

---

## A7 — Reference pilot: interactive BPSK teaching document

A canonical document could unite:

- Functional block diagram (HDL semantics),
- Mathematical formulas,
- Time and spectrum plots,
- Constellation diagram,
- SNR or parameter controller,
- Narration audio,
- Lab demonstration video,
- Interactive exercise object.

With **shared** selection, groups, abstraction levels, presentation steps, language variants, and [service bindings](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md).

Such an “explanation region” should be reusable as a **heterogeneous unit** (macro, sheet fragment, or published package) — aligned with [educational authoring](diagram-lab-programmable-educational-authoring-vision.md) and PLD/DLP publication paths when freigegeben.

**Status:** vision pilot only; no implementation authorization.

---

## A8 — Architecture validation pilot (passive audio objects)

**Full vertical pilot (documentation):** [Real-Time Audio Processing Laboratory — AP0–AP7](diagram-lab-real-time-audio-processing-laboratory-vertical-pilot-vision.md). **This section (A8) is stage AP1** — passive configurables only; later stages add runtime, DSP, and instrumentation under the same core spine.

**Decision gate:** only **after Core Architecture Baseline 1.0** (and UA1e.1g cutover on the binding roadmap) — **not** authorized by this document. Ordering relative to **UA1d** remains an open program decision.

**Proposed library (illustrative):** *Audio & Signal Processing* with passive configurables only:

| Type | Example domain properties |
| --- | --- |
| Audio Input | Input device, sample rate, channels, sample format, buffer size |
| Audio Processing | Processing type, gain, filter parameters, … |
| Audio Output | Output device, sample rate, channels, buffer size |

**Scope of first pilot (if authorized):** passive instances, simulated device providers for enums, full edit/persist/copy/duplicate/appearance/selection chrome. **Explicitly out:** capture, playback, DSP, executable dataflow, repurposing HDL wires/nets. Conceptual port definitions may be explored without altering HDL connectivity semantics.

**Hypotheses to test (not claims):**

- New domain block types do **not** require a new selection domain or selection-engine fork.
- Geometry, appearance, transactions, and clipboard paths reuse for block-shaped instances.
- Domain parameters persist independently of graphic appearance channels.
- Selection chrome and toolbar/inspector stay consistent with UA1e.1 principles.
- HDL semantics and existing connectivity models remain unchanged.
- No parallel history, geometry, or selection stacks appear.

**Architecture benchmark (when pilot runs):** core churn, new modules, product vs test LOC, reused vs new mechanisms, count of type-specific exceptions, property-definition cost, regression/perf impact, effort for a **second** foreign type (e.g. passive TCP Receiver: host, port, timeout, data format).

LOC alone is insufficient; prefer modularity, data integrity, single ownership, and absence of duplicate infrastructure.

**Second validator:** if TCP Receiver integrates via the same extension axes as audio blocks, that strengthens generality of this vision.

---

## A9 — Long-term didactic libraries and distributed lab

Domain libraries may include: digital logic, DSP, communications, embedded systems, networks, measurement, control systems.

Passive audio/TCP objects could later underpin **distributed lab exercises** (e.g. student A transmitter, B channel, C receiver; optional FPGA/embedded hardware) exchanging signal data through communication adapters — aligned with [application controllers, dataflow, and external I/O](diagram-lab-application-controllers-dataflow-and-external-io-vision.md), [backend services and AI integration](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md), and [strategic vision](diagram-lab-strategic-vision.md). No re-specification of those runtime documents here.

---

## A10 — Documentation scope (this revision)

| Item | Position |
| --- | --- |
| Universal selection | Complete **UA1e.1c–g** on current roadmap before pilot code |
| Audio / TCP pilots | Architecture hypotheses only until post-**e1.1g** decision gate |
| Interaction policies & template protection | Documented in [UA1e universal selection review §10](diagram-lab-ua1e-universal-selection-architecture-review.md) — not implemented |
| Registry / property engine / plugins | Not authorized |
| Binding implementation roadmap | **Unchanged** |
| New dependencies | **None** |

---

## A11 — Interaction policies and protected templates (cross-ref)

Long-term **configurable interaction and editing policies** (selective editing, presentation annotation, protected educational templates, optional authorization) reuse the same object, selection, geometry, appearance, and transaction spine — no parallel engines. Selection **filtering** and command-level **editing permissions** are distinct from lock, visibility, and capabilities.

**Authoritative architecture note:** [Universal selection architecture review §9–§10](diagram-lab-ua1e-universal-selection-architecture-review.md). Links: [educational authoring](diagram-lab-programmable-educational-authoring-vision.md), [semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md), [command API](diagram-lab-programmable-drawing-and-command-api-vision.md).

**Not authorized:** filter UI, new editor modes, annotation layers, template protection product, passwords, roles, or new persistent fields in this documentation pass.

---

## D — Shared architecture principles (cross-cutting)

This vision adopts the sixteen principles in [strategic vision §13](diagram-lab-strategic-vision.md#13-shared-architecture-principles-extended-vision-stack) without restating competing alternatives.

---

## Explicit non-goals

No object registry implementation; no new dependencies; no schema change; no plugin loader; no automatic promotion of candidates to canonical kinds without preflight and gates; **no** audio/TCP/runtime pilot implementation in this documentation pass.