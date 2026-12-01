# D5d.0-OPT-4.1c.3-A — Closeout report (Semantic net arrow reuse)

**Status:** **Closed** — manual acceptance **14/14**; technical verification **Fix1-V** consolidated.  
**Diagnostic baseline:** `851061a` (`perf(diagram-lab): establish matched block-drag performance attribution baseline`).  
**Handoff:** **OPT-4.1c.3-B** (presentation capture).

---

## 1. Summary

During ordinary block-translation previews on the OPT-4.1b scoped path, steady-state previews no longer call full-sheet `buildNetArrowAnalyses`. One canonical build runs at gesture geometry context init; subsequent steady steps reuse the gesture-local semantic map. Arrow **geometry** on wires still follows live segment endpoints via `buildWireForSegment`.

**Fix1** corrected a transient `ReferenceError` (`buildNetArrowAnalyses is not defined`) caused by a mismatched import/callback during development (HMR plausible); production build + gates + browser verify pass with `zeroUncaughtPageErrors`.

---

## 2. Implementation architecture

| Component | Role |
| --- | --- |
| [`gestureSemanticNetArrow.ts`](../diagram-lab/src/core/gestureSemanticNetArrow.ts) | Gesture-local `Map<segmentId, NetArrowAnalysis>` + fingerprint invalidation |
| [`gestureGeometryContext.ts`](../diagram-lab/src/core/gestureGeometryContext.ts) | `beginGestureSemanticNetArrow` at geometry context start; `clearGestureSemanticNetArrow` on clear |
| [`scopedPresentationPublish.ts`](../diagram-lab/src/view/scopedPresentationPublish.ts) | `netArrowAnalysesForOrdinaryBlockPlacementPreview(..., { ordinaryBlockPlacementPreview: true })` |
| [`opt41c3aSelfcheck.ts`](../diagram-lab/src/core/opt41c3aSelfcheck.ts) | Oracle parity, partial two-block move, scoped publish smoke |

**Semantic cache lifecycle**

1. **Begin gesture geometry** → one `buildNetArrowAnalyses`, fingerprint stored.  
2. **Steady scoped previews** → reuse when `ordinaryBlockPlacementPreview: true` and fingerprint unchanged.  
3. **Gesture end / clear geometry context** → cache nulled (no cross-gesture persistence).  
4. **Semantic change** (arrow settings, port direction, segment overrides) → fingerprint mismatch triggers rebuild.

No import cycle: reuse is gated only from the scoped publish call site.

---

## 3. Fix1 root cause and hardening

| Item | Detail |
| --- | --- |
| **Symptom** | `ReferenceError: buildNetArrowAnalyses is not defined` on every drag preview in dev |
| **Cause** | `scopedPresentationPublish` imported the reuse helper while a stale bundle still called bare `buildNetArrowAnalyses` without import |
| **HMR** | Likely contributor; **not proven** as sole cause — gates and preview server use fresh `npm run build` |
| **Hardening** | Cycle removed; `runOpt41c3aSelfcheck` smokes `publishScopedBlockPlacementPreview`; browser script asserts `zeroUncaughtPageErrors` |

---

## 4. Manual acceptance

| Field | Value |
| --- | --- |
| Cycle | OPT-4.1c.3-A-Fix1 |
| Result | **14/14 PASS** |
| Critical drag regression | None observed |
| Extra remarks | None |

### Subjective performance (Topology C, seed 1, simple)

Ordinal ratings only — **not** latency claims.

| Size | OPT-4.1b (user) | OPT-4.1c.3-A-Fix1 (user) |
| --- | --- | --- |
| C25 | Fluid | Fluid |
| C50 | Slightly delayed | Slightly delayed |
| C75 | Clearly delayed | Clearly delayed |
| C100 | Barely usable | **Clearly delayed** (improved vs 4.1b) |
| C200 | Unusable | **Barely usable** (improved vs 4.1b) |

