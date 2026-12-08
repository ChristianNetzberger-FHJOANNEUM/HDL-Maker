# Diagram Lab — Graphic transform, masks, and effects (architecture vision)

**Status:** Vision / planning only (user-authored direction, Dec 2026). **No implementation authorized.** **No** verification yet that the current codebase is ready for arbitrary matrix transforms (hit-testing, ports, wires, export parity remain future engineering work).

**Intent:** Avoid rebuilding Photoshop, Illustrator, or GIMP. Provide a **small set of mathematically well-defined** graphic operations so authors can stay on the Diagram Lab canvas for typical scientific illustration workflows — aligned with **Extreme Content Creation Efficiency** ([scientific-content-authoring-architecture.md](scientific-content-authoring-architecture.md)).

**Related:** [Extensible geometric authoring supplement](diagram-lab-extensible-geometric-authoring-architecture-supplement.md) (§7–§9 perspective references and four spatial levels; CAD boundary §9), [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md), [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md) (appearance model, property addressing, document vs presentation), [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md), [diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md), [diagram-lab-ua1a-fix2-freehand-deferred.md](diagram-lab-ua1a-fix2-freehand-deferred.md), [diagram-lab-path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md) (motion paths, keyframes, data-driven presentation), [adr-diagram-geometry-routing-style.md](adr-diagram-geometry-routing-style.md), [CAD / derived assets](diagram-lab-programmable-drawing-and-command-api-vision.md) §9, [spatial coordinates](diagram-lab-spatial-computing-and-xr-application-hosts-vision.md) §C4.

**Non-goals:** Photo retouching, complex painting, RAW development, frequency separation, professional colour grading, full 3D modelling.

---

## 1. Design principle

Shape today’s architecture so that **geometry**, **transform**, **appearance**, and **effects** can evolve independently — without entangling electrical semantics or forcing a single render pipeline order upfront.

For **UA1b** and **UA1c** (next planned slices), keep in mind:

- Graphic paths should be definable in a **local coordinate system**.
- **Do not** fuse geometry, transform matrix, and style into one opaque blob at persistence time.

This document does **not** change UA1a-Fix2 scope or current code.

---

## 2. Mathematical foundations

### 2.1 Affine transforms (rotation, scale, mirror, shear, translation)

Many operations share one homogeneous **2D affine** matrix:

\[
\begin{pmatrix} x' \\ y' \\ 1 \end{pmatrix}
=
\begin{pmatrix} a & c & t_x \\ b & d & t_y \\ 0 & 0 & 1 \end{pmatrix}
\begin{pmatrix} x \\ y \\ 1 \end{pmatrix}
\]

**SVG** exposes this directly: `transform="matrix(a b c d tx ty)"` on a group wrapping object geometry. Presentation and portable export can therefore **reuse SVG’s native transform stack** for decorative content — we do not need a bespoke raster transform engine for the common case.

**Hit-testing (future):** For affine instance transforms, test in local space via inverse matrix:

\[
\mathbf{p}_{\mathrm{local}} = T^{-1}\,\mathbf{p}_{\mathrm{world}}
\]

Resize handles, snapping, and bounding boxes must eventually agree with the same transform model (not verified in current code).

### 2.2 Projective / homography (perspective)

A **projective** map uses a \(3 \times 3\) homography \(H\) with division by \(w\):

\[
x' = u/w,\quad y' = v/w
\]

| Transform class | Portable SVG 2D `transform` |
| --- | --- |
| Translation, rotation, scale, mirror, shear | Yes (affine) |
| Composed affine | Yes |
| True projective warp | **Not** as a single standard 2D SVG transform |

**Architecture split:**

- **Affine decorative content** — prefer SVG `transform` / export parity.
- **Projective photo correction** (e.g. board photos) — optional later path via Canvas / WebGL / OpenCV.js; export may **embed a rasterized** result while keeping the original `ImageAsset` non-destructive.

---

## 3. Four conceptual layers

These are **conceptual** separation axes, not a mandated single render order (e.g. clip often precedes shadow).

| Layer | Question | Examples |
| --- | --- | --- |
| **1. Geometry / content** | What is the object? | Bitmap, SVG, polygon, freehand, textbox, symbol instance |
| **2. Transform** | Where / in what shape? | Translation, rotation, scale, shear, mirror, pivot, group transform |
| **3. Appearance** | How does it look? | Fill, stroke, colour, width, opacity, text style (`BlockStyle` today) |
| **4. Effects / masks** | Extra visual ops? | Shadow, reflection, clip, mask, blur, gradient |

**Persistence strategy (incremental):** Extend existing models with **optional** transform and effect fields rather than replacing `Block`, `Stroke`, or `ImageAsset` in one step.

Today’s useful anchors:

| Existing decision | Why it helps |
| --- | --- |
| Symbol definition vs instance | Transforms stay instance-local |
| `ImageAsset` dedup | One bitmap, many transformed instances / masks |
| Native D5e SVG export | Affine transforms, `clipPath`, `mask`, filters are representable |
| Project `TransactionManager` | Transforms and effects can be undoable |
| Groups | Shared geometric transforms on member sets |
| Electrical vs decorative split (ADR) | Transforms need not rewrite net topology |

---

## 4. Object capability matrix (transform & effects)

