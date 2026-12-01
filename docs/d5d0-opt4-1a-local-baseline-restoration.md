# D5d.0-OPT-4.1a — Closure-local baseline restoration for block drag

**Baseline:** OPT-4.0 functional freeze @ `6e38e06`  
**Status:** **Accepted** — see [`d5d0-opt4-1a-closeout-report.md`](d5d0-opt4-1a-closeout-report.md)  
**Scope:** Block **move** previews only (sheet-local). Resize, port drag, duplicate, topology gestures unchanged (full sheet clone).

---

## 1. Architecture findings

| Closure | Block move (C/75, 1 block) | Implementation |
| --- | --- | --- |
| **Mutation** | 1 block + hull junctions + ~15 segments | `applyBlockPlacements` (unchanged) |
| **Geometry refresh** | ~15 segments | Unchanged (OPT-3.2) |
| **Restoration (before)** | Full `structuredClone` active sheet / preview | Replaced for block move |
| **Restoration (4.1a)** | `blockPlacementMutationHull` field restore from frozen baseline | In-place on live `DiagramDocument` |
| **Presentation invalidation** | Full sheet computeds | **Unchanged** — OPT-4.1b |

**Preview invariant:** \(S_k = F(S_0, \Delta_k)\) — each preview restores hull from immutable baseline, then applies **absolute** placements (same as Fix2).

**Separation confirmed:** Mutation/local restore (4.1a) can ship without presentation identity work (4.1b). Global `rebindAfterProject` remains.

---

## 2. Mutation hull definition

`computeBlockPlacementMutationHull(doc, movedBlockIds)`:

- **Blocks:** all moved ids
- **Segments:** `blockPlacementRefreshClosure` (incident + junction BFS peers)
- **Junctions:** junctions on hull segments; **all junctions** when `moved.size > 1` (uniform group path)

`restoreBlockPlacementMutationHull` copies canonical fields from frozen baseline document.

**Cancel / fault:** `restoreActiveSheetInPlaceFromBaseline` on live doc (same document identity, full sheet content).

---

## 3. Transaction lifecycle

1. **Begin** — unchanged: `captureGestureBaseline`, topology index.
2. **Before preview** — `DiagramStage` sets `setBlockPlacementPreviewMovedIds(origin keys)` for block **move**; `null` for duplicate (full clone).
3. **Preview restore** — if moved ids set: closure-local in place (**no** `store.set`, **0** active document clones); else legacy `restoreProjectForSheetLocalPreview`.
4. **Apply** — `moveBlocksGroup` / `applyBlockPlacements`.
5. **Cancel** — in-place full sheet restore when block-placement context was active.

---

## 4. Object identity (headless)

**C/75 single-block trajectory** (`runOpt41aSelfcheck`):

- Unrelated block **reference stable** across 5 closure previews.
- Serialized sheet **equals** full-clone trajectory (differential).
- Instrumentation: `projectPreviewClosureLocalRestores ≥ 1`, `projectPreviewActiveDocumentClones === 0` on closure preview.
- Sample segment **outside hull** ref stable when sampled from the **same** live project instance as the gesture (not a second parse).

**Partial 5-block fixture:** stationary block position + topology preserved after partial group preview.

**Hull segments:** slot content reset via `structuredClone`; segment **references inside hull** are intentionally replaced each restore.

---

## 5. Regression preserved

| Gate | Result |
| --- | --- |
| `npm run check` | pass |
| `npm run selfcheck` | pass |
| `npm run bench:correctness` | pass |
| `npm run verify:bpsk2-ref` | pass |
| Pointer verify OPT-4.0 | [`d5d0opt40a-group-pointer-verify-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt40a-group-pointer-verify-2026-12-01.json) (frozen copy: `-opt40-frozen.json`) |
| Pointer verify OPT-4.1a | [`d5d0opt40a-group-pointer-verify-2026-12-01-opt41a.json`](../diagram-lab/benchmark-results/d5d0opt40a-group-pointer-verify-2026-12-01-opt41a.json) |

---

## 6. Bounded diagnostics (C/75, headless)

**Artifact:** [`d5d0opt41a-c75-closure-evidence-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41a-c75-closure-evidence-2026-12-01.json)

| Metric | Before (design) | After (closure move path) |
| --- | ---: | ---: |
| Active sheet `structuredClone` per preview | 1 | **0** |
| Unrelated block object replace | 74 | **0** (ref test) |
| `refreshSegment` closure size | ~15 | ~15 (unchanged) |
| `workingLookupBuilds` per preview | 1 (full sheet) | 1 (full sheet — global) |
| Full `flowNodes` / presentation rebind | per preview | per preview (**4.1b**) |

No full paced C/75 campaign in this package (OPT-4.1c).

---

## 7. Remaining global operations

| Gesture | Restore |
| --- | --- |
| Block move / group move | **Closure-local** |
| Shift+duplicate | Full sheet clone |
| Resize | Full sheet clone |
| Port drag | Full sheet clone |
| Full-project gestures | Full project parse |

| Layer (block move) | Global? |
| --- | --- |
| `buildGeometryWorkingLookup` | Yes — full sheet per preview |
| `rebindAfterProject` | Yes — browser preview path |
| `flowNodes` / `wires` / `labels` | Yes — full sheet computeds |

---

## 8. OPT-4.1b implications

- Stable `DiagramProject` / block refs enable incremental presentation.
- `rebindAfterProject` + full computeds remain primary paced cost until 4.1b.
- Do not interpret weak wall-clock improvement alone as failure of 4.1a.

---

## 9. Manual acceptance

**13/13 PASS** (LA1–LA13). Subjective: C25 fluid vs OPT-3.2; C50–C100 still delayed (see closeout report).

---

## 10. Changed files

| Path | Role |
| --- | --- |
| `gestureClosureLocal.ts` | Hull + in-place restore |
| `gestureGeometryContext.ts` | Preview moved-id context |
| `transaction.ts` | Closure vs clone restore branch |
| `DiagramStage.vue` | Set moved ids on block move |
| `editingInstrumentation.ts` | Closure counters |
| `opt41aSelfcheck.ts` | Differential + identity tests |
| `scripts/d5d0opt41a-c75-evidence.ts` | Bounded evidence artifact |