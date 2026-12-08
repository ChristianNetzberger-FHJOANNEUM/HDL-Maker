# Diagram Lab — Programmable Drawing, Command API, Composable Extensions, and CAD Integration

**Status:** Architecture and documentation only (Dec 2026). **Not** an implementation authorization. **Architecture First** ([strategic vision](diagram-lab-strategic-vision.md)). Command API targets **core** mutations + single transact spine — not duplicate inspector paths. Does not authorize Command API product code, array-copy pilots, or CAD pipelines by itself.

**Related:** [Extensible geometric authoring (architecture supplement)](diagram-lab-extensible-geometric-authoring-architecture-supplement.md), [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md), [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md), [diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md), [diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md), [diagram-lab-semantic-presentation-recording-vision.md](diagram-lab-semantic-presentation-recording-vision.md), [diagram-lab-multilingual-content-and-presentation-vision.md](diagram-lab-multilingual-content-and-presentation-vision.md), [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md), [diagram-lab-programmable-educational-authoring-vision.md](diagram-lab-programmable-educational-authoring-vision.md), [diagram-lab-path-marker-architecture.md](diagram-lab-path-marker-architecture.md), [diagram-lab-ua1b-graphic-path-architecture.md](diagram-lab-ua1b-graphic-path-architecture.md), [diagram-lab-ua1c.3b-architecture-preflight.md](diagram-lab-ua1c.3b-architecture-preflight.md), [diagram-lab-group-ungroup-architecture.md](diagram-lab-group-ungroup-architecture.md), [diagram-lab-unified-authoring-and-workspace-architecture.md](diagram-lab-unified-authoring-and-workspace-architecture.md), [diagram-editor-roadmap.md](diagram-editor-roadmap.md), [adr-executable-python-block-diagrams.md](adr-executable-python-block-diagrams.md), [diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md) (AI agent → proposal → command), [diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md).

---

## 0. Context vs accepted product (Dec 2026)

| Item | State |
| --- | --- |
| UA1c.3a path markers | **ACCEPTED** — `b85815f`, regression **21/21**, M3a **12/12** |
| UA1c.3b multi-appearance | **Architecture freigabe Variante B** — object + selection adapters, blocks included; **3b.1** multi-path line slice in progress / not accepted |
| UA1c.4 drawing presets | **Proposed** — separate implementierungsfreigabe |
| Line trimming / marker hollow interiors | Documented [path-marker-architecture.md](diagram-lab-path-marker-architecture.md) **§30** — future presentation |
| Wire markers / bus width | Long-term reuse of path presentation stack **§16–§24** same doc — no wire migration in UA1c.3 |

---

## 1. Motivation and strategic goal

Diagram Lab should evolve from an editor driven only by pointer, keyboard, and inspector into a **programmable diagram platform**: the same semantic edits that a user performs should be executable from TypeScript, Python, declarative command batches, HDL generators, and (with validation) AI-assisted planners — **without** simulating mouse paths or keyboard events.

**Central principle:** Fachlich relevante Dokumentoperationen sind möglichst **unabhängig von der Auslösungsart** ausführbar. The canonical `DiagramDocument` / `DiagramProject` and existing **transaction + history** remain authoritative. No second document store, no parallel undo engine, no unchecked external mutation of live project graphs.

**Geometric authoring extensibility:** Future constrained drag, numeric transform entry, and advanced illustration tools should compose **existing** core operations and the shared transaction spine — **Extensibility by Composition, not by Anticipation**. Conceptual pipeline, CAD boundary, and P2 responsibility split: [architecture supplement](diagram-lab-extensible-geometric-authoring-architecture-supplement.md). **No** plugin framework, registry, or solver in scope of this vision.

