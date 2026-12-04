# D5d.0 — OPT-2.2 + M8 technical closeout (commit authorization pending)

**Date:** 30 Nov 2026  
**Prior commits:** OPT-2.1 `f04f325`, G3 `9898054`  
**This wave:** OPT-2.2 **`9bc94d1`**, M8 **`4073bfb`** (local; no push).  
**Manual:** OPT-2.2 **8/8**, M8 **5/5** (user).  
**Status:** Regression **PASS**.

---

## 1. Summary

| Package | Scope | Automated |
| --- | --- | --- |
| **OPT-2.2** | Resize + port drag → sheet-local baseline (with block drag) | Selfcheck + C2a |
| **M8** | `applyBlockPlacements` N≥1; G3 gap (same-owner / cardinality 1) | C2a `m8-same-owner-child-boundary` + selfcheck |

M8 classified as **pre-existing geometry gap** (G3 incomplete), not OPT-2.2 baseline regression.

---

## 2. Regression gates

| Gate | Result |
| --- | --- |
| `npm run check` | **PASS** |
| `npm run selfcheck` | **PASS** (OPT-2.1/2.2 hierarchical + M8 + G3) |
| `npm run bench:correctness` | **PASS** — **13** positive + **4** negative |
| `npm run verify:bpsk2-ref` | **PASS** |

Targeted: gesture baseline isolation, resize dedup path unchanged (OPT-1), G3, M8, hierarchical child preservation.

---

## 3. M8 — implementation (see detail doc)

**Doc:** [`d5d0-opt22-m8-wire-translation-investigation.md`](d5d0-opt22-m8-wire-translation-investigation.md)

| Item | Detail |
| --- | --- |
| API | `applyBlockPlacements(doc, placements)` — canonical N≥1 |
| `moveBlock` | `applyBlockPlacements` with one entry |
| `moveBlocksGroup` | Same (removed cardinality-one → `moveBlock` bypass) |
| Rigid wires | Manual Port↔Port, both owners in placement set, **equal** Δ per owner |
| `refreshAll` | **1** per placement op |
| Manual | **5/5** recorded in M8 doc |
| Fixture | `my-test1-m8-hierarchical-boundary.json` (G3 `my-test1.json` unchanged) |

**Δ(−40,−20)** on Boundary: exact expected polyline (§M8 doc).

---

## 4. OPT-2.2 — implementation

**Doc:** [`d5d0-opt2-2-resize-port-baseline-migration.md`](d5d0-opt2-2-resize-port-baseline-migration.md)

- `beginSheetLocalDocumentGesture()` — block, resize, port.
- `browserAdapter.beginBenchGesture()` — programmatic P4 alignment.
- No supported migrated gesture uses full-project preview parse or inactive deep clone (hierarchical selfcheck).

**Manual:** **8/8**.

---

## 5. Browser P4 spot-check (bounded)

**Artifact:** `diagram-lab/benchmark-results/d5d0opt22-p4-spotcheck-2026-11-30.json`  
**Protocol:** C/50, C/75; warmup **1**, samples **3**; instrumentation **OFF**; steps 60/40/30.  
**Driver:** `scripts/d5d0opt22-p4-spotcheck.ts` (`?benchmark&opt22spot=auto`).

### Per-step median (ms/step) vs frozen C2d.3 (29 Nov, n=5)

| Recipe | Operation | Historical | Spot 30 Nov | Note |
| --- | --- | ---: | ---: | --- |
| C/50 | blockDragPreview | 25.57 | 101.0 | n=3; includes rebind; not OPT-3 claim |
| C/50 | resizeBlock | 25.01 | 29.37 | wall/40 |
| C/50 | placePort | 20.36 | 25.94 | wall/30 |
| C/75 | blockDragPreview | 96.35 | 285.9 | n=3 |
| C/75 | resizeBlock | 92.79 | 108.2 | wall/40 |
| C/75 | placePort | 87.64 | 105.4 | wall/30 |

p95 from spot run: interpret cautiously (**n=3**).

**Purpose:** Pre-OPT-3 checkpoint, not full C2d.3 equivalence.

---

## 6. OPT-3 prerequisites (design invariants — not implementation)

1. Geometry depends on **transformation closure**, not UI origin.
2. Single- and multi-block translation share **`applyBlockPlacements`** semantics.
3. Equal endpoint displacements → rigid manual Port↔Port translate.
4. `fixed` protects against bad normalisation, not world lock.
5. Partial / unequal endpoint motion keeps established routing rules.
6. Stubs via port deltas **once** per placement.
7. Gesture previews remain **baseline-relative** (sheet-local where migrated).
8. Inactive documents and shared definitions **immutable** during preview.

---

## 7. Proposed commits (not created)

### Commit A — `D5d.0-OPT-2.2 resize and port sheet-local baseline`

| Include | Exclude |
| --- | --- |
| `DiagramStage.vue` (`beginSheetLocalDocumentGesture`, resize/port) | `geometry.ts` M8 |
| `browserAdapter.ts` (`beginBenchGesture`) | M8 harness/fixture |
| `gestureBaselineSelfcheck.ts` OPT-2.2 resize/port blocks | M8 block + imports |
| `opt22SpotAutobench.ts`, `BenchmarkCenterView.vue` (opt22spot) | |
| `scripts/d5d0opt22-p4-spotcheck.ts`, spot JSON | |
| `docs/d5d0-opt2-2-resize-port-baseline-migration.md` | M8 investigation |

### Commit B — `D5d.0-M8 canonical single and multi-block translation`

| Include |
| --- |
| `geometry.ts` (`applyBlockPlacements`) |
| `correctness*.ts`, `my-test1-m8-hierarchical-boundary.json` |
| `gestureBaselineSelfcheck.ts` M8 section |
| `docs/d5d0-opt22-m8-wire-translation-investigation.md` |

**Shared file:** `gestureBaselineSelfcheck.ts` — stage **Commit A** without M8 tail, **Commit B** adds M8.

This closeout report + arch doc updates: either Commit A docs only, or untracked until combined release.

---

## 8. Git status

Branch **ahead 13** through `4073bfb`. Performance regression tracked in [`d5d0-opt3-incremental-geometry-architecture.md`](d5d0-opt3-incremental-geometry-architecture.md) §2.

---

## 9. Authorization

OPT-2.2 + M8 commits **created** (§7). OPT-3.0 architecture doc delivered. No push.