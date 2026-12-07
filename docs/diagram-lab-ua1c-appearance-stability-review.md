# Diagram Lab — UA1c Appearance Stability Review

**Status:** **CLOSED** (2026-12-07). UA1c chapter (3b.1–3b.6) stability sign-off complete.

**Scope:** UA1c.1 through UA1c.3b.6 (blocks, graphic paths, freehand strokes). **Excludes** UA1d, UA1e implementation, wire-appearance product work.

**Regression:** Gates **1–28 PASS** (fresh run at close; see stability test commit).

**Checkpoint:** `test(diagram-lab): close UA1c appearance stability coverage` — see §Git.

---

## 1. Gate and selfcheck inventory

| Gate | Script | Primary object | Selfcheck (export/core) |
| ---: | --- | --- | --- |
| 12 | `d5d0-ua1c1-appearance-smoke.ts` | Path + stroke paint | `ua1c1AppearanceSelfcheck` |
| 13 | `d5d0-ua1c1-stroke-opacity-clipboard-regression.ts` | Stroke opacity export | — |
| 14–18 | `d5d0-ua1c2-*` | Path inspector, opacity/width commit, pointer, fix5 live | `ua1c2AppearanceSelfcheck` |
| 19 | `d5d0-ua1c3.0-appearance-numeric-lifecycle.ts` | Numeric lifecycle (sheet/unmount) | — |
| 20–21 | `d5d0-ua1c3a-path-marker-*` | Markers D2/export | `ua1c3aPathMarkerSelfcheck` |
| 22 | `d5d0-ua1c3b1-multi-path-line-appearance.ts` | Multi path line | `ua1c3b1GraphicPathLineSelfcheck` |
| 23 | `d5d0-ua1c3b2-multi-path-fill-appearance.ts` | Multi path fill | `ua1c3b2GraphicPathFillSelfcheck` |
| 24 | `d5d0-ua1c3b3-multi-path-marker-appearance.ts` | Multi path markers | `ua1c3b3GraphicPathMarkerSelfcheck` |
| 25 | `d5d0-interaction-stability-regression.ts` | Cross-cutting interaction | — |
| 26 | `d5d0-ua1c3b4-multi-stroke-appearance.ts` | Multi stroke | `ua1c3b4FreehandStrokeAppearanceSelfcheck` |
| 27 | `d5d0-ua1c3b5-block-appearance-migration.ts` | Block single + stability close | `ua1c3b5BlockAppearanceSelfcheck` |
| 28 | `d5d0-ua1c3b6-multi-block-appearance.ts` | Multi block + M3b6 substitutes | `ua1c3b6BlockAppearanceSelfcheck` |

---

## 2. Coverage matrix (closeout)

| Topic | Evidence |
| --- | --- |
| Stroke opacity Esc (open preview) | Gate **27** |
| **Fill opacity Esc (block, open preview)** | Gate **27** (stability close) |
| Opacity **Redo** (block fill + stroke) | Gate **27** |
| SVG opacity **0 % / 100 %** (plain closed body) | Gate **27** `coreBlockOpacityExportSelfcheck` — fill `rgba(…,0)`, stroke `none`, full fill hex |
| Fill vs stroke opacity isolation | Gates **27**, **28** |
| Transparent fill vs 0 % opacity | Gate **27** transparent toggle; path Gate **23** |
| Selection change abort | Gates **25–28** |
| Sheet change / unmount | Gate **19** |
| Locked appearance | Gates **26–28** |
| Wire stability (block appearance) | Gates **27**, **28** |
| Batch `refreshAll` | Gate **28** |

### Known limitation (not blocking close)

**Plain template block export:** partial stroke opacity (0 < α < 1) does not emit `stroke-opacity` on `emitPlainBlockRect` (uses full stroke colour) — **symbol face** path does. Symbol instances and graphic paths have stricter export tests. **Fix** deferred to a future export-parity slice (product change requires freigabe).

### Stability close test delta (Gate 27)

- Fill-opacity **Esc** during open preview (gesturing, baseline restore, no history).  
- Fill- and stroke-opacity **redo** after undo.  
- Export selfcheck for **0 %** fill/stroke and **100 %** fill on plain blocks.

Gate **28** retains M3b6-5/6 automated substitutes (unchanged from 3b.6 acceptance).

---

## 3. Batch refresh stability (B2)

| Invariant | Evidence |
| --- | --- |
| ≤1 `refreshAll` per geometry batch | Gate **28** selfcheck (N=1,10,50) |
| 0 refresh for opacity/width/pattern batch | Same |
| `resetBlockStylesBatch` | API only; UI multi-reset disabled (OD-6.1) |

---

## 4. Architecture inventory (B3)

See prior classification **A/B/C/D** — unchanged. Full UA1e preparation: [UA1e.1 preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) §D1.

---

## 5. Relation to next steps

1. **UA1c** — stability **closed**; proceed **UA1e.1** preflight → implementation freigabe.  
2. **Wire appearance** — after UA1e.1; layered model in [wire investigation §10](diagram-lab-wire-appearance-architecture-investigation.md).  
3. **UA1d** — after UA1e.1; [text vision](diagram-lab-professional-text-authoring-and-scientific-text-objects-vision.md) accepted.

---

## §Git

| Commit | Parent | Message |
| --- | --- | --- |
| *(stability close)* | `2310447` | `test(diagram-lab): close UA1c appearance stability coverage` |

_Update hash after local commit._