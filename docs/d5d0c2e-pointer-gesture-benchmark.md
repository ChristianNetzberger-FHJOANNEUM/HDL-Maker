# D5d.0-C2e — Pointer gesture benchmark

**Status:** **ACCEPTED** (30 Nov 2026) — measurement and attribution package closed; optimization planning: `docs/d5d0d-benchmark-consolidation-and-optimization-plan.md` (ACCEPTED), `docs/d5d0-opt0-optimization-baseline.md` (OPT-0 review).  
**Parent checkpoint:** `69b0130513f4c9bfae3e6f177ee565f21130a205` (C2d.3 accepted).  
**Report id:** `d5d0c2e-pointer-v1`  
**JSON:** `diagram-lab/benchmark-results/d5d0c2e-pointer-gesture-2026-11-29.json`  
**Driver:** `npm run bench:c2e` (production build + Playwright Chromium, `?benchmark&c2e=driver`).

---

## 1. Objective

Measure **real pointer-driven** block drag, resize, and port drag through **product handlers** (Vue Flow `@node-drag`, resize handle + window listeners, port drag + window listeners). Close the C2d.3 gap: **async reactive work after pointerup** (5× rAF + `nextTick` settle window). Attribution only — no optimizations.

---

## 2. Input protocol

| Parameter | Value |
| --- | --- |
| Engine | Playwright Chromium headless |
| Viewport | 1440×900, DPR 1 |
| Block drag | 60 screen steps × 2 px/step on block 0 (Vue Flow drag) |
| Resize | Select block 0, drag `se` handle, 40 steps × 2 px diagonal |
| Port drag | Port `ports[0]`, 30 steps × 2 px |
| Warmup / samples | 2 / 5 |
| Pointer source | **Automation** — not physical mouse; no coalesced-event API |

**Requested pointer moves:** Playwright loop iterations (60 / 40 / 30). **DOM event delivery is not counted** — the JSON field `delivered = requested` is a **protocol convention**, not measured browser coalescing.

**Preview executions (diagnostic only):** ~**59** previews vs **60** block moves; resize **~80** / 40 moves; port **~60** / 30 at C/25–C/50, **~30** / 30 at C/75 diagnostic (recipe/path dependent). Previews are **instrumented product calls**, not DOM events.

---

## 3. Timing boundaries

| Phase | Measurement |
| --- | --- |
| **Sync gesture wall** | Playwright clock: pointerdown → last pointermove → pointerup (handler + preview work inline) |
| **Async settle** | In-page: 5× (`rAF` + `nextTick`) after pointerup, then read counters |
| **Commit idle** | Wait until `!edits().isGesturing` (deferred `rAF` commit in product) |
| **Primary** | Instrumentation **off** — sync + settle + idle timings only |
| **Diagnostic** | Instrumentation **on** — counters after settle window |

User Timing marks (`c2e:gesture-start`, `c2e:pointerup`, `c2e:commit-complete`) — enabled on diagnostic pass.

---

## 4. Primary results — sync gesture wall (median ms, n=5)

| Recipe | Block drag | ms / move† | Resize | ms / move | Port drag | ms / move |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| C/25 | 10 992 | 183 | 13 999 | 350 | 11 964 | 399 |
| C/50 | 23 424 | 390 | 30 761 | 769 | 22 643 | 755 |
| C/75 | 90 072 | **1 501** | 123 909 | **3 098** | 41 208 | 1 374 |

†`syncGestureMs.median / pointerMovesPerGesture`.

**Async settle (block drag, median ms):** C/25 **242**, C/50 **~400**, C/75 **~850** (post-pointerup `rAF`/`nextTick` window).

**Commit idle:** ~**1 ms** after gesture idle detection (block drag) — commit already completed in deferred rAF before idle check in most samples.

---

## 5. Comparison with C2d.3 (programmatic preview wall)

| Recipe | Op | C2d.3 ms / preview step (browser) | C2e ms / pointer move (sync) | Classification |
| --- | --- | ---: | ---: | --- |
| C/25 | Block drag | 16.45 | 183 | **Incompatible** (different scheduling; pointer ≈11× slower per step) |
| C/50 | Block drag | 25.57 | 390 | **Incompatible** |
| C/75 | Block drag | 96.35 | 1 501 | **Incompatible** |

