# Diagram Lab — Parametric graphics and extensible presentation (architecture vision)

**Status:** Vision / planning only (Dec 2026). **Documentation only** — not a binding specification, not an implementation authorization, and **not** a change to current milestone acceptance or roadmap.

**Purpose:** Capture long-term direction for **universal editing operations**, **parametric object properties**, and **specialized presentation extensions** (animation, simulation bindings, generated artwork) so today’s choices do not foreclose tomorrow’s features — without building those features now.

**Related (extend, do not duplicate):**

| Topic | Document |
| --- | --- |
| Affine transforms, masks, effects | [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md) |
| Motion paths, keyframes, data-driven presentation | [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md) |
| Animation runtime invariants | [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md) |
| Strategic layers and pedagogy | [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) |
| Scientific authoring efficiency | [diagram-lab-scientific-content-authoring-vision.md](diagram-lab-scientific-content-authoring-vision.md) |
| Implemented graphic-path editing (UA1b) | [diagram-lab-ua1b-graphic-path-architecture.md](diagram-lab-ua1b-graphic-path-architecture.md) |
| UA1b.3 acceptance (done) | [diagram-lab-ua1b.3-acceptance.md](diagram-lab-ua1b.3-acceptance.md) |
| Programmable drawing / command facade | [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md) |
| Application controllers, DSP dataflow, external I/O | [diagram-lab-application-controllers-dataflow-and-external-io-vision.md](diagram-lab-application-controllers-dataflow-and-external-io-vision.md) (extends §5.3) |
| Parametric visibility, detail levels, representation switching | [diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md) |
| Appearance attribute sets, Format Painter, slots (vision) | [diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md) |
| Pre-production architecture freedom | [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) (Architecture First) |
| Object / asset / runtime separation | [diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) §A5 |
| CAD / derived assets (extended) | [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md) §9 |

---

## 0. Three extension domains (keep separate)

Future complexity stays manageable only if we do **not** mix these concerns in one subsystem:

| Domain | What it is | Examples today / near term |
| --- | --- | --- |
| **Universal editing operations** | Capability-based gestures and commands shared across object kinds | Select, move, resize, nudge, copy/paste, duplicate, delete, lock, group (partial), transactions, undo |
| **Parametric object properties** | Named, typed values on instances (geometry, transform, appearance) with validation and future interpolation | Block `style`, path `GraphicPathStyle`, dimensions, positions; UA1c path stroke/fill |
| **Specialized extensions** | Optional modules that **produce or drive** parameter values — not duplicate renderers | CAD projection, Python plots, DSP sim feeds, keyframe timelines, constraint solvers |

**Animation** belongs in the third bucket operationally, but **conceptually** it is time-dependent assignment to **second-bucket** properties — not a separate graphics technology.

**Implementation roadmap (unchanged):** UA1b.4 → UA1c → UA1d → UA1e → D5e / DLP1. This document does **not** add milestones or acceptance criteria.

---

## 1. Universal object operations (long-term goal)

### 1.1 Operation categories (target architecture)

| Category | Operations | Maturity (editor today) |
| --- | --- | --- |
| Object management | Select, copy, paste, duplicate, delete | Advanced for blocks and graphic paths; strokes partial (UA1b.4) |
| Geometry editing | Move, resize, nudge | Advanced for paths/blocks; freehand object ops planned |
| Organisation | Group, ungroup, lock | Blocks: groups yes; paths: no persistent groups (UA1e); lock yes on blocks/paths |
| Transformation | Rotation, mirror, shear, non-uniform scale as **transform** | Future (transform vision) |
| Appearance | Colour, fill, stroke width, dash, opacity | Partial (`BlockStyle`, minimal path style; UA1c) |
| Advanced fill | Gradients, patterns, textures | Future |
| Visibility / stack | Visible, opacity, z-order / render layer | Partial (`renderLayer`, lock, selection) |
| Geometry parameters | Width, height, radius, segment length/angle | Partial (resize boxes; parametric model future) |
| Relations | Align, distribute, constraints | Future (constraint module **outside** core editor) |
| Effects | Shadow, clip, mask | Vision only |
| Generators | CAD, plots, parametric templates | Future specialized modules |
| Animation | Keyframes, functions, motion along path | Vision + ADR; no engine in editor yet |

