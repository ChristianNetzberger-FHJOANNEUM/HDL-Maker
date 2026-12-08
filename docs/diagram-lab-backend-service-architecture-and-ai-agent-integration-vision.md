# Diagram Lab — Backend Service Architecture, Distributed Execution, and AI Agent Integration Vision

**Status:** Architecture vision / documentation only (Dec 2026). **Not** implementation authorization. **Does not** mandate immediate FastAPI/Python backend changes, new network dependencies in the browser editor, or AI product features.

**Related:** [Application controllers, dataflow, external I/O](diagram-lab-application-controllers-dataflow-and-external-io-vision.md), [programmable drawing and command API](diagram-lab-programmable-drawing-and-command-api-vision.md), [extensible objects and multimedia](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md), [parametric graphics §5](diagram-lab-parametric-graphics-and-presentation-vision.md), [strategic vision §3.12 composite commands](diagram-lab-strategic-vision.md), [scientific authoring pilots](diagram-lab-scientific-authoring-and-laboratory-pilots.md), [spatial computing and XR hosts](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md).

---

## B1 — Motivation

Diagram Lab should evolve from **static diagrams** toward a **graphical control and visualization surface** for local and remote executable services — simulation, measurement, synthesis, media processing, and assisted authoring.

The existing FastAPI/Python backend in HDL-Maker is a **possible** integration point, not a requirement that all services run in-process or in Python.

---

## B2 — Three interaction concepts

### Service binding

An object **uses** a backend capability without modeling the wire protocol on the canvas.

*Example:* plot object subscribes to frequency-response data from a Python filter design routine.

### Explicit communication / execution object

Protocols or jobs are **part of the authored model** (teaching, lab instrumentation, integration diagrams).

*Examples:* UDP receiver, TCP client, HTTP request block, backend function call, AI inference step, AI agent node.

### Application controller

Project- or session-wide **orchestration** — may have **no** on-sheet graphic.

*Examples:* HDL synthesis controller, simulation controller, measurement controller, AI assistant controller, capture session controller.

Cross-ref: [Application controllers vision](diagram-lab-application-controllers-dataflow-and-external-io-vision.md) for presentation vs functional binding rules.

---

## B3 — Shared service abstraction (conceptual)

| Field | Purpose |
| --- | --- |
| Stable service identity | Registry key across projects |
| Input / output schema | Typed parameters and results |
| Units and constraints | Engineering semantics |
| Execution mode | See below |
| Permissions | Network, filesystem, device, GPU |
| Provider reference | Python module, container, remote worker |
| Version and availability | Reproducibility and degrade paths |
| Error contract | Structured failures → UI and logs |

**Execution modes (illustrative):** request–response · asynchronous job · streaming · event-driven · long-running session.

**Service binding record:** service reference, input bindings (from properties, controllers, object state), output bindings, trigger definition, execution policy (debounce, coalesce, cancel).

**This step:** conceptual only — no TypeScript/Python interface freeze.

---

## B4 — Communication architecture

| Layer | Responsibility |
| --- | --- |
| Transport | HTTP, WebSocket, SSE, MQTT, serial, Modbus TCP, OPC UA, file drop, local IPC, shared memory |
| Protocol adapter | Framing and handshake |
| Serialization | JSON, CBOR, binary schemas |
| Packet / stream decoding | Domain-specific |
| Service semantics | Plot refresh, job submit, device command |
| Scheduling | Queue, priority, fairness |
| Visualization | Bind results to objects and presentation state |

**Browser constraint:** arbitrary raw TCP/UDP from the tab is generally **not** available. A **Python communication gateway** (or similar) may bridge devices and browsers.

**Rule:** diagrams must not embed ad-hoc protocol stacks per object — shared gateway and typed adapters.

---

## B5 — Job manager (conceptual)

Shared model for long-running work:

| State | Meaning |
| --- | --- |
| Submitted · Queued · Running · Completed · Failed · Cancelled | Lifecycle |

| Capability | Notes |
| --- | --- |
| Job identity, progress, logs | Observable from any host |
| Structured results | References, not necessarily inlined in document |
| Cancellation, timeout, resource limits | Enforced server-side |
| Document revision binding | Which edit generation requested the job |
| Reconnect and result recovery | Client may detach |
| Concurrency control | Single-owner rules for devices |

**Separation:**

| Kind | Undo semantics |
| --- | --- |
| Document transaction | Reversible edit history |
| Runtime command | May be replayed or cancelled per policy |
| External side effect | **Not** automatically undone when user presses Undo |

The browser or XR client is **not** required to own a long-running job; **server-side or gateway owner** is preferred for capture, synthesis, and device control.

---

## B6 — Scientific computing services (illustrative providers)

NumPy, SciPy, SymPy, BDSim, Numba, CuPy, PyTorch, Pandas, OpenCV, specialised C/C++ libs — **optional** backends, not commitments.

CPU/GPU; local vs remote workers as future options.