```mermaid
flowchart LR
  subgraph triggers [Triggers]
    UI[Pointer / Inspector]
    TS[Internal TS extensions]
    DEC[Declarative JSON commands]
    PY[Python / backend adapters]
    GEN[HDL / curriculum generators]
    AI[Validated AI plans]
  end
  subgraph facade [Future command facade]
    API[Diagram Command API]
  end
  subgraph core [Existing core]
    EDIT[edit.ts / commands.ts / nets.ts / …]
    TM[TransactionManager / EditSession]
    DOC[(DiagramDocument / Project)]
  end
  triggers --> API
  API --> EDIT
  EDIT --> TM
  TM --> DOC
```

---

## 2. Repository-based inventory (Dec 2026)

Classification:

| Class | Meaning |
| --- | --- |
| **A** | Already runnable **without Vue / DiagramStage / selection** on a `DiagramDocument` (or project via `TransactionManager`) |
| **B** | Core logic exists; typical product entry is **UI wrapper** (selection, tool state, gestures) |
| **C** | Missing or not composable enough for batch / headless use |
| **D** | Would require **new persistent model** or major semantic extension |

### 2.1 Document shell, transactions, history

| Concern | Location | Class | Notes |
| --- | --- | --- | --- |
| Sheet-level undo + gesture preview/commit | `diagram-lab/src/core/session.ts` (`EditSession`) | **A** | Used in selfcheck and headless tests; `execute` / `preview` / `commit` / `cancel` |
| Project-level atomic transact + gesture | `diagram-lab/src/core/transaction.ts` (`TransactionManager`) | **A** | Framework-free; wired from `DiagramStage` for project commands |
| Project session (alternate) | `diagram-lab/src/core/project.ts` (`ProjectSession`) | **A** | Simpler project transact; older paths |
| UI bridge `executeSheetTransaction` | `DiagramStage.vue` | **B** | Routes to `EditSession` or `TransactionManager` by project mode |
| One undo step per user operation | `EditSession.commit`, `TransactionManager.transact` | **A** | Batch = **one** `transact` / `execute` applying N core mutations |
| Nested `transact` | `TransactionManager` | **C** | **Refused** — extensions must fold work into a single `apply` |
| Preview / cancel | Gesture APIs on both layers | **A** | Same baseline-restore semantics as UI drags |

### 2.1 Transaction layers — long-term architecture question (open)

**Not a refactoring mandate today.** Before any **public** Command API, analyse:

| Mechanism | Location | Observed role |
| --- | --- | --- |
| `EditSession` | `session.ts` | Sheet document: gesture preview/commit, `execute` for discrete edits when project envelope absent |
| `TransactionManager` | `transaction.ts` | Project envelope: `transact`, sheet-local gesture baseline, nested transact refused |
| `ProjectSession` | `project.ts` | Alternate/simpler project transact paths (older call sites) |
| `executeSheetTransaction` | `DiagramStage.vue` | Routes sheet edits to `EditSession` or `TransactionManager` |

**Open (Architecture First — no obligation to keep all three forever):**

1. Which layers encode **distinct product semantics** (sheet-only vs project-wide, gesture baseline scope)?  
2. Which are **historical parallel entry points** that could converge behind one **internal** adapter (not a second history engine)?  
3. Whether a single **document command runner** (`runOnDraft(projectId, sheetId, apply)`) should become the only non-UI entry — **facade only**, still one `past[]`.  

**Constraints until freigabe:** No new history engine; no mandatory merge in UA1c.3b; regressions must keep current undo semantics.

**Headless evidence:** `diagram-lab/src/core/selfcheck.ts`, export selfchecks (`ua1c3aPathMarkerSelfcheck.ts`, `ua1b3GraphicPathSelfcheck.ts`), Gate 20 smoke scripts (Playwright drives **document** via `__C2E_DRIVER__`, not synthetic pointer routing for edits).

### 2.2 Blocks, ports, groups, resize

