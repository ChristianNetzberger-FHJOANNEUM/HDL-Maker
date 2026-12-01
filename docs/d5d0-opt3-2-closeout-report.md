# D5d.0-OPT-3.2 — Final acceptance and closeout

**Status:** Git checkpoint complete (four commits on `main`; push not authorised).  
**Prior packages:** OPT-3.1 `35327f3` · OPT-3.2 `5fabd40` · OPT-3.2-L `d3a48c0` · diagnostics `1260cc5` · docs closeout (this commit).  
**Next:** OPT-4.0-A **accepted** — [`d5d0-opt4-0a-closeout-report.md`](d5d0-opt4-0a-closeout-report.md). **OPT-4.0-A3** (Ctrl+A) then **OPT-4.1** (preview) per [`d5d0-opt4-0-local-preview-reactivity-architecture.md`](d5d0-opt4-0-local-preview-reactivity-architecture.md).

---

## 1. Manual functional acceptance — OPT-3.2-L-Fix (7/7)

| ID | Criterion | Result |
| --- | --- | --- |
| L1 | BPSK Demonstrator 2 | **PASS** |
| L2 | Block drag | **PASS** |
| L3 | Resize and port drag | **PASS** |
| L4 | G3 multi-block drag | **PASS** |
| L5 | M8 same-owner wire | **PASS** |
| L6 | Escape / undo / redo | **PASS** |
| L7 | Save / load | **PASS** |

**Geometric parity (automated):** **PASS** (`opt32lSelfcheck`, ε ≤ 1e⁻⁶ where tested).  
**Full-refresh idempotence:** **PASS** (D₁ === D₂ at fixed point; see §6).  
**Structural optimisation targets (L-Fix):** **PASS** (§5).  
**Standard regression gates:** **PASS** at closeout verification (§8).

Manual acceptance does **not** imply interactive performance goals are met (§2).

---

## 2. Manual performance observation — R10

| Diagram | User observation | Development goal |
| --- | --- | --- |
| C/25 | Slightly delayed | Practically delay-free |
| C/50 | Slightly delayed | Fluid |
| C/75 | Sticky, unpleasant | Fluid |
| C/100 | Barely usable | Fluid |

**Overall interactive performance objective: not achieved.**

This is **not** a functional regression and **not** a rejection of OPT-3.2 or L-Fix. Structural placement and label-geometry goals were met; remaining cost is dominated by preview/reactivity architecture (OPT-4 class).

**Do not** claim perceptible improvement from L-Fix based on manual acceptance alone. Instrumented pointer wall-clock moved ~1420 → ~1181 ms/step (headless, §7) — modest, not sufficient for R10.

---

## 3. Technical consolidation

### 3.1 Package lineage

| Package | Document | Key outcome |
| --- | --- | --- |
| OPT-3.2 | [`d5d0-opt3-2-incremental-block-translation.md`](d5d0-opt3-2-incremental-block-translation.md) | Closure refresh 1125→15 (C/75 block drag, programmatic browser) |
| OPT-3.2-D | [`d5d0-opt3-2d-browser-bottleneck-attribution.md`](d5d0-opt3-2d-browser-bottleneck-attribution.md) | Identity reset; pointer stickiness; label hypothesis |
| OPT-3.2-T | [`d5d0-opt3-2t-pointer-vs-p4-path-triage.md`](d5d0-opt3-2t-pointer-vs-p4-path-triage.md) | 1125 = `geom:liveEnds`, not `refreshAll` |
| OPT-3.2-L | [`d5d0-opt3-2l-label-geometry-hot-path.md`](d5d0-opt3-2l-label-geometry-hot-path.md) | Architecture review Alternative A |
| OPT-3.2-L-Fix | [`d5d0-opt3-2l-fix-canonical-label-placement.md`](d5d0-opt3-2l-fix-canonical-label-placement.md) | Canonical `segment.points` for labels |

### 3.2 Structural metrics (recorded)

| Metric | Before (reference) | After (L-Fix) |
| --- | ---: | ---: |
| Placement closure `refreshSegment` / preview (C/75) | 15 | **15** |
| Label `geom:liveEnds` / paced preview | 1125 | **0** |
| Total refresh / paced preview (placement + labels) | 1140 | **15** |
| Pointer diagnostic `refreshSegment` (40 steps) | 45 600 | **600** |
| Pointer wall-clock / step (headless report) | ~1420 ms | ~1181 ms |
| Label parity tolerance (tested) | — | ε ≤ **1e⁻⁶** |
| Full-refresh idempotence | — | **D₁ === D₂** |

**Distinct success:** OPT-3.2 + L-Fix met **structural** targets. **Program success:** R10 still open → **OPT-4** prioritised.

