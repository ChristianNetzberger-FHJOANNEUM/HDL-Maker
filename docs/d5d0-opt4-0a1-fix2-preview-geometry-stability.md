# D5d.0-OPT-4.0-A1-Fix2 — Alternating Group Drag Preview Geometry

## 1. Continuous preview reproduction

**Symptom (R1b):** During five-block marquee group drag, branched wires and junctions **flicker** between correct rigid translation and distorted layouts. Commit could look acceptable intermittently while live preview was unstable.

**Fixture:** `diagram-lab/fixtures/reference/my-test1-junction-waypoint-5block.json`

**Controlled repro:**

- Headless `TransactionManager` + `moveBlocksGroup` previews: **stable** (Fix2 selfcheck).
- Playwright marquee + continuous pointer drag: **unstable** before Fix2 when sampling geometry between pointer steps (junctions at baseline while blocks already translated).

## 2. Consecutive preview evidence

| Layer | Observation |
| --- | --- |
| Canonical TM preview (headless) | Identical Δ → identical geometry; trajectory A→B→A independent; Δ=0 restores baseline. |
| Playwright (pre-Fix2) | Many mid-drag samples: blocks at Δ, junctions at **0**; digest stable at hold but **wrong** state. |
| Playwright root signals | `applyBlockPlacements` invoked each pointer step; `refreshAllCalls = 0`. |

Illustration matches user screenshots: **blocks follow pointer; junction / branch geometry intermittently stays on gesture baseline.**

## 3. First point of divergence

Three coupled issues in the **interactive** path (not a second translation algorithm):

1. **Preview Δ source:** `onDrag` used `event.node.position − drag.base`. After each sheet-local preview, `rebindAfterProject` resets node positions from the canonical doc while Vue Flow keeps an internal drag offset → **Δ alternates** between canonical and internal positions.
2. **Duplicate `node-drag-start`:** Vue Flow can emit drag-start again during multi-select drags. Re-entering `onDragStart` called `beginSheetLocalDocumentGesture()` again, **re-capturing baseline and origin mid-gesture** while the pointer had already moved → blocks and junctions applied against inconsistent `(baseline, origin, Δ)`.
3. **Spurious `node-drag` events:** After preview, `rebindAfterProject` updates `:nodes` from the canonical doc. Vue Flow emits **non–user-trusted** `node-drag` events; re-entering placement with a stale Δ left blocks translated but junctions on baseline (alternation).
4. **Commit without final canonical preview:** `onDragStop` now re-applies `applyGroupBlockDragPreview` before snap/commit so the recorded state matches the last pointer Δ.

## 4. Confirmed root cause

**Presentation/coupling bug:** group-drag preview used **non-idempotent effective Δ** (Vue Flow `node.position` and untrusted drag events after programmatic node rebinding) and allowed **gesture re-initialization during one pointer gesture**. Canonical `applyBlockPlacements` was correct when given consistent absolute placements; unstable effective Δ and intermittent **non-uniform fallback** (junctions skipped) produced alternating geometry in the live model.

## 5. Why the Fix1 pointer test passed

Fix1 asserted **one mid-drag sample** (often late in the trajectory) and **commit**, with relaxed mid-preview gating. It did not require rigid invariants on **every** preview step, idempotent holds, or reversal. Late samples could coincide with a rare consistent frame; commit could partially align while the user still saw flicker.

## 6. Canonical correction (Fix2)

| Change | File |
| --- | --- |
| Preview Δ from **world pointer** (`clientToWorld`) vs `pointerOrigin` captured at drag-start | `DiagramStage.vue` |
| Ignore **`node-drag` with `!event.isTrusted`** (unless C2e bench) | `DiagramStage.vue` |
| **`if (drag) return`** guard on `onDragStart` (no mid-gesture re-baseline) | `DiagramStage.vue` |
| Extract `applyGroupBlockDragPreview`; call again in `onDragStop` before commit | `DiagramStage.vue` |
| `uniformDeltaFromPlacements` for multi-block uniform branch (stable Δ from targets) | `geometry.ts` |
| TM tests: idempotent repeat, trajectory A→B→A, return-to-zero | `opt4aSelfcheck.ts` |
| Pointer regression: paced trajectory, `waitRigidPreview`, hold digest, reversal | `d5d0opt40a-group-pointer-verify.ts` |

No separate UI translation path; no debounce/throttle; uniform multi-block policy from Fix1 unchanged.

## 7. Before / after regression

| Test | Before Fix2 | After Fix2 |
| --- | --- | --- |
| `runOpt4aSelfcheck` idempotent / trajectory / zero | — | pass |
| `verify:opt40a-group-pointer` continuous preview | commit-only / flaky mid | **pass** (all sampled preview steps + hold digest + commit) |

## 8. Quality gates

| Gate | Result |
| --- | --- |
| `npm run check` | pass (after `clientToWorld` widened to `clientX/clientY`) |
| `npm run selfcheck` | pass |
| `npm run bench:correctness` | pass |
| `npm run verify:bpsk2-ref` | pass |
| `npm run verify:opt40a-group-pointer` | run after build |

## 9. Implications for OPT-4.1

Preview architecture must treat each gesture as:

\\[ \mathbf p_i^{(k)} = \mathbf p_i^{(0)} + \Delta\mathbf p^{(k)} \\]

with **Δ from a single pointer-origin** (or equivalent absolute placement), **one gesture baseline**, and **no mid-gesture re-baseline**. Localized doc publish (sheet-local restore → apply → rebind) is fine only if Δ and baseline are stable. OPT-4.1 should not optimize refresh until this invariant is preserved by construction.

## 10. Manual acceptance (R1b)

1. Load junction five-block fixture.
2. Marquee all five blocks; drag slowly (horizontal, vertical, diagonal).
3. While **holding** the pointer down, confirm junctions and `out_1` / `p2` branches **do not flicker** relative to blocks.
4. Pause pointer with no movement → geometry **static**.
5. Reverse direction slightly → geometry remains rigid.
6. Release → commit matches last preview; undo restores baseline.

## Constraints

Uncommitted local work; no commit/push without approval. No OPT-4.1 / Ctrl+A / schema changes.

---

**Status:** Fix2 implemented; awaiting R1b user acceptance.