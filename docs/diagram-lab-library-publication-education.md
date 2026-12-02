# Diagram Lab — Library Publication and Educational Distribution (Planning)

**Status:** Documentation and architecture planning only — **no provider implementation in L1a.**  
**Prerequisite:** L1a **accepted** (built-in + IndexedDB user library + portable JSON).  
**Related:** [diagram-lab-l0-symbol-library-architecture.md](diagram-lab-l0-symbol-library-architecture.md), [diagram-lab-viewer-obsidian-ginko-integration-roadmap.md](diagram-lab-viewer-obsidian-ginko-integration-roadmap.md), [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md).

---

## 1. Goal

Support **lightweight course libraries** distributed as ordinary **JSON files** (and optional assets) alongside a **web-based course script** (e.g. Nuxt/Vercel), without a dedicated library backend.

When a student opens a course page, an embedded Diagram-Lab editor or viewer can:

- Show **read-only** published libraries for that course or chapter.
- Keep a **writable personal** library in **IndexedDB** on the same origin.
- Load a **prepared exercise diagram** when the host page requests it.
- Rely on **embedded** symbol definitions and assets in saved diagrams for portability.

**We do not distribute IndexedDB over the internet.** We distribute serialized `SymbolLibrary` JSON (and files cited by `ImageAsset` entries).

---

## 2. Provider priority (revised roadmap)

| Phase | Library provider | Notes |
| --- | --- | --- |
| **L1a** | Built-in + IndexedDB user library | Current implementation target |
| **L2** | SVG and raster assets in symbols | Shared `ImageAsset` path |
| **Publication** | **Same-origin static JSON** libraries from the course site | Earlier milestone than generic remote URLs |
| **Advanced** | Local FastAPI / workspace libraries | Large assets, Git, NAS |
| **Remote advanced** | Arbitrary HTTPS URLs, versioning, cache, explicit updates | CORS, integrity, course-agnostic |

**Architectural decision:** static publication from the **same origin** as the embedded editor is a **simpler and earlier** milestone than a fully generalized remote URL library provider. Same origin avoids most CORS friction for library JSON and co-hosted assets.

**Security (libraries):** loading a published library must **not** execute embedded code (HDL, Python, JavaScript). Assets are sanitized media and JSON symbol definitions only — same rules as today for SVG import.

---

## 3. Student-facing library model (conceptual UI)

Three logical sources in the palette (conceptual; UI may evolve):

| Library | Source | Writable |
| --- | --- | --- |
| **Standard Library** | Shipped with Diagram-Lab (built-in catalogs) | No |
| **Course / chapter library** | Static JSON loaded by the host page (e.g. Communication Systems) | No |
| **My Library** | IndexedDB on the student browser profile | Yes |

Students may **use** published symbols, **configure** instances on the sheet, and **copy or re-save** variants into **My Library** via existing mechanisms (`saveSymbolToLibrary`, `exportBlockAsLibrarySymbol`, explicit copy). **Published course libraries remain unchanged** on the server.

---

## 4. Chapter- and course-scoped libraries

Not every scriptum page needs every library. Examples of chapter-specific catalogs (illustrative):

| Course chapter | Typical library content |
| --- | --- |
| Digital Logic Design | Gates, flip-flops, registers |
| Digital Modulation | BPSK, QPSK, mapper, oscillators |
| Digital Signal Processing | FIR, IIR, FFT, delay |
| Real-Time Computing | ADC, DAC, timer, FIFO |
| Zybo Laboratory | AXI, FPGA registers, ARM, I²C |

The **host application** (Nuxt scriptum, static site generator, or future Ginko pipeline) decides **which library URL(s)** to register for a given page. Diagram-Lab core should accept **multiple read-only libraries** in the palette without a second symbol model.

---

## 5. Future Ginko / host directive (illustrative only)

**Not specified or implemented in this repository.** Syntax is a **placeholder** until an authoritative Ginko contract exists (see [diagram-lab-viewer-obsidian-ginko-integration-roadmap.md](diagram-lab-viewer-obsidian-ginko-integration-roadmap.md)).

```
::hdl-editor
--library: /libraries/communication.library.json
--diagram: /exercises/bpsk-transmitter.diagram.json
--height: 600px
::
```

On page load, the embed would:

1. Fetch the course library JSON (read-only).
2. Open or create the exercise diagram (embedded symbols as today).
3. Optionally restrict the palette to an **exercise subset** (didactic control — future).

---

## 6. Educational exercises

Interactive scriptum exercises (e.g. “Complete the BPSK transmitter”) imply:

- A **starter diagram** (missing block or open connection).
- An **available component set** (full chapter library or a filtered palette).
- Student work stored as **diagram JSON** (browser storage, export, or submission file).

Later: **exercise-specific palettes** — only selected symbols visible — without changing the canonical library format.

---

## 7. Data placement

| Data | Typical location |
| --- | --- |
| Author’s master library | IndexedDB and/or local files (later backend) |
| Published course library | Web server: `*.json` + asset files |
| Student personal library | IndexedDB (same origin as embed) |
| In-progress exercise diagram | Session storage, export, or host-managed persistence |
| Submitted lab work | JSON file, Git, or LMS upload |

**Portability:** diagrams must open **without** the original library catalog if definitions and assets are **embedded** in the project JSON (existing Diagram-Lab behavior).

---

## 8. Requirements for future publication provider

When implemented, the publication provider shall:

- Use **static JSON** library distribution (no dedicated library backend).
- Support **optional** SVG and raster assets referenced from the library.
- Allow **course- and chapter-specific** library selection by the host.
- Treat published libraries as **read-only** from the student’s perspective.
- Keep **My Library** writable via IndexedDB on the same origin.
- Support **explicit copy** of published symbols into the personal library (reuse `saveSymbolToLibrary` / block export — no silent mutation of published catalogs).
- Preserve **portable diagrams** with embedded definitions and required assets.
- Support optional **exercise-scoped** component palettes.
- Integrate with future **Ginko** and **Nuxt** publication workflows (adapters in the host layer).
- **Never** automatically execute downloaded HDL, Python, or other implementation payloads.

**Reuse (no parallel engine):** `serializeLibrary` / `parseLibrary`, `placeLibrarySymbol`, `adoptLibrarySymbol`, `mergeLibrary` diagnostics, revision semantics, asset transfer and sanitization.

**Defer:** versioning UI, checksum enforcement, cross-origin remote catalogs, LMS connectors, Ginko parser changes — until after same-origin publication works.

---

## 9. L1a boundary

L1a delivers:

- Built-in catalogs + **My Library** in IndexedDB.
- Block → symbol save, import/export JSON.

L1a does **not** implement:

- Automatic load of `/libraries/*.json` on Nuxt pages.
- Ginko directives or embed props for `--library` / `--diagram`.
- Read-only multi-library registration from HTTP.

Those belong to the **Publication** milestone and **host adapters**, documented here for alignment only.

---

## 10. Open items

| Item | Status |
| --- | --- |
| Nuxt/Vercel embed API (`libraryUrls`, `diagramUrl`, read-only flags) | Not designed in code |
| Ginko directive grammar and parser | **No source in HDL-Maker repo** |
| Exercise palette filtering | Future didactic feature |
| Distinction `LibraryStorage` vs “register read-only catalog in memory” | Likely in-memory + fetch adapter, not IndexedDB |

Update this document when Publication milestone is scheduled or when an external Ginko contract is available.