### 3.3 Optimisation ledger (post OPT-3.2 phase)

| Stage | Status |
| --- | --- |
| Duplicate resize previews | Optimised (prior packages) |
| Full project restore on hot path | Optimised (sheet-local baseline) |
| Global port capture | Optimised (OPT-3.1) |
| Global placement geometry refresh | Optimised (OPT-3.2) |
| Redundant label geometry refresh | Optimised (L-Fix) |
| Full active-sheet clone per preview | **Open** (OPT-4) |
| Global object reference replacement | **Open** (OPT-4) |
| Global `rebindAfterProject` | **Open** (OPT-4) |
| Full-sheet wire/label computeds | **Open** (OPT-4) |
| BlockNode update churn | **Open** (OPT-4) |
| Vue Flow / SVG paint | **Insufficiently isolated** |

**Decision:** No further isolated geometry micro-fixes before OPT-4 architecture.

---

## 4. OPT-4 prioritisation (approved direction, not authorised work)

**OPT-4** is a **shared preview + reactivity architecture**, not Vue-only tuning:

- Local baseline restoration (affected closure vs full sheet).
- Stable identities for unchanged model objects.
- Targeted reactive invalidation.
- Avoid global `doc` rebind when unnecessary.
- Scoped presentation updates.

**Reference gesture for OPT-4.0 review:** C/75 single-block drag.

| Concept (C/75, 1 block moved) | Current (identity snapshot) | Directional target |
| --- | ---: | ---: |
| Blocks reconstructed | 75 | 1 |
| Ports (ref churn) | 1125 | 15 (incident) |
| Segments (ref churn) | 1125 | 15 (closure) |
| Segment `refreshSegment` | 15 | 15 |

Actual mutation closure to be defined in architecture review. GDI is a foundation.

**Sequence:**

1. **This closeout** (checkpoint preparation).
2. **OPT-4.0** shared preview/reactivity architecture **review**.
3. **OPT-4.x** implementation packages (after approval).
4. **Reassess** OPT-3.3 (resize) / OPT-3.4 (port drag) after OPT-4.

---

## 5. Measurement documentation — L-Fix artifact

**Artifact:** [`d5d0opt32l-label-fix-checkpoint-2026-11-30.json`](../diagram-lab/benchmark-results/d5d0opt32l-label-fix-checkpoint-2026-11-30.json)  
**Git at capture:** `2f23f73` (dirty working tree).  
**Fixture:** C/50, C/75 · topology C · seed 1 · stubs · `d5d0a-5`.

### 5.1 Primary paced P4 (instrumentation **OFF**)

| Field | Value |
| --- | --- |
| Protocol | Warmup **1**, measured **3**, **60** preview steps |
| Pacing | `nextTick` + `requestAnimationFrame` per step |
| Commit phase | Not isolated in primary loop (cancel after preview batch) |

| Recipe | Median ms/step | Min | Max | n |
| --- | ---: | ---: | ---: | ---: |
| C/50 | **357.2** | 339.0 | 369.0 | 3 |
| C/75 | **1390.1** | 1264.2 | 1519.1 | 3 |

### 5.2 Structural diagnostic (instrumentation **ON**, same protocol, last sample pass)

| Recipe | Previews | `geom:closure` total | `geom:liveEnds` | `rebind` (peak) | `blockNodeUpdateCalls` |
| --- | ---: | ---: | ---: | ---: | ---: |
| C/50 | 60 | 240 (4×60) | **0** | 61 | 3000 |
| C/75 | 60 | 900 (15×60) | **0** | 122* | 4500 |

\*C/75 structural pass ran after C/50 in one browser session; cumulative C2e counters include prior recipe — use **per-recipe structural bench** fields for refresh attribution.

### 5.3 Pointer checkpoint (C/75, 40 steps, instrumentation ON)

| Metric | Value |
| --- | ---: |
| `refreshSegmentCalls` | 600 (15×40) |
| `geom:liveEnds` | **absent** |
| Wall clock | 47 232 ms (~**1180.8** ms/step) |
| `gesturePreviewCalls` | 39 |
| `blockNodeUpdateCalls` | 3075 |

### 5.4 Missing / incomplete vs ideal before–after pacing study

| Requested | Status |
| --- | --- |
| Paced P4 primary timing **after** L-Fix | **Present** (§5.1) |
| Paced P4 primary timing **before** L-Fix, **same 60-step / n=3 protocol** | **Not captured** in one paired A/B run |
| Before paced reference | OPT-3.2-T: **5-step** paced structural only (`geom:liveEnds` 5625/5 steps); **no** 60-step OFF timing |
| Sync P4 before/after | OPT-3.2-D: sync **~11 ms/step** (incremental); not paced — **not comparable** to §5.1 |

