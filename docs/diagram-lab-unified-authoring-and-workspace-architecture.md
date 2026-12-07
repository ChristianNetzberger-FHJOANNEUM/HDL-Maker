# Diagram Lab — Unified Diagram & Symbol Authoring and Workspace Architecture

**Assignment:** UA0 / WS0 (architecture investigation and implementation planning).  
**Status:** Architecture **approved**. **WS1 accepted** (definition-based tabs, manual 8/8). **WS2** specified — implementation not authorized.  
**User decision:** One universal graphical editor (existing Diagram Editor); symbol authoring is a **document/editing context**, not a second editor application.  
**Last technical checkpoint:** `4c31547` (L2a-T — foundation preserved; sidebar symbol editor **frozen**; L2a UX **not** accepted).  
**Last user acceptance:** `e0dd741` (L1a).

**Related:** [diagram-lab-l2a-acceptance.md](diagram-lab-l2a-acceptance.md), [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md), [diagram-lab-file-access-audit.md](diagram-lab-file-access-audit.md) (FA1 backlog), [multi-project hosts and runtimes](diagram-lab-strategic-vision.md) §13–§17, [backend services](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md).

---

## 1. Vision

Diagram-Lab should evolve from a single-canvas diagram tool into a **One Editor** workstation:

- **One** interaction engine: select, move, resize, draw, wire (where applicable), typography, undo/redo, zoom/pan.
- **Multiple** isolated editing contexts: application diagrams, hierarchical project sheets, symbol authoring, (later) independent projects in tabs.
- **Shared** libraries, assets, rendering, and clipboard services.
- **Canonical** portable `SymbolDefinition` + explicit library revisions — no silent instance upgrades.

The library palette provides **navigation and placement only**, not a second drawing surface.

---

## 2. Problem statement (verified from product evaluation)

The separate `SymbolEditor.vue` sidebar (L2a) is architecturally insufficient:

| Issue | Verified cause in code |
| --- | --- |
| Tiny editing surface | Symbol UI lives in palette aside (`DiagramStage.vue` `v-if="activeSymbol"` replaces palette), not on main Vue Flow canvas |
| Caption not truly editable | Display text uses `instanceDefaults` + **read-only** HTML overlay in symbol mode; real block editing uses Properties panel on sheet blocks |
| Properties panel mismatch | Inspector targets `oneBlock` on **sheet** `doc`, not isolated library draft (except narrow artwork fields in symbol UI) |
| Duplicate tool implementations | Symbol editor re-implements shape/pin tools on a small SVG; diagram editor has full tool/gesture stack (~7300-line `DiagramStage.vue`) |
| Confusing save semantics | Separate “Save to library” vs “Publish revision” buttons in `SymbolEditor.vue`; same backend path for existing ids after L2a-Fix2 |

**Conclusion:** Further investment in the sidebar symbol editor is **explicitly suspended**. L2a **model and library plumbing** remain valuable.

---

## 3. L2a / L2a-Fix2 — preserve, checkpoint, acceptance status

### 3.1 Preserve (technical assets)

| Component | Location | Reuse in UA |
| --- | --- | --- |
| `ImageAsset` + sanitization | `core/assets.ts` | UA1, UA4, all artwork |
| `SymbolShape` `image` | `document.ts` | Canonical artwork in symbols |
| `librarySymbolEditDraft` | `core/symbolEditDraft.ts` | Evolve → authoring tab session |
| Scratch `EditSession` + `pullDraftFromScratch` | `symbolEditDraft.ts`, `DiagramStage.vue` | Pattern for isolated authoring undo |
| `publishSymbolRevision` | `core/library.ts` | UA3 save |
| `placeFromPalette` revision guard | `DiagramStage.vue` | Revision policy (see §8) |
| IndexedDB `LibraryStorage` | browser storage adapter | Unchanged |
| Browser regressions | `d5d0-l2a-*-check.ts`, selfcheck L2a-* | Keep gates when refactoring |

### 3.2 Checkpoint recommendation

