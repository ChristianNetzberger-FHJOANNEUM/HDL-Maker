# Next development packages — W (Wire Maturity) and L0 (Architecture)

**Status:** Proposal for user review — **not authorized for implementation.**  
**Prerequisite:** Stabilization checkpoint INT-1 complete (14/14 manual acceptance).  
**Related:** [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md), [adr-universal-symbol-artwork-and-asset-architecture.md](adr-universal-symbol-artwork-and-asset-architecture.md).

---

## W — Essential Wire Editing Maturity (proposed first)

**Problem:** Wire tool cannot “pick up” an existing free stub endpoint; users must use select-mode free-end drag (S5b) instead of continuous wire-tool authoring.

**Smallest vertical slice (proposal):**

| Step | Behaviour | Model touchpoints |
| --- | --- | --- |
| W.1 | In **wire** tool, click near open stub free end → seed `WireDraft` from segment endpoint | `wireClick` / new `seedWireDraftFromEndpoint(segmentId, which)` |
| W.2 | Continue with existing orthogonal click rules | `wireClick`, `snapTarget` |
| W.3 | Complete at port / junction / free finish | `commitWire` / `finishFree` |
| W.4 | One transaction on commit; geometry + net id invariants via existing `probeWire` | `TransactionManager.execute` |

**Interaction:** Reuse INT-1 stage routing; stub endpoint hit on `svg.world` `.free-end-hit` / `snapTarget` `kind: 'end'`.

**Gates:** Existing selfcheck wire cases + new case for seed-from-stub; spatial probe unchanged; manual on `my-test2.json`.

**Explicitly out of scope for W:** local simplify command, insert block in wire, library work.

---

## L0 — Symbol, Artwork and Asset Architecture (proposal second)

**Goal:** Prepare implementation **contracts** only — extend what exists, no parallel models.

| Direction | Proposal |
| --- | --- |
| **Library Manager** | Unify planning IDs **CL0** and **L1** into one “Library Manager” milestone: browse user + built-in libs, categories, save block → symbol, place with embed (existing `placeLibrarySymbol`). |
| **Assets** | Keep `ImageAsset` + `storeAsset`; document path to `AssetRecord` for future A/V without breaking JSON; sidecar/ZIP **adapters** behind `DiagramStorage` later. |
| **Portable authoring** | **Embedded** defs + assets remain default for L1 slice (already verified). |
| **D5e** | First export target: **self-contained SVG** with embedded images (matches current base64 model). |
| **Reuse** | `SymbolDefinition`, `library.ts`, `JsonLibraryStorage`, `TransactionManager`, `SymbolEditor.vue` shell. |

**Smallest productive vertical slice after W (aligns with user “First Scientific Authoring”):**

1. Save configured block as library symbol (wire existing `saveSymbolToLibrary` + UI entry).
2. Import SVG/PNG via existing D3d pipeline.
3. Palette/search for user library category.
4. Round-trip JSON without external library file.

**Not in L0 implementation:** Symbol Editor V1 expansion, video, webcam, ZIP, Obsidian plugin.

---

## Suggested order (user-aligned)

1. **W** — wire stub continuation (application-driven, RTC/BPSK wiring).
2. **L0** — contracts doc + acceptance criteria only (can ship as doc commit before L1 code).
3. **L1 / CL0** — Library Manager vertical slice.
4. **L2** → Pilot A3 → D5e/D5f → hosts → multimedia.

Proceed only after explicit freigabe per package.