**No broad benchmark campaign** run for closeout. Do not infer CPU from refresh counts.

---

## 6. Label regression coverage

### 6.1 Automated (`opt32lSelfcheck`)

| Interaction | Coverage |
| --- | --- |
| C/75 after `refreshAll` — scratch parity | **Yes** |
| C/75 after `moveBlock` — closure parity | **Yes** |
| Wire alignment (`segment.points` = label) | **Yes** |
| G3 group move + refresh | **Yes** |
| M8 boundary move + refresh | **Yes** |
| Resize via `setBlockFields` | **Yes** |
| `refreshAll` idempotence D₁===D₂ | **Yes** |
| Benchgen D₀→D₁ fixed point | **Yes** |
| **Explicit `origins` overlay on `labelPlacement`** | **Not automated** (no production caller; path preserved in code) |

### 6.2 Harness / manual

| Interaction | Coverage |
| --- | --- |
| C2a harness (13+4) | **Pass** at closeout |
| BPSK 2 verify scripts | **Pass** |
| Shift+duplicate, junction, free-end, waypoint edits, hierarchy nav | **Existing selfcheck/C2a** partial; **not** expanded in L-Fix |

---

## 7. Correctness review (OPT-3.2)

| Item | Status |
| --- | --- |
| Outside-closure differential | Documented; closure match |
| Junction closure | Code + stub recipes |
| Test-only full refresh | `setBlockPlacementRefreshModeForTests` |
| Full-refresh idempotence | **D₁ === D₂**; first pass may normalise outside closure |

---

## 8. Regression verification (closeout run)

| Command | Result |
| --- | --- |
| `npm run check` | **Pass** |
| `npm run selfcheck` | **Pass** |
| `npm run bench:correctness` | **Pass** (prior closeout preparation; re-run before commit if tree changes) |
| `npm run verify:bpsk2-ref` | **Pass** (prior closeout preparation) |

BPSK demonstrator and G3/M8 reference fixtures preserved.

---

## 9. Working tree inventory

Uncommitted implementation + diagnostics + docs (representative):

| Area | Paths |
| --- | --- |
| OPT-3.2 core | `geometry.ts`, `geometryDependencyIndex.ts`, `opt32Selfcheck.ts`, `gdiSelfcheck.ts`, `selfcheck.ts` |
| OPT-3.2-L | `opt32lSelfcheck.ts` |
| Diagnostics | `benchInstrumentation.ts`, `browserAdapter.ts`, `c2eBenchDriver.ts`, `opt32d/t/lAutobench.ts`, `BenchmarkCenterView.vue`, scripts `d5d0opt32*.ts` |
| Benchmark JSON | `d5d0opt32d-*`, `d5d0opt32t-*`, `d5d0opt32l-*` |
| Docs | `d5d0-opt3-2*.md` (implementation, D, T, L, L-Fix, **this closeout**) |

Committed baseline: OPT-3.1 `35327f3`, strategic/docs commits per prior history.

---

## 10. Proposed commit plan (await explicit authorisation)

Logical separation — **four commits** recommended:

| # | Scope | Suggested message focus |
| --- | --- | --- |
| **1** | Incremental block placement only | `OPT-3.2: incremental block translation + GDI closure + opt32Selfcheck` |
| **2** | L-Fix + label tests | `OPT-3.2-L: canonical segment points for label placement` |
| **3** | Diagnostic infrastructure (optional squashed with 4) | `OPT-3.2-D/T/L: benchmark autobench, callsite counters, scripts, JSON artifacts` |
| **4** | Documentation only | `docs: OPT-3.2 acceptance, attribution, closeout` |

**Keep separate** from unrelated `d5d0-opt21/22-closeout` doc edits unless user chooses to amend those in docs-only commit.

**Do not** commit benchmark `.opt32d-*` backup snapshots under `benchmark-results/` unless explicitly desired.

---

## 11. Stop and handoff

- **No** further product optimisation in this package.
- **No** OPT-4 implementation until architecture review approved.
- Commits per §10 authorised; **push** not authorised until separately requested.

**Handoff:** Prepare git checkpoint per §10 → **OPT-4.0** architecture review with **C/75 block drag** as reference operation.

---

## 12. Cross-reference updates

- [`d5d0-opt3-2-incremental-block-translation.md`](d5d0-opt3-2-incremental-block-translation.md) — link to this closeout.
- [`d5d0-opt3-2l-fix-canonical-label-placement.md`](d5d0-opt3-2l-fix-canonical-label-placement.md) — acceptance 7/7, R10 limitations.
- [`d5d0-opt4-0-local-preview-reactivity-architecture.md`](d5d0-opt4-0-local-preview-reactivity-architecture.md) — OPT-4.0 review; frozen paced baseline; packages 4.1–4.5.