After user confirms **technical** L2a-Fix2 behavior (isolation, save, gates) — even if **UX** is rejected — consider a **local commit** on top of `e0dd741` labeling “L2a technical foundation (sidebar editor superseded by UA roadmap)”. No push without authorization.

### 3.3 Acceptance status

| Layer | Status |
| --- | --- |
| Automated gates (selfcheck, build, L2a browser scripts) | Passing in agent environment at UA0 time |
| **User authoring workflow** | **Not accepted** — wrong editor surface |
| L2a milestone closure | **Open** until UA replaces sidebar workflow |

---

## 4. Fundamental principles (target)

1. One graphical interaction engine.  
2. One common editor surface (Vue Flow + world SVG + Properties).  
3. Shared selection, gestures, clipboard, rendering, property editing.  
4. Multiple isolated document/editing contexts (workspace tabs).  
5. Canonical portable `SymbolDefinition` + library revisions.  
6. Lossless symbol round-trip (composition ↔ definition ↔ composition).  
7. No implicit mutation of embedded diagram instances during library authoring.  
8. Explicit transactions and undo/redo per context.  
9. No duplicate editor feature development.  
10. **Different semantics** for diagram vs symbol document (nets vs ports-only, etc.) — same engine, not same persisted shape.

---

## 5. Current model inventory (verified)

### 5.1 Diagram sheet (`DiagramDocument`)

| Entity | Role | Electrical semantics? |
| --- | --- | --- |
| `Block` | Positioned instance; may reference `symbolId` / `componentId` | Functional if `diagramRole !== 'decorative'` and has ports |
| `Port` | Instance connectivity | Yes |
| `Net`, `Segment`, `Junction` | Wires | Yes |
| `Label` | Wire/name/note text (plain/markdown/latex) | Annotation on nets |
| `Stroke` | Freehand ink (`points`, pressure) | **No** — graphical only |
| `BlockGroup` | Named selection of blocks | Organizational — [G0](diagram-lab-group-ungroup-architecture.md) |
| `Fragment` (transient) | Clipboard subset of blocks/wires | Copy reuse — basis for **macro** [UR0](diagram-lab-universal-design-reuse-and-macro-library-architecture.md) |
| `SymbolDefinition[]` | Embedded library copies | Definition only |
| `ImageAsset[]` | Embedded binaries | Referenced by symbol shapes |

**Fact:** There is **no** first-class “standalone artwork object” on the sheet today. Images exist only as `SymbolShape` `image` inside `SymbolDefinition`, shown via symbol blocks or decorative library placements.

### 5.2 Symbol definition (`SymbolDefinition`)

| Part | Purpose |
| --- | --- |
| `shapes[]` | `rect`, `ellipse`, `line`, `polygon`, `text`, **`image`** (symbol-local coords) |
| `labels[]` | Simple `text` at `(x,y)` — **plain text only** in type |
| `ports[]` | Interface geometry |
| `guides[]` | Guided pin placement (ellipse) |
| `instanceDefaults` | Caption (markdown/latex/plain), style, typography — **single** centred caption model on instances |
| `revision`, `bodyChecksum` | Library evolution |

### 5.3 Gap vs desired “composition”

User vision: **multiple** independently positioned markdown/latex text objects + artwork + background + ports.

| Desired element | Current canonical representation |
| --- | --- |
| Green background rect | `SymbolShape` `rect` + optional `instanceDefaults.style` fill |
| SVG waveform | `SymbolShape` `image` + `ImageAsset` |
| Markdown title | **Usually** `instanceDefaults.displayText` (one blob) — **not** independent object with own `(x,y)` |
| LaTeX equation | Same — one `displayText` or second plain `SymbolLabel` without format field |
| Multiple formatted texts | **Not fully modeled** — sheet `Label` is wire-anchored; symbol `labels` lack `textFormat` |

**Proposal (minimal extension, not implemented):** Either extend `SymbolLabel` with `textFormat`, `fontSize`, `textAlign`, or allow multiple `SymbolInstanceDefaults`-like **text primitives** in symbol space. Avoid flattening to a single SVG.

---

## 6. Rendering and presentation (verified)