| Operation | Core API | Class |
| --- | --- | --- |
| Add / delete blocks | `addBlock`, `deleteBlocks` (`edit.ts`) | **A** |
| Resize (free / uniform / group) | `resizeBox*`, `applyUniformGroupResize` (`edit.ts`) | **A** |
| Move blocks (placement map) | Used via `snapBlocks`, group move helpers (`edit.ts`, geometry refresh) | **A** / **B** |
| Group / ungroup | `groupBlocks`, `ungroup`, `duplicateGroup` (`edit.ts`) | **A** |
| Port add / place / rename / direction | `addPortAt`, `placePort`, `renameInstancePort`, `setPortDirection` | **A** |
| Lock policy on resize | `block.locked` checks in resize helpers | **A** |

UI: selection sets, marquee, resize handles — **B**.

### 2.3 Wires, nets, segments

| Operation | Core API | Class |
| --- | --- | --- |
| Link two ports (manual trunk route) | `linkPorts` (`edit.ts`) | **A** |
| Delete segment | `deleteSegment` (`nets.ts`) | **A** |
| Connect free end to port | `connectFreeEnd` (`nets.ts`) | **A** |
| Bend add/remove | `addBend`, `removeBend` (`nets.ts`) | **A** |
| Net merge / naming | `mergeNets`, `mergeNetsByName` (`nets.ts`) | **A** |
| Geometry refresh | `refreshAll`, `refreshSegment` (`geometry.ts`) | **A** |
| Sketch adopt wire | `adoptWire` (`commands.ts`) | **A** |
| Full interactive wire tool (snap, continuation) | `DiagramStage` + draft state | **B** |

**HDL rule:** Functional connectivity uses `Segment` + `netId` + port endpoints — not `GraphicPath`. Generators must call **net** APIs, not decorative paths.

### 2.4 Graphic paths, strokes (UA1b / UA1c)

| Operation | Core API | Class |
| --- | --- | --- |
| Create path | `addGraphicPath` (`commands.ts`) | **A** |
| Delete paths | `removeGraphicPath(s)` | **A** |
| Apply geometry snapshot | `applyGraphicPathSnapshot` (+ validation in `graphicPathEdit.ts`) | **A** |
| Translate (geometry) | `translateSnapshot` + `applyGraphicPathSnapshot` | **A** (pattern used in UI `nudgeGraphicPaths`) |
| Vertex edit / delete | `graphicPathEdit.ts` | **A** |
| Appearance (stroke, fill, pattern) | `setGraphicPathStyle`, `resetGraphicPathStyle` (`edit.ts`) | **A** |
| Path markers (UA1c.3a) | `setGraphicPathStyle` + `pathMarkers/*` presentation/export | **A** |
| Freehand strokes | `addStroke`, `applyStrokeSnapshot`, appearance patches | **A** |
| Draw tool draft → commit | `graphicPathTool.ts` | **A** commit; **B** pointer-driven draft in stage |
| Collective multi-path drag | `graphicPathCollectiveEdit.ts` | **A** logic; **B** selection-driven entry |

### 2.5 Clipboard, duplicate, fragments

| Operation | Core API | Class |
| --- | --- | --- |
| Capture block island (+ internal wires, stubs, junctions) | `captureFragment` | **A** |
| Capture paths / strokes only | `captureGraphicPathFragment`, `captureStrokeFragment` | **A** |
| Paste with ID remap + offset | `pasteFragment` | **A** |
| Duplicate blocks / paths / strokes | `duplicateBlocks`, `duplicateGraphicPaths`, `duplicateStrokes` | **A** |
| Mixed-type fragment in one paste | `pasteFragment` (supports blocks + paths + strokes in one fragment) | **A** |
| Lock on copy | Preserves `locked` on paths when set (`edit.ts`) | **A** |

This stack is the **primary composability anchor** for array copy, generators, and macro-like extensions.

### 2.6 Appearance and presentation