Legend: **Full** = aim for full affine in decorative mode; **Controlled** = rules + port/wire coupling; **No** = out of scope or topology-bound.

| Object kind | Affine transform | Projective | Notes |
| --- | --- | --- | --- |
| Image instance | Full | Optional (raster path) | Mask/crop non-destructive on instance |
| Decorative SVG / vector artwork | Full | Optional | Same as image path for complex warps |
| Polygon / graphic path (UA1b+) | Full | Possible | Local path coordinates |
| Freehand (`Stroke`) | Full | Optional | UA1b–c selection/edit first |
| Textbox | Full + **text layout rules** | Unlikely | Labels may stay upright vs rotate-with-box (policy TBD) |
| Functional block | **Controlled** | Unlikely | Ports and attached wires must transform consistently |
| Functional wire / net | Topology-dependent | No | Not a free transform target |
| Group | **Member-dependent** | Restricted | Uniform group transform when policy allows (cf. UA1a-Fix2 proportional resize) |

Functional block rotation example (future): rotating the block rotates port anchors; wire routing may reflow or preserve stub geometry per explicit policy — **not** the same code path as rotating a pasted PNG.

---

## 5. Shadows, reflections, and “create shadow object”

Two product patterns:

| Pattern | Behaviour | Use |
| --- | --- | --- |
| **Shadow effect** | Parameter on object; follows contour and motion | Quick slop shadow |
| **Create shadow object** | Duplicate contour → independent decorative object (shear, scale, opacity) | Technical illustrations, projected shadows |

Both are expressible with **affine** transforms + opacity (+ optional blur filter in SVG). Projected shadows are often **shear + scale + fade**, not projective 3D.

---

## 6. Non-destructive cutout and masks

Scope deliberately bounded — high value for lab photos (boards, instruments, components):

| Technique | Effort | Value |
| --- | --- | --- |
| Rectangular crop | Low | Very high |
| Elliptical mask | Low | High |
| Polygonal cutout | Moderate | Very high |
| Arbitrary closed path as mask | Moderate | Very high |
| Alpha / transparency mask | Moderate | High |
| Colour-based keying | Moderate | Situational |
| AI background removal | Higher / external | Optional |

**Non-destructive rule:** Keep **`ImageAsset` bytes unchanged**; store mask/crop/clip on the **instance** (or sibling mask record). Enables undo, multiple crops per asset, dedup, and restore-original.

SVG primitives: `<clipPath>`, `<mask>` — align with D5e export subset when implemented.

---

## 7. Proposed long-term operation set

### Geometry (transform) — phases T1–T2

- Rotation, mirror, scale, shear
- Transform pivot / anchor
- Group transform (extends group architecture)

### Simple image editing — phase T3

- Crop, polygonal cutout, clip path, transparency
- Perspective correction (projective branch)
- Restore original asset view

### Graphic effects — phase T4

- Drop shadow, projected shadow, reflection
- Simple gradients, blur, opacity stacks

### Optional — phase T5

- Projective / homography for photos (editor + rasterized export embed)

Labels **T1–T5** are **proposed** packages, not committed milestones.

---

## 8. Roadmap placement (coarse)

| Phase | Focus |
| --- | --- |
| **UA1a-Fix2** | Close current fixes (lock, resize, textbox style, …) |
| **UA1b** | Graphic paths & polygons (local geometry) |
| **UA1c** | Shared graphic styles |
| **UA1d** | Textbox depth |
| **UA1e** | Integrated artwork editing on sheet |
| **Later T1** | General affine instance transforms |
| **Later T2** | Group transforms & anchors |
| **Later T3** | Crop, clip, cutout |
| **Later T4** | Shadows, reflections, simple effects |
| **Optional T5** | Projective image transforms |

UA1b/UA1c should **not** implement T1–T5 yet; they should **avoid** data models that hard-code world-space-only path vertices without room for an instance `transform`.

---

## 9. Illustration workflow example (RTC / Zybo)

Conceptual single-canvas flow (future state):

1. Paste board photo from clipboard (UA1a ✓).
2. Polygonal cutout → decorative instance with mask (T3).
3. Affine rotate/shear + shadow object (T1, T4).
4. Labels and functional diagram blocks on same sheet.
5. Export standalone SVG for Quarto / Ginko (D5e).

Reduces tool switching; not a replacement for dedicated photo editors on extreme retouching.

---

## 10. Open engineering questions (deferred)

Not answered in this vision doc:

- Exact persistence field for `matrix(a,b,c,d,tx,ty)` vs decomposed rotate/scale/pivot.
- Whether functional blocks ever allow rotation in v1 of transforms, or decorative-only first.
- Export filter support vs simplified effect fallbacks in D5e subset.
- Interaction between transform and current **resize handles** (today: axis-aligned box resize, partial uniform group scale in UA1a-Fix2).
- Verification of presentation builder + Vue Flow + port anchors under arbitrary \(T\).

These require a dedicated **preflight / ADR** before any T1 implementation.

---

## 11. Summary

Provide **few, composable** geometric and visual primitives on a **layered** model (content → transform → appearance → effects). Use **SVG where portable**; split **affine** vs **projective** paths; keep **assets immutable** and **instances** styled and transformed. Functional connectivity remains a **controlled** capability, not a general graphics transform.

**No code changes** are authorized by this document alone.