| Context | Mechanism | Interaction |
| --- | --- | --- |
| Diagram blocks | `buildAllFlowNodes` → `BlockNode.vue` → `SymbolFace` + HTML overlays for display text | Full |
| Sheet wires/labels | World SVG + presentation pipeline | Full |
| Palette preview | Small `SymbolFace` in `SymbolPalette.vue` | None |
| Symbol sidebar | `SymbolEditor.vue` SVG + caption overlay | Partial / duplicate |
| Math/Markdown | `formattedTextRender.ts`, `mathRender.ts` | Shared engines; **layout differs** (overlay vs centred block caption) |

**Parity blockers for unified authoring:**

- Block captions render in **HTML overlay** on `BlockNode`, not as selectable canvas objects.  
- Symbol `instanceDefaults.displayText` is **not** a `SymbolShape` — moving it in symbol editor does not use diagram text tools.  
- Port marks use hybrid Vue Flow nodes + world geometry (`geometry.ts`, port policies).

**Target:** One presentation stack with **context flags** (sheet block vs symbol frame vs palette thumbnail), not three layout implementations.

---

## 7. Editor state ownership (`DiagramStage.vue`)

**Fact:** `DiagramStage.vue` is ~**7376** lines and holds **singleton** application state. There is **no** workspace layer above it.

### 7.1 Classification table

| State | Examples | Current owner | Target owner (WS) |
| --- | --- | --- | --- |
| Persistent document | `doc`, project documents | `doc` ref + `project` ref | Per-tab `DiagramDocument` / project store |
| Edit history | `sheetSession`, `TransactionManager` | One per app; project-wide undo | **Per workspace tab** or per project |
| View | `viewport`, `viewMemory` (per hierarchy path) | Global refs; memory keyed by hierarchy | Per **tab** + existing hierarchy keys inside project tabs |
| Selection | `selected`, `selectedPort`, `selectedSegment`, … | Global | Tab-local |
| Tools | `tool`, `wireDraft`, ink `drawing` | Global | Tab-local |
| Gestures | `drag`, `resizeDrag`, `portDrag`, `bendDrag`, … | Module `let` + refs | Tab-local; **cancel on tab switch** |
| Library | `userLibrary`, `librarySymbolDraft` | Global (correct for shared service) | **Shared service** (unchanged) |
| Symbol sidebar | `editingSymbol`, `librarySymbolDraftSession` | Global | **Authoring tab** replaces sidebar |
| Runtime text cache | `mathByBlock`, `formattedByBlock`, … | Global `Map`s | Per-tab or keyed by `doc.id` |
| Preferences | `prefs` (localStorage) | Global | Global (unchanged) |

### 7.2 Tab-switch contract (required)

Before activating another workspace tab:

1. Cancel active wire draft, pointer captures, resize/drag/port/bend/label drags (`GestureCloseLatch` pattern).  
2. Commit or cancel in-flight `EditSession` gesture.  
3. Snapshot tab view state (viewport, selection).  
4. **Do not** carry `selected`, `wireDraft`, or gesture `let` bindings across tabs.

**Fact:** Hierarchy navigation already saves viewport/selection in `viewMemory` (`viewKey(location)`). Multi-document tabs can **generalize this pattern** to tab ids.

### 7.3 Multi-project gap

**Fact:** `project` is `ref<DiagramProject | null>(null)` — **one** open project. `TransactionManager` binds to that project (`bindTransactions`). Opening a second project requires a **workspace map** `{ tabId → ProjectStore + TransactionManager + doc binding }`.

---

## 8. Revision semantics (verified)

Current policy (`library.ts`, `DiagramStage.vue` `placeFromPalette`):

- Embedded copy in `doc.symbols` is a **snapshot** at place time.  
- `publishSymbolRevision` updates **library** only.  
- Re-place same symbol id with different body **blocked** (`sameSymbolBody` / newer `revision`).  
- L2a-Fix2 draft does **not** mutate embedded symbols (`librarySymbolEditDraft`).

**Consequences for UA:**