| Operation | Class | Notes |
| --- | --- | --- |
| Block style / typography | **A** (`setBlockStyle`, `setBlockTypography`, …) | |
| Path / stroke appearance | **A** | Includes markers in UA1c.3a tree |
| Wire arrowheads (automatic) | **B** | Presentation policy + port marker visibility; distinct from path markers |
| Live opacity preview (gesture) | **B** | `AppearanceGestureHost` in Vue; commit still goes through `setGraphicPathStyle` |
| Parametric / derived presentation | **D** / vision | See parametric graphics doc |

### 2.7 Project / hierarchy / components

| Operation | Location | Class |
| --- | --- | --- |
| Sheets, components, extract/expand | `component.ts`, hierarchy commands | **A** with `TransactionManager` |
| Symbol library edits | `library.ts`, `symbols.ts` | **A** (library document), **B** when coupled to UI editors |

### 2.8 Dependencies on Vue / DiagramStage / selection

| Concern | Class |
| --- | --- |
| Mutations on `DiagramDocument` via `edit.ts` / `commands.ts` / `nets.ts` | **A** — no Vue |
| `TransactionManager` | **A** |
| Tool mode, hit testing, selection sets, inspector bindings | **B** — `DiagramStage.vue` |
| `appearanceGraphicPath` (single selected open path) | **B** — selection cardinality |
| `executeSheetTransaction` label + rebind | **B** — thin wrapper; logic is transact-on-draft |
| C2E driver `selectGraphicPathIds` | **B** — test hook, not product API |

**Implication:** A future Command API should call **core functions with explicit IDs** and optional **sheet/project context**, not read `selectedGraphicPathIds` from the view.

### 2.9 Summary gap table (architecture, not backlog)

| Gap | Class | Smallest future mitigation (documentation only) |
| --- | --- | --- |
| No unified `DiagramCommand` facade | **C** | Thin module mapping illustrative ops → existing functions |
| Path translate/nudge not named in `edit.ts` | **C** | Export `translateGraphicPaths(doc, ids, dx, dy)` wrapping snapshot pattern |
| Wire tool as one-shot “connect these ports” | **C** | Already `linkPorts`; richer routing = more core helpers |
| Align / distribute / polar array | **C** | Compose translate + duplicate; no new primitive |
| Associative parametric array | **D** | Persistent array object — see parametric vision |
| Mixed selection commands (UA1e) | **C** | Selection model not unified yet |
| Declarative JSON command schema | **C** | Versioned DTO + validator |
| Python runtime inside diagram-lab bundle | **C** | Out of process via FastAPI / scripts per ADR |
| CAD STEP projection pipeline | **C** / **D** | Asset + recipe model in parametric vision §6 |
| KI execution sandbox | **C** | Validate-then-transact only |

---

## 3. Command API — target picture

Illustrative operation names (not signatures): `createObject`, `deleteObjects`, `captureFragment`, `pasteFragment`, `duplicateObjects`, `translateObjects`, `resizeObjects`, `transformObjects`, `setAppearance`, `connectPorts`, `disconnectPorts`, `createGroup`, `executeBatch`.

### 3.1 Design rules

| Rule | Rationale |
| --- | --- |
| Explicit object IDs and sheet/project IDs | No reliance on current UI selection |
| World coordinates in diagram units | Same space as `DiagramDocument` / export |
| Validation before or during apply | Refuse illegal HDL or geometry; respect `locked` |
| Single history entry per successful batch | One `TransactionManager.transact` or `EditSession.execute` |
| Rollback on error | Draft clone never published on failure (`transaction.ts`) |
| Optional preview + cancel | Reuse gesture `begin` / `preview` / `commit` / `cancel` |
| No direct mutation of canonical graphs by plugins | External code receives draft inside `apply` callback |
| No second transaction engine | Command layer is a **facade** |

### 3.1.1 Trust boundaries (callers)