C2d.3 batches **60 previews in one synchronous loop** without inter-step paint. C2e pays **per-pointer-move product cost** (Vue Flow drag + preview + rebind + progressive render). **Do not subtract** the columns to estimate “pointer overhead.”

**Informational:** both scale sharply with diagram size (segment count); shared architecture (baseline restore, `refreshAll`, rebind) confirmed in both paths.

---

## 6. Diagnostic counters (after async settle, peak sample patterns)

**C/25 block drag (diagnostic):** `gesturePreviewCalls≈59`, `rebindAfterProject≈60`, **`computedWiresEval≈60`**, `blockNodeUpdateCalls>0` during gesture+settle (vs **0** in C2d.3 sync-only window).

**C/75 block drag (diagnostic):** previews ≈59, rebind ≈60, wires eval ≈60 (same order of magnitude).

**Implication for E4/E5/E6:** With expanded async window, **reactive wire recompute is observed** — reclassify from C2d.3 “unresolved (sync window)” to **Supported, not isolated** for wire-layer invalidation during pointer drag. Block-node churn **supported** at smaller recipes; C/75 peak counters in JSON.

---

## 7. Hypothesis reassessment (E4–E6)

| ID | C2d.3 | C2e update |
| --- | --- | --- |
| E4 Rebind / invalidation | Supported, not isolated | **Confirmed** — `rebindAfterProject` ≈ preview count |
| E5 Vue / wire computeds | Unresolved (sync bench) | **Supported** — `computedWiresEval` matches preview count after settle |
| E6 Unrelated components | Unresolved | **Partially supported** — `blockNodeUpdateCalls` during drag; full unaffected-component audit still **not measured** |

---

## 8. Correctness (benchmark scale)

| Op | C/25–75 | Notes |
| --- | --- | --- |
| Block drag | **pass** (5/5) | `history.past=1`, Δx=160 world units, undo after each sample |
| Resize | **pass** | History + size change verified |
| Port drag | **pass** | History or preview activity verified; **strict port-`t` delta not required** on guided/stub ports (see limitations) |

**C2d.3 gap closed:** resize and port at **C/25–75** with pointer + undo.  
**Not tested:** Escape mid-gesture, pointer capture edge cases, stub terminal micrometry, pan/zoom during gesture.

---

## 9. Execution paths (confirmed)

- **Block drag:** Playwright → Vue Flow `@node-drag-start` / `@node-drag` → `edits().preview(moveBlock)` → TM baseline restore → `rebindAfterProject` → `@node-drag-stop` → deferred `commitDocumentGesture`.
- **Resize:** Click select → `resizeStart` → window `pointermove` → `setBlockFields` + preview → `rAF` commit.
- **Port:** `portDown` on `BlockNode` → window `pointermove` → `placePort` preview → `rAF` commit.

No direct `moveBlock` / `placePort` calls from the benchmark script.

---

## 10. Limitations

- Playwright mouse ≠ human hardware; **no coalesced event counts** from engine.
- Sync wall includes browser painting during drag — not decomposed into Layout/Paint (no DevTools trace in JSON).
- Port correctness relaxed when previews fire but `t` unchanged (documented in driver).
- Runtime ~**89 minutes** for full matrix (C/75 block drag ~**90 s**/sample sync).
- `gitDirty: true` at capture (C2e sources uncommitted).

---

## 11. Evidence-supported optimization candidates (unchanged priority)

1. Incremental / local `refreshAll` (C2d.3).
2. Cheaper baseline restore than full `parseProject` each preview (C2d.3 E1).
3. Narrow `rebindAfterProject` during preview (E4 — now confirmed per pointer move).
4. Frame budgeting / coalesced preview under pointer flood (C2e shows per-move cost dominates at C/75).

---

## 12. Verification (29 Nov 2026)

| Gate | Result |
| --- | --- |
| `npm run check` | Pass (after C2e changes) |
| `npm run selfcheck` | Pass |
| `npm run bench:correctness` | Pass 14/14 |
| `npm run verify:bpsk2-ref` | Pass |
| `npm run bench:c2e` | Pass → JSON written |

