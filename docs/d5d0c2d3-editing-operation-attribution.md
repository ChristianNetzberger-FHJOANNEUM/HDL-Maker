# D5d.0-C2d.3 — Editing operation attribution

**Status:** **ACCEPTED** (29 Nov 2026) — checkpoint `69b0130513f4c9bfae3e6f177ee565f21130a205` — message `D5d.0-C2d.3 editing operation attribution accepted`.  
**Parent checkpoint:** `a9e455ad94480d17ba632d5011f5ccc82e4883f6` (C2d.2 accepted).  
**Report id:** `d5d0c2d3-editing-v1` · **Edit counters:** `editing-counters-v1` · **Render counters:** `render-pipeline-counters-v1`  
**JSON:** `diagram-lab/benchmark-results/d5d0c2d3-editing-2026-11-29.json`  
**Driver:** `npm run bench:c2d3` (Node P1/P3 + Playwright production browser primary/diagnostic).

---

## 1. Objective

Attribute dominant costs of **block drag**, **block resize**, and **port drag** on topology C (simple, stubs, seed 1), sizes **25 / 50 / 75** only. Separate **preview** (per-step) from **commit** (once per gesture). Establish **P3 Node** vs **P4 browser** boundaries without subtracting wall clocks. **No optimizations** in this package.

---

## 2. Execution-path inventory

| Phase | Node P3 (TransactionManager) | Browser P4 (Benchmark Center, project open) |
| --- | --- | --- |
| Gesture open | `TransactionManager.begin` → project baseline string | `projectSheetAdapter.begin` → `TransactionManager.begin` |
| Each preview step | `parseProject(baseline)` → `moveBlock` / edit on sheet | `TransactionManager.preview` → sheet `moveBlock` / `setBlockFields` / `placePort` → **`rebindAfterProject()`** |
| Geometry | `moveBlock` → stub translate + **`refreshAll(doc)`** | Same core functions on sheet draft |
| Preview end | `cancel` → `parseProject(baseline)` | `cancel` + rebind |
| Commit | `serializeProject` compare + history push | Same via TM; commit median **&lt;&lt;** preview wall |

**Shared:** every preview step that calls `moveBlock` / resize / port placement triggers **`refreshAll`** over **all segments** in the sheet (not only attached stubs).

**P4-only:** project/store rebind and Vue diagram stage after each TM preview (not present in P3 timings).

---

## 3. Measurement protocol

| Layer | What | Instrumentation |
| --- | --- | --- |
| **Primary Node** | `moveBlock` (P1 single op), `blockDragPreview` (P3, 60 steps, cancel) | Off — wall times only |
| **Diagnostic Node** | Same matrix | On — geometry + **project** baseline-restore counters |
| **Primary browser** | `installMount`, `blockDragPreview`, `blockDragCommit`, `resizeBlock` (40 steps), `placePort` (30 steps) | Off |
| **Diagnostic browser** | Same | On — geometry + edit/TM counters + render-pipeline hooks (best-effort) |

Warmup **2**, measured samples **5**, preview steps **60** (drag), production build, Playwright **1440×900**, canvas ~**1160×692**, DPR 1, `viewportMode=fit`.

**Comparability:** P3 and P4 share recipe fingerprints and step counts but **must not** be differenced to infer rendering; paths differ (TM-only vs TM + rebind + Vue).

---

## 4. Recipe counts and fingerprints

| Recipe | Blocks | Segments | Ports | Nets | Doc hash (prefix) |
| ---: | ---: | ---: | ---: | ---: | --- |
| C/25 | 25 | 375 | 375 | 213 | `5ffaca86…` |
| C/50 | 50 | 375 | 750 | 425 | `85c987a8…` |
| C/75 | 75 | 1125 | 1125 | 638 | `26026373…` |

**Note:** C/25 and C/50 share **375 segments**; block/port counts differ. C/75 is the segment-density peak (same pattern as C2d.1 pan).

---

## 5. Target block characteristics (primary = block index 0)

