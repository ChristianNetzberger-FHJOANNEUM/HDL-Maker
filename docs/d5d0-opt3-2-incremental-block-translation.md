# D5d.0-OPT-3.2 — Incremental block translation

**Status:** Accepted for closeout — see [`d5d0-opt3-2-closeout-report.md`](d5d0-opt3-2-closeout-report.md) (working tree, commit pending).  
**Performance diagnostic:** [`d5d0-opt3-2d-browser-bottleneck-attribution.md`](d5d0-opt3-2d-browser-bottleneck-attribution.md) (OPT-3.2-D, R10 sticky drag).  
**Path triage:** [`d5d0-opt3-2t-pointer-vs-p4-path-triage.md`](d5d0-opt3-2t-pointer-vs-p4-path-triage.md) (closure vs label `liveEnds`; not a second `refreshAll`).  
**Label architecture:** [`d5d0-opt3-2l-label-geometry-hot-path.md`](d5d0-opt3-2l-label-geometry-hot-path.md) · **Fix:** [`d5d0-opt3-2l-fix-canonical-label-placement.md`](d5d0-opt3-2l-fix-canonical-label-placement.md).  
**Depends on:** OPT-3.1 `35327f3`, M8 `4073bfb`, G3 `9898054`.

---

## 1. Implementation summary

`applyBlockPlacements()` default path (production):

1. OPT-3.1 scoped capture, stub translation, rigid-wire handling (unchanged).
2. **`blockPlacementRefreshClosure`** — segments incident on moved blocks’ ports, expanded across **junction peers** (BFS).
3. **`refreshSegmentsById`** — canonical `refreshSegment` per closure member, deterministic id order.
4. **No `refreshAll`** on the block-placement hot path.

Test-only **`setBlockPlacementRefreshModeForTests('full')`** restores legacy full refresh for differential comparison (`opt32Selfcheck.ts`).

---

## 2. Affected dependency closure

| Seed | Expansion |
| --- | --- |
| Moved block IDs | All ports via `portsByBlockId` |
| Ports | Incident segments via `segmentsByPortId` |
| Junction endpoints | Peer segments via `segmentsByJunctionId` (transitive queue) |

**Not included:** same-net segments without shared port/junction attachment; presentation-only objects; inactive sheets.

### C/75 bench (single `blk_0` move, stubs wiring)

| Metric | Value |
| --- | ---: |
| Blocks / ports / segments (sheet) | 75 / 1125 / 1125 |
| Moved blocks | 1 |
| Captured port anchors | 15 |
| Refresh closure (direct+junction) | **15** |
| `refreshSegment` per placement | 15 |
| `refreshAll` per placement | **0** |

C/50 single-block move: closure **4** segments (375 total on sheet).

The **75:1** segment ratio (1125:15) motivates the optimisation; **closure size is data-dependent**, not fixed at 15.

---

## 3. Global vs incremental refresh policy

| Operation | Block placement (OPT-3.2) | Resize / port drag | Load / import / safety |
| --- | --- | --- | --- |
| Geometry refresh | **Closure only** | Full `refreshAll` (OPT-3.3/3.4) | Full sheet |

**Remaining global steps per block-drag preview:** sheet-local baseline restore (OPT-2), full **working lookup** rebuild (OPT-3.1b), document rebind (OPT-4).

---

## 4. Differential verification

`opt32Selfcheck.ts` compares **incremental** vs **full** refresh after identical placements:

- **Blocks:** JSON equality (all blocks).
- **Closure segments:** JSON equality per segment id in pre-move topology closure.

**Known limitation:** Full `refreshAll` also runs `normalizeManualWireGeometry` on **unaffected** segments (~112 of 375 on C/25 in a sample probe). Those segments are **outside** the block-placement closure and **unchanged** under incremental refresh. This matches treating incremental as **skipping unnecessary global normalisation**, while closure geometry is **bit-identical** to full refresh for the same segment set.

Fixtures exercised: C/25, C/50, C/75; G3 group; M8 child boundary; multi-block equal-Δ.

`npm run bench:correctness` (C2a 13+4): pass (unchanged harness paths).

---

## 5. Compact Node performance (same process, instrumentation ON for segment counts)

60 sheet-local previews, block `blk_0`, recipe C/75 seed 1:

| Mode | Total wall ms (60 steps) | `refreshSegmentCalls` (instrumentation) | `segmentsProcessedOnRefreshAll` |
| --- | ---: | ---: | ---: |
| Incremental (OPT-3.2) | ~470 | 900 (15×60) | 0 |
| Full refresh (test mode) | **~652** | 67500 (1125×60) | 67500 |

Ratio (this Node probe, C/75, 60 previews): incremental **~29% faster** total gesture wall time vs test full-refresh — dominated by segment refresh count; baseline restore and lookup unchanged.

Single-gesture incremental sample: **~192 ms / 60 previews** on C/50 vs prior OPT-3.1-class with full refresh substantially higher on C/75 per-step work (refresh dominates).

**Browser checkpoint (OPT-3.2-D, 30 Nov 2025):** Programmatic P4 C/75 **~10.8 ms/step** (incremental build) vs **~104 ms/step** (OPT-3.1 `35327f3` geometry build); pointer drag sample **~1416 ms/step** on same incremental build — see attribution doc. **R10 stickiness is not explained by sync P4 alone.**

---

## 6. GDI / gesture lifecycle

Unchanged from OPT-3.1: topology index **1× build**, **60× reuse** across 60 topology-invariant previews; working lookup **60× rebuild**; invalidation on topology change in gesture (shift-duplicate + move).

---

## 7. Known limitations

1. **Unequal multi-block displacement** — partial endpoint semantics rely on closure + existing `refreshSegment` (validated via differential on equal-Δ multi-block; extend tests as new fixtures appear).
2. **Unaffected segment normalisation** — incremental does not mirror benign full-sheet normalise-on-refresh side effects (documented above).
3. **Auto-routed nets** — closure is port/junction incidence; if a future case needs net-wide auto-reroute beyond incidence, closure rules must expand (no such diff observed in current C2a/G3/M8 set).
4. **Resize / port drag** — still global `refreshAll`.

---

## 8. Manual acceptance checklist

- [ ] Single-block drag on `my-test1` — wires and labels track as before M8/OPT-3.2 era.
- [ ] G3 group selection translate — fixed waypoints (product path).
- [ ] M8 child **Boundary** block — rigid internal wire.
- [ ] Multi-block drag equal movement — internal wires rigid.
- [ ] Shift-duplicate + drag — no stale geometry after cancel/commit.
- [ ] Undo/redo after block move commit.

---

## 9. Prerequisites for OPT-3.3 / OPT-3.4

- Reuse closure planner pattern for resize (port anchor + dimension seeds) and port drag (single-port seed).
- Retain test-only full-refresh differential mode until OPT-3.5 consolidation.
- Optional: idempotent full-refresh normalisation policy to align unaffected segments (separate hygiene task).

---

## 10. Regression gates (this delivery)

| Gate | Result |
| --- | --- |
| `npm run check` | pass |
| `npm run selfcheck` | pass (`runOpt32Selfcheck`) |
| `npm run bench:correctness` | pass |
| `npm run verify:bpsk2-ref` | pass |

**Local OPT-3.1 checkpoint:** `35327f38c53abc5eabf4ba962f1e291ace545768` — OPT-3.2 changes sit **on top**, uncommitted.