| Tier | Examples | Draft access |
| --- | --- | --- |
| **T1 — Trusted internal TS** | In-repo extensions, selfcheck, gates, HDL generators in same process | `transact` / `execute` callbacks on clones; full core API |
| **T2 — Validated declarative commands** | Versioned JSON/command list after schema + policy checks | Facade executes validated steps only |
| **T3 — External Python / backend** | FastAPI adapters, batch jobs | **No** direct handle to live mutable graph; request → validate → transact |
| **T4 — AI-generated plans** | LLM output | Must pass same validator as T2; human confirm before transact (see §8) |
| **T5 — External plugins (future SDK)** | Third-party extensions | Same as T2/T3; capability model TBD |

An **internal draft** inside `transact` is **not** a security sandbox — it is **isolation from accidental live mutation**. Untrusted callers must never receive mutable references to the store’s canonical project graph.

### 3.2 Integration with existing infrastructure

```mermaid
sequenceDiagram
  participant Caller as Extension / Python / AI
  participant API as Command facade
  participant TM as TransactionManager
  participant Core as edit/commands/nets
  participant Store as Project store

  Caller->>API: executeBatch(label, steps[])
  API->>API: resolve IDs, validate
  API->>TM: transact(label, draft => …)
  loop each step
    TM->>Core: mutate draft sheet
  end
  Core-->>TM: refreshed geometry
  TM->>Store: parseProject(snapshot) on success
  Note over TM,Store: One past[] entry if diff
```

**Sheet-only mode (no project envelope):** `EditSession.execute((doc) => …)` — already used when `project` is null in the stage.

**Mapping examples (conceptual):**

| Illustrative command | Existing core |
| --- | --- |
| `duplicateObjects` | `duplicateBlocks` / `duplicateGraphicPaths` / `duplicateStrokes` |
| `pasteFragment` | `pasteFragment` |
| `setAppearance` | `setGraphicPathStyle`, `setStrokeAppearance`, `setBlockStyle`, … |
| `connectPorts` | `linkPorts` or wire helpers in `nets.ts` |
| `translateObjects` | Block placement updates + `translateSnapshot` for paths |
| `executeBatch` | Single lambda calling multiple rows above |

---

## 4. Composable editor extensions — three stages

| Stage | Description | Plug-in system? |
| --- | --- | --- |
| **1 — Internal command extensions** | TypeScript modules in-repo composing core calls inside one transact | **No** |
| **2 — Declarative command API** | Versioned JSON (or similar) validated then executed via same facade | Optional host only |
| **3 — Extension SDK** | Registered commands, toolbar, dialogs, permissions | **Optional** — not required |

**Stage 1** is sufficient for rectangular array copy, align/distribute prototypes, HDL structure scripts, and curriculum generators.

**Trust (see §3.1.1):** Stage 1 = **T1** only. Stage 2 = **T2+** with validator. Stage 3 plugins = **T5** unless sandboxed by host policy.

---

## 5. Array copy as architecture benchmark (future pilot)

**Preferred variant:** **Independent array** (A) — one-time grid of copies, no persistent parametric link.

**Conceptual algorithm:**

1. `captureFragment` or `captureGraphicPathFragment` for selection.
2. For each cell `(row, col)`, compute `(dx, dy)` from pitch.
3. Inside **one** `transact('Rectangular array', draft => { … })`, call `pasteFragment(draft, fragment, dx, dy)` (or duplicate helpers).
4. **Lock semantics** — align with **accepted duplicate/copy** (see §5.1); do not invent a stricter array-only policy without stakeholder freigabe.
5. Internal wires in copied block islands remap via existing `portMap` / `junctionMap` in `pasteFragment`.

### 5.1 Lock semantics and array copy (documentation)

**Distinction:**

| Concern | Accepted product behaviour |
| --- | --- |
| **Geometry edit** on locked instance | Blocked unless deliberately selected (e.g. Alt+click on paths; D1 appearance edit allowed) |
| **Copy / duplicate / paste** of locked selection | **Allowed** — user may copy locked originals to produce **new** instances |