| Recipe | Block 0 ports | Segments touching block 0 | Attached stubs | Total segments |
| --- | ---: | ---: | ---: | ---: |
| C/25 | 15 | 15 | 15 | 375 |
| C/50 | 15 | 15 | 15 | 375 |
| C/75 | 15 | 15 | 15 | 1125 |

**Connectivity contrast (metadata):** On C/50, block index **46** touches **11** segments vs **4** for block 0 — useful for a future bounded A/B (not timed in this matrix). On C/75, `findMaxConnectivityBlockIndex` ties at index 0 → **no extra contrast run**.

---

## 6. Primary timings — Node (median / p95 / max, n=5)

### P1 — `moveBlock` (single clone + one move)

| Recipe | Median ms | p95 | Max |
| --- | ---: | ---: | ---: |
| C/25 | 1.68 | 2.33 | 2.49 |
| C/50 | 1.20 | 1.30 | 1.31 |
| C/75 | 3.47 | 3.99 | 4.05 |

**Scaling:** Flat between C/25 and C/50 (equal **375** segments); **~3×** step-up at C/75 (**1125** segments) → **supported correlation with total segment count**, not block count alone.

### P3 — `blockDragPreview` (60-step wall / per-step / commit phase)

| Recipe | Preview wall median | ms/step | Commit median | Undo median |
| --- | ---: | ---: | ---: | ---: |
| C/25 | 122.8 | 2.05 | 121.8 | 125.3 |
| C/50 | 154.2 | 2.57 | 154.9 | 159.4 |
| C/75 | 408.0 | 6.80 | 411.6 | 425.8 |

Preview and commit are **similar magnitude** on Node (full gesture replay each time).

---

## 7. Operation summary — Block drag (primary JSON, median / p95 / max, n=5)

**Sync preview only** — no rAF pacing; wall time = synchronous preview loop duration.

### Node P3 — `blockDragPreview` (60 steps, ends with cancel in timed batch)

| Recipe | Preview wall | ms/step | Commit† | p95 wall | max wall | Correctness |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| C/25 | 122.8 ms | 2.05 | 121.8 ms | 124.4 | 124.4 | pass |
| C/50 | 154.2 ms | 2.57 | 154.9 ms | 160.9 | 162.2 | pass |
| C/75 | 408.0 ms | 6.80 | 411.6 ms | 427.5 | 430.0 | pass |

†Commit column = separate timed phase on Node (replay previews + `commit()`), not part of preview wall.

### Browser P4 — block drag

| Recipe | Steps | Preview wall | ms/step | Eff. steps/s | Commit‡ | Preview+commit§ | p95 preview | max preview | Correctness |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| C/25 | 60 | 987.3 ms | 16.45 | 60.6/s | 7.5 ms | 994.8 ms | 1116.4 | 1132.2 | pass |
| C/50 | 60 | 1534.1 ms | 25.57 | 39.1/s | 9.1 ms | 1543.2 ms | 1973.2 | 2082.4 | pass |
| C/75 | 60 | 5780.8 ms | 96.35 | 10.4/s | 23.7 ms | 5804.5 ms | 5925.6 | 5933.9 | pass |

‡`blockDragCommit` operation — median column is **commit only**; preview wall for same gesture noted in diagnostics (~991 / 1469 / 6050 ms).

§Indicative sum preview median + commit median (same recipe, not one atomic sample).

### P3 vs P4 ms/step (indicative — different paths, do not subtract)

| Recipe | Node P3 | Browser P4 | Ratio P4/P3 |
| --- | ---: | ---: | ---: |
| C/25 | 2.05 | 16.45 | ~8.0× |
| C/50 | 2.57 | 25.57 | ~10.0× |
| C/75 | 6.80 | 96.35 | ~14.2× |

---

## 7b. Operation summary — Block resize (browser primary)

| Recipe | Steps | Preview wall | ms/step¶ | Commit‖ | p95 | max | Correctness |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| C/25 | 40 | 613.8 ms | 15.35 | 7.7 ms | 635.0 | 638.8 | pass |
| C/50 | 40 | 1000.2 ms | 25.01 | 9.5 ms | 1470.2 | 1586.4 | pass |
| C/75 | 40 | 3711.6 ms | 92.79 | 24.1 ms | 4464.1 | 4626.2 | pass |