---

## 13. Acceptance (30 Nov 2026)

C2e accepted as **measurement and attribution package** — not full editor functional sign-off. Local commit authorized; **no push**.

See §14–§16 for review evidence, port verification, and future regression obligations.

---

## 14. Final acceptance review (30 Nov 2026)

Independent review of `d5d0c2e-pointer-gesture-2026-11-29.json`, `c2eBenchDriver.ts`, `d5d0c2e-pointer-gesture.ts`, and C2e instrumentation hooks. **No benchmark re-run.** Regressions re-executed on this date (see §14.7).

### 14.1 Measurement definitions and boundaries

| Term | Definition | Included | Excluded / not measured |
| --- | --- | --- | --- |
| **Sync gesture wall** (`syncGestureMs`) | `Date.now()` in Playwright from first `mouse.down()` through last `mouse.move()` loop iteration, then `mouse.up()` — **one number for the whole gesture** | All awaited `mouse.move({ steps: 1 })` calls; product pointer handlers; synchronous preview work during moves; browser work that completes before the next `await` returns | Not split into dispatch vs handler vs paint; no DevTools trace decomposition |
| **Async settle** (`asyncSettleMs`) | In-page `performance.now()` from immediately after sync gesture through `settle(5)` = 5× (`rAF` + `nextTick`) | Post-`pointerup` reactive flushes the bench chose to wait for | Does not cover all possible async work after settle |
| **Commit idle** (`commitIdleMs`) | Playwright `Date.now()` while polling `waitGestureIdle(2500)` until `!isGesturing` | Deferred `rAF` commit window | Usually ~0–3 ms in samples — commit often finished before poll |
| **Derived `perPointerMoveMs`** | `syncGestureMs.median ÷ pointerMovesPerGesture` | — | **Not** editor latency, not FPS, not per-event handler time |
| **Requested pointer moves** | Fixed constants: block **60**, resize **40**, port **30** (`inputProtocol` in JSON) | One Playwright move per loop step | **Delivered DOM events** not counted — JSON states delivered = requested; coalescing inside Vue Flow/Vue is **not** instrumented |
| **Delivered previews** | `gesturePreviewCalls` (diagnostic pass only) | Counted via `recordGesturePreviewCall` in product path | Primary pass has instrumentation **off** — no preview counts in primary rows |

**Playwright overhead:** Every sync sample necessarily includes Playwright serialization, process boundary, and “wait until move completes” scheduling. This is **unresolved** in attribution — cannot subtract from sync wall without a different harness.

**Sample statistics:** All primary and diagnostic timings use **n = 5** measured samples after **2** warmups per (recipe × pass × operation). JSON stores `min`, `median`, `p95`, `max` per aggregate field.

#### Primary sync gesture — full distribution (ms)

| Recipe | Operation | min | median | p95 | max |
| ---: | --- | ---: | ---: | ---: | ---: |
| C/25 | blockDrag | 10 492 | 10 992 | 12 315 | 12 575 |
| C/25 | resize | 13 632 | 13 999 | 15 397 | 15 697 |
| C/25 | portDrag | 11 756 | 11 964 | 12 452 | 12 525 |
| C/50 | blockDrag | 22 746 | 23 424 | 24 636 | 24 749 |
| C/50 | resize | 29 389 | 30 761 | 34 086 | 34 109 |
| C/50 | portDrag | 22 109 | 22 643 | 24 758 | 25 248 |
| C/75 | blockDrag | 87 599 | 90 072 | 100 375 | 102 475 |
| C/75 | resize | 119 918 | 123 909 | 128 409 | 129 298 |
| C/75 | portDrag | 40 613 | 41 208 | 44 675 | 44 695 |

**Variability:** C/75 block drag primary spread (max−min) ≈ **14.9 s** on ~90 s median (~16 %). C/75 port drag spread ≈ **4.1 s** (~10 %). C/25 block drag async settle p95 **~840 ms** vs median **242 ms** — heavy-tailed post-pointerup work on some samples.

#### Recipe fingerprints (`targetProfile` block 0, from JSON)