The architectural bet: **one editing engine** with **per-type capabilities**, not independent editors per shape class. GraphicPath UA1b.3 deliberately mirrored block gestures (`blockDragMode`, duplicate drag, transaction preview) as a pattern for UA1b.4 strokes and later mixed selection (UA1e).

### 1.2 Shared infrastructure (invest once)

| Concern | Why shared |
| --- | --- |
| Gesture routing (pointer down → pending → threshold → commit) | Avoid repeating Shift+drag class bugs per type |
| Hit-testing in consistent world space | Transform-aware later via inverse matrix |
| Selection domains → eventual mixed selection (UA1e) | Temporary path-only / block-only split is transitional |
| `TransactionManager` / preview / commit | All **persistent** edits; never per animation frame |
| Clipboard / `Fragment` evolution | Extend payloads (paths done; strokes in UA1b.4) without parallel clipboards |
| Persistence + SVG export | One presentation evaluator feeds editor and D5e |

**Non-goal:** Reimplement Fusion, PowerPoint, Inkscape, MATLAB, or a general timeline compositor. Host **results** and **selected behaviors** of specialized tools.

---

## 2. Parametric appearance (future common model)

### 2.1 Semantic properties vs renderer attributes

Today, appearance leaks into SVG/CSS in places (`BlockStyle`, graphic path stroke fields). **UA1c** should treat stroke colour, width, opacity, and fill as **document semantics**, not ad hoc attributes scattered only in Vue templates.

A **possible** future shape (illustrative TypeScript — **not** repository schema):

```ts
interface Appearance {
  fill: FillStyle
  stroke: StrokeStyle
  opacity: number
  visible: boolean
}

interface StrokeStyle {
  color: Color
  width: number
  opacity: number
  dashArray: number[]
  dashOffset: number
  lineCap: LineCap
  lineJoin: LineJoin
}

type FillStyle =
  | { kind: 'none' }
  | { kind: 'solid'; color: Color }
  | { kind: 'linearGradient'; stops: GradientStop[]; angleDeg: number }
  | { kind: 'radialGradient'; stops: GradientStop[]; center: Point; radius: number }
  | { kind: 'pattern'; href: string; transform?: Affine2D }
  | { kind: 'image'; assetId: string; fit: ImageFillFit }
```

**Rendering** maps `Appearance` → SVG/CSS/Canvas; **animation** later maps time → `Appearance` fields; **inspector** binds to the same fields.

### 2.2 One gradient definition, many object kinds

A linear gradient should be authored **once** and referenced by rectangles, polygons, text boxes, and symbol instances — not three separate gradient implementations. Shared **fill style** objects (or shared asset references) align with existing `ImageAsset` dedup philosophy.

### 2.3 Static vs animated appearance

| Mode | Document stores | Runtime stores |
| --- | --- | --- |
| Static authoring | Base appearance on instance or style ref | — |
| Animated playback | Keyframes / bindings on **property paths** | Transient effective appearance |
| Export snapshot | Chooses \(t\) or “step index” | Baked into SVG for that snapshot only |

---

## 3. Geometry, transform, and appearance (three axes)

Align with [diagram-lab-graphic-transform-and-effects-vision.md](diagram-lab-graphic-transform-and-effects-vision.md) §3–4.

| Axis | Question | Persistent? | Animated without undo spam? |
| --- | --- | --- | --- |
| **Geometry** | What is the local shape? | Yes (vertices, parameters) | Only via presentation unless user commits |
| **Transform** | Where / how is the instance placed in the sheet? | Yes (position; future matrix) | Presentation override |
| **Appearance** | How is it drawn? | Yes (style) | Presentation override |
| **Effects** | Shadow, clip, mask | Optional future fields | Mostly presentation |

### 3.1 Intrinsic geometry change vs affine transform

Example: “pulsing rectangle width.”

| Approach | What changes | Stroke / corner radius |
| --- | --- | --- |
| **Geometry parameter** `width` | Local point coordinates recomputed | Unchanged in world units (scientific dimensioning) |
| **Affine transform** `scaleX` | Same local geometry | Scales with shape (icon stretch) |

Both are valid product modes; they are **not** mathematically identical. UI and animation must know which parameter is addressed.

### 3.2 Explicit geometry vs parametric geometry

