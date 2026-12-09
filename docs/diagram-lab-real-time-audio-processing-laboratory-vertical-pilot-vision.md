# Real-Time Audio Processing Laboratory — Vertical Architecture Validation Pilot

**Status:** Architecture vision / documentation only (Dec 2026). **Not** implementation authorization. **Does not** change the binding implementation roadmap, add dependencies, or move UA1d / UA1e.2 / D5e / DLP milestones.

**Supersedes (scope expansion only):** the earlier *optional passive audio components* note in [strategic vision §16](diagram-lab-strategic-vision.md#16-core-architecture-baseline-10-decision-gate) and **A8** in [extensible object & multimedia vision](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) — those remain valid as **AP1**; this document defines the **full vertical ladder** through real-time DSP and didactic applications.

**Principle:** *Extensibility by Composition, not by Anticipation.*

**Decision gate:** only after [Core Architecture Baseline 1.0](diagram-lab-strategic-vision.md#16-core-architecture-baseline-10-decision-gate) — same gate pattern as UA slices: preflight → pilot → acceptance.

**Related:** [application controllers, dataflow, external I/O §7](diagram-lab-application-controllers-dataflow-and-external-io-vision.md), [semantic object evolution §15](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md), [backend services vision](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md), [P5 universal interaction readiness](diagram-lab-ua1e1e-p5-universal-interaction-readiness.md).

---

## 1. Purpose

Validate Diagram-Lab architecture **functionally** under **real-time signal processing** load — not only passive document editing. The pilot deliberately stresses:

- Shared **selection, geometry, appearance, transaction, history, and connectivity** spine under live runtime.
- **Separation** of persistent design from ephemeral runtime state.
- **Multiple time domains** (audio clock vs editor frame vs visualization refresh).
- **Unknown architectural weaknesses** exposed only under sustained real-time use.

This is a **vertical validation pilot**, not a separate product or parallel editor.

---

## 2. Development stages (AP0–AP7)

| Stage | Name | Validates | Runtime | In scope (illustrative) |
| ---: | --- | --- | --- | --- |
| **AP0** | Architecture preflight | Identity, gesture, transaction, controller boundary, bench strategy | None | Readiness checklist against Baseline 1.0; reuse audit; perf measurement plan |
| **AP1** | Passive audio objects | Extensible types, inspector, ports-as-metadata, persist/copy/duplicate/appearance | **None** | Same as legacy A8 passive pilot — [extensible vision A8](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md#a8--architecture-validation-pilot-passive-audio-objects) |
| **AP2** | Executable audio graph | Graph activation, adapter boundary, file → gain → speaker | **Bounded** offline/file playback | Minimal runnable chain; explicit Start/Stop; no mic |
| **AP3** | Real-time DSP | AudioWorklet path, mic in, FIR/IIR blocks, buffer contract | **Real-time** | 48 kHz stereo reference; dropouts/latency measured |
| **AP4** | Virtual instrumentation | Scope & spectrum views bound to taps | Real-time + UI | Multiple instruments; editor interaction during run |
| **AP5** | Communication system lab | AM mod, AWGN channel, demod to audio out | Real-time | Aligns with teaching narratives (BPSK/AM didactics cross-ref) |
| **AP6** | Performance & architecture validation | Soak, leak, CPU, frame time, undo under run | Real-time | Formal acceptance metrics; regression hooks |
| **AP7** | Complete educational application | End-to-end lab document + publication path | Real-time | PLD/DLP embed optional later gate — no auto-scope |

**Authorization:** each stage requires its own preflight and acceptance; **no** skip-level implementation.

---

## 3. Architecture principles (binding for pilot design)

| # | Principle |
| ---: | --- |
| 1 | **One Diagram-Lab core** — document model, universal object ops, TM/history, connectivity integrity rules unchanged in role |
| 2 | **No parallel** selection, geometry, or history engines for audio |
| 3 | **Persistent design ≠ temporary runtime state** — graphs/parameters in document; audio buffers, device handles, worklet state in session scope |
| 4 | **No audio samples through Vue/Pinia reactivity** — control parameters may be reactive; PCM streams stay in audio/worklet domain |
| 5 | **Separate time domains** — audio (e.g. 48 kHz), visualization (decimated), editor (event-driven) |
| 6 | **Browser-native Web Audio API / AudioWorklet** preferred **first** candidate host (evaluation in AP3; not a permanent lock-in) |
| 7 | **Explicit runtime activation** — user or controller command; **no** auto-start on document open |
| 8 | **Live parameter changes ≠ structural graph edits** — gain tweak during run does not imply new undo steps unless product policy defines macro-steps |
| 9 | **Uniform object interaction** — specialized audio semantics (open panel, start stream) must not hijack universal selection/move/duplicate ([P5 D5](diagram-lab-ua1e1e-p5-universal-interaction-readiness.md)) |

---

## 4. Performance and stability investigations (AP3–AP6)

Reference scenario:** 48 kHz stereo** unless a stage explicitly narrows scope.

| Investigation | Intent |
| --- | --- |
| Audio dropouts / glitches | Buffer sizing, main-thread contention, worklet scheduling |
| End-to-end latency | Mic → processing → output (and visualization tap delay) |
| Multiple active virtual instruments | Scope + spectrum + level meters concurrently |
| Editor interaction during run | Selection, pan/zoom, property edits, marquee — no gesture corruption |
| Parameter changes during run | Smooth vs stepped; no document/model tear |
| Undo/redo vs runtime | Structural undo must not leave zombie nodes in audio graph; runtime stop policy on destructive undo |
| Start/stop cycles | Repeated activation without leak |
| Long-run soak | Memory trends (worklets, canvases, listeners) |
| UI frame times & CPU | Reference PC + typical student notebook profile |
| Concurrent non-audio edits | Wires, hierarchy navigation — isolation from audio thread |

Findings feed **Baseline 1.0+** hardening — not silent refactors during an AP stage.

---

## 5. Object and controller boundaries

- **Audio Input / Processing / Output** block types (AP1+) are **domain blocks** on the shared block spine — see [extensible object vision](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md).
- **Executable graph** wiring uses **application dataflow** semantics at the runtime boundary — **not** repurposing HDL netlist semantics for PCM ([application controllers vision](diagram-lab-application-controllers-dataflow-and-external-io-vision.md)).
- **Virtual instruments** (AP4) are **presentation + tap adapters** — reuse paint/effective-style paths where possible; waveform FFT data not stored in document JSON.

---

## 6. Hypotheses to test (not claims)

1. A second foreign domain type (e.g. passive TCP receiver) costs no more infrastructure than audio passive types (A8 benchmark).
2. Real-time AP3+ does **not** require forking `DiagramStage` gesture ownership — session controller arbitrates compatibility.
3. Ctrl+X / cut and clipboard boundaries ([P5 D7](diagram-lab-ua1e1e-p5-universal-interaction-readiness.md)) remain coherent when runtime holds captured buffers.
4. Bench/user-path infrastructure can observe audio dropouts without a second test engine diverging from product behavior ([P5 D9](diagram-lab-ua1e1e-p5-universal-interaction-readiness.md)).

---

## 7. Explicit non-goals

- No pilot code, packages, or AudioWorklet modules in this documentation pass.
- No roadmap reordering (UA1e.1f/1g, D5e, DLP, Object Groups, DLP1/DLP2 unchanged).
- No touch/XR/command-API product work under AP umbrella.
- No automatic promotion of audio blocks to canonical HDL primitives.
- No server-side streaming requirement for AP2–AP4 (AP5 may later compose with backend vision — separate gate).

---

## 8. Documentation map

| Document | Relationship |
| --- | --- |
| [Strategic vision §16–§17](diagram-lab-strategic-vision.md) | Baseline gate; long-term pilots table |
| [Extensible object A8](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) | AP1 passive scope |
| [Application controllers §7](diagram-lab-application-controllers-dataflow-and-external-io-vision.md) | Real-time I/O boundary |
| [Semantic object evolution §15](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md) | Generic block → audio specialization |
| [P5 readiness](diagram-lab-ua1e1e-p5-universal-interaction-readiness.md) | Interaction + bench consolidation before runtime complexity |

---

## STOP (vision)

No implementation. No new dependencies. Decision only after Core Architecture Baseline 1.0 acceptance and dedicated AP0 preflight authorization.