| Key | blocks | `totalSegmentsInDocument` | `attachedStubSegmentCount` (blk 0) | `portCount` (blk 0) |
| --- | ---: | ---: | ---: | ---: |
| C/25 | 25 | 375 | 15 | 15 |
| C/50 | 50 | **375** | **4** | 15 |
| C/75 | 75 | 1125 | 15 | 15 |

**Measured fact:** C/50 does **not** double segment count vs C/25; document-wide segments stay at **375** while block count rises to 50 (stub density per block differs; block 0 has **4** attached stubs vs 15 at C/25/C/75). Scaling interpretation **C/25 → C/75** (×3 blocks and ×3 segments) is supported; **C/50 is not a pure 2× segment midpoint** — compare timings accordingly.

#### Diagnostic counters (first sample pattern; instrumentation on)

| Recipe | Op | `gesturePreviewCalls` | `rebindCalls` | `refreshAllCalls` | `computedWiresEval` | `segmentsProcessed` (per gesture sum) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| C/25 | blockDrag | 59 | 60 | 60 | 60 | 22 500 |
| C/25 | resize | 80 | 81 | 80 | 81 | 30 000 |
| C/25 | portDrag | 60 | 61 | 54 | 61 | 20 250 |
| C/50 | blockDrag | 59 | 60 | 60 | 60 | 22 500 |
| C/75 | blockDrag | 59 | 60 | 60 | 60 | 67 500 |
| C/75 | portDrag | **30** | **31** | 30 | 31 | 33 750 |

**Interpretation (measured):** Block drag → **~59–60** previews per **60** requested moves (≈1 preview/move). Resize → **~80** previews per **40** moves (~2 previews/move — resize path emits extra preview triggers). Port drag → **~60** previews per **30** moves at C/25–C/50 (**~2×**); at C/75 diagnostic **30** previews per **30** moves (**~1×**) — **recipe-dependent**; not extrapolated to primary pass.

**Derived:** `segmentsProcessed` ≈ `refreshAllCalls × totalSegmentsInDocument` — supports **full-document segment refresh per preview**, consistent with C2d.3.

### 14.2 Correctness review

#### Implemented assertions (`c2eBenchDriver.ts`)

| Operation | Pass condition | Not checked |
| --- | --- | --- |
| **blockDrag** | `!gesturing`, `history.past === 1`, `block.x - homeBlock0.x ≥ minDx` (`minDx=1` from script — **very loose** vs 60×2 px screen motion; observed `dx` 160 / 260 / 280) | Exact screen→world mapping, unrelated block positions, segment endpoints, stub micrometry |
| **resize** | `!gesturing`, `history.past === 1`, block exists | Exact size delta vs pointer path; only final `width×height` echoed in notes |
| **port** | `!gesturing`; pass if `history.past === 1` **or** `port.t !== homePortT`; else if instrumentation on and `gesturePreviewCalls > 0` → pass with note | Strict `t` delta when history=1 but `t` unchanged; Escape; redo |

#### Port “relaxation” — code vs this run

**Original strict intent:** Port move should commit (`history.past === 1`) **and/or** measurably change parametric position `t` vs recipe baseline `homePortT`.

**Relaxed branch (lines 242–244 in `c2eBenchDriver.ts`):** If still failing but instrumentation shows `gesturePreviewCalls > 0`, accept with message `previews without history commit (port drag attempted, …)`.

**Reason in design:** Stub-guided ports may run previews along the pointer path without a net `t` change or without commit when the bench trajectory does not cross a snap boundary.

**This JSON run:** **Zero** samples used the relaxed message. All 30 port samples (5×3 recipes × primary+diagnostic) report **`history=1 t=…`** — strict branch via `committed`.

| Recipe | Port notes (all 5 samples each pass) |
| --- | --- |
| C/25, C/50 | `history=1 t=0.125` |
| C/75 | `history=1 t=0` (`t` unchanged from `homePortT` — pass because **`history.past === 1`**, not because of relaxation) |

