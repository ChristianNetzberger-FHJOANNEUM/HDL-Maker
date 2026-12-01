# D5d.0-OPT-4.0-A1-Fix1 — Interactive Branched Wire Translation Failure

## 1. User acceptance result (input)

OPT-4.0-A1/A2 was not accepted: **R1** (five-block marquee group drag) failed; R2–R8 passed. Branched structures (`out_1`, `p2`) and **junctions** deformed while long Port↔Port `out_2` appeared rigid.

## 2. Reproduction evidence

**Fixture (unchanged original on disk):** `diagram-lab/fixtures/reference/my-test1-junction-waypoint-5block.json`  
5 blocks, 4 junctions, 20 segments.

**Headless before fix** (`moveBlocksGroup` on all five blocks, Δ=(50,40)):

- Junctions: **not** translated.
- 10/20 segments rigid, 10/20 distorted (closure segments re-pinned via `refreshSegment` on stale junction coords).
- Port↔Port `seg_2f5be285e404` showed **2×Δ** (double `translateSegmentGeometry`).

**After fix (same headless recipe):** 20/20 segments rigid, 4/4 junctions translate by Δ.

**Playwright (production build, marquee + group drag):**  
Artifact: `diagram-lab/benchmark-results/d5d0opt40a-group-pointer-verify-2026-12-01.json`  
Committed geometry: rigid Δ(50,30) on all blocks, junctions, and 20 segments; `refreshAllCalls=0`; undo restores home.

## 3. Execution path comparison

| Stage | Interactive pointer gesture | Headless / TM preview |
| --- | --- | --- |
| Selection | Marquee on `.stage` (blocks-only policy) | Explicit block id set |
| Placement API | `onDrag` → `edits().preview` → `moveBlocksGroup` | `moveBlocksGroup` / `applyBlockPlacements` |
| Commit | `onDragStop` → `snapBlocks` → history | `TransactionManager.commit` |
| Geometry policy | **Same** `applyBlockPlacements` | **Same** |

No separate UI-only translation algorithm was introduced. Divergence was **not** “headless vs pointer API”, but **incomplete canonical placement policy** plus **post-commit snap** breaking uniform Δ.

## 4. First geometry divergence (before fix)

1. **During `applyBlockPlacements` (multi-block uniform Δ):** junctions left unchanged; branched segments received `refreshSegment` and were pulled to old junction coordinates.
2. **Double translation:** stub / Port↔Port rigid pass ran first, then `translateBranchedWiresForUniformGroup` translated the same segments again (2×Δ on `out_2`).
3. **After pointer commit (snap on):** `snapBlocks` called `moveBlock` per block → per-block incremental refresh destroyed rigid group geometry even when preview was correct.

## 5. Confirmed root cause

1. **Missing OPT-4.0-A1 uniform multi-block branch** in `applyBlockPlacements`: translate movable junctions + rigid-translate closure segments; skip incremental refresh on those ids (`diagram-lab/src/core/geometry.ts`).
2. **Ordering bug:** uniform branch must **replace** stub/Port↔Port passes when `uniformPlacementDelta` and `moved.size > 1` (avoids 2×Δ).
3. **Commit snap:** `snapBlocks` with multiple ids must apply one **leader-derived** snap Δ via `moveBlocksGroup`, not per-block `moveBlock` (`diagram-lab/src/core/edit.ts`).

Interactive and headless share one canonical path; the interactive failure matched headless distortion once the fixture and full selection were exercised.

## 6. Why existing tests did not detect the defect

- No `opt4a` regression or junction-waypoint fixture was wired before this fix.
- OPT-3.2 differential tests used G3 (no junctions) and bench stubs, not branched junction graphs.
- No Playwright marquee **group** drag test; C2e covered single-block drag on generated recipes only.

## 7. Implementation summary

| File | Change |
| --- | --- |
| `geometry.ts` | `translateBranchedWiresForUniformGroup`; gate stub/Port↔Port when uniform multi-block; skip `refreshAll` for that case in full-refresh test mode. |
| `edit.ts` | Multi-block `snapBlocks` uses leader snap Δ + `moveBlocksGroup`. |
| `opt4aSelfcheck.ts` | Headless + TM preview/commit invariants on junction fixture. |
| `correctnessFixtures.ts` | Loader + ids for junction fixture. |
| `c2eBenchDriver.ts` | Fixture load, world/client coords, geometry baseline verify, selection count. |
| `scripts/d5d0opt40a-group-pointer-verify.ts` | Bounded Playwright regression. |
| `package.json` | `verify:opt40a-group-pointer` script. |

**Tolerance:** `OPT4A_RIGID_TOL = 0.02` (document/float).

## 8. Regression results

| Test | Before fix | After fix |
| --- | --- | --- |
| Headless 5-block Δ on junction fixture | 10/20 rigid, junctions static | 20/20 rigid, 4/4 junctions |
| `npm run selfcheck` (incl. `runOpt4aSelfcheck`) | N/A (new) | **pass** |
| `npm run verify:opt40a-group-pointer` | N/A (new) | **pass** |

New test is designed to fail on pre-fix geometry (verified during development via double-Δ and junction-pin behavior).

## 9. Quality gates

| Gate | Result |
| --- | --- |
| `npm run check` | pass |
| `npm run selfcheck` | pass |
| `npm run bench:correctness` | pass |
| `npm run verify:bpsk2-ref` | pass |
| `npm run verify:opt40a-group-pointer` | pass |

Full browser performance benchmark suite was **not** run (per work order).

## 10. Manual acceptance instructions (R1)

1. Load `my-test1-junction-waypoint-5block.json` (or your saved equivalent).
2. **Select** tool; marquee all **five** blocks (empty canvas drag).
3. Drag any selected block by a clear Δ (e.g. ~50 px); confirm **preview** keeps `out_1` / `p2` branch shape and junctions move with blocks.
4. Release; confirm committed geometry unchanged in shape (only translated).
5. Undo → geometry restores; Save/Reload → stable.
6. Re-run R2–R8 spot checks (single block, circles, ESC, undo/redo, hierarchy).

## 11. Limitations

- Playwright mid-drag geometry sample may lag sheet-local preview while the pointer is down; **commit** invariants are what the automated pointer test asserts.
- Partial selection (subset of a branched component) still uses incremental refresh where ports off the moved set remain fixed — by design (R2–R8).
- Full-diagram move without marquee (future A3 / Ctrl+A) is out of scope.

## 12. Working tree status

Changes are **local and uncommitted** (no git commit/push unless explicitly approved). Prior uncommitted work preserved.

---

**Status:** Fix and regressions implemented; awaiting user re-acceptance of R1 and OPT-4.0-A1/A2.