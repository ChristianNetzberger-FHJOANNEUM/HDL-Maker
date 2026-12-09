# Diagram Lab — Semantic Object Evolution and Progressive Design Refinement

**Status:** Architecture vision (Dec 2026). **Not** implementation authorization.  
**Does not** change the canonical document model, `ObjectRef`, HDL net semantics, the UA roadmap, or require runtime/audio/TCP pilots now.

**Working titles (project-specific, not industry standards):**

- **Semantic Object Evolution and Progressive Design Refinement**
- Overarching methodology: **Evolutionary Design**
- Example editor operation (future): **Semantic Promotion**

**Related:** [Extensible object architecture](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md), [Strategic vision](diagram-lab-strategic-vision.md), [Parametric graphics](diagram-lab-parametric-graphics-and-presentation-vision.md), [Programmable drawing / command API](diagram-lab-programmable-drawing-and-command-api-vision.md), [Educational authoring](diagram-lab-programmable-educational-authoring-vision.md), [Presentation animation / recording](diagram-lab-semantic-presentation-recording-vision.md), [UA1e.1 universal selection](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md), [UA1e.1d object operations](diagram-lab-ua1e.1d-architecture-preflight.md) (delivered), [UA1e.1e geometry preflight](diagram-lab-ua1e.1e-architecture-preflight.md) §19 supplement (affine / capability — preflight only).

---

## 1. Strategic motivation

Diagram Lab should support **evolutionary design**: start from a familiar graphic sketch, add functional semantics only when the author is ready, and refine objects across courses and project phases without relearning a new tool per discipline.

A rectangle with a label may begin as **pure presentation**. Later it may become a typed block, gain ports and parameters, bind to Python or HDL implementations, or participate in communication bindings—each step **explicit**, **validated**, and **reversible** where feasible.

**Current product (today):** blocks, graphic paths, and strokes with universal selection and object operations; HDL-oriented connectivity; appearance channels; hierarchy. **Not** semantic promotion or kind transformation.

---

## 2. Architecture principles

1. **Sketch first, semantics later** — graphics need not imply execution.
2. **Progressive semantic enrichment** — add capabilities in deliberate steps.
3. **Identity-preserving transformation** — stable logical identity where possible; typed references may still require remap.
4. **Composition over class proliferation** — attach semantics and components instead of exploding combined subclasses.
5. **Explicit functional activation** — no silent inference of ports, nets, or runtimes from geometry alone.
6. **Validated and reversible transformation** — preview, confirm, atomic commit, single undo step.
7. **Uniform object interaction — specialized object semantics** (same spine as extensible object vision).
8. **One canonical document** — one authoritative project/diagram; representations and applications are projections.

### 2.1 Capability preservation (geometric vs semantic)

**Semantic promotion** should **add** functional semantics without **automatically removing** graphic capabilities the instance already had (move, edit contour, appearance, parametric visibility, etc.). Any reduction of geometric freedom requires an **explicit semantic or geometric invariant**, not an implicit side effect of assigning a type.

| Layer | Role |
| --- | --- |
| **Geometric capability** | What uniform object interaction allows (translation today; future rotation/scale where designed) |
| **Semantic constraint** | What the domain type requires (ports, types, nets, parameters) |
| **Editing permission** | What the user may do on this instance (lock, template protection, policy) |