¶Preview wall / step count. ‖From primary-row diagnostics (`commitMedianMs`).

**Node matrix:** resize **not measured** on Node in C2d.3 (browser-only op in matrix).

---

## 7c. Operation summary — Port drag (browser primary)

Target: **first port** in document (`ports[0]`), 30 steps, side/t fixed in adapter.

| Recipe | Steps | Preview wall | ms/step | Commit | p95 | max | Correctness |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| C/25 | 30 | 407.7 ms | 13.59 | 7.4 ms | 424.4 | 427.1 | pass |
| C/50 | 30 | 610.7 ms | 20.36 | 9.3 ms | 638.5 | 643.2 | pass |
| C/75 | 30 | 2629.2 ms | 87.64 | 23.6 ms | 2713.1 | 2727.0 | pass |

**Node matrix:** port drag **not measured** on Node in C2d.3.

---

## 7d. Diagnostic geometry counters (peak per sample, diagnostic pass)

Counters = **`refreshAllCallsMax`**, **`refreshSegmentsProcessedMax`** (equals Σ refreshSegment calls when every refresh is global).

### Block drag (60 steps)

| Layer | C/25 | C/50 | C/75 |
| --- | ---: | ---: | ---: |
| Node P3 `refreshAll` peak | 60 | 60 | 60 |
| Node P3 segments processed | 22 500 | 22 500 | 67 500 |
| Browser `refreshAll` peak | 60 | 60 | 60 |
| Browser segments processed | 22 500 | 22 500 | 67 500 |

### Resize (40 steps) / port (30 steps) — browser diagnostic only

| Recipe | Op | Steps | `refreshAll` peak | Segments processed |
| --- | --- | ---: | ---: | ---: |
| C/25 | resize | 40 | 39 | 14 625 |
| C/75 | resize | 40 | 39 | 43 875 |
| C/25 | placePort | 30 | 30 | 11 250 |
| C/75 | placePort | 30 | 30 | 33 750 |

**Note:** Resize shows **39** `refreshAll` calls for **40** steps — likely a step where `setBlockFields` does not trigger geometry refresh (implementation-dependent); not re-investigated in this review.

**Unavailable in JSON:** count of segments whose polyline geometry **actually changed** vs merely visited by `refreshSegment` — instrumentation records visits only.

---

## 8. Diagnostic counters (peak per operation sample, diagnostic pass)

### Node P3 — `blockDragPreview` (per 60-step probe)

| Recipe | `refreshAllCalls` | `refreshSegmentCalls` | Segments processed | `projectPreviewBaselineRestores` | `projectCommitSerialize` (commit probe) |
| --- | ---: | ---: | ---: | ---: | ---: |
| C/25 | 60 | 22 500 | 22 500 | **60** | 1 |
| C/50 | 60 | 22 500 | 22 500 | **60** | 1 |
| C/75 | 60 | 67 500 | 67 500 | **60** | 1 |

**Segment-processing ratio (C/75, block 0, measured counters):**

| Quantity | Value |
| --- | ---: |
| Total segments in document | 1 125 |
| Segments **directly touching** block 0 (ports + attached stubs) | 15 |
| `refreshSegment` visits **per preview step** | 1 125 |
| Visits over full 60-step preview sample (peak) | 67 500 |

**Per-step ratio (processed visits : directly touching):** 1 125 / 15 = **75∶1**.

**Full-gesture ratio:** (60 × 1 125) / (60 × 15) = 67 500 / 900 = **75∶1**.

This is **not** a measured speedup factor. A 75× reduction in refresh work would **not** imply 75× faster end-to-end preview (baseline restore, parse, rebind, Vue, paint remain).