**Evidence (graphic paths):** `pasteFragment` copies `graphicPaths` and preserves `locked === true` on the **new** instance when the source path was locked (`edit.ts`). Strokes pasted from fragment are new IDs; lock policy follows stroke model.

**Array-copy guidance:**

- Do **not** skip locked members solely because they are locked if **Duplicate** would include them.  
- New instances follow **duplicate/paste** lock inheritance (path: may copy lock flag; blocks: copied as part of fragment with same fields).  
- Geometry on **originals** remains protected; **copies** are new objects with their own lock state.  

**Open (O3):** Abort entire batch when **any** member locked vs partial success — default lean: **mirror duplicate UI** (include locked in copy, no move of originals).

**Success criteria (future pilot):**

| Criterion | Expectation |
| --- | --- |
| New primitive geometry op | **Not required** |
| Data model change | **Not required** for variant A |
| DiagramStage array-specific logic | **Forbidden** — extension only |
| One undo step | **Yes** — single transact |
| Appearance + markers preserved | **Yes** — already in fragment copy (UA1c.3a selfcheck) |
| New IDs and refs | **Yes** — `createId` maps in `pasteFragment` |
| Locked originals | Copy allowed; geometry edit on originals still blocked |
| Lock on new instances | Per duplicate/paste rules (e.g. graphic path may inherit `locked`) |
| Accidental net merge between copies | **Use block islands**; do not wire across copies unless explicitly requested |

**Variant B (associative / parametric array):** persistent driver object, regen on parameter change — **parametric graphics** territory; may need new stored structure (**D**).

**Assessment (documentation):** **Independent rectangular array copy is plausibly achievable without core schema changes**, using only `captureFragment` / `captureGraphicPathFragment`, `pasteFragment`, and `TransactionManager.transact`. Smallest additions: a **facade helper** for batch paste offsets and exported **translate** helpers for paths; **no** change to `DiagramStage` required for the benchmark.

---

## 6. Programmable drawing and scientific content

Use cases (non-exhaustive):

| Domain | Typical output | Persistence |
| --- | --- | --- |
| sin/cos, plots, filter responses | Polylines / paths via `addGraphicPath` | Document objects |
| Timing / eye diagrams | Paths + labels | Document or derived assets |
| Modulation / constellation | Paths, markers, blocks | Mixed |
| Measured data | Import CSV → points | Often derived asset + instance |
| LaTeX / math labels | Existing block label model | Document |

Python/NumPy may compute vertices externally; ingestion path is **validated command batch** or **internal TS extension** calling `addGraphicPath` / `setGraphicPathStyle`, not raw JSON injection into the live graph.

Respect [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md): **canonical document** vs **parametric evaluation** vs **transient presentation** (animation, live sim overlays).

### 6.1 Educational authoring (future consumer)

[diagram-lab-programmable-educational-authoring-vision.md](diagram-lab-programmable-educational-authoring-vision.md) describes **native Diagram-Lab** curriculum generation using the same command facade:

- Master templates and layout slots  
- Automated object creation (blocks, wires, paths, labels)  
- Batch appearance for didactic consistency (after UA1c.3b object adapters)  
- Hierarchical presentation viewports and vertical lesson stacks  
- Synchronized explanation outputs (single source → multiple presentations)  
- Generator provenance and manual override on regen  
- Reusable didactic **presentation** patterns (transient — not document mutations)

**Do not mix:** persistent transact edits · parametric regen · presentation-only state in one code path.

---

## 7. HDL-Maker and executable educational design patterns

**Strategic use:** Generators instantiate blocks (`addBlock`, `placeTemplate`), position them, configure parameters, and **`linkPorts` / segment APIs** for nets — reusing the same commands a lecturer would perform manually.

