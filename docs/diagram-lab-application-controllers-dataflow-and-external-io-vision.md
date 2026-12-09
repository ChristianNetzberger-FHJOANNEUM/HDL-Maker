# Diagram Lab — Application Controllers, Executable Dataflow, and External I/O

**Status:** Architecture vision and critical review (Dec 2026). **Documentation only** — not an implementation authorization. **Does not** change the current appearance roadmap (UA1c.3b.4 → … → UA1e.1).

**Method:** Consolidates stakeholder concepts against the repository’s existing vision stack. **Architecture First – Pre-Production Freedom** ([strategic vision](diagram-lab-strategic-vision.md)) remains binding: extend shared layers, avoid parallel document stores or duplicate undo/timeline engines.

**Related (cross-reference; do not duplicate):**

| Topic | Document |
| --- | --- |
| Strategic layers, pedagogy | [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) |
| Three extension domains, parametric appearance, **§5.3 signal runtime sketch** | [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md) |
| Command API, trust **T1–T5** | [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md) |
| Courses, exercises | [diagram-lab-programmable-educational-authoring-vision.md](diagram-lab-programmable-educational-authoring-vision.md) |
| Semantic presentation recording | [diagram-lab-semantic-presentation-recording-vision.md](diagram-lab-semantic-presentation-recording-vision.md) |
| Multilingual resources | [diagram-lab-multilingual-content-and-presentation-vision.md](diagram-lab-multilingual-content-and-presentation-vision.md) |
| Multi-project / workspace | [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md) |
| Universal selection | [diagram-lab-ua1e-universal-selection-architecture-review.md](diagram-lab-ua1e-universal-selection-architecture-review.md) |
| Parametric visibility, multi-level abstraction | [diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md) |
| Animation ADR | [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md) |
| Executable Python blocks | [adr-executable-python-block-diagrams.md](adr-executable-python-block-diagrams.md) |
| Backend services, jobs, gateways | [diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md) |
| Extensible object kinds, multimedia | [diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) |
| XR hosts, spatial panels | [diagram-lab-spatial-computing-and-xr-application-hosts-vision.md](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md) |

---

## 0. One architecture, many hosts

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Application hosts (HDL-Maker, DSP studio, dashboard, course player)  │
│  • Block libraries & controller schemas (domain semantics)            │
│  • Runtime policies, credentials, device permissions                 │
└────────────────────────────┬─────────────────────────────────────────┘
                             │ validated commands / runtime façade
┌────────────────────────────▼─────────────────────────────────────────┐
│ Diagram-Lab shared platform (editor + viewer infrastructure)            │
│  • Canonical document + transactions + export                         │
│  • Universal editing (UA1e), appearance (UA1c), text (UA1d)          │
│  • Presentation evaluator (future): effective paint/geometry         │
└────────────────────────────┬─────────────────────────────────────────┘
                             │ optional session services