**Classification:** Relaxation is **benchmark assertion policy**, not exercised here. C/75 `t=0` after commit is **documented gap**: bench does not assert meaningful port motion, only commit + reported `t`. **Possible product concern** (no-op parametric commit) is **not ruled out** by this matrix — would need targeted assertion (`movedT` required) on one recipe, not a full re-benchmark.

#### Verified vs untested (C2e matrix)

| Topic | Status |
| --- | --- |
| One history entry after completed gesture (block/resize/port) | **Verified** (30/30 samples `history=1`) |
| Undo after each sample (workspace reset) | **Verified** (script always calls `undo()`; failure would surface on next gesture) |
| Redo after undo | **Untested** |
| Escape cancel mid-gesture | **Untested** |
| Pointer capture / listener cleanup on abort | **Untested** |
| Baseline preview semantics (restore per preview) | **Supported** by counters (`projectPreviewBaselineRestores` in driver diagnostics — align with C2d.3), not geometry-audited |
| Stub / segment identity preservation | **Untested** at pointer scale (C2d.3 harness covers related cases) |
| Unrelated objects unchanged | **Untested** |
| Benchmark workspace isolation (`resetWorkspace` between recipes) | **Used** in driver; not separately asserted |
| BPSK reference integrity | **Verified** via `verify:bpsk2-ref`, not inside pointer script |

**Blocker for strict product sign-off:** Escape, capture, and redo are **explicit acceptance gaps** for *editor semantics*; they are **out of scope** for the C2e attribution package unless product owners require them before accept.

### 14.3 Attribution (E4–E6)

| ID | Evidence in C2e | Limitation |
| --- | --- | --- |
| **E4** Rebind / invalidation | Diagnostic: `rebindAfterProjectCalls` ≈ `gesturePreviewCalls` (+1) | Cost per rebind not isolated |
| **E5** Wire computeds | `computedWiresEval` ≈ preview count after settle | Vue Flow internal share not isolated |
| **E6** Unrelated UI churn | `blockNodeUpdateCalls` scales with recipe (e.g. 1500 → 4500 block drag C/25→C/75) | Not a full “unaffected nodes” audit |

**Key finding (measured, C/25 block drag diagnostic):** ~**59–60** previews ≈ **60** rebinds ≈ **60** `computedWiresEval` vs **0** wire eval in C2d.3’s synchronous programmatic window for the same op class.

**Significance:** Real pointer routing triggers **one reactive chain per move** (approximately), so C2d.3 **under-represented** async/render pressure. **Not** proof that a single subsystem accounts for the ~11× C2d.3-browser vs C2e sync ratio — paths differ (batched sync loop vs interleaved paint/scheduling).

### 14.4 Regression verification (re-run 30 Nov 2026)

| Command | Result |
| --- | --- |
| `npm run check` | Pass |
| `npm run selfcheck` | Pass |
| `npm run bench:correctness` | Pass **14/14** |
| `npm run verify:bpsk2-ref` | Pass (sender + full ref) |
| `npm run bench:c2e` | **Not re-run** (existing JSON from 29 Nov ~89 min run) |

### 14.5 Acceptance recommendation

**Accepted: C2e as a benchmark/attribution package** (30 Nov 2026) for its stated purpose — pointer-driven measurement, diagnostic counters, and correctness smoke at scale — subject to documented limitations below.

Rationale:

- Full matrix completed; JSON complete; primary + diagnostic passes; all operations `correctness: pass` in artifact.
- Extends C2d.3 with **measured** per-move preview/rebind/wire behavior under real pointer paths.
- Regressions green; BPSK refs unchanged.
- Port relaxation **did not mask failures** in this run; policy should remain **disclosed** and tightened in a future correctness micro-check if product owners require strict `t` motion at C/75.

**Not recommended:** Treating `perPointerMoveMs` as SLA, display latency, or isolated editor cost.

### 14.6 Remaining limitations and potential blockers

**Limitations (carry forward to D5d.0-D):**

- No split of sync wall (dispatch / JS / layout / paint).
- C/50 segment document size equals C/25 — mid-point recipe is **not** 2× segment scaling.
- Port bench passes on `history=1` even when `t` is unchanged (C/75).
- `verifyBlockDrag(0, 1)` is minimal world-motion check.
- Primary pass lacks preview counters.
- `gitDirty: true` at capture; C2e sources still uncommitted on `main` (ahead 4 of origin).