| Approach | Status |
| --- | --- |
| One embedded revision per symbol id per document | **Enforced today** |
| Explicit instance “update from library” | Exists partially (`compareWithLibrary`, update preview UI) — not part of UA0 |
| Multiple embedded revisions same id | **Not supported** — by design |

**UA0 recommendation:** Keep policy; document in authoring UX (“place updated symbol on fresh sheet / new tab”). No revision-system redesign in first slices.

---

## 9. Geometry and ports (verified findings)

- Generic block **inset rect** vs outer port box: `normalizeSymbolBodyRect` on export (`libraryExport.ts`); skipped when `image` shapes present (L2a-A4).  
- Artwork-only edits must not resize symbol bounds implicitly — enforce in authoring mode.  
- Port anchors: `pinPoint`, `guidedPinPoint`, instance `portPolicy`, `placed` ports — **stable** if symbol `width`/`height` and port definitions unchanged.  
- Selection outline vs body: still a presentation concern when `flushBody` / inset geometry differs.

**Authoring frame:** Symbol editing on main canvas needs a **fixed symbol coordinate frame** (`0…width`, `0…height`) with explicit “resize symbol bounds” command — not side effect of moving artwork.

---

## 10. Clipboard and portability (verified)

`Fragment` (`core/edit.ts`):

- Contains: `blocks`, `ports`, `nets`, `segments`, `labels` (wire-attached), optional `groupName`.  
- **Omits:** `symbols`, `assets`, `strokes`, `junctions` not in wire closure, free labels, decorative-only geometry.

`captureFragment` / `pasteFragment` are **in-document** stub-aware copy — foundation for WS3, not cross-document yet.

**Cross-document paste (future)** must add: asset transfer (`transferAssets`), symbol embedding, id remapping, **no net merge by name** (user requirement).

---

## 11. Workspace architecture (target)

```
┌─────────────────────────────────────────────────────────────┐
│ WorkspaceManager (new)                                       │
│  tabs[]: { id, kind, title, dirty, viewState, editContext } │
│  activeTabId                                                 │
│  shared: LibraryService, ClipboardService, Prefs             │
└─────────────────────────────────────────────────────────────┘
         │ active tab only
         ▼
┌─────────────────────────────────────────────────────────────┐
│ EditorHost (evolve DiagramStage → shell + single canvas)    │
│  Vue Flow + world SVG + Properties                           │
└─────────────────────────────────────────────────────────────┘
         │
    ┌────┴────┬──────────────┬─────────────────┐
    ▼         ▼              ▼                 ▼
 Project   Standalone     SymbolAuthoring    (future)
 sheet     diagram.json   tab (UA2)
```

**Do not** add a second hierarchy system. Project sheets remain `DiagramProject.documents` + tree; tabs are **views** onto workspace members.

**Performance:** Inactive tabs keep **serialized model** in memory; only active tab mounts full Vue Flow + presentation capture (consistent with OPT-4 scoped presentation strategy).

---

## 12. Symbol authoring isolation (L2a-Fix2 → UA)

**Verified pattern:**

1. `librarySymbolEditDraft(symbol, assets)` — clone.  
2. `scratchDocumentForDraft` — single `doc.symbols[0]`.  
3. `EditSession` on scratch; `syncLibrarySymbolDraftFromScratch` after mutations.  
4. `saveOpenSymbol` → `publishSymbolRevision`.  
5. Close → discard draft session.

**UA evolution:** Same isolation, but **present scratch as full canvas** (authoring tab) instead of `SymbolEditor.vue`.

---

## 13. Alternatives comparison

### Alternative A — Adapt scratch session to main canvas (minimal)

Open library edit by mounting `DiagramStage` (or subset) in **authoring mode**: edit `scratchDocumentForDraft` with symbol-local tools mapped to existing block/symbol ops.

| Criterion | Assessment |
| --- | --- |
| Reuse | High for assets, revisions, draft isolation |
| Model change | Low |
| Round-trip | Good for shapes/ports/images; **weak** for independent formatted text until model extended |
| Risk | Medium — mode flags in monolithic `DiagramStage` |
| Time to first demo | **Lowest** |

### Alternative B — Canonical authoring document (recommended core)

