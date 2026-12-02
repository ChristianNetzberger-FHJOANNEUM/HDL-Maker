# ADR — Universal Symbol, Artwork, and Asset Architecture

**Status:** **Proposed** (2026-12-02). Complements **accepted** [adr-symbol-geometry-and-port-guides.md](adr-symbol-geometry-and-port-guides.md). **No implementation.**  
**Goal:** One extensible model for engineering symbols, scientific graphics, and future multimedia — **without** a second symbol engine.

---

## 1. Decision summary (proposed)

| Layer | Responsibility | Mutation path |
| --- | --- | --- |
| **Symbol identity** | `id`, `name`, `revision`, optional `libraryId` / `libraryVersion` | Library save, embed-on-place, explicit update |
| **Artwork** | `shapes[]` (vector + image refs), `labels[]` | Symbol Editor / future Designer; **no** electrical meaning |
| **Logical ports** | `SymbolPort` ids, direction, semantics | `applySymbol` vs `portPolicy: instance` |
| **Port geometry** | side/t, free xy, guides (`guideId`+`u`) | [ADR guides](adr-symbol-geometry-and-port-guides.md) |
| **Instance overrides** | Block size, `placed` ports, display text | Block fields; not silent library drift |
| **Optional semantics** | `parameters`, component binding | `ComponentDefinition` (CL/Edu future) |
| **Optional implementation** | diagram / VHDL / Python refs | `ComponentImplementation` kinds |
| **Artwork assets** | `ImageAsset` checksum records | `storeAsset` transaction |

**Principle:** Artwork change **must not** silently change logical connectivity. Resize/aspect policies (`resizeAspect`, `lockAspect` on shapes) are explicit fields — not implicit from bitmap bounds.

---

## 2. Existing behavior (verified)

| Capability | Status | Location |
| --- | --- | --- |
| `SymbolDefinition` embedded in document | **Verified** | `document.ts` |
| Primitives + text + `image` shape | **Verified** | `SymbolShape`, `fitSymbolShapes` |
| SVG/PNG/JPEG/WebP embed, checksum dedup | **Verified** | `assets.ts`, `ASSET_MAX_BYTES` |
| SVG script/foreignObject rejection | **Verified** | `assets.ts` inspect |
| Place library symbol → **copy** def + assets | **Verified** | `placeLibrarySymbol` |
| Reopen without external library | **Verified** | selfcheck library tests |
| Compare library vs doc symbol, user update | **Verified** | `migration.ts`, D3e |
| `portPolicy: instance` vs `shared` | **Verified** | P5d-Fix3 |
| Decorative vs functional block roles | **Verified** | `arrangement.ts`, paint layers |
| Symbol Editor (limited) | **Verified** | `SymbolEditor.vue` |
| User + built-in libraries JSON | **Verified** | `library.ts`, palettes |
| Save symbol from sheet to user library | **Verified** | `saveSymbolToLibrary` |
| Wire/net semantics separate from shape lines | **Verified** | symbol `line` ≠ `Segment` |

**Partial / requires verification**

| Capability | Notes |
| --- | --- |
| “Save **block** as symbol” (instance props) | **L1a** — `exportBlockAsLibrarySymbol` + `instanceDefaults`; see [diagram-lab-l1a-acceptance.md](diagram-lab-l1a-acceptance.md) |
| Library categories UI | Model has `categories`; UI limited |
| Project-scoped libraries | Only built-in + user lib pattern today |
| Aspect on instance resize vs artwork | `resizeAspect` symbol-level; block resize rules partial |

**Missing (gaps for scientific authoring)**

| Capability | Notes |
| --- | --- |
| Unified **AssetRepository** beyond `ImageAsset` | No video/audio MIME |
| Non-image attachments (CSV, audio file) | Not in schema |
| Symbol parametric metadata UI | `parameters` on blocks exist for components |
| General shape library “graphics-only” port-less symbols | Possible with zero ports; workflow undocumented |
| ZIP sidecar references | Comment-only in `assets.ts` |