| Requirement | Approach |
| --- | --- |
| No graphic path as net | Enforce in generator guidelines + command validation |
| Net semantics | `nets.ts`, port endpoints, junction rules |
| Bus width / types | Future model fields — **D** where not yet in schema |
| Independent copies | Duplicate islands; do not alias ports across copies |
| Markers on wires | Reuse generalized path marker **presentation** for wire annotations only where product allows; markers ≠ electrical semantics ([path marker architecture](diagram-lab-path-marker-architecture.md)) |

Align with [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) §7.1 (AI-resilient education) and **Executable Educational Design Patterns** — generators produce **inspectable diagrams** students can open and trace, not opaque bitmaps.

---

## 8. AI-assisted diagram generation (conceptual)

1. User task → structured plan  
2. Model emits **declarative command list** (stage 2)  
3. Validator checks IDs, locks, HDL rules  
4. Optional **preview** via gesture layer  
5. User confirm / reject  
6. **Single transact** on confirm  

**Non-goals:** arbitrary code execution in the editor, silent mutation, mandatory cloud, auto-run without confirmation.

---

## 9. External CAD integration (Fusion as example)

Fusion API / scripts illustrate an **external CAD provider**; FreeCAD or projection libraries remain equally conceivable. **Not** a dependency of Diagram Lab.

### 9.1 Direction A — CAD → Diagram Lab

Reuse **Source asset → Recipe → Derived asset → Instance** ([parametric vision §6](diagram-lab-parametric-graphics-and-presentation-vision.md)):

- STEP (or similar) stored in project assets  
- Projection recipe (orthographic / hidden line)  
- Derived SVG (or path list) regenerated in a transaction  
- Symbol / decorative block instance on sheet  

### 9.2 Direction B — Diagram Lab → CAD

Export **mechanical parameters** (hole grid, connector XY, envelope size) to an adapter — not every graphic path is a CAD feature. Requires explicit units, coordinate frame, tolerances.

### 9.3 Direction C — Shared parameters

One parameter set drives Fusion model and diagram annotation; **single owner** per parameter to avoid sync cycles.

### 9.4 Direction D — Optional live bridge

Diagram Lab ↔ local **FastAPI** (`backend/app/`) ↔ Fusion add-in. Each app keeps its own model and history; **no distributed undo**. Adapter handles Fusion threading/events.

---

## 10. Personal CAD / 3D-print pilot (optional, long term)

Documented example: parametric mechanical part (e.g. polar wedge for a travel tracker) in Fusion → STEP exchange → Diagram Lab technical illustration (SVG) → Bambu Studio (3MF/STL). **Does not** authorize current milestone work.

---

## 11. Relationship to existing visions (no duplication)

| Topic | Relationship to Command API |
| --- | --- |
| [Parametric graphics & presentation](diagram-lab-parametric-graphics-and-presentation-vision.md) | **Parameters + generators** feed command batches; distinct from undoable edits |
| [Signal / event runtime](diagram-lab-path-and-animation-vision.md) | **Transient** — not Command API targets |
| [Path markers](diagram-lab-path-marker-architecture.md) | Appearance on open paths via `setGraphicPathStyle` |
| [Shape library / derived assets](adr-universal-symbol-artwork-and-asset-architecture.md) | CAD/import outputs become assets, then `createObject` |
| [Multi-project workspace](diagram-lab-unified-authoring-and-workspace-architecture.md) | Commands carry `projectId` + `sheetId` |
| [Universal selection / groups UA1e](diagram-lab-mixed-selection-architecture.md) | Future commands may address multi-type selections |
| [UA1e selection & appearance review (2026-12-06)](diagram-lab-ua1e-universal-selection-architecture-review.md) | Selection vs capabilities vs operations; roadmap A/B analysis |
| [Scientific authoring](diagram-lab-scientific-content-authoring-vision.md) | Publication pipeline consumes same document |
| [Programmable educational authoring](diagram-lab-programmable-educational-authoring-vision.md) | Generators + templates as Command API consumer |
| [HDL-Maker / Studio](diagram-editor-roadmap.md) | HDL remains adapter; diagram core first |
| [Stability / composable extensibility](diagram-lab-stability-and-safe-extensibility-roadmap.md) | Priority 3: compose transactions, not view patches |
| [Extensible geometric authoring supplement](diagram-lab-extensible-geometric-authoring-architecture-supplement.md) | Motion constraints + transform tools as composed plans; perspective/spatial levels §7–§13; UA1e.1e P2 boundary §6 |