Introduce **`AuthoringSheet`** (could be `DiagramDocument` + `extensions.authoring` metadata) with editable graphical items. Explicit `authoringSheetToSymbolDefinition` / `symbolDefinitionToAuthoringSheet`.

| Criterion | Assessment |
| --- | --- |
| Reuse | Engine from diagram; conversion layer new |
| Round-trip | **Best** if conversion spec is strict |
| Risk | Medium — conversion bugs |
| Maintenance | Clear contract |

### Alternative C — Extract shared editing core

Factor gesture/tool/render modules out of `DiagramStage` — largest refactor.

| Criterion | Assessment |
| --- | --- |
| Reuse | High long-term |
| Risk | **High** regression |
| Authorized? | **No** wholesale rewrite |

### Recommendation

**Combine A + B incrementally:**

1. **UA2:** Authoring tab = Alternative A (scratch doc on main canvas, mode flag) — proves UX quickly.  
2. **UA3–UA4:** Harden with Alternative B converters for round-trip and Make Symbol.  
3. Defer Alternative C until WS1 stabilizes tab isolation.

---

## 14. General-purpose artwork (UA1)

**Today:** Import path exists for **symbol** shapes (`addImageAsset`, `SymbolEditor` / library).  

**UA1 requirement:** Import on **ordinary diagrams** without creating a library symbol.

**Smallest paths (evaluate in implementation planning):**

1. **Decorative symbol block** (ports forbidden) — reuses block resize/move; awkward for “loose” artwork.  
2. **New sheet entity** `ArtworkItem { assetId, x, y, width, height, layer }` in `DiagramDocument` — clean; new render + selection path.  
3. **`Stroke`-like entity** for rectangular image regions — inconsistent with strokes semantics.

**Recommendation:** Option **2** (minimal new type) **or** decorative blocks with dedicated lightweight symbol — pick in UA1 spike; **reuse `ImageAsset` pipeline** either way.

---

## 15. Make Symbol from Selection (UA4)

**Existing partial:** `exportBlockAsLibrarySymbol` — exports **one symbol block instance**, not arbitrary multi-selection of labels/artwork/decorations.

**New operation design:**

1. `captureGraphicalSelection(doc, selectionIds)` → bounded composition in symbol coordinates.  
2. User dialog: name, category, port policy.  
3. Emit `SymbolDefinition` + assets; `saveSymbolToLibrary`.  
4. Optional later: `replaceSelectionWithInstance`.

**Dependencies:** UA1 artwork model, text primitive model (§5.3), selection semantics for mixed types.

---

## 16. Lossless round-trip contract (target)

**Mandatory cycle:** Editable composition → `SymbolDefinition` → editable composition.

**Must preserve:** geometry, image assets, port definitions, native shapes, primary caption (markdown/latex), typography, layer order, bounds.

**Must not:** Flatten to single SVG as canonical form (export cache OK).

**Current gaps for oscillator pilot (§17):**

- Moving markdown/latex **independently** requires model extension or accepting **single** `instanceDefaults` caption until UA4.  
- Re-opening symbol in unified editor must reconstruct **ports** as editable objects, not only artwork.

---

## 17. Oscillator vertical slice (acceptance spec)

**Precondition:** L2a library fixture (matplotlib SVG, green body, caption, one out port).

| Step | Criterion |
| --- | --- |
| 1 | Application diagram open in tab A |
| 2 | Edit library symbol → **authoring tab** (not sidebar) |
| 3 | Full canvas; complete symbol visible |
| 4 | Select/move **waveform image** — ports unchanged |
| 5 | Edit caption with **same** properties UI as diagram text (when model allows) |
| 6 | Undo/redo in **authoring session only** |
| 7 | Save → `publishSymbolRevision`; tab A diagram unchanged |
| 8 | Place updated symbol (new sheet or after reload) |
| 9 | Re-open authoring — fidelity check |
| 10 | Library export/import round-trip |

**Pilot must prove main canvas reuse** — not enlarged sidebar.

---

## 18. Incremental roadmap (refined)