---

## 3. Artwork vs connectivity (frame conditions)

1. **Graphical** `line` / `polygon` inside `SymbolDefinition` never creates `Segment` or `Net`.
2. **Sheet** `Segment` endpoints reference **instance** `portId`, not symbol pin ids.
3. Changing artwork checksum triggers **compare** UI, not auto-rewire.
4. Guided port move updates **geometry** only; net id unchanged unless user edits topology.
5. Imported SVG remains a **single image shape** unless user explicitly enters Symbol Editor vector mode (future).

---

## 4. Resize and aspect (proposed rules)

| Event | Artwork | Ports |
| --- | --- | --- |
| Block resize (free) | Scale shapes in symbol local coords | Recompute `portAnchor` |
| `resizeAspect: preserve` | Uniform scale | Guides scale with box |
| Image `lockAspect` | Letterbox in slot | Port positions unaffected by letterbox gutters |
| Library update (explicit) | Replace shapes; optional pin diff | User confirms; wires follow incidence |

**Open:** General resize policy enum (`free`, `fixedSize`, …) — reserved in ADR symbol doc.

---

## 5. Functional vs decorative symbols

**Verified:** Blocks carry render layer / diagram role; wires attach to **ports** only.

**Proposed:** Scientific symbols may be **decorative-only** (no ports) for illustrations, or **functional** (ports + optional `componentId`). Pure graphics use same `SymbolDefinition` with `ports: []`.

---

## 6. Library architecture alignment

Align with [component-library-system-architecture.md](component-library-system-architecture.md) **CL** stream — avoid duplicate “library manager” specs.

| CL concept | Today | L1 vertical slice |
| --- | --- | --- |
| Library package | `SymbolLibrary` JSON | Export/import user lib |
| Categories | `SymbolCategory[]` | UI filter |
| Version | `library.version` | Bump on save; **no** auto-update open diagrams |
| Embedded dependency | place copies def | **Keep** as portability default |
| Component parameters | `Block.parameters` | Optional for scientific symbols later |

**Proposed categories (initial):** General Graphics, Signal Processing, Communications, Digital/Sequential Logic, Measurement, Educational Media, User — map to palette folders, not schema break.

---

## 7. Asset architecture (proposal)

**Extend** `ImageAsset` pattern to **AssetRecord** (name TBD at implementation):

| Field | Image today | Future media |
| --- | --- | --- |
| `id` | yes | yes |
| `mime` | image/* | + audio/video when authorised |
| `checksum` | yes | yes |
| `data` vs external ref | base64 embed only | **Proposed:** sidecar path in directory/ZIP mode |
| `width/height` | images | poster frame for video |

**Invariants (strategic):**

- Immutable record per checksum; references by id from shapes/blocks.
- Undo/redo references ids, not duplicated bytes.
- Gestures / presentation caches **must not** clone asset payloads.
- Cleanup of unreferenced assets is a **separate** transactional command with undo.

**Storage adapters:** Keep interface in core; browser IndexedDB / local files / FastAPI via host — see multimedia roadmap § storage.

---

## 8. Alternatives considered

| Alternative | Rejected because |
| --- | --- |
| Second “Figures” document type | Breaks single hierarchy; duplicates export |
| File-path-only assets in canonical JSON | Breaks email/standalone JSON portability |
| Auto-sync library on open | Violates reproducibility; user explicit update exists |
| Visio-style constraints in symbols | Out of scope per symbol ADR |

---

## 9. Implementation prerequisites

1. Phase **S** — INT-1 manual acceptance, stable checkpoint.
2. Wire maturity INT-2+ as needed for authoring pilots (roadmap).
3. D5e/D5f scoping for viewer/export parity.
4. User approval of **AssetRecord** generalisation before video/audio schema.

---

## 10. Open decisions

- Sidecar vs embed default for large rasters in **directory** projects.
- Whether scientific symbols need **zero-port** palette entry distinct from “block”.
- Merge CL0 manager UI with diagram-lab palette vs separate app (strategic — CL doc).