┌────────────────────────────▼─────────────────────────────────────────┐
│ Runtimes & adapters (outside generic core)                           │
│  • DSP / array / streaming schedulers                                │
│  • Audio I/O, TCP/UDP/MQTT/WebSocket gateways (often via Python)     │
│  • Generators (CAD, plots), presentation recorder/player             │
└──────────────────────────────────────────────────────────────────────┘
```

**Non-goal:** Three isolated products (controllers vs audio vs networking) with three document models. **Goal:** One **canonical project/document**, optional **runtime session** and **application-defined controller resources**, shared **presentation evaluation** feeding the **existing paint path** (`effectiveStrokeColor`, `effectiveGraphicPathLinePaint`, UA1c appearance fields today).

---

## 1. What already exists (repository grounding)

| Capability | Today | Vision extension |
| --- | --- | --- |
| Persistent model | `DiagramDocument`: blocks, ports, wires, graphic paths, strokes, styles | Add **binding metadata** and **controller resources** later — not in UA1c |
| Edits / undo | `TransactionManager`, sheet-local appearance gestures | Persistent definition changes only via **transact**; runtime never appends undo |
| Appearance | UA1c static semantic fields; renderers consume **effective** paint | Future bindings produce **effective** values; renderer unchanged |
| Connectivity | HDL nets, graphic paths, strokes as separate kinds | **Do not** alias HDL wires to DSP edges without host mapping |
| Signal dashboard sketch | Parametric vision **§5.3** (bindings, adapters outside kernel) | This doc **extends** §5.3 with controllers, DSP graph, I/O — not replace |
| Trust tiers | Command API **T1–T5** | External I/O and device control default **T4/T5** with host policy |
| Presentation / i18n | Separate vision docs | Controller `language` / `step` tie to presentation recorder |

**UA1c explicit boundary** ([UA1c preflight](diagram-lab-ua1c-architecture-preflight.md)): static inspector appearance only — **no** property engine, keyframes, or signal runtime in the appearance slices.

---

## 2. Application controllers and scoped parameters (A2–A3)

### 2.1 Role (ADS-inspired, host-defined)

A diagram may contain **instantiable controllers** — application-specific parameter bundles — without the **generic core** knowing “SNR” vs “clock frequency”.

| Example controller (host library) | Illustrative parameters |
| --- | --- |
| Presentation | `language`, `step`, `showDetails`, `animationSpeed`, `theme`, object visibility flags |
| Simulation | `sampleRate`, `timeStep`, `blockSize`, `duration`, `solver`, `executionMode` |
| HDL | `targetDevice`, `clockMHz`, `dataWidth`, `simConfig` |
| Measurement / dashboard | `sampleInterval`, `triggerLevel`, `alarmThreshold`, `mode`, `selectedDevice` |

**One logical controller instance** may surface as:

- On-sheet graphic (ADS-like panel block),
- Inspector section when selected,
- Detached runtime control panel in a host shell,

sharing **one resource identity** in the project — **not** three independent parameter stores.

### 2.2 Representation options (open — no schema mandate)

| Option | Pros | Cons |
| --- | --- | --- |
| **Dedicated controller object type** | Clear lifecycle, selection, export | New selection/domain rules until UA1e matures |
| **Controller as project resource + graphic instance** | Reuses symbol/instance pattern (UA1a) | Needs resource schema in host layer |
| **Specialized block subtype in host library** | Fastest for HDL-Maker | Risk of overloading `Block` if core conflates HDL and dashboard |

**Recommendation:** Treat controllers as **first-class project resources** (like symbols/assets) with **zero or more sheet instances** and optional **headless session binding**. Generic core stores **resource id + parameter definitions + default values**; **semantic interpretation** lives in **Application Host** packages. Aligns with Command API staged rollout ([programmable drawing §3](diagram-lab-programmable-drawing-and-command-api-vision.md)).

### 2.3 Parameter scopes (namespaces)

Illustrative scopes — inheritance/override rules **deferred**:

| Scope | Examples |
| --- | --- |
| Application | Global locale default, theme |
| Project | Default sample rate, credential profile **reference** (not secret) |
| Document / sheet | Active presentation profile |
| Group / object | Per-instance overrides |
| Runtime session | Current step, live meter values |

**Requirements:** stable parameter ids, typed values, units, validation, namespaced keys (`presentation.step`, `sim.timeStep`), **no implicit globals**.

### 2.4 Property bindings (future evaluator)

Illustrative bindings only — **not** a commitment to expression language:

- `Block.opacity = presentation.step >= 3 ? 1 : 0`
- `Text.language = presentation.language`
- `Indicator.color = dashboard.alarm ? red : green`

**Sources:** constant, controller parameter, math expression, keyframe channel, simulation output, external sample, derived parameter.

**Invariants:**

- Evaluation **deterministic** and **side-effect-free** (no device I/O from binding evaluation).
- **Cycles, missing parameters, type errors** — defined host policy + safe fallbacks (document later).
- **Renderer** receives **effective** appearance/geometry (as today’s `effective*` helpers); does not interpret binding graphs.

**Anchor to UA1c:** Today’s appearance commits write **stored** fields; future engine may write **stored bindings** that resolve to the same fields at presentation time. UA1d text should use **resource ids** for translatable strings ([multilingual vision](diagram-lab-multilingual-content-and-presentation-vision.md)).

---

## 3. Persistent configuration vs runtime state (A4)

| Persistent (document / project, undoable) | Transient (session / player) |
| --- | --- |
| Controller definitions & parameter schemas | Current presentation step |
| Default values, bindings, saved timelines | Simulation time, live buffers |
| Simulation **configuration** | Alarm state, connection status |
| Saved presentation scripts | Viewer-selected language |
| | Ring buffers for scopes (not in JSON history) |

**Rules:**

- Runtime ticks **must not** append document history or mark dirty unless user **commits** a definition change.
- Distinct: **controller definition**, **controller instance placement**, **runtime state snapshot** (for replay packages — see presentation vision).

---

## 4. Visibility, opacity, lock, and functional semantics (A5)

| Channel | Meaning |
| --- | --- |
| **Opacity** | Presentation paint (0 may still be hit-tested in editor per policy) |
| **Visibility** | Presentation/show flag — independent of HDL inclusion |
| **Interactivity** | Hit-testing / focus — mode-dependent (authoring vs presentation) |
| **Enabled** | UI/control enabled (dashboard) |
| **Locked** | Editor geometry protection (existing UA1b lock) |

**HDL rule:** Hidden block remains in netlist unless host defines **elaboration exclude** — presentation visibility ≠ functional removal. Multi-level **detail** and **representation switching** are vision-only: [parametric visibility and multi-level abstraction](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md).

**Controller rule:** Invisible controller may still supply parameters.

**No mixing:** Graphic path lock ≠ opacity 0 ≠ “remove from VHDL”.

---

## 5. Executable signal processing graphs (A6)

Optional **Signal Processing Studio** host sharing diagram infrastructure:

- **Graphic block diagram** + **validated executable contract** per block type.
- Drawing a block **does not** make it runnable — requires library entry with runtime adapter.

**Connection kinds (semantic separation):**

| Kind | Purpose |
| --- | --- |
| Graphic path | Decorative geometry |
| HDL wire | Functional connectivity / VHDL |
| Dataflow edge | Sample/stream/message passing |
| Event edge | Discrete events |
| Parameter binding | Non-topological dependency |

Shared **visual** routing and selection gestures (long-term UA1e) must not **reinterpret** HDL wires as DSP edges.

**Port typing (future):** dtype, shape, units, sample rate, channels, real/complex, scalar/array/stream/message — carried in **host block definitions**, not hard-coded in core `Port`.

---

## 6. Execution models (A7)

Coexist — **do not** force one scheduler:

1. **Offline array processing** — acyclic graph, NumPy-style buffers (sensible **first** DSP pilot).
2. **Continuous streaming** — fixed block sizes, backpressure, stateful filters.
3. **Event-driven** — messages, triggers.
4. **Single-step** — debug/teaching.
5. **Presentation timeline** — semantic steps ([presentation recording](diagram-lab-semantic-presentation-recording-vision.md)) — orthogonal clock to DSP sample clock.

Shared abstractions: graph topology, buffer descriptors, **explicit** start/pause/stop, error propagation, resource teardown.

**Not required:** Hard real-time for teaching offline labs; **isochronous audio** may need host-specific threads (§7).

---

## 7. Real-time audio I/O (A8)

**Staged validation pilot (documentation):** [Real-Time Audio Processing Laboratory AP0–AP7](diagram-lab-real-time-audio-processing-laboratory-vertical-pilot-vision.md) — AP3+ exercises this section under load; AP1 remains passive types only.

Audio source/sink as **adapter blocks** at the runtime boundary — **not** in generic diagram core.

**Time scales (example):** 48 kHz audio, 128-sample blocks (~2.67 ms/block) vs 30 Hz GUI — **no** per-sample Vue reactivity or document transactions.

**Visualization:** decimated scopes, FFT frames, ring buffers → presentation evaluator → existing SVG/canvas paths.

**Complex / RF signals:** sonification or downconversion policy in host — not raw audio for unsuitable bands.

**Safety:** explicit mic enable, gain limits, clipping handling, feedback awareness.

**Tech candidates (evaluation only):** MediaDevices, Web Audio + AudioWorklet, WASM, Python `sounddevice`/PortAudio — **no choice** in this document.

---

## 8. External I/O and communication adapters (A9)

Composable pipeline pattern:

`UDP Receiver → packet decoder → binary decoder → numeric signal → DSP → scope`

`HTTP GET → JSON decoder → field selector → parameter binding → indicator`

**Transport ≠ protocol ≠ payload:** TCP byte stream vs UDP datagram semantics documented per adapter.

**Web:** prefer structured APIs; HTML scraping as **optional** adapter; respect CORS, auth, rate limits, ToS.

**Industrial:** Serial, Modbus TCP, OPC UA — typically via **gateway**, not browser raw sockets.

---

## 9. Browser ↔ Python communication gateway (A10)

Existing **Vue + FastAPI** pattern fits: browser uses HTTP/WebSocket; **Python gateway** holds TCP/UDP/serial/device SDKs.

| Workload | Placement |
| --- | --- |
| Static diagram / presentation | Browser-only OK |
| Heavy DSP offline | Backend or WASM |
| Raw sockets / devices | Gateway (T4 policy) |

**No** mandatory backend for static authoring. **No** network stack inside `diagram-lab` core package.

Review existing backend abstractions when implementing gateways — **out of scope** for this doc task.

**SSH (vision):** optional shell/forwarding transport for CLI, scripted jobs, and tunneling to local services — see [backend service architecture §E](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md). SSH is **not** the Command API and does not replace transaction ownership.

---

## 10. Trust, permissions, runtime lifecycle (A11)

Align with Command API **T1–T5**:

| Principle | Detail |
| --- | --- |
| Open diagram | **No** auto network, **no** auto mic |
| Runtime start | Explicit user/host action |
| Read-only monitoring vs control | Separate capabilities |
| Secrets | Outside portable `.diagram.json` |
| Proxy | No open URL relay for untrusted docs |
| Stop / error / session end | Release sockets, audio, workers |
| Bindings | **No** side effects — actions only via **event/command** paths (validated) |

Permission manager / sandbox — **future host** concern; document requirements only.

---

## 11. Presentation recording and multilingual content (A12)

Link [semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md) and [multilingual vision](diagram-lab-multilingual-content-and-presentation-vision.md):

| Audio track type | Notes |
| --- | --- |
| Live narration | Immutable source asset |
| Translated TTS | Separate resource |
| Simulation audio | Derived from run |
| Experiment input | Recorded buffer for replay |

**Reproducibility package:** document revision, controller config, seeds, input captures, runtime versions, external event log — replay **without** re-arming hardware.

Language change affects **narration/captions**, not HDL identifiers or functional graphs.

---

## 12. Pilot scenarios (A13) — validation stories, not backlog

| Pilot | Validates |
| --- | --- |
| **P1 Comm systems** | Mic → AM → AWGN → demod → audio out; parallel scope/spectrum; simulation controller |
| **P2 Zybo / FPGA** | UDP → decode → DSP vs reference model; **no** HDL/DSP conflation |
| **P3 Astronomy dashboard** | HTTP weather → JSON → derived dew point → indicator |
| **P4 Multilingual lecture** | Presentation controller + semantic recorder + isolated experiment fork |
| **P5 Distributed lab** | Multi-machine TCP/UDP roles |

---

## 13. Critical architecture review (A14)

### 13.1 Reuse vs redundancy

| ChatGPT-isolated idea | Repository-aligned approach |
| --- | --- |
| New “controller subsystem” duplicate of blocks | **Resources + instances** + host libraries |
| New “network layer” in editor | **Adapters** behind gateway; optional signal runtime §5.3 |
| Second undo for presentation | **Presentation timeline** separate from `TransactionManager` ([presentation vision](diagram-lab-semantic-presentation-recording-vision.md)) |
| DSP graph = wire graph | **Explicit edge kinds**; HDL wires unchanged |
| Property JS/Python in bindings | **Restricted expression VM** or declarative ops — host-defined |

### 13.2 Responsibilities

| Layer | Owns |
| --- | --- |
| Diagram-Lab core | IDs, geometry, static appearance fields, transactions, export |
| Presentation evaluator (future) | Effective values per frame/step |
| Application host | Controller schemas, DSP libraries, credentials, permissions |
| Gateway service | Raw I/O, device SDKs |

### 13.3 Risks to generic core

- Baking DSP scheduler into `DiagramStage.vue` — **reject**; keep in host/runtime package.
- Auto-start adapters on load — **reject** (§10).
- Storing secrets in diagram JSON — **reject**.
- Coupling UA1e universal selection to runtime threads — **decouple**.

### 13.4 UA1e.1 and UA1d relevance

- **UA1e.1:** Mixed selection for **authoring** controllers + paths + strokes; does **not** require DSP runtime.
- **UA1d:** Text resources and layout tie to **multilingual** and `presentation.language`; plan stable text resource ids early.

### 13.5 Optional shared runtime abstraction?

**Yes, thin:** common graph descriptor (nodes, typed edges, buffer metadata) **implemented by** offline, streaming, and event engines — **not** one scheduler claiming all models.

**No:** forcing presentation timeline and 48 kHz audio on identical tick.

### 13.6 Deviations / recommendations

1. **Extend parametric §5.3** rather than invent parallel “event runtime” doc family — this file is the **DSP+I/O+controller** companion to §5.3.
2. **Controllers as resources**, not a third parallel to blocks/strokes/paths in core selection until UA1e proves unified model.
3. **First DSP pilot:** offline acyclic array graph (P1) before streaming feedback loops.
4. **Python gateway** as default for Zybo/industrial (P2/P3), browser for mic/teaching scopes where sufficient.

### 13.7 Conscious open decisions

- Exact binding expression language and sandbox bytecode vs declarative JSON ops.
- Whether controller instances are `Block` subclasses or separate `ControllerInstance` entity.
- Single vs multi-engine packaging in monorepo (`diagram-lab-runtime` crate/package).
- WASM vs server for NumPy-class offline graphs.

---

## 14. Relationship to current roadmap

**Unchanged:** UA1c.3b.4 multi-stroke appearance → 3b.5 block migration → 3b.6 multi-block → appearance stability → UA1e.1 → UA1d → UA1e.2.

This vision informs **future** hosts and **UA1d** text/i18n preflight; it **does not** add milestones or dependencies to UA1c.3b.4 implementation.