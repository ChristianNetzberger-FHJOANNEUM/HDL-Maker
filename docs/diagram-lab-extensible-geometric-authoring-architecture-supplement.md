# Diagram Lab — Extensible Geometric Authoring Tools (architecture supplement)

**Status:** Documentation only (Dec 2026). **Not** an implementation authorization. **Does not** change the binding roadmap or UA1e.1e slice scope.

**Principle:** **Extensibility by Composition, not by Anticipation.**

**Related:** [Programmable drawing and Command API](diagram-lab-programmable-drawing-and-command-api-vision.md), [Graphic transform and effects](diagram-lab-graphic-transform-and-effects-vision.md), [Spatial computing and XR hosts](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md), [Programmable educational authoring](diagram-lab-programmable-educational-authoring-vision.md), [Path and animation / presentation](diagram-lab-path-and-animation-vision.md), [Semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md), [UA1e.1e preflight](diagram-lab-ua1e.1e-architecture-preflight.md) (§14–§16, supplement §19), [Stability and safe extensibility](diagram-lab-stability-and-safe-extensibility-roadmap.md), [Strategic vision §13](diagram-lab-strategic-vision.md#13-shared-architecture-principles-extended-vision-stack).

---

## 1. Strategic architecture principle

Diagram Lab should allow **later functional extensions** with **minimal intrusion** into the stable core — achieved by:

- Clearly bounded, reusable **primitive operations**.
- Separation of **user interaction**, **mathematical constraint / transformation**, and **canonical document mutation**.
- Shared **selection**, **capability**, **permission**, and **transaction** architecture.
- **Composition** of existing operations rather than object-specific one-offs.
- **No** preemptive infrastructure for hypothetical extensions.

Current anchor: `universalGeometryOperations` + `selectionCapabilities` + `EditSession` / `TransactionManager` (P1 mixed nudge). P2 mixed pointer move extends the same coordinator pattern — see [preflight §14.3](diagram-lab-ua1e.1e-architecture-preflight.md#143-geometry-coordinator--gesture-ownership-od-e9--od-e12).

---

## 2. Example future geometric authoring extensions

**Illustrative only** — for long-term architecture fitness review, not backlog items:

| Area | Examples |
| --- | --- |
| Constrained motion | Axis-constrained drag; direction along arbitrary angles; polar snap along a defined motion direction |
| Numeric input | Angle and distance entry; reference directions from existing lines, object edges, or two reference points |
| Combined transforms | Translation + scale + rotation composed from primitives |
| Patterns | Directional array copy with progressive scale |
| Illustration | Isometric- or perspective-**looking** 2.5D presentation |
| Frames | Motion along global or local object axes |
| External | Optional integration of **externally produced** CAD projections ([Command API §9](diagram-lab-programmable-drawing-and-command-api-vision.md)) |

Affine/projective **document** semantics for decorative content are explored separately in [graphic transform vision](diagram-lab-graphic-transform-and-effects-vision.md) and [preflight supplement §19](diagram-lab-ua1e.1e-architecture-preflight.md#19-supplement--affine-geometry-functional-semantics-capability-preservation).

---

## 3. Conceptual transformation pipeline

A future tool might follow:

```text
Pointer Input → Motion Constraint → Snap Resolution → Transformation Plan → Validation → Preview → Canonical Transaction
```

- **Motion constraint** applies to the **movement vector** independent of selected object kinds (axis lock = special case of direction-bound translation).
- **Complex transforms** should emerge from **combining** primitive operations where possible — not a parallel geometry engine.
- **Snap resolution** stays a single common correction on the gesture baseline where product policy requires (see preflight §14.1 for mixed nudge).

This chain maps to existing layers: interaction intent in the view → plan in core → `preview` / `transact` on the document.

---

## 4. Optional future extension classes

| Class | Role (conceptual) |
| --- | --- |
| **Interaction constraints** | Filter or reshape pointer deltas before planning (modifiers, modes — **not** a second gesture engine) |
| **Transformation commands** | Headless / batch entry via future [Command API](diagram-lab-programmable-drawing-and-command-api-vision.md) with explicit IDs |
| **Advanced authoring tools** | Higher-level compositions (array copy, constrained drag UI) built on primitives |

Integration may eventually use the Command API and/or a **controlled gesture + preview** surface. **Invariants (unchanged):**

- No uncontrolled direct document mutation.
- No parallel selection model.
- No second geometry engine, gesture engine, or undo/redo history.
- No bypass of capabilities, permissions, or lock rules.
- No violation of functional port, wire, or HDL invariants.

The concrete **extension or plugin interface** remains a **future architecture decision**.

---

## 5. Boundary vs full CAD systems

Diagram Lab targets **demanding scientific and technical illustration**, not a full mechanical CAD system.

| Capability | In scope (long-term vision) | Out of scope / external |
| --- | --- | --- |
| 2D geometric transforms on sheet objects | Yes, via core + presentation rules | — |
| Perspective-**looking** 2.5D illustration | Possible as presentation / decorative | True projective editing of all semantics |
| CAD projections as derived assets | Yes, via adapters ([Command API §9](diagram-lab-programmable-drawing-and-command-api-vision.md)) | — |
| Parametric 3D solid modelling | — | Specialized tools (e.g. Fusion) |
| Live distributed CAD undo | — | Separate app histories |

---

## 6. Relevance for UA1e.1e P2 (mixed pointer move)

When **P2** is authorized, preserve clean separation between:

| Layer | Responsibility |
| --- | --- |
| Pointer input / gesture intent | Hit targets, thresholds, single mixed owner (§14.3) |
| Movement vector | Baseline-relative \((Δ_x, Δ_y)\) from pointer |
| Snap resolution | At most one common correction from gesture baseline |
| Rigid translation | `planMixedMove*` / apply hooks — same effective Δ on all movable members |
| Connectivity preservation | One `moveBlocksGroup` pass for movable blocks (§14.4) |
| Transaction lifecycle | `preview` → commit / cancel; one undo step |

A later **motion constraint** (e.g. a direction-bound translation mode) should attach **between pointer delta and snap/plan** without rewriting connectivity or transaction rules.

**This supplement creates no extra P2 implementation requirements.**

---

## 7. Perspective reference elements (future)

**Illustrative only.** No new **canonical** object kinds defined here. Whether these become transient interaction aids, persistent guide graphics, or extension-owned resources remains an **open** product decision.

| Kind | Possible role |
| --- | --- |
| Vanishing points | Constrain motion, scale, or duplicate along depth lines |
| Horizon lines | Anchor perspective construction |
| User-defined reference axes | Direction for move / scale / array |
| Perspective construction guides | Lines and planes in the construction layer |
| Numeric angle / distance entry | Same constraint pipeline as §3 |
| Directions from existing geometry | Derive constraint vector from lines, edges, or two points |

Such references could constrain **move**, **scale**, **duplicate**, and other transform intents without replacing universal selection or the transaction spine.

---

## 8. Perspective-constrained transformations (future)

Motion toward a vanishing point can combine with **uniform scale** about that point. For point **P**, vanishing point **V**, and scale factor **k**:

\[
P' = V + k \,(P - V)
\]

This is ordinary **2D** algebra — it yields **perspective-looking** depth motion without a 3D kernel.

Other composable operations (examples, not commitments): perspective move; perspective duplicate; directional array with progressive scale; isometric layout; exploded view; combined translate + scale + rotate via primitive plans.

Implement when authorized by **composing** existing geometric primitives and `preview` / `transact` — see [graphic transform vision](diagram-lab-graphic-transform-and-effects-vision.md) for affine foundations.

---

## 9. Four conceptual levels of spatial representation

**Classification only — not a roadmap.**

| Level | Name | Content |
| ---: | --- | --- |
| **1** | **Pseudo-3D authoring** | Native 2D objects; translate, scale, rotate, optional shear; **no** spatial source model |
| **2** | **Perspective authoring** | Vanishing points and perspective references (§7); guided transforms; perspective-**looking** technical illustration; still **native 2D** sheet output |
| **3** | **Optional spatial layout extension** | Planar objects or groups with **X/Y/Z**, orientation, orthographic or perspective **projection**, optional camera parameters → **derived 2D** representation inside Diagram Lab |
| **4** | **CAD modeling** | Parametric solids, mechanical constraints, booleans, extrusions — **outside** Diagram Lab core; external tools (e.g. Fusion) |

Level 3 must not imply a second diagram editor (§12).

---

## 10. Two optional extension concepts

### 10.1 Geometric authoring extension

Computes transforms and emits **ordinary native** Diagram Lab objects. After the operation, objects should remain editable **without** the extension active (same canonical document rules).

### 10.2 Spatial layout extension

Optionally owns **spatial source data** and derives 2D views. Conceptual pattern (already used for CAD-derived assets):

**Source → Recipe → Derived representation → Instance**

Distinguish:

| Layer | Meaning |
| --- | --- |
| Spatial source data | Optional Z, orientation, layout graph |
| Projection parameters | Camera, orthographic face, recipe version |
| Derived representation | Projected geometry for display/export |
| Native diagram objects | Blocks, paths, strokes on the sheet |
| Detached 2D | Optional promotion of a projection into independently editable natives |

Ownership, persistence, and **regeneration vs manual edits** on derived views are **open** — must not be pre-decided by preemptive schema (Command API [§9](diagram-lab-programmable-drawing-and-command-api-vision.md) parallels for external CAD).

---

## 11. Independent coordinate and presentation planes

**Spatial Z must not be conflated with stack Z-order** (draw order on the sheet).

| Plane | Role |
| --- | --- |
| Local object coordinates | Per-object geometry definition |
| Sheet coordinates | Authoritative 2D placement for functional + graphic natives |
| Optional spatial coordinates | Extension-owned layout source (Level 3) |
| Projection coordinates | Intermediate 2D before bake / instance |
| Z-order | Presentation stacking on the sheet |
| Functional hierarchy | Blocks, sheets, project structure |
| Abstraction level | Visibility / LOD axes ([parametric visibility](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md)) |
| Presentation step | Didactic beats ([educational authoring](diagram-lab-programmable-educational-authoring-vision.md), [semantic recording](diagram-lab-semantic-presentation-recording-vision.md)) |
| Design maturity | Progressive refinement ([semantic object evolution](diagram-lab-semantic-object-evolution-and-progressive-design-refinement-vision.md)) |

Spatial layout is an **optional representation**, not a change to functional document semantics (ports, nets, HDL).

---

## 12. Didactic application examples (non-commitments)

Illustrations of why Levels 1–3 matter for teaching — **not** feature promises:

- Multi-layer PCBs; semiconductor / IC layer stacks  
- Technical exploded views; antenna arrays; spatially arranged comms systems  
- Protocol layers; 3D-**looking** scientific figures  
- Animated spatial decomposition and reassembly ([path and animation](diagram-lab-path-and-animation-vision.md), [XR / spatial hosts](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md) for host-specific presentation)

---

## 13. Architecture boundaries and open investigations

A future **spatial layout extension** must **not** establish a parallel diagram editor. **Still binding:**

- One canonical document · universal selection · shared geometry operations  
- Shared command and transaction architecture · single undo/redo  
- Capabilities and permissions · functional port / wire / HDL protection  

**Investigate later** (do not answer by preemptive implementation):

- Affine vs projective transforms for decorative vs functional layers  
- Depth sort and occlusion for projected views  
- Text and markers under projection  
- Hit testing on projected geometry  
- Behaviour of **functional wires** under illustrative spatial layouts  
- SVG export parity  
- Behaviour when extension is absent  
- Regeneration policy when users edit derived 2D manually  

---

## 14. P5 investigation — atomic sheet restoration and new object kinds

**Context:** UA1e.1e P2 Fix 1 closed a gap where sheet-local gesture cancel restored blocks/wires but omitted `graphicPaths`, `strokes`, and other sheet fields (`restoreActiveSheetInPlaceFromBaseline`).

| Question | P5 direction (no P2 refactor) |
| --- | --- |
| Is current fix generic? | **Partially** — explicit field enumeration on `DiagramDocument`; new top-level arrays require manual inclusion until automated |
| Object identity | In-place restore preserves live `DiagramDocument` identity for the active sheet (reactive refs); full-project cancel uses `restoreProjectForSheetLocalPreview` clone |
| Long-term principle | **New canonical object kinds should participate in shared document infrastructure** (transactions, rollback, undo, persistence, selection prune, copy/paste) without duplicated lifecycle handlers |
| Candidates | Central `restoreSheetFromBaseline(live, frozen)` driven by schema registry or `KNOWN_KEYS` + array fields; property tests round-trip baseline ≡ cancel |

Relates: `gestureBaseline.ts`, `transaction.ts`, [canonical architecture policy](diagram-lab-canonical-architecture-policy.md). **Not** authorization to refactor in P3.

---

## 15. Explicit non-goals (this supplement)

- Plugin framework · **new canonical object types** (in current slices) · spatial coordinates in the **current** document model  
- Projection engine · 3D renderer · CAD kernel · constraint solver  
- New dependencies · modifier remapping · preemptive refactoring  
- Implementing §2, §7, or §8 examples  
- **Additional P2 requirements** · roadmap or milestone changes  
- New modifier key bindings (product decision when a tool ships)  

**Development continues on the current authorized slices unchanged.** Long-term orientation only.