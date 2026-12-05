# Diagram Lab — Graphic paths and animation (architecture vision)

**Status:** Vision / planning only (Dec 2026). **Documentation only** — **no** production implementation, **no** data model changes, **no** animation engine, **no** timeline UI, **no** transform preflight.

**Companion to:** [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md) (affine transforms, masks, effects); [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md) (universal ops, property descriptors, presentation vs document).

**Goal:** Efficient scientific and interactive educational content — **not** a general-purpose professional animation or graphics suite.

**Current codebase:** Graphic paths support static geometry editing and object operations (**UA1b.3** accepted). **Does not** support motion paths, keyframes, property animation, or a presentation evaluator. **Next planned slice:** **UA1b.4** (freehand object editing) — see [diagram-lab-ua1b.3-acceptance.md](diagram-lab-ua1b.3-acceptance.md) §12.

**Related:** [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md), [diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md), [diagram-lab-ua1a-fix2-freehand-deferred.md](diagram-lab-ua1a-fix2-freehand-deferred.md), [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md), [scientific-content-authoring-architecture.md](scientific-content-authoring-architecture.md), [diagram-lab-scientific-content-authoring-vision.md](diagram-lab-scientific-content-authoring-vision.md), [diagram-lab-viewer-obsidian-ginko-integration-roadmap.md](diagram-lab-viewer-obsidian-ginko-integration-roadmap.md).

---

## 0. Layered building blocks (long-term composition)

Reusable mathematical primitives — **not** one subsystem per feature:

```text
Graphic paths (local geometry, stable ids)
        ↓
Transformations (affine)     Masks (clip)     Effects (shadow, …)
        ↓
Motion paths (position u)    Property channels (colour, opacity, …)
        ↓
Keyframe timeline          Data-driven drivers (sim, Python, HDL, lab)
        ↓
Transient presentation state  →  Editor preview | Viewer | Static export
```

A single path may start as a **visible contour**, later serve as **clip geometry**, **shadow source**, or **motion path** — visibility and usage are independent of the underlying geometry.

---

## 1. Graphic paths as reusable geometry

A **graphic path** (future entity; name TBD — cf. UA0 `GraphicPath`) is geometry in **local coordinates**, conceptually reusable for:

| Role | Visible stroke required? |
| --- | --- |
| Decorative line or closed contour | Usually yes |
| Motion path for animated objects | **No** |
| Clipping / cutout mask | No (clip semantics) |
| Projected shadow source geometry | No |
| Basis for affine transforms | N/A |
| Progressive draw / reveal (scientific viz) | Optional |

**Separation axes (same as transform vision):**

- Geometry / content  
- Transform  
- Appearance (stroke, fill, opacity)  
- Usage semantics (display, clip, motion, shadow template)

A motion-path reference must be able to point at path geometry **without** forcing a visible stroke on that path.

**Initial UA1b scope (when authorized):** simple polylines (open/closed) are enough for first motion-path didactics; Bézier and curved segments may follow later without invalidating polyline-based ids.

---

## 2. Motion paths and keyframes

### 2.1 Spatial vs temporal

- **Path** defines position \(\mathbf{p}(u)\), \(u \in [0,1]\) (parameter domain may map to arc length later).
- **Animation** defines \(u = f(t)\) over time \(t\).
- **World position** at time \(t\): \(\mathbf{p}(f(t))\).

Geometry and timing are **orthogonal**: the same path can drive multiple objects with different \(f(t)\).

### 2.2 Future capabilities (not implemented)

| Capability | Notes |
| --- | --- |
| Stable path references | By id; no duplication of vertex arrays per follower |
| Keyframes on time + path position | Authoring timeline (later) |
| Forward / reverse / ping-pong | Direction flags on \(f\) |
| Pauses and holds | Plateau in \(f(t)\) |
| Linear and nonlinear easing | Ease in/out; step for discrete explanations |
| Arc-length parametrization | Constant speed along polyline / curve |
| Orientation along tangent | Optional \(\theta(u)\) or `auto-rotate` style |
| Open and closed paths | Closed: repeat / loop policies |
| Multiple followers on one path | Independent \(f_i(t)\) per object |

Simple **polylines** suffice for v1 motion-path teaching scenarios; curvature is an extension, not a prerequisite.

---

## 3. General property animation

Animation architecture should **not** be position-only. Potential channels (future):

| Channel | Interpolation |
| --- | --- |
| Translation, rotation, scale, shear | Continuous (affine) |
| Fill / stroke colour | Continuous or discrete |
| Stroke width, dash offset | Continuous |
| Opacity, visibility | Continuous / boolean steps |
| Clip / progressive path reveal | Continuous \(u\) or vertex window |
| Shadow / reflection parameters | Continuous |
| Layer / z-order | **Discrete** steps where needed |
| Text / displayed scientific values | Discrete or formatted numeric |

**Rule:** Distinguish **continuous** interpolation from **discrete** state jumps (FSM steps, digital timing edges, packet arrival events).

---

## 4. Animation architecture (runtime vs canonical model)

Conceptual layers:

