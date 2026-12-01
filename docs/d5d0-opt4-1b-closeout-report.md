# D5d.0-OPT-4.1b — Final acceptance and Git checkpoint

**Date:** 1 Dec 2026  
**Baseline:** OPT-4.1a @ `202919c`  
**Package:** OPT-4.1b — closure-local reactive presentation (block move preview)

---

## 1. Manual user acceptance

| Item | Result |
| --- | --- |
| RP1–RP14 | **14/14 PASS** |
| Additional functional defects | **0** |

**Subjective performance** (ordinal; not quantitative):

| Diagram | OPT-4.1a | OPT-4.1b |
| --- | --- | --- |
| C25 | Fluid | Fluid |
| C50 | Slightly delayed | Slightly delayed |
| C75 | Clearly delayed | Clearly delayed |
| C100 | Barely usable | Barely usable |
| C200 | Not tested | Not usable |
| C250 | Not tested | Not tested |

Gesture start and commit latency: **not assessed**.

**Verdict:** Functional acceptance **yes**. Interactive performance objective **not met** — no detectable improvement over OPT-4.1a on the subjective scale.

---

## 2. Architectural outcomes (achieved vs perceived)

| Layer | OPT-4.1a | OPT-4.1b |
| --- | --- | --- |
| Active sheet clone per preview | 0 | 0 |
| Full `rebindAfterProject` per block preview | 1 | **0** |
| Geometry `refreshSegment` closure (C/75, 1 block) | ~15 | ~15 |
| Full `flowNodes` build per preview | 1 | **0** (after 1× capture/gesture) |
| Scoped presentation patch | — | closure-local |

Algorithmic savings (e.g. −98.7 % geometry refresh vs pre–OPT-3.2 baseline) do **not** imply proportional UI latency reduction when other costs dominate.

---

## 3. Evidence preserved

| Artifact | Role |
| --- | --- |
| Quality gates | `check`, `selfcheck`, `bench:correctness`, `verify:bpsk2-ref` — **4/4 PASS** |
| Headless | `runOpt41bSelfcheck` (presentation differential + identity) |
| Browser C/75 | [`d5d0opt41b-browser-reactive-verify-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41b-browser-reactive-verify-2026-12-01.json) |
| Browser group scoped | [`d5d0opt41b-group-scoped-pointer-verify-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41b-group-scoped-pointer-verify-2026-12-01.json) |
| Group geometry regression | [`d5d0opt40a-group-pointer-verify-2026-12-01-opt41b-build.json`](../diagram-lab/benchmark-results/d5d0opt40a-group-pointer-verify-2026-12-01-opt41b-build.json) |
| Frozen OPT-4.0 / 4.1a | Unchanged canonical artifacts |

### 3.1 Identity vs updates vs perception

| Metric | Meaning | C/75 single-block (browser, ~11 previews) |
| --- | --- | ---: |
| Stable presentation **record** refs (headless) | Patch without replacing unaffected objects | Demonstrated |
| `rebindAfterProjectCalls` during preview | Full publication | **0** |
| `scopedPublicationCalls` | Scoped patch publishes | = previews |
| `blockNodeUpdateCalls` | Vue `BlockNode` `onUpdated` | **~160** (~14.5/preview) |
| Subjective fluidity C75+ | User scale | Unchanged vs 4.1a |

Stable record identity **does not** prove local component updates or low wall time.

### 3.2 Group scoped publication (bounded)

Script: `npm run verify:opt41b-group-scoped-pointer` (OPT-4.0a gesture sequences + instrumentation). Confirms scoped path for partial (2 blocks, **marquee** on blocks 2+4) and full five-block drag mid-gesture (`pass=true`, 2026-12-01). Partial evidence must use marquee or real UI selection — `selectBlocksByIndices` + Playwright mouse drag bypasses `onDragStart` and exercised the legacy sheet-local preview path in automation (documented in verification report §3.3).

---

## 4. Remaining performance limitations (documented)

Not optimized in 4.1b; suspected contributors for OPT-4.1c attribution:

| Operation | Behaviour |
| --- | --- |
| `buildNetArrowAnalyses` | Full sheet **per scoped publish** (semantic rebuild; topology unchanged on block move) |
| `buildGeometryWorkingLookup` | Full sheet **per preview** |
| Presentation cache capture | One full `flowNodes`/`wires`/`labels` build **per gesture start** |
| Commit / cancel | Full `rebindAfterProject` (expected) |
| Stage computeds | `blockPositions`, `pinKey`, `anchors`, full junction `v-for`, large SVG wire list |
| Vue Flow / browser | Broad `BlockNode` updates; layout/paint not instrumented |

Update counts are **not** CPU time.

---

## 5. Quality gates

| Gate | Result |
| --- | --- |
| `npm run check` | PASS |
| `npm run selfcheck` | PASS |
| `npm run bench:correctness` | PASS |
| `npm run verify:bpsk2-ref` | PASS |
| `verify:opt41b-group-scoped-pointer` | PASS (closeout) |

---

## 6. OPT-4.1c handoff — performance attribution first

**Do not** optimize on speculation. Next package split (roadmap):

1. **OPT-4.1c.1 Attribution** — C75 (then C50): decompose preview wall time into model restore, working lookup, geometry closure, net arrow analysis, scoped publish, Vue/render pipeline, Vue Flow, browser style/layout/paint. Use existing instrumentation + targeted browser traces where needed.
2. **OPT-4.1c.2 Comparison** — comparable paced runs across frozen checkpoints (`202919c`, 4.1b commit, optional 3.2 refs).
3. **OPT-4.1c.3 Targeted optimization** — only if attribution justifies (e.g. per-gesture net analysis cache, lookup reuse).

**Existing measurement hooks:** `readAsyncDiagnostics()` (C2e driver): editing, geometry placement, presentation publication, net arrow calls, render pipeline (`computedFlowNodesEval`, `blockNodeUpdateCalls`, `rebindAfterProjectCalls`). Artifacts: OPT-3.2-L checkpoint, OPT-4.1a C75 evidence, 4.1b browser JSONs.

**Baselines for comparison:** `202919c` (4.1a), 4.1b closeout commit; informational only until 4.1c.2 protocol.

---

## 7. Scope compliance

No OPT-4.1c campaign, no arrow-analysis or lookup optimizations, no further reactive architecture changes in this checkpoint.

---

## 8. References

- Implementation: [`d5d0-opt4-1b-local-reactive-publication.md`](d5d0-opt4-1b-local-reactive-publication.md)
- Verification: [`d5d0-opt41b-v-verification-report.md`](d5d0-opt41b-v-verification-report.md)
- Roadmap: [`d5d0-opt4-0-local-preview-reactivity-architecture.md`](d5d0-opt4-0-local-preview-reactivity-architecture.md)