Overall interactive target (**fluid** at C75/C100) is **not** met. Remaining dominant costs: **presentation capture (~1.25 s)** and **paced deferred processing (~266 ms/frame)**.

---

## 5. Technical verification (Fix1-V)

Consolidated artifact: [`d5d0opt41c3a-fix1v-verification-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41c3a-fix1v-verification-2026-12-01.json).

| Requirement | Evidence |
| --- | --- |
| Partial + full group scoped pointer | `verify:opt41b-group-scoped-pointer` → `pass=true` ([`d5d0opt41b-group-scoped-pointer-verify-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41b-group-scoped-pointer-verify-2026-12-01.json)) |
| C75 scoped drag + page errors | [`d5d0opt41b-browser-reactive-verify-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41b-browser-reactive-verify-2026-12-01.json) |
| Port–wire endpoint alignment | Group scripts `endpointGaps: 0`; OPT-4.0a group verify pass |
| Gesture complete / cancel | Browser verify cancel path; manual NA |
| Undo/redo | Manual NA; OPT-4.0a undo on full group |
| Zero uncaught page errors | `zeroUncaughtPageErrors: true` (production preview) |
| Dev server | User manual NA (14/14) — not duplicated by agent |
| Semantic cache lifecycle | §2 + headless selfcheck |
| Exception safety | No new defect; see Fix1-V JSON § `exceptionSafetyInvestigation` |
| Regression integrity | `opt41c3aSelfcheck` in `npm run selfcheck` |
| Source ↔ production build | All browser scripts use `vite build` + `vite preview` |

**Harness note:** Partial-group marquee automation can **intermittently** fail waiting for `groupDragOrigin` before drag starts. Same script passed on immediate re-run (2026-12-01) without code changes. Treat as **flaky automation**, not a product regression; manual NA covers partial group UI.

---

## 6. Quantitative performance

Harness: `npm run bench:opt41c1-attribution` (matched OPT-4.1c.1 protocol).

Representative steady state (post-A, C75 single-block):

| Metric | Pre (4.1c.2 / 4.1b path) | Post (4.1c.3-A) |
| --- | ---: | ---: |
| `presentation.netArrow` (steady steps) | ~49 ms | **~0 ms** (instrumented) |
| Full `buildNetArrowAnalyses` per steady step | 1 | **0** |
| `semanticNetArrow.reuseCalls` (steady) | — | **9** (example run) |
| `preview.syncTotal` median (steady) | ~65 ms | **~16 ms** (same artifact) |

Artifact: [`d5d0opt41c1-performance-attribution-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41c1-performance-attribution-2026-12-01.json).

**Unchanged (next packages):**

- **`presentation.capture`** ~1250 ms once per gesture init → **OPT-4.1c.3-B**
- Paced / rAF frame interval ~266 ms → **OPT-4.1c.3-C**

---

## 7. Quality gates (closeout)

| Gate | Result |
| --- | --- |
| `npm run check` | PASS |
| `npm run selfcheck` | PASS (includes `runOpt41c3aSelfcheck`) |
| `npm run bench:correctness` | PASS |
| `npm run verify:bpsk2-ref` | PASS |

---

## 8. Roadmap position

| Package | Status after closeout |
| --- | --- |
| OPT-4.1c.3-A | **Accepted** (this checkpoint) |
| OPT-4.1c.3-A-Fix1 | **Accepted** (manual 14/14) |
| OPT-4.1c.3-A-Fix1-V | **Complete** |
| OPT-4.1c.3-B Presentation capture | **Next** |
| OPT-4.1c.3-C Deferred reactive processing | Planned |
| OPT-4.1d Performance acceptance | Open |

---

## 9. References

- Design: [`d5d0-opt4-1c3-a-semantic-net-arrow-reuse.md`](d5d0-opt4-1c3-a-semantic-net-arrow-reuse.md)
- Architecture programme: [`d5d0-opt4-0-local-preview-reactivity-architecture.md`](d5d0-opt4-0-local-preview-reactivity-architecture.md)