Functional specialization must **not** spawn a new editor object class for every combination of graphic and functional traits — use **composition** and **semantic component enrichment** (§3.3). Graphic representation and functional type definition remain **separably evolvable** where possible ([§5](#5-independent-dimensions), [§10](#10-presentation-vs-functional-definition)).

**Current product:** no promotion pipeline; blocks, paths, and strokes already share selection and object operations (UA1e.1d). Mixed **geometry** is preflight only ([UA1e.1e §19](diagram-lab-ua1e.1e-architecture-preflight.md)). Affine transforms and presentation binding rules are **vision**, not shipped behavior.

---

## 3. Three transformation mechanisms (distinct)

### 3.1 Object kind transformation

Change geometric/structural class (e.g. graphic path → block; stroke → graphic path; graphic connector → functional connection). May change capabilities, storage shape, and typed references.

### 3.2 Semantic type specialization

Keep the same editor object class (e.g. block) but bind a **domain type definition** (generic block → FIR filter, audio input, TCP receiver, HDL component). Geometry and compatible appearance should survive when possible; schema, ports, constraints, and optional behavior bindings extend the instance.

### 3.3 Semantic component enrichment

Keep class and type; add **optional composable components** (animation, parameter bindings, multilingual text, presentation states, measurement binding, service binding, optional runtime behavior). Not every combination is valid; compatibility rules apply.

**No decision** in this document on registries, class hierarchies, or component schemas.

---

## 4. Evolutionary design maturity (exemplary)

An FIR filter might move through stages such as: labeled rectangle → functional black box → typed ports → parametric model → Python/DSP reference → HDL implementation → optional hardware binding. **Stages are illustrative**, not a mandatory linear pipeline. Multiple implementations or partial maturity are allowed. Whether several implementations may coexist is **TBD**.

---

## 5. Independent dimensions

| Dimension | Role |
| --- | --- |
| **Design maturity** | How complete the functional intent is |
| **Abstraction level** | Visible detail vs black-box |
| **Presentation step** | Didactic presentation state |
| **Time** | Dynamic / temporal behavior |
| **Parameter space** | Configurable values |
| **Language** | Localized presentation |

A fully executable model may render as a simple box; a detailed drawing need not be executable. **Presentation and functional definition change independently.**

---

## 6. Identity-preserving transformation (conceptual)

Candidates to preserve: logical identity, placement, compatible geometry, appearance, labels, resources, groups, hierarchy, presentation refs, parameter bindings, compatible interfaces.

**Today:** `ObjectRef` is `{ kind, id }`. Kind change with stable `id` still forces **reference updates** across the document. The current model does **not** implement transformations.

**Open decisions:** logical vs technical identity; ID remap policy; port mapping; incompatible attributes; grouped/template objects; provenance; reversibility.

---

## 7. Atomic transformation pipeline (future)

`Source → Target type definition → Transformation plan → Validation → Preview → Explicit approval → Atomic transaction → Evolved object`

Plan operations: **Preserve · Add · Convert · Remap · Remove · Reject**. Data loss visible before commit. Failed transform rolls back fully. Success = one undo/redo step. Reuse **existing** command/transaction/history infrastructure—no second engine.

**Capability preservation in plans:** **Preserve** must include compatible **geometric capabilities** and appearance unless a **Reject** or explicit **Remove** is shown in preview with user confirmation (§2.1). Functional ports and nets follow **Remap/Convert** rules; decorative geometry follows **Preserve** where structurally compatible.

---

## 8. Demotion and lateral moves

Promotion is not the only path: functional block → generic graphic; FIR → IIR; local dataflow → distributed binding. Incompatible ports/parameters/behaviors require **explicit** mapping and confirmation—not silent stripping.

---

## 9. Connection evolution

Keep separate: graphic path, graphic connector, HDL wire, dataflow connection, event connection, parameter binding, communication binding. Lines do not auto-acquire TCP or HDL semantics; transformation needs endpoints, types, and validation. **No change** to current HDL net semantics in this vision.

---

## 10. Presentation vs functional definition

Authors may draw a symbol, derive a block, assign a type, add parameters/ports, attach implementation, publish to a library—**instance** edits must not accidentally mutate **shared type definitions**. Library/type architecture remains **TBD**.

---

## 11. Conceptual UI (future)

Operations such as: specialize object; change semantic type; convert object kind; add/remove semantic component; assign implementation. Inspector shows domain fields after typing; preview before destructive steps. **No UI in this document.**

---

## 12. Tool analogies (partial)

UML/EA stereotypes and reclassification; Unity-style components on GameObjects; Simulink block replacement and subsystems; LabVIEW subVIs; Visio shape data/replacement; Fusion-style parametric evolution. Analogies are **incomplete**; no claim of universal identity-preserving reclassification in any one tool.

Established terms: object reclassification, dynamic classification, semantic enrichment, specialization, progressive refinement, model transformation, evolutionary design.

---

## 13. Education first — engineering capable

One evolving diagram can span courses (concept → math → SDR → Python → logic → embedded → networks → integration). Progressive complexity without a new editor per lab. Complements [educational authoring](diagram-lab-programmable-educational-authoring-vision.md) and strategic axes; does not replace specialized tools.

---

## 14. Relationship to current architecture

| Existing pillar | Relevance to future evolution |
| --- | --- |
| Universal selection & UA1e.1d object ops | Same interaction spine for evolved objects |
| Extensible object architecture | Type definitions + instances + adapters |
| Programmable drawing / commands | Transformation plans as commands |
| Parametric graphics & presentation states | Presentation independent of function |
| Property bindings & controllers | Semantic components and parameters |
| Protected educational templates | Constrained transforms in teaching fixtures |
| Signal/event & dataflow visions (future gates) | Optional runtime layers, not auto-enabled |

**UA1e.1d delivers** heterogeneous copy/paste/duplicate/delete/lock—not semantic promotion.

---

## 15. Audio pilot thought experiment (post UA1e.1g gate)

Existing **Architecture Decision Gate** after UA1e.1g unchanged. Additional question: can a **generic block** specialize to **audio input** without reimplementing general editor ops?

- **Path A:** New audio block from library/type definition.  
- **Path B:** Specialize existing generic block.

Evaluate: identity/appearance, typed attrs/ports, inspector reuse, selection/ops, copy/paste, lock, undo, core churn, avoidance of new selection domains, **no silent runtime start**. Full staged validation path: [Real-Time Audio Processing Laboratory pilot (AP0–AP7)](diagram-lab-real-time-audio-processing-laboratory-vertical-pilot-vision.md) — this thought experiment informs **AP1**. Pilot **not** auto-authorized.

---

## 16. North Star extension

Preserve: **One Canonical Document · Multiple Representations · Multiple Applications · Multiple Interaction Environments.**

Add long-term: **Multiple Stages of Design Maturity** — evolution of the design itself, orthogonal to current representation.

**Roadmap unchanged** by this document.

---

## STOP (vision)

No schema, API, registry, component engine, ObjectRef change, document format change, or pilot implementation authorized here.