| Explicit | Parametric |
| --- | --- |
| Ordered list of points (GraphicPath, Stroke samples) | Generated from parameters (width, height, radii, segment lengths/angles) |
| Free vertex editing | Parameter sliders / formulas |
| Direct SVG path | Evaluate → points → then existing pipeline |

Do **not** auto-convert arbitrary polylines to unique parametric models (information loss). A parametric rectangle can **always** be **materialized** to explicit points for export; the reverse is not unique.

Closed polygons: independent segment lengths may be **over-constrained**; constraint solving belongs in a **specialized module**, not the universal move/resize engine.

Example parametric open chain (illustrative):

\[
\mathbf{p}_{i+1} = \mathbf{p}_i + l_i \begin{pmatrix} \cos\alpha_i \\ \sin\alpha_i \end{pmatrix}
\]

Rectangle template:

\[
G(w,h) = \{(0,0), (w,0), (w,h), (0,h)\}
\]

Mechanical linkages, phasor diagrams, ray paths, and moving vectors are motivating **education** cases — implemented later as generators or bindings, not as mandatory path internals.

---

## 4. Property addressing (future descriptor model)

### 4.1 Why descriptors matter

The same property might be edited by:

| Source | Example |
| --- | --- |
| Inspector slider | User sets width |
| Keyframe track | Width 100 → 200 → 100 over 2 s |
| Function driver | \(w(t) = w_0 + A\sin(2\pi f t)\) |
| Python / notebook | Width from computation |
| HDL simulation | Fill colour = logic level |
| External sensor | Height ∝ measurement |

One **logical property** (`geometry.width` on instance `blk_…`) — multiple **drivers**; presentation evaluator chooses effective value at time \(t\).

### 4.2 Illustrative descriptor (not production API)

```ts
interface PropertyDescriptor {
  id: string           // stable within object kind, e.g. 'geometry.width'
  label: string
  valueType: PropertyValueType
  editable: boolean
  animatable: boolean
  interpolation: 'linear' | 'angle' | 'color' | 'discrete' | 'none'
  constraints?: PropertyConstraints
}
```

**Inspector**, **keyframe editor**, and **external APIs** consume descriptors from a **registry** per object kind — avoid N duplicate forms per parameter.

### 4.3 Stable identity for sub-elements (future, careful)

Keyframes on “length of third segment” break if insert-segment shifts indices. Long-term may need **stable ids** for segments, vertices, gradient stops — **without** mandating uuid-per-vertex in UA1c. Principle: know the requirement; introduce ids when animation authoring ships, not preemptively everywhere.

### 4.4 Example animatable parameters

| Property path | Type | Interpolation |
| --- | --- | --- |
| `transform.x`, `transform.y` | number | continuous |
| `geometry.width`, `geometry.height` | number | continuous |
| `transform.rotation` | angle | continuous |
| `appearance.opacity` | number | continuous |
| `appearance.fill.color` | color | color blend |
| `appearance.stroke.width` | number | continuous |
| `appearance.stroke.dashOffset` | number | continuous (flow along line) |
| `appearance.visible` | boolean | discrete |
| `layer.order` | integer | discrete |
| `motion.pathPosition` | \(u \in [0,1]\) | continuous along evaluated path |

See also channel table in [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md) §3.

---

## 5. Animation and external parameter control

### 5.1 Presentation pipeline (canonical document untouched during playback)

```text
┌─────────────────────────────────────────────────────────────┐
│ 1. Canonical document + assets + authored bindings/keyframes │  persistent, undo on edit
└────────────────────────────┬────────────────────────────────┘
                             │
         ┌───────────────────┼───────────────────┐
         ▼                   ▼                   ▼
  Animation evaluator   Simulation evaluator   Interactive UI
  (timeline)            (HDL, lab, Python)      (sliders, scrub)
         │                   │                   │
         └───────────────────┼───────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────┐
│ 2. Transient presentation state (per frame / per sample)  │  NO undo per frame
└────────────────────────────┬────────────────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────┐
│ 3. Presentation evaluator → hit-test geometry, SVG, viewer │
└─────────────────────────────────────────────────────────────┘
```

**Invariants** ([adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md)):

- 60 FPS × 100 objects must **not** mean 6 000 transactions/sec or history growth.
- Stopping playback restores document-backed presentation (unless host keeps scrub state).
- Optional future **`Apply current presentation to document`** — explicit, single undoable command (bakes effective geometry/style into canonical model).

### 5.2 Keyframes vs functions (same parameters)