**Three engines (do not merge):** Command / document edit · Parametric evaluation · Presentation / animation runtime.

---

## 12. Roadmap integration (current)

| Milestone | Status |
| --- | --- |
| **UA1c.3a** | **ACCEPTED** — checkpoint `b85815f`, regression **21/21**, M3a **12/12** |
| **UA1c.3b** | **Architecture freigabe Variante B** (unified appearance); implementation slices **3b.1…3b.6** per [preflight](diagram-lab-ua1c.3b-architecture-preflight.md); **3b.1** not accepted until sign-off |
| **UA1c.4** | **Drawing appearance presets** — proposed; **separate implementierungsfreigabe** |
| UA1d | Text objects — planned |
| UA1e | Universal selection & groups — planned |
| Command API / array copy | Vision only (this document) |
| D5e / DLP / viewers | Per [diagram-editor-roadmap.md](diagram-editor-roadmap.md) |

**Long term (no dates):** Command API stage 1 → declarative stage 2 → optional SDK; array-copy pilot as composability proof; CAD adapters as separate programs; transaction-layer consolidation study (§2.1) before public API freeze.

---

## 13. Open decisions

| ID | Question |
| --- | --- |
| O1 | Single `diagram-lab` package command module vs `HDL-Maker` backend orchestration |
| O2 | JSON command schema versioning and refusal UX |
| O3 | Batch abort when any member locked vs mirror duplicate (lean: **duplicate semantics**, §5.1) |
| O4 | Wire routing quality for `connectPorts` in generators (simple trunk vs autoroute) |
| O5 | Whether stage-1 extensions live beside `edit.ts` or under `core/commands/` namespace |
| O6 | FastAPI surface: read-only project vs validated transact endpoint |
| O7 | CAD recipe storage: project JSON vs sidecar files |

---

## 14. Non-goals (this vision and any implementation until freigabe)

- Command API product code, array copy, plug-in loader, Python in browser  
- New transaction engine or history  
- DiagramStage refactors for array / macros  
- CAD/Fusion add-in, STEP import, live bridge implementation  
- Parametric engine, KI product, cloud mandate  
- Vorgezogene UA1c.3b+ milestones  
- Closing architecture gaps in this assignment  
- Plugin framework, transformation registry, constraint solver, perspective engine, 3D kernel (see [geometric authoring supplement](diagram-lab-extensible-geometric-authoring-architecture-supplement.md) §7)  
- Preemptive implementation of listed future geometric tools  

---

## 15. Code anchors (quick reference)

| Area | Primary files |
| --- | --- |
| Mutations | `diagram-lab/src/core/edit.ts`, `commands.ts`, `nets.ts`, `graphicPathEdit.ts` |
| Transactions | `diagram-lab/src/core/transaction.ts`, `session.ts` |
| Fragments | `captureFragment`, `pasteFragment` in `edit.ts` |
| Project | `diagram-lab/src/core/component.ts`, `project.ts` |
| UI bridge | `diagram-lab/src/view/DiagramStage.vue` (`executeSheetTransaction`) |
| Headless tests | `selfcheck.ts`, `diagram-lab/scripts/d5d0-*`, export selfchecks |
| Backend host (future adapter) | `backend/app/main.py`, `backend/app/api/` |