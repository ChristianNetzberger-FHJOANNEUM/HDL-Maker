# D5d.0-OPT-4.0-A1-Fix3 — Partial Group Translation and Connectivity Preservation

## 1. Reproduction evidence

**R3 failure (Fix2 accepted 19/20):** Marquee-select **two or three blocks** (including both circles), uniform group drag → blocks and **some junctions** translated, but **segment endpoints disconnected** from stationary junctions.

**Canonical repro (before fix):** `moveBlocksGroup` on `blk_8e781fac9f8f` + `blk_077fbebbb5f1` with Δ=(30,20):

- `jnc_c12b9e91209d` translated by **(30,20)** (should stay fixed).
- **2** segment endpoint gaps (>0.5 px) vs port/junction anchors.

**Classification:** **B — canonical geometric endpoint inconsistency** (topology IDs unchanged). Not presentation-only.

## 2. Confirmed root cause

Fix1’s uniform branch gated only on:

- `moved.size > 1`, and
- shared placement Δ.

That conflates **uniform group displacement** with **rigid connected-component eligibility**.

`junctionMovableWithUniformGroup` treated junction–junction segments as “no port off moved set”, so junctions on paths between **moved** and **stationary** block anchors were **rigid-translated** while peer segments to stationary ports were skipped or left stale → visible gaps.

## 3. Canonical correction

Introduce `placementClosureFullyOnMovedBlocks` (`geometryDependencyIndex.ts`):

- Collect block IDs from **port endpoints** on every segment in `blockPlacementRefreshClosure`.
- The **multi-block rigid branch** (`translateBranchedWiresForUniformGroup` + refresh skip) runs **only if every such block ⊆ moved**.

Otherwise: **partial placement path** (stubs, Port↔Port rigid when eligible, **incremental `refreshSegment`** on closure) — preserves pre-Fix1 partial semantics with connectivity.

| Case | Policy |
| --- | --- |
| All 5 blocks | Rigid closure (Fix1+Fix2) |
| Proper subset | Refresh/adapt; junctions on mixed anchors **not** rigid-translated |

No UI-specific algorithm.

## 4. Before / after regression

| Check | Before Fix3 | After Fix3 |
| --- | --- | --- |
| Two-circle canonical gaps | 2 | **0** |
| `jnc_c12b9e91209d` Δ | (30,20) | **(0,0)** |
| 31 subset selfcheck | — | **31/31 pass** |
| Full 5-block rigid + Fix2 | pass | **pass** |
| Pointer partial cases | — | **pass** |

## 5. All 31 subset results

Executed in `runOpt4aSubsetSelfcheck` (Δ=(13,-9) per case):

- **31/31** topology preserved.
- **31/31** stationary blocks unchanged.
- **31/31** `assertSegmentEndpointConsistency` pass.
- **1/1** full five-block subset: full rigid translation invariant.

## 6. Interactive pointer regression

`verify:opt40a-group-pointer` extended:

| Case | Check |
| --- | --- |
| Full marquee (5) | Fix2 preview invariants + rigid commit |
| Both circles | `endpointGaps === 0` |
| Two rects | `endpointGaps === 0` |
| Mixed pair / three / four | `endpointGaps === 0` |

Artifact: `d5d0opt40a-group-pointer-verify-2026-12-01.json` (includes `partialCases`).

## 7. Quality gates

| Gate | Result |
| --- | --- |
| `npm run check` | pass |
| `npm run selfcheck` (incl. 31 subsets) | pass |
| `npm run bench:correctness` | pass |
| `npm run verify:bpsk2-ref` | pass |
| `npm run verify:opt40a-group-pointer` | pass |

## 8. OPT-4.1 implications

Preview still uses sheet-local baseline + absolute pointer Δ (Fix2). Placement must decide **rigid vs refresh** from **closure block anchors**, not selection count alone. Mutation closure = moved blocks → placement closure → per-segment refresh unless **fully closed on moved anchors**.

## 9. Manual acceptance

1. Load junction five-block fixture.
2. **R3:** Marquee **two circles only**; drag → no gaps at junctions tied to stationary blocks.
3. Repeat with 2 rects, 3 mixed, 4 blocks.
4. **R1 full group** + **R1b preview stability** (regression).
5. Single-block drag unchanged.

## 10. Working tree / limitations

- Local changes, no commit without approval.
- Subset tests use one Δ per case (documented tolerance `OPT4A_RIGID_TOL` / endpoint `0.5` px).
- Inactive hierarchical docs unchanged (root sheet only).

---

**Status:** Fix3 **accepted** (20/20). Closeout: [`d5d0-opt4-0a-closeout-report.md`](d5d0-opt4-0a-closeout-report.md).