| Phase | Deliverable | Depends on | Risk |
| --- | --- | --- | --- |
| **UA0 / WS0** | This document | — | — |
| **WS1** | Horizontal tabs for **project sheets** (existing hierarchy) | WS0 state audit | Low |
| **UA1** | Import artwork on diagram sheet | Asset pipeline | Medium |
| **WS2** | Multiple open documents/projects + dirty + close guards | WS1 | Medium |
| **UA2** | Library symbol on **main canvas** (authoring tab / mode) | WS1 or parallel if tab stub exists | Medium |
| **UA3** | Save/publish + cancel; retire sidebar flow | UA2, L2a draft pattern | Medium |
| **UA4** | Make Symbol from Selection | UA1, text model | Higher |
| **WS3** | Cross-document clipboard | WS2, portable fragment | Higher |
| **UA5** | Remove `SymbolEditor.vue` UI | UA2–UA3 parity | Low once parity |
| **A3** | Communication systems pilot library | UA stable | Product |

### 18.1 UA1 vs WS1 order

| Order | Rationale |
| --- | --- |
| **WS1 first** (recommended) | Tab switching + gesture cancel needed before authoring tab coexists with diagram |
| UA1 first | Possible if single-document; riskier when adding tabs later |

**User decision requested:** Confirm WS1-before-UA2 for safety.

---

## 19. Regression and stability strategy

Preserve gates: selfcheck, `vue-tsc`, build, L1a scripts, W1, INT-1, L2a scripts (adapt as UI moves).

**New UA tests (when implementing):**

| Area | Test type |
| --- | --- |
| Tab switch during wire drag | Browser |
| Authoring isolation | Model + browser (extend L2a lifecycle) |
| Artwork move vs port stability | Selfcheck + browser |
| Round-trip fidelity | Selfcheck + JSON fixture |
| Cross-doc paste | Selfcheck first |

**Do not** add speculative presentation caches during UA (per stability roadmap).

---

## 20. Security (unchanged)

Retain SVG sanitization, DOCTYPE strip, ENTITY rejection, no script handlers, size limits (`assets.ts`). No executable symbol behavior.

---

## 21. Storage and FA1

No mandatory backend. IndexedDB library + JSON files remain. Authoring UI independent of `LibraryStorage` provider. See [diagram-lab-file-access-audit.md](diagram-lab-file-access-audit.md).

---

## 22. Architectural decisions requiring user approval

| # | Decision | Recommendation |
| --- | --- | --- |
| D1 | Suspend sidebar `SymbolEditor` feature work | **Yes** |
| D2 | WS1 before UA2 | **Yes** |
| D3 | Authoring path A→B hybrid | **Yes** |
| D4 | New `ArtworkItem` vs decorative blocks for UA1 | **User pick after UA1 spike** |
| D5 | Extend `SymbolLabel` vs multi text primitives | **Prefer extend labels + format fields** |
| D6 | L2a technical commit before UA implementation | **Recommended** once user confirms gates |
| D7 | Keep one-revision-per-symbol-id per document | **Yes** until explicit multi-revision product spec |

---

## 23. Final report — answers to assignment questions

### How much of the Diagram Editor can be reused?

**Most of the interaction and rendering stack** (tools, gestures, Vue Flow, world wires, `BlockNode`/`SymbolFace`, math/markdown renderers, `EditSession` / `TransactionManager` patterns). **Not reusable as-is:** monolithic global state in `DiagramStage.vue`, sidebar symbol tool duplicate, block-only Properties binding, caption HTML overlay as non-selectable objects.

### Can scratch `EditSession` become an ordinary authoring tab?

**Yes** — verified L2a-Fix2 pattern. Needs **UI host** on main canvas + tab-scoped session instead of sidebar `v-if="activeSymbol"`.

### What prevents multiple independent documents today?

Singleton `doc`, `project`, `sheetSession` / `transactions`, global selection and gestures, global math preview maps, single Vue Flow mount. **No `WorkspaceManager`.**

### Can `SymbolDefinition` represent independent formatted text without loss?

**Partially.** Shapes, images, ports: **yes**. Multiple independent markdown/latex objects with per-object position: **no** — only `instanceDefaults.displayText` (one caption) and plain `SymbolLabel`. **Minimal extension required** (§5.3).