**Clarification — earlier “~1250∶1” wording:** That figure came from a **separate long-term illustrative model** (e.g. 1 000 blocks × ~10 segments/block ⇒ 10 000 segments refreshed globally vs ~8 locally attached). It is **not** derived from C/75 measured counts (1 125 / 15 = 75). The C2d.3 JSON supports **75∶1** only for “global refresh visits” vs “segments directly touching the edited block.” Indirect geometric dependents (non-stub nets, rubber-band segments) are **not** fully enumerated in this package — only direct touch count is reported.

### Browser — `blockDragPreview` (diagnostic peaks, same order of magnitude)

| Recipe | `refreshAllCallsMax` | Segments processed | `editPreviewBaselineRestores` | Instrumented `wires` / `flowNodes` / `blockNode` evals |
| --- | ---: | ---: | ---: | --- |
| C/25 | 60 | 22 500 | 0 | **0** |
| C/75 | 60 | 67 500 | 0 | **0** |

**Measurement note:** Benchmark Center with an open project uses **`TransactionManager.preview`** (`projectSheetAdapter`), not sheet-local `EditSession.parseDocument`. Baseline restores are **`projectPreviewBaselineRestores`** (counter present on Node diagnostic; browser diagnostic snapshot in JSON predates adding `projectPreviewBaselineRestoresMax` to the browser merge — classify E1 for P4 from execution-path audit + Node counters).

Render-pipeline hooks reported **zero** `computedWiresEval` / `flowNodesEval` / `blockNodeUpdateCalls` **inside the instrumented synchronous window** (see §10b). That is **not** proof that Vue does no work afterward.

---

## 9. Hypothesis classification (revised after final review)

| ID | Verdict |
| --- | --- |
| **E1** Baseline restore / (re)materialize graph each preview step | **Confirmed** — see §10a. |
| **E2** Global `refreshAll` after local block move | **Confirmed** (60× per gesture sample; 1× per `moveBlock`). |
| **E3** Unaffected segments visited by refresh | **Confirmed** (processed count = steps × total segments). |
| **E4** Broad reactive invalidation on project replace + rebind | **Supported, not isolated** — see §10b. |
| **E5** Vue Flow / computed sync cost | **Unresolved** — §10b; reassessment planned in **C2e**. |
| **E6** Updates of unaffected components | **Unresolved** — §10b; reassessment planned in **C2e**. |
| **E7** Serialize / diff on commit | **Supported** — see §10c; timing dominated by preview on browser. |
| **E8** Allocation / GC | **Unresolved** (no GC probe). |

---

## 10a. E1 — baseline capture vs restore vs “deep clone”

| Concept | What happens (code) | Evidence |
| --- | --- | --- |
| **Baseline capture** | `serializeProject(store)` (P4 TM) or `serialize(doc)` (sheet `EditSession`) stored as **string** at `begin()` | `transaction.ts` `begin`, `session.ts` `begin` |
| **Baseline restoration** | Each preview: `store.set(parseProject(gesture.baseline))` (TM) or `replace(parseDocument(gesture))` (EditSession) | Counters: **`projectPreviewBaselineRestoresPeak = 60`** per 60-step Node diagnostic probe |
| **Deep clone?** | **Not** an in-memory clone of the live object graph. Restoration is **JSON parse → new object graph** (`parseProject` → `parseDocument` per sheet). Functionally a **full graph replacement**, allocating new structures. | `project.ts` `parseProject`, `document.ts` `parseDocument` |
| **Full-project vs document** | Open project (bench): **project-level** baseline string; each step rebuilds **entire project** then mutates active sheet. Standalone sheet: document-level string only. | `projectSheetAdapter.preview` → `TransactionManager.preview` |
| **Reference replacement** | `rebindAfterProject()` reassigns `doc.value` to sheet from store (`DiagramStage.vue`) | Every P4 preview step after TM apply |

**Conclusion:** E1 **Confirmed** as “full baseline **deserialize** each preview step,” not merely swapping a pointer to unchanged objects. Counter alone does not prove allocation size; **parse path + byte sizes** (e.g. C/75 `serializedProjectBytes ≈ 520 542`) corroborate large work.

---

## 10b. E4 / E5 / E6 — reactive measurement boundaries