**Potential blockers (product owner judgment):**

- Missing Escape / capture / redo protocol tests if required for benchmark-phase sign-off.
- C/75 port `t=0` — optional **smallest** follow-up: single diagnostic gesture with assertion `port.t !== homePortT` or trajectory audit (no 89 min matrix).

**Smallest targeted verification (only if blocking accept):** One Playwright case — port drag on C/75 with strict `movedT` and segment endpoint snapshot — minutes, not full bench.

### 14.7 Changed files (this review only)

| File | Change |
| --- | --- |
| `docs/d5d0c2e-pointer-gesture-benchmark.md` | Added §14 (this section) |

**Preserved unchanged:** `diagram-lab/benchmark-results/d5d0c2e-pointer-gesture-2026-11-29.json` and all historical measurements.

### 14.8 Mandatory regression coverage (optimization phase)

Before each optimization package ships, existing suites plus the following **C2e gaps** must be covered by targeted tests (not required inside the historical C2e matrix):

| Gap | Required before optimization |
| --- | --- |
| Escape cancel mid-gesture | Yes |
| Pointer capture + listener cleanup | Yes |
| Redo after commit | Yes |
| Stub / segment identity | Yes |
| Unrelated object preservation | Yes |
| Baseline-independent preview semantics | Yes |

**Port assertion policy (forward):** The `verifyPort` preview-only fallback in `c2eBenchDriver.ts` is **retired for future benchmarks** — accept only `history.past === 1` **and** measurable geometric change (`verifyPortMovement` or equivalent). Historical JSON and driver branch remain frozen for reproducibility.

---

## 15. Targeted C/75 port verification (30 Nov 2026)

**Driver:** `npm run bench:c2e-port-verify` (~1 min, no full C2e matrix).  
**Artifact:** `diagram-lab/benchmark-results/d5d0c2e-port-verify-c75-2026-11-30.json`  
**Target:** `prt_0_L0` on block 0 (same as `ports[0]` / `firstPortId()` for C/75 seed 1).

| Field | Before | After gesture |
| --- | --- | --- |
| `side` | left | right |
| `t` | **0.125** | **0** |
| World anchor | (40, 47) | (104, 40) |
| `worldΔ` | — | **64.38** |
| History | 0 | **1** |
| Undo | — | **pass** (`past=0`, geometry restored) |

**Trajectory:** Same as C2e port drag — 30 steps × 2 px diagonal (up-right). **Strict** `verifyPortMovement` (min world Δ 0.5 or \|Δt\| ≥ 0.02).

**Clarification vs historical JSON `history=1 t=0`:** Final `t=0` is **not** “unchanged from baseline”; baseline at recipe load was **`t=0.125`**. The overnight matrix **did** commit a port edit; the weakness was **assertion wording**, not absence of geometry. This micro-run confirms **measurable movement** under product pointer routing.

**Outcome:** **PASS** — not a product-defect stop.

---

## 16. Measurement terminology (normative)

| Quantity | Meaning |
| --- | --- |
| Requested pointer moves | Playwright loop count in `d5d0c2e-pointer-gesture.ts` |
| DOM events delivered | **Not measured** in C2e |
| Preview executions | `gesturePreviewCalls` (diagnostic pass) |
| Sync gesture wall | Entire pointerdown→moves→pointerup interval |
| Derived ms/move | `median sync ÷ requested moves` — includes Playwright/scheduling; **not** editor-only latency or FPS |

Historical JSON `limitations[]` text on “delivered count” must be read as **protocol label**, not instrumentation.

---

## 17. Post-acceptance artifacts

| Item | Location |
| --- | --- |
| Full matrix JSON (frozen) | `d5d0c2e-pointer-gesture-2026-11-29.json` |
| Port micro-verify JSON | `d5d0c2e-port-verify-c75-2026-11-30.json` |
| Consolidation plan (ACCEPTED) | `docs/d5d0d-benchmark-consolidation-and-optimization-plan.md` |
| OPT-0 baseline (review) | `docs/d5d0-opt0-optimization-baseline.md` |