*Examples:* filter design, FFT, Monte Carlo, ODEs, symbolic math, modulation/BER, image processing, ephemeris/visibility (see astro pilot in spatial vision).

---

## B7 — HDL toolchain integration (HDL-Maker pilot)

Concrete long-term pilot (Zybo Z7-10 as reference platform):

VHDL generation · GHDL analysis/simulation · Vivado batch synth/impl/bitstream · timing and utilisation reports · optional FPGA programming with **explicit human approval**.

Results bind to text, tables, plots, measurements, and [appearance/presentation state](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md) — e.g. highlight failing paths — **without** changing functional HDL meaning from presentation alone.

---

## B8 — Large scientific datasets

| In document | Outside document |
| --- | --- |
| Dataset reference, metadata, reproducible parameters, query descriptors | Bulk samples (e.g. 100M × complex float32 ≈ 800 MB payload) |

Plot objects request **ranges**, **decimation**, **aggregation**, and **multiresolution** views. Binary transfer and caching sit beside the canonical JSON model.

**Forbidden patterns:** entire live sample arrays in Vue reactivity, undo entries, or canonical diagram JSON.

**Frequency decoupling:** GUI, render, audio, simulation, and telemetry update at different rates — no full document recompute per frame.

---

## B9 — Local AI model integration (illustrative)

Providers: Ollama, llama.cpp, PyTorch, specialised engineering models, optional remote APIs.

Use cases: diagram explanation, HDL review, testbench drafts, computation assistance, synthesis report analysis, technical translation, teaching material, exercise generation, diagram proposals, voice UI.

**Principle:** models consume **exported, typed, validated views** of document context — not ad-hoc Vue component trees.

---

## B10 — AI agent integration

Agents act as **orchestrating services** that may plan tasks, call registered services, read document context, and produce **validated change proposals**.

**Mandatory flow (vision):**

```
AI Agent → Declarative command proposal → Validation → Permissions → Preview → Approval → Canonical transaction
```

Cross-ref: [Command API vision](diagram-lab-programmable-drawing-and-command-api-vision.md); strategic [§3.12 layering](diagram-lab-strategic-vision.md).

**Forbidden:** unchecked direct mutation of canonical model; second edit engine; second history; automatic execution of arbitrary generated code.

**Permission tiers (illustrative):** read-only · propose changes · execute approved commands.

Agents **may** appear as workflow objects on the sheet; **not required**.

---

## B11 — Security, trust, and reproducibility

| Topic | Direction |
| --- | --- |
| Runtime activation | Services and devices off until explicitly armed |
| Allowlisting | Known service identities and providers |
| Validation | Typed inputs; size and rate limits |
| Permissions | File, network, device, CPU/GPU/memory |
| Credentials | Separated from document; gateway access control |
| Audit | Document revision, seeds, tool versions, dataset provenance, model version |
| Human approval | Material external actions (program FPGA, move telescope, delete captures) |

Local models and foreign documents are **not** trusted by default. Opening a file must not alone open network connections, execute code, enable microphones, or move hardware.

---

## D — Shared architecture principles

See [strategic vision §13](diagram-lab-strategic-vision.md#13-shared-architecture-principles-extended-vision-stack).

---

## E — SSH remote access and remote execution (vision)

**Status:** Documentation only. **No implementation**, no new dependencies, no config changes in this task.

SSH is an **optional standardized access and execution transport** — not a second geometry engine, transaction manager, or command API.

| Area | Direction |
| --- | --- |
| **Remote access** | Diagram-Lab CLI over SSH; remote Python scripts; SSH port forwarding to locally bound backend services; future validated Command API over SSH tunnel |
| **Remote execution service** | HDL toolchains (GHDL, Vivado batch), embedded Linux labs (e.g. Zybo Z7), measurement hosts, distributed compute — integrated into the **shared job/service layer**, not one adapter per protocol |
| **Execution object (conceptual)** | Host, port, user, credential reference (never private keys in `.diagram.json`), command/service definition, timeout, cancellation, stdout/stderr/exit/progress/result resource |
| **SSHFS** | Optional read/write of remote project trees and assets — **not** a substitute for session ownership, transactions, or controlled save; concurrent writers require explicit policy |
| **Distributed labs** | Outbound SSH generally viable through NAT; **inbound** TCP/UDP/multicast may need bridged/mirrored networking (WSL2, VirtualBox, physical LAN) — document per deployment, no topology mandate |

Cross-ref: [application controllers & external I/O](diagram-lab-application-controllers-dataflow-and-external-io-vision.md) §9 gateway; [command API](diagram-lab-programmable-drawing-and-command-api-vision.md) trust tiers.

**Safety:** explicit arm, host-key verification, allowlisted commands, timeouts, human approval for material external actions. Opening a diagram alone must not run remote jobs.

---

## Explicit non-goals

No backend redesign in this documentation task; no new Python dependencies declared; no AI agent product; no automatic toolchain install.