**Instrumented interval (C2d.3 browser diagnostic):** synchronous `for` loop calling `edits().preview(...)`; counters sampled **after each outer sample** (warmup+5), **without** `await nextTick()` or `requestAnimationFrame()` between steps.

**Synchronous path per preview step (P4):** `TransactionManager.preview` → `parseProject(baseline)` → apply on sheet → **`rebindAfterProject()`** (navigation, `doc.value = sheet`, selection filters, `refreshHistory`, `syncNav`).

**What hooks measure:** invocations at start of instrumented `computed` bodies and `BlockNode` `onUpdated` (`renderPipelineInstrumentation.ts`). They count **synchronous** re-evaluation during the loop’s call stack.

**Evidence gap (why E5/E6 → Unresolved, not rejected):**

1. Vue 3 typically **batches** reactive updates to end of tick — 60 previews in one tight loop may defer `computed`/DOM work until **after** the loop, outside the snapshot window.
2. C2d.3 does **not** await `nextTick` / rAF after preview batches (unlike C2d.1 pan/zoom steps).
3. Zero hook counts therefore mean **“not observed inside the chosen window,”** not **“no reactive cost.”**

**Implication for C2e:** Real pointer gestures with frame pacing should attribute **async** reactive + paint cost explicitly (post-preview `nextTick` settlement, rAF intervals, optional Long Task / trace).

---

## 10c. E7 — commit serialize / diff / history

| Boundary | Observed work | Measured |
| --- | --- | --- |
| **Node P3 commit probe** | After 60 previews: `TransactionManager.commit()` → `recordProjectCommitSerialize()` → `serializeProject(store)` vs baseline string; on change push history + `parseProject(after)` | `projectCommitSerializeCallsPeak = 1`; commit median ≈ preview wall (full replay) |
| **Browser P4 `blockDragCommit`** | Timed segment: **only** `commit()` after **untimed** 60 previews in same sample; TM `commit()` same serialize/compare path | Commit median 7.5 / 9.1 / 23.7 ms vs preview thousands ms |
| **EditSession path** (no project) | `serialize(current)` string compare at commit | Instrumented on `session.commit`; **not** the bench path when project is open |

**Confirmed:** Commit performs at least one **full project serialization** for equality check (TM). **Not confirmed:** separate binary diff structure — implementation is **string equality** on serialized JSON, not a semantic diff engine.

**P3 vs P4 commit comparability:** Node commit timing includes replaying 60 previews inside the commit sample; browser commit op times **commit call only** — phases are **not** directly comparable.

---

## 10d. Correctness coverage

### Regression harness (`bench:correctness`) — 14/14

| Case | Relevance to C2d.3 |
| --- | --- |
| `positive/moveBlock-direct` | Core geometry + stub free-end + topology |
| `positive/editSession-preview-commit` | Baseline preview, **no history during preview**, cancel restore, commit/undo/redo |
| `positive/transactionManager-gesture` | TM preview/commit/cancel semantics |
| `positive/resize-block` | Resize geometry (fixture, not bench matrix) |
| `positive/placePort` | Port anchor (fixture) |
| Manual-trunk / fixed-bend / benchgen cases | Adjacent editor semantics, not C/75 scale |
| Four **negative** detectors | Harness sanity |

### Benchmark session (C2d.3 JSON)

| Area | Tested? |
| --- | --- |
| Block drag preview + cancel semantics (browser) | **Yes** — `verifyDragPreviewSemantics` |
| Block drag Node P3 undo/redo/stub | **Yes** — verdicts in JSON |
| Resize / port at C/25–75 scale | **Pass** execution only — **no** dedicated resize/port semantic verifier in browser runner |
| Attached stub terminal on full bench doc | **Partial** — P3 stub check on generated recipe |
| Pointer / rAF / coalesced events | **No** — C2e |
| Frame-async Vue cost | **No** — instrumentation gap §10b |

**Not claimed:** full wire-attachment audit on every recipe size for resize/port; cancellation mid-gesture under load.

---

## 11. Instrumentation limitations