Keyframes on `geometry.width`:

| Time | Width |
| --- | ---: |
| 0 s | 100 |
| 1 s | 200 |
| 2 s | 100 |

Linear segment: \(w(t) = w_0 + (w_1 - w_0)\dfrac{t - t_0}{t_1 - t_0}\).

Harmonic alternative: \(w(t) = w_{\mathrm{mid}} + A\sin(2\pi f t)\).

Independent channels (fill hue, stroke width) share **clock** \(t\) but separate property paths — no new animation type per effect.

### 5.3 Optional signal and event runtime (dashboard / HMI — vision only)

A further specialization of the same presentation stack — **not** part of the static editor core, **not** authorized for implementation alongside UA1b.4:

| Layer | Role |
| --- | --- |
| **Canonical document** | Persistent geometry, appearance, symbols; optional authored **binding graphs** (not live wire values) |
| **Dynamic presentation state** | Effective colours, positions, visibility (as in §5.1) |
| **Optional signal & event runtime** | Qt-like **signals/slots** on graphical objects: `valueChanged`, `clicked`, property **slots** (`color`, `visible`, …) |
| **Communication adapters** | MQTT, WebSocket, REST, queues, Python/FastAPI gateway for TCP/UDP — **outside** the diagram kernel |

**Principles:** Opening a diagram does **not** open network connections or execute untrusted control logic. Electrical **HDL nets** are **not** auto-mapped to runtime signal buses — hosts define semantics. Design view (blocks, logical links, bindings) vs presentation view (instruments only) may share one project model in specialized hosts.

Property values may be driven by keyframes, functions, simulation, user input, other objects, or network samples — one evaluator interface: \(p(t) = f(t, \mathbf{x}, \mathbf{u}, \mathbf{s})\) (see §4–5). Dashboard/HMI authoring is **draw + parametrize + wire**, not a parallel widget toolkit.

**Today:** document only. No schema fields, event bus, adapters, or editor dependencies.

**Extended vision:** application controllers, executable DSP graphs, audio/network adapters, and trust boundaries for runtime I/O — [application controllers, dataflow and external I/O](diagram-lab-application-controllers-dataflow-and-external-io-vision.md) (does not supersede this section).

### 5.4 Electrical connectivity

Functional blocks, ports, and nets retain **semantic** topology. Purely visual motion of a decorative overlay must not rewrite `netId` or port attachment. Moving connected blocks while keeping wires consistent is a **hard** problem — ADR defers animated block translation on connected nets.

Signal **flow** along a wire may be shown via dash-offset, colour, or markers on **presentation** channels without claiming physical propagation delay unless the host defines that mapping.

---

## 6. Generated artwork and CAD projection (Fusion / STEP thought experiment)

Specialized **generator module** pattern:

| Concept | Role |
| --- | --- |
| **Source asset** | Independent 3D file (STEP, Fusion archive) stored in project assets |
| **Generation recipe** | Azimuth, elevation, scale, tessellation quality, hidden-line mode |
| **Derived asset** | SVG or PNG produced offline or on demand |
| **Sheet instance** | Existing decorative block / symbol instance pointing at derived asset |
| **Regeneration** | Validated **transaction** replaces derived asset; instance id and connectivity preserved where possible |

**Rules:**

- Generator runs **outside** the core editing loop; results enter via transactions.
- Diagram must **open and display** without the original CAD tool installed (cached derivative required).
- Distinguish **regenerate this instance** vs **update shared symbol definition** (same as UA1a artwork semantics).
- Async, cancellable, resource-bounded jobs; failures do not corrupt canonical document.

This reuses UA1a import, symbol instances, and D5e SVG — not a Fusion runtime inside `DiagramStage.vue`.

---

## 7. Stability, fault isolation, and connectivity

| Principle | Rationale |
| --- | --- |
| Specialized modules do not mutate document except through validated commands | Core engine stays testable |
| Generators run async with cancellation | UI stays responsive |
| Invalid parameter values rejected before commit | No broken geometry in persistence |
| Graphics presentation ≠ electrical connectivity | ADR layer separation |
| Static editor build omits animation/evaluator code paths | Zero cost when inactive |

---

## 8. Educational and communications examples (illustrative)

Not product backlog; design **targets**:

| Scenario | Parameters driven |
| --- | --- |
| Pulsating rectangle | `geometry.width` keyframes or sine |
| Animated gradient | Gradient stop positions / colours |
| Two-segment linkage | \(l_1, l_2, \alpha_1, \alpha_2\) |
| Signal on wire | `stroke.dashOffset`, opacity |
| BPSK didactic | Bit → block fill; phase → vector rotation; amplitude → length; energy → opacity |
| FSM lesson | Discrete `fill` per state |
| Buffer visualization | `geometry.height` ∝ fill level |
| Pulse on path | `motion.u` along graphic path (see path vision) |
| Sensor demo | External scalar → any animatable channel |

Communications engineering benefit: **simulation-driven** visuals share the same property interface as **author-driven** keyframes — Diagram-Lab as bridge between static diagrams, live data, and teaching.

---

## 9. Six-layer architecture (composition view)

```text
6  Applications & authoring     HDL-Maker, RTC, courses, publication (DLP1)
5  Specialized modules           CAD, Python plots, DSP/sim bindings, multimedia
4  Parameter & animation engine  Keyframes, functions, bindings, interpolation
3  Presentation & rendering      SVG, viewer, hit-test, geometry evaluation
2  Universal editing engine      Select, move, resize, clipboard, groups, lock, undo
1  Canonical document & assets   IDs, geometry, styles, connectivity, resources
```

Lower layers should **stabilize**; most new product surface area should land in layers 4–6 without rewriting layer 2.

---

## 10. Principles to respect during current implementation (no new features)

These guide **UA1b.4 / UA1c** code review without authorizing extra scope:

| Principle | Future payoff |
| --- | --- |
| Stable object ids | Keyframes, bindings, group membership |
| Local object coordinates + instance placement | Clean rotation/scale later |
| Numeric geometry fields (not only matrix baked into points) | Interpolation, parametric templates |
| Shared appearance semantics across types | One colour animation model |
| Geometry vs transform vs appearance separation | Non-destructive transforms |
| Document vs presentation separation | Animation without undo flood |
| Capability flags per type (`canDuplicate`, `canResize`, …) | UA1e mixed selection |
| Immutable / versioned source assets | Regeneratable CAD and plots |
| Validated parameter writes | Constraint modules optional |

**Explicitly defer:** property registry implementation, gradient engine, constraint solver, keyframe UI, vertex/segment uuid scheme — until a milestone owns them.

**UA1c guidance:** Model path stroke/fill/opacity as **document fields** with clear serialization — not only CSS in components — so UA1c does not paint us into a corner.

---

## 11. What exists today vs this vision

| Area | Implemented (UA1b.3 checkpoint) | This document |
| --- | --- | --- |
| GraphicPath object ops | Yes | Extends pattern to strokes (UA1b.4) |
| Shared duplicate / gesture policy with blocks | Yes | Template for universal ops |
| Unified `Appearance` / descriptors | No | Target for UA1c+ |
| Affine instance transform layer | No | Transform vision |
| Animation evaluator | No | ADR + path vision |
| CAD / generator pipeline | No | §6 pattern |
| Parametric path geometry | No | Optional future generator |

No claim is made that the current codebase fully satisfies §1–§8; the vision orients **future** diffs.

---

## 12. Scope restriction (mandatory)

| Allowed | Forbidden |
| --- | --- |
| Architecture markdown in `docs/` | Production code, schema, dependencies |
| Cross-references to existing ADRs/visions | New acceptance criteria or milestones |
| UA1c **design** hints (semantic style) | Implementing registry, animation, gradients now |

**Implementation roadmap unchanged:** UA1b.4 (freehand object editing), UA1c (essential static appearance), UA1d, UA1e, D5e, DLP1 — as recorded in [diagram-lab-ua1b.3-acceptance.md](diagram-lab-ua1b.3-acceptance.md) §12.

---

## 13. Summary

The highest-leverage long-term investment is **few stable abstractions**:

1. **Universal editing** — one engine, capability-based object participation.  
2. **Parametric properties** — geometry, transform, appearance as named, typed, validatable values.  
3. **Extensible drivers** — animation, simulation, generators write the same properties inspectors edit.

Animation becomes **time-varying property assignment**; CAD becomes **asset generation + instance**; specialized pedagogy becomes **bindings** — not parallel graphics stacks.

Interfaces sketched here are **directional**; they are not evaluations of existing source against a complete spec.