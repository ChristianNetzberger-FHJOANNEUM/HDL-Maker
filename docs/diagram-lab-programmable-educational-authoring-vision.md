# Diagram Lab — Programmable Educational Authoring and Presentation

**Status:** Architecture and documentation only (Dec 2026). **Not** an implementation authorization. **Does not** change the UA1c product path or D-series schedule.

**Related:** [diagram-lab-programmable-drawing-and-command-api-vision.md](diagram-lab-programmable-drawing-and-command-api-vision.md) (command facade, batch transact), [diagram-lab-scientific-content-authoring-vision.md](diagram-lab-scientific-content-authoring-vision.md), [scientific-content-authoring-architecture.md](scientific-content-authoring-architecture.md), [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md), [diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md), [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) (Architecture First), [educational-web-editor-architecture.md](educational-web-editor-architecture.md), [interactive BPSK pilot](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) §A7, [protected templates & interaction policies](diagram-lab-ua1e-universal-selection-architecture-review.md) (review §10, not implemented).

---

## 1. Purpose

Describe how **automated, native Diagram-Lab learning content** could be authored at scale: master templates, layout slots, generators, and **multiple synchronized presentations** from one canonical document — without collapsing document edits, parametric evaluation, and transient presentation state.

This vision is a **future consumer** of the Command API facade (internal TS extensions first, validated declarative batches later). It is **not** a second document model or animation engine.

---

## 2. Core principles

| Principle | Meaning |
| --- | --- |
| **Single source** | `DiagramProject` / `DiagramDocument` remains canonical for structure and appearance on the sheet |
| **Multiple presentations** | Derived views (slides, scroll sections, lab steps, narration sync) are **outputs** or **bindings**, not silent duplicates of the graph |
| **Generator provenance** | Generated objects carry traceable origin (template id, generator run, parameter snapshot) — design TBD; not implemented |
| **Manual override** | Authors may edit generated content; regen policies must define merge vs replace (future freigabe) |
| **Three engines separate** | Document transact · parametric evaluation · presentation/animation runtime — per [parametric vision §0](diagram-lab-parametric-graphics-and-presentation-vision.md) |

---

## 3. Master templates and layout slots

**Master template:** reusable sheet scaffold (title band, legend region, exercise chrome, fixed annotation blocks) instantiated via **validated commands** (`placeTemplate`, `addBlock`, graphic regions).

**Layout slots:** named regions (e.g. `diagram.main`, `diagram.inset`, `explanation.panel`) filled by generator steps or author drag-drop. Slots are **logical**, not necessarily persisted as first-class objects in v1; may start as conventions + metadata on blocks/paths.

**Pilot domains (examples, not commitments):**

| Pilot | Generator output |
| --- | --- |
| BPSK demonstrator | Blocks, wires, paths, labels from curriculum script |
| Digital logic design | Gate diagrams, bus sketches, timing strips |
| Experimental documentation | Lab setup diagrams + measured plot paths |

---

## 4. Hierarchical presentation viewports

**Viewport:** a presentation-facing slice of the same project — which sheets/regions are visible, camera/zoom, optional step index. Transient for **presentation mode**; does not mutate canonical geometry unless the author commits an edit.

**Vertical stacked lessons:** scroll-synced sections (web) map to viewport steps + explanation text channels — aligns with scientific authoring stack (PLD / Quarto / embedded viewer) as **export**, not live editor core.

---

## 5. Synchronized explanation outputs

One diagram state may drive:

- Static SVG/PNG (D5e export path)
- Slide-like steps (viewport + visibility toggles)
- Sidecar narration text (blocks/labels or external Markdown)

**Sync rule:** explanation text references stable object IDs; generators update appearance via `setGraphicPathStyle` / `setBlockStyle`, not pointer simulation.

---

## 6. Reusable didactic animation patterns (future)

Patterns (highlight path, pulse block, trace signal) belong to **presentation / animation runtime** — transient overlays. Generators may **author** persistent objects; runtime **animates** presentation only.

Cross-ref: [path-and-animation-vision.md](diagram-lab-path-and-animation-vision.md), [adr-diagram-animation-runtime.md](adr-diagram-animation-runtime.md).

---

## 7. Command API usage (when implemented)

| Operation | Facade sketch |
| --- | --- |
| Instantiate unit from template | `executeBatch` → place blocks, link ports, add paths |
| Uniform styling | `setAppearance` with explicit IDs (see UA1c.3b object adapters) |
| Array of exercises | Rectangular copy benchmark — [programmable drawing §5](diagram-lab-programmable-drawing-and-command-api-vision.md) |
| Regenerate section | Versioned generator manifest + merge policy (**open**) |

**Trust:** curriculum generators run as **trusted internal TS** or **validated declarative** batches — see trust tiers in programmable drawing vision §3.1.

---

## 8. Non-goals (this vision)

- Educational Content Generator product code in UA1c  
- Presentation viewport engine implementation  
- LLM auto-authoring without validation gate  
- Merging PLD/Obsidian syntax into diagram core  
- Replacing TransactionManager / EditSession  

---

## 9. Relationship to UA1c.3b

**UA1c.3b** (Variant B unified appearance) establishes **batch appearance** on homogeneous selections and **object adapters** that should remain callable with **explicit IDs** — the same surface educational generators will use later for “colour all signal paths orange”.

---

*Vision document; implementation requires separate freigabe per slice.*