- Primary timings always run with instrumentation **disabled** (except negligible branch guard).
- Diagnostic browser pass adds counter overhead; not subtracted from primary.
- Render-pipeline and long-task counters **may under-report** during fast synchronous loops (C2d.2 precedent).
- P1 Node diagnostic peak for `refreshAll` was captured after instrumentation teardown in one build — **code audit** still shows single `refreshAll` per `moveBlock` (fixed in source for subsequent runs).
- No frame-paced (rAF) preview — comparability to real pointer drag deferred to **C2e**.

---

## 12. Scaling summary (measured correlations)

| Cost driver | Evidence strength |
| --- | --- |
| **Total segment count** | **Strong** — P1 and P3 step cost jump C/50→C/75; refreshAll processes all segments each step. |
| **Total document / project size** | **Strong on P3** — C/25→C/50 same segments but slower P3 (larger `serializeProject` / parse). |
| **Affected segment count (local)** | **Weak in current architecture** — touch count ~15 vs process count 1125. |
| **Block/port count alone** | **Weak** when segment count held constant (C/25 vs C/50 P1). |
| **Commit / history size** | **Moderate** for commit phase only; dominated by preview in browser. |

---

## 13. Evidence-supported optimization candidates (not implemented)

1. **Incremental geometry refresh** — replace per-step `refreshAll` with refresh limited to nets/segments affected by port movement (largest segment-count lever).
2. **Preview baseline strategy** — avoid full `parseProject` / full graph rebuild each step; mutate draft in place with cheap rollback (E1).
3. **P4 rebind scope** — narrow `rebindAfterProject` during preview to sheet-level patches before commit (E4).
4. **Decouple commit work** — already small on browser; keep commit paths off hot preview path.
5. **Targeted follow-up** — timed drag on C/50 block 46 vs block 0 (11 vs 4 touching segments) to test local connectivity sensitivity without full-matrix expansion.

---

## 14. Verification (29 Nov 2026)

| Gate | Result |
| --- | --- |
| `npm run check` | Pass |
| `npm run selfcheck` | Pass |
| `npm run bench:correctness` | Pass |
| `npm run verify:bpsk2-ref` | Pass |
| `npm run bench:c2d3` | Pass → JSON written |

**Git:** Formal closeout commit authorized 29 Nov 2026; parent `a9e455ad94480d17ba632d5011f5ccc82e4883f6`.

---

## 15. C2e — proposed scope (planning only, not implemented)

**Goal:** Close the measurement gap between **programmatic** C2d.3 previews and **real pointer** editing.

| Topic | C2e intent |
| --- | --- |
| Input | Native `pointerdown` / `pointermove` / `pointerup` on block / resize handle / port |
| Delivery | Log **requested** vs **delivered** move events (coalescing, `getCoalescedEvents`) |
| Preview cadence | Map moves to **executed** `preview()` calls; compare to C2d.3 60-step wall |
| Framing | Per-gesture **rAF** intervals, `nextTick` settlement windows after move bursts |
| Timing | Split sync preview vs **post-preview** reactive/paint (instrumentation extended or trace) |
| Commit / cancel | Pointer-up commit vs Escape cancel; history entry count |
| Correctness | Positions, stub terminals, identity preservation under real input |
| Comparison | Same recipes C/25–75 (or subset) vs C2d.3 programmatic baselines — **correlation**, not subtraction |

---

## 16. Benchmark Center closure outlook

| Package | State |
| --- | --- |
| D5d.0-A/B, C2c, C2d.1, C2d.2 | Accepted |
| **C2d.3** | Final review (this document) |
| **C2e** | Last major measurement package (pointer truth) |
| **D5d.0-D** | Consolidated baseline report + BC sign-off |

Investigation breadth is **sufficient** for optimization planning; remaining unknown is primarily **async UI cost under real input** (C2e).

---

## 17. Acceptance and checkpoint

C2d.3 formally accepted 29 Nov 2026 after Final Review clarifications (75∶1 ratio, operation tables, E1/E5–E7 boundaries, correctness scope).

**Stop after C2d.3 commit** — no push. **C2e** authorized as separate package (not part of this commit).