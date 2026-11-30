# D5d.0-OPT-3.2-L-Fix — Direct consumption of canonical segment geometry

**Status:** Implemented — **7/7 manual PASS**; see [`d5d0-opt3-2-closeout-report.md`](d5d0-opt3-2-closeout-report.md).  
**Architecture review:** [OPT-3.2-L](d5d0-opt3-2l-label-geometry-hot-path.md)  
**Evidence:** [`d5d0opt32l-label-fix-checkpoint-2026-11-30.json`](../diagram-lab/benchmark-results/d5d0opt32l-label-fix-checkpoint-2026-11-30.json)  
**Before baseline:** [`d5d0opt32t-pointer-p4-triage-2026-11-30.json`](../diagram-lab/benchmark-results/d5d0opt32t-pointer-p4-triage-2026-11-30.json)

---

## 1. Implementation

### `labelPlacement` (`geometry.ts`)

- **`origins == null` (default UI):** uses canonical `segment.points` → `segmentLabelPoint` (same polyline basis as `wires` computed).
- **`origins` set:** unchanged `segmentWithLiveEnds` scratch path (overlay / legacy).

### Test-only

- `labelPlacementWithLiveEndsScratch` — parity against legacy scratch path (`opt32lSelfcheck.ts`).

### Callers reviewed

| Caller | `origins` | Behavior |
| --- | --- | --- |
| `DiagramStage.vue` `labels` computed | never | **Canonical path** |
| `selfcheck.ts` | never | **Canonical path** |

No production caller passes `origins` to `labelPlacement`.

### Out of scope (as approved)

- Hidden-label skip in computed.
- OPT-4 / rebind / baseline / resize-port incremental geometry.

---

## 2. Canonical geometry invariant

**Invariant:** Presentation reads geometry already made valid by edit operations (`refreshAll`, placement closure, etc.).

**Parity learnings (selfcheck):**

- Raw **benchgen** sheets without `refreshAll` may have sub-pixel differences between stored points and scratch `pinTerminal` normalization — **wires already exposed stored points**; labels now match wires.
- After **`refreshAll`**, after **`moveBlock`** on closure segments, after **G3/M8** moves with refresh, after **resize** (`setBlockFields` + refresh): direct vs scratch **`eps ≤ 1e-6`** on tested labels.
- **Wire alignment:** `labelPlacement` === `segmentLabelPoint(segment.points, anchor)` for all segment labels (tautology checked).

---

## 3. `refreshAll` idempotence (D1, D2)

On C/75 benchgen sheet:

| Transition | Result |
| --- | --- |
| `D0` → `refreshAll` → `D1` | **May differ** from `D0` (outside-closure normalisation on first pass) |
| `D1` → `refreshAll` → `D2` | **`D1 === D2`** (idempotent fixed point) |
| `D0` → `refreshAll` once | **`serialize` matches reference `D1`** from two-pass protocol |

**Classification:** Idempotence at the **refresh fixed point** is **confirmed**. First pass from raw benchgen is **not** identity (documented OPT-3.2 outside-closure behaviour).

---

## 4. Structural targets (C/75)

| Metric | Before (OPT-3.2-T paced/pointer) | After (this fix) | Target |
| --- | ---: | ---: | ---: |
| `geom:closure` / preview | 15 | **15** | 15 |
| `geom:liveEnds` / paced preview | 1125 | **0** | 0 |
| `refreshAll` / preview | 0 | **0** | 0 |
| `refreshSegment` total | 1140 | **15** | 15 |

### Measured (instrumentation ON)

**Paced P4, 60 steps, C/75:**

- `refreshSegmentCalls`: **900** (15×60)
- `refreshSegmentByCallsite`: **`geom:closure` only**
- `labelPlacementCalls`: 67500 (still 1125×60 — expected)

**Pointer, 40 steps, C/75:**

- `refreshSegmentCalls`: **600** (15×40 previews)
- `geom:liveEnds`: **absent**
- Before pointer total: **45600** (40×1140)

**Structural reduction factor (refresh invocations):** 1140 → 15 per preview class = **76×** (count-based, not wall-clock).

---

## 5. Paced P4 performance (instrumentation OFF)

Protocol: warmup 1, n=3, 60 steps, `nextTick`+rAF per step, production build.

| Recipe | **perStep median (ms)** |
| --- | ---: |
| C/50 | ~357 |
| C/75 | ~1390 |

**Caveats:**

- Still dominated by rebind/Vue/clone (OPT-4 class); not comparable to sync P4 ~11 ms/step.
- No before/after wall-clock A/B in same build (only structural before/after counters). Subjective R10 required.

**Historical reference:** OPT-3.2-T paced 5-step C/75 carried 5700 `refreshSegment` calls; same protocol class now 75 for 5 steps (closure only).

---

## 6. Regressions

| Gate | Result |
| --- | --- |
| `npm run check` | **Pass** |
| `npm run selfcheck` | **Pass** (includes `opt32lSelfcheck`) |
| `npm run bench:correctness` | **Pass** (13+4) |
| `npm run verify:bpsk2-ref` | **Pass** |

### `opt32lSelfcheck` coverage

- C/75 after `refreshAll` — full sheet scratch parity
- C/75 after `moveBlock` — closure segment parity + wire alignment
- G3 / M8 after move + refresh
- Resize `setBlockFields`
- Idempotence protocol above

**Not exhaustively automated in this package:** shift-duplicate, free-end, junction, every port variant — rely on existing `selfcheck` + C2a harness; extend in manual checklist.

---

## 7. Manual acceptance checklist

- [ ] C/25 — feels free of lag on block drag?
- [ ] C/50 — fluid?
- [ ] C/75 — still sticky vs acceptable?
- [ ] C/100 — exploratory feel (non-gating)
- [ ] BPSK 2 — labels track wires
- [ ] G3 / M8 — labels follow rigid wires
- [ ] Escape / undo-redo after block move

---

## 8. OPT-4 implications

L-Fix removes **label-driven `geom:liveEnds`** cost. Remaining interactive costs: sheet clone, rebind, `blockNodeUpdateCalls`, full `labels`/`wires` computed passes (67500 label placement calls / 60 paced previews without geometry refresh).

OPT-4 still needed for identity/rebind/scoped invalidation.

---

## 9. Roadmap update

| Step | Status |
| --- | --- |
| OPT-3.2-L review | Done |
| **OPT-3.2-L-Fix** | **Implemented — await manual R10 + commit approval** |
| Paced P4 standard profile | Recommend for Benchmark Center (future) |
| OPT-4 | Next after user checkpoint |
| OPT-3.3 / 3.4 | After OPT-4 reprioritisation |

---

## 10. Working tree inventory

| Path | Role |
| --- | --- |
| `diagram-lab/src/core/geometry.ts` | L-Fix + test helper |
| `diagram-lab/src/core/opt32lSelfcheck.ts` | Parity + idempotence |
| `diagram-lab/src/core/selfcheck.ts` | Wires opt32l |
| `diagram-lab/src/bench/opt32lAutobench.ts` | Checkpoint autobench |
| `diagram-lab/scripts/d5d0opt32l-label-fix-checkpoint.ts` | Driver |
| `diagram-lab/src/view/benchmark/BenchmarkCenterView.vue` | `opt32l=auto` |
| `docs/d5d0-opt3-2l-fix-canonical-label-placement.md` | This report |

Plus uncommitted OPT-3.2 / 3.2-D / 3.2-T artefacts.