### Minimal canonical model extensions?

1. `SymbolLabel` (or equivalent) + `textFormat`, typography, alignment.  
2. Optional `ArtworkItem` on diagram sheet (UA1).  
3. Optional `extensions.authoring` on scratch/authoring documents during UA2.

### Ports and symbol boundaries stable?

**Yes if** symbol `width`/`height` and port list unchanged; artwork edits must not call body normalization (enforced). Explicit symbol resize operation still required in unified UI.

### How much of `SymbolEditor.vue` can be retired?

**~830 lines** UI + duplicate tools — **all of it** after UA2–UA3 parity. Keep **conversion helpers** and draft lifecycle in `core/` (move from view if needed).

### Smallest safe first implementation package?

**WS1** (sheet tabs + gesture cancel on switch) **or** **UA2-minimal** (authoring tab using scratch doc on main canvas without multi-project). Recommended package: **WS1 + UA2-minimal** (authoring only, no Make Symbol yet).

### L2a changes to preserve / checkpoint?

Preserve all L2a-Fix2 core files; checkpoint **after user confirms technical gates**; mark L2a **UX not accepted** in commit message docs.

### Verified vs proposal?

| Verified in source | Proposal |
| --- | --- |
| Model entities, Fragment limits, draft isolation, revision guards, `DiagramStage` state list | WorkspaceManager, AuthoringSheet, ArtworkItem, tab lifecycle, WS ordering |

---

## 24. Approved decisions (user, post-UA0)

| ID | Decision |
| --- | --- |
| D2 | Workspace (WS1 → WS2) before unified symbol authoring (UA2) |
| D4 | Prefer standalone **Artwork** concept; no new persistent type until decorative-block spike |
| D5 | Multiple independent formatted text elements (UA1; diagrams + symbols) |
| D6 | L2a-T checkpoint `4c31547` before workspace changes |
| — | No wholesale rewrite; sidebar symbol editor frozen |

**Package order:** L2a-T → **WS1** (sheet tabs) → WS2 → UA1 → UA2 → UA3 …

---

## 25. WS1 / WS1-Fix1 implementation pointer

Full acceptance doc: [diagram-lab-ws1-sheet-tabs-acceptance.md](diagram-lab-ws1-sheet-tabs-acceptance.md).

- Horizontal tabs keyed by **document definition** (`projectId:doc:documentId`).
- Hierarchy path remains in navigator; U1/U2 share one Counter tab.
- Universal hierarchy investigation: [diagram-lab-universal-hierarchy-and-component-transformations.md](diagram-lab-universal-hierarchy-and-component-transformations.md).

### Roadmap priority (post-WS1 acceptance)

| Milestone | Focus | Status |
| --- | --- | --- |
| WS1 | Definition tabs | Accepted `4c30b97` |
| H1a | Hierarchy / Make Unique / identity | Accepted `6167c11` |
| G0 | Group investigation | Done |
| **G1/G2** | Group UX, copy, duplicate | **Next code package** (authorized) |
| H1b | Project components in browser | Planned |
| WS2 | Editing contexts | Spec only |
| UA1 | Artwork / text objects | Planned |
| G3 | Group resize / transforms | After G2 + UA1 clarity |
| ML1 | Portable macros | After G2; see [diagram-lab-universal-design-reuse-and-macro-library-architecture.md](diagram-lab-universal-design-reuse-and-macro-library-architecture.md) |
| UA2–UA5 | Unified symbol authoring | Planned |
| ML2–ML4 | Portable components, patterns, inline | Vision |

One editor, one model: reuse ladder in UR0 doc above; **no** parallel macro or group editor.

**Clarification:** Project sheet tabs share one `TransactionManager`; independent projects and symbol drafts need WS2 context registry.

---

## 26. Suspended work

- No further **sidebar Symbol Editor** features.  
- **WS2 implementation** until explicit approval; UA unchanged.  
- **No push** without authorization.

---

*Document produced for UA0/WS0; updated for approved architecture and WS1 scope.*