| Layer | Responsibility |
| --- | --- |
| **Canonical diagram model** | Persistent diagram + (future) animation *definitions* |
| **Geometry / path evaluation** | \(\mathbf{p}(u)\), tangent, length, hit-test in local space |
| **Timeline / keyframes** | Authored \(f(t)\), easings, triggers |
| **Animation evaluator** | Sample channels at time \(t\) |
| **Transient presentation state** | Effective transforms, colours, visibility for one frame |
| **Surfaces** | Editor preview, interactive viewer, static SVG export |

**Invariants (align with [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md)):**

- Playback **must not** mutate the canonical diagram or append per-frame undo history.
- Editing animation **definitions** should eventually use the **transaction / Undo** pipeline like other authored data.
- **Static SVG export** must support a **defined presentation snapshot** (e.g. \(t = t_0\) or “step 3”) without an animation runtime in the file.
- **Zero cost** when no animation module is active in a host (e.g. HDL-only editor build).

---

## 5. Keyframe-driven vs data-driven animation

Two complementary modes, **one** presentation interface — **no** separate render engines.

### A. Timeline-driven (authoring)

- Manually placed keyframes.
- Step-by-step explanations, reusable motion templates.
- Pedagogical emphasis (BPSK flow, highlighting, camera-on-rails along a path).

### B. Data-driven (simulation / measurement)

**Documentation only (UA1b.1):** future **external parameter binding** (simulation samples, lab data, Python/JS drivers) would feed the same transient presentation channels — visibility, opacity, scalar properties, path position \(u(t)\) — without mutating canonical geometry. No binding fields, runtime hosts, or subscription infrastructure in UA1b.

- Python or JavaScript computation results.
- HDL simulation samples.
- Laboratory measurements, external events.
- Maps time series → channel values → same transient presentation state.

Both produce **`effectivePresentation(t, data)`** consumed by editor, viewer, and export snapshot — see strategic vision §3 / ADR animation runtime.

---

## 6. Scientific and educational scenarios (illustrative)

Examples only — not committed product backlog:

| Scenario | Path / animation role |
| --- | --- |
| Animated BPSK signal flow | Motion along graph edges; highlight active block |
| Acoustic wave / TDOA | Wavefront along path; time-synced opacity |
| Network packet transmission | Discrete steps + motion along link polyline |
| State machine visualization | Discrete state channel + transition pulses |
| Digital timing diagrams | Discrete time axis; signal value channels |
| Mechanical movement | Motion path + optional tangent orientation |
| Mathematical transforms | Property animation on matrix / geometry preview |
| Progressive diagram explanation | Reveal clip; staged keyframes |

Scope boundary: **clarity for teaching**, not feature parity with After Effects or Blender.

---

## 7. Guidance for UA1b and UA1c (compatibility only)

**Non-binding** principles for upcoming path/style slices — **do not** add animation fields to production schema now:

| Principle | Rationale |
| --- | --- |
| Stable object and path **ids** | References from motion, clip, shadow |
| **Local** geometry coordinates | Affine transforms apply as instance wrapper |
| **Ordered** path segments | Evaluation, partial reveal, length accumulation |
| Geometry **separate** from style | Invisible motion paths; shared clip geometry |
| Graphic paths **≠** electrical `Segment` / `netId` | ADR semantics layer preserved |
| Future **length / point / tangent** evaluation API | Motion speed, orientation |
| Compatible with future **affine** instance transforms | Compose \(T \cdot \mathbf{p}(u)\) |
| **Visibility** independent of geometric usability | Clip/motion paths hidden in editor |

UA1b should prefer data shapes that can later attach **usage** metadata (display, clip, motion) without rewriting vertices. UA1c should unify **appearance** on paths and blocks without baking animation into stroke definitions.

---

## 8. Scope restrictions (explicit)

| Out of scope for this document | Status |
| --- | --- |
| Source code changes | **Not authorized** |
| Schema / persistence for paths, timelines, keyframes | **Deferred** |
| Animation engine or timeline UI | **Deferred** |
| Transform preflight (T1) | **Not authorized** (per user roadmap) |
| Claims of current implementation | **None** |

**Implementation priority:** Follow the active UA roadmap (UA1b.4 → UA1c → …) in acceptance docs — not this vision file.

---

## 9. Cross-reference summary

| Document | Link |
| --- | --- |
| Parametric properties, descriptors, six layers | [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md) |
| Transforms, masks, effects | [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md) |
| Strategic animation posture | [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md), [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md) |
| UA slices UA1a–e | [diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md) |
| Freehand / ink deferred | [diagram-lab-ua1a-fix2-freehand-deferred.md](diagram-lab-ua1a-fix2-freehand-deferred.md) |
| Extreme content efficiency | [scientific-content-authoring-architecture.md](scientific-content-authoring-architecture.md), [diagram-lab-scientific-content-authoring-vision.md](diagram-lab-scientific-content-authoring-vision.md) |
| Viewer / publication hosts | [diagram-lab-viewer-obsidian-ginko-integration-roadmap.md](diagram-lab-viewer-obsidian-ginko-integration-roadmap.md) |

---

## 10. Summary

**One geometry, many roles** — paths underpin drawing, masking, shadows, and motion. **Separate space and time** — \(\mathbf{p}(u)\) vs \(f(t)\). **One presentation state** — keyframes and data feeds converge for editor, viewer, and static export. Implement later in thin slices; **do not** entangle today's UA1a-Fix2 or UA1b path geometry with speculative timeline persistence.