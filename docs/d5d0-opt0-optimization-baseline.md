# Pkg-OPT-0 — Optimization measurement baseline

**Status:** **ACCEPTED** (30 Nov 2026) — optimization baseline protocol; no optimization implementation authorized by this document.  
**Commit:** (Phase A — `D5d.0-OPT-0 optimization baseline accepted`).  
**Parent:** `docs/d5d0d-benchmark-consolidation-and-optimization-plan.md` (**ACCEPTED**, commit `6f28d9920a9d20da9d16f04ef19a8debf482f7fc`).  
**Prior:** `5b52f47d69b2f874ac3c73efb075fdb61c3ed0aa` (C2e).

---

## 1. Objective

Define a **compact, reproducible before/after protocol** for OPT-1…OPT-6 using **existing** drivers, frozen JSON, and the default recipe matrix — **without** new benchmark development, full C2e reruns, or extensive profiling.

OPT-0 is **documentation and procedure**, not a measurement campaign.

---

## 2. Standard optimization matrix

**Default (every package unless noted):** topology **C**, seed **1**, geometry **simple**, wiring **stubs**, generator **`d5d0a-5`** (unchanged).

| Recipe | Blocks | Segments | Ports | Nets | Role |
| ---: | ---: | ---: | ---: | ---: | --- |
| **C/25** | 25 | 375 | 375 | 213 | Small diagrams; fast regression signal |
| **C/50** | 50 | 375 | 750 | 425 | Typical teaching diagrams (blocks ↑, segments same as C/25) |
| **C/75** | 75 | **1 125** | **1 125** | 638 | Known **segment-density** stress (often worse than C/100) |
| **C/100** | 100 | 550 | 1 500 | 850 | Larger sheets — **optional** evidence only |
| C/250 | 250 | 1 875 | 3 750 | 2 125 | Major checkpoint only (counts from generator, **no frozen OPT JSON yet**) |
| C/1000 | 1 000 | 4 500 | 15 000 | 8 500 | Long-term scalability checkpoint only |

**Fingerprint rule:** Record `blocks`, `segments`, `ports`, `nets`, doc-hash prefix, and `targetProfile` for block 0 when a new run is taken. **Block count alone is insufficient** for scaling claims (C/75 ≫ C/100 in segment workload).

**Reserved sizes:** C/250, C/500, C/1000 — **no routine** OPT runs until architectural milestone or final scalability sign-off.

---

## 3. Compatible historical baselines (reuse as-is)

Do **not** rerun these for OPT-0 sign-off. Reference frozen artifacts at acceptance checkpoints.

| Layer | Driver / source | Recipes | Primary metrics | Artifact |
| --- | --- | --- | --- | --- |
| Node core | `npm run bench:node` / D5d.0-B | 10–100 ladder | `moveBlock`, `refreshAll`, serialize | `d5d0b-pkg1-node-v1` reports |
| Browser programmatic edit | `npm run bench:c2d3` | **C/25, C/50, C/75** | Browser P4 ms/preview step, commit, diagnostics | `d5d0c2d3-editing-2026-11-29.json` |
| Pointer gesture | `npm run bench:c2e` | **C/25, C/50, C/75** | `syncGestureMs` median, diagnostic preview/rebind counts | `d5d0c2e-pointer-gesture-2026-11-29.json` (**frozen**) |
| Viewport | `npm run bench:c2d1` | C ladder | Pan/zoom wall, FlowBridge v2 | `d5d0c2d1-*` JSON |
| Render pipeline | `npm run bench:c2d2` | As in report | SVG/computed counters | `d5d0c2d2-*` JSON |
| Pan/zoom UX (exploratory) | Benchmark Center C2c | 10–100 | Session charts | Historical JSON exports only |

**Gaps (acceptable for OPT-0):** No frozen C2d.3/C2e matrix at **C/100** — use C2c exploratory session or **one** short C2d.3 browser run **only when** an optimization touches C/100–scale (not in OPT-0).

---

## 4. Measurement layers (comparability)

| Layer | What it measures | Comparable across packages? | Misinterpretation |
| --- | --- | --- | --- |
| **Core computation** | Node `moveBlock` / `refreshAll` (P1) | Yes (same harness) | Ignores rebind |
| **Sync programmatic preview** | C2d.3 browser ms/step | Yes if recipe + steps unchanged | Under-represents pointer render |
| **Pointer gesture wall** | C2e `syncGestureMs` | Same driver, same steps only | **Not** editor-only latency; includes Playwright |
| **Reactive / async** | C2e `asyncSettleMs`, diagnostic counters | Diagnostic pass only | Not isolated subsystem |
| **Frame timing** | C2e diagnostic `frameIntervalMedian`; DevTools manual | Spot-check | rAF interval ≠ display FPS |
| **Commit / history** | C2d.3 commit vs preview | Yes | Already ≪ preview |
| **Load / memory** | `selfcheck`, D5d.0-B history size | Yes | Not gesture path |

**OPT-0 rule:** Every optimization report states **which layer** improved and **which layers were not remeasured**.

---

## 5. Routine before/after procedure (per optimization package)

### 5.1 Always (every package)

| Step | Command | Typical runtime |
| --- | --- | ---: |
| Typecheck | `npm run check` | ~15–25 s |
| Core semantics | `npm run selfcheck` | ~5–10 s |
| Harness | `npm run bench:correctness` | ~5–10 s |
| Reference | `npm run verify:bpsk2-ref` | ~5–10 s |

**Total routine gate:** ~**1–2 min** (no browser build).

### 5.2 Edit-path packages (OPT-1…4 default)

| Step | When | Command / action | Typical runtime |
| --- | --- | --- | ---: |
| Node spot | Optional quick signal | Single-recipe `moveBlock` via existing node bench or selfcheck perf block | &lt;1 min |
| Browser programmatic | **Default compare** | `bench:c2d3` — **subset:** document recipe list `C/25,C/75` only for weekly; full 3×3 matrix monthly | **~15–40 min** (full c2d3) |
| Pointer spot | Milestone or UX-affecting change | **Not** full C2e — `bench:c2e-port-verify` or future **10-step** C2e slice (not implemented in OPT-0) | ~1–2 min (port verify) |
| Frozen diff | Every package | Compare new JSON to §3 baselines; same `benchmarkDefinitionId` fields | Human review |

**Explicitly forbidden as routine:** Full **~89 min** `bench:c2e` matrix after every change.

### 5.3 Viewport-only packages (OPT-6 track)

- Reuse C2d.1 short recipe list (C/25 + C/75) — historical JSON comparison.

### 5.4 New measurements (only if essential)

| Trigger | Smallest allowed run |
| --- | --- |
| New recipe size first time | Single op, one recipe, 1 diagnostic sample |
| C/100 claim | C2d.3 browser block drag 60-step **one** sample C/100 |
| Scalability sign-off | Authorized checkpoint matrix C/250+ |

---

## 6. Performance acceptance targets

### 6.1 Usability objectives (development, not release blockers)

| Blocks | Objective |
| ---: | --- |
| 25–100 | Flüssige Bearbeitung |
| 250 | Gut bearbeitbar |
| 500 | Praktisch bearbeitbar |
| 1 000 | Stabil ladbar und sinnvoll navigierbar |

Productive teaching use may target **C/50–C/100** fluidity **without** requiring C/1000 fluid edit.

### 6.2 Engineering reference (60 Hz)

| Quality | Budget / frame |
| --- | ---: |
| Ideal | 16.67 ms |
| Still responsive | 33.33 ms |
| Noticeable lag | 100 ms |
| Poor | 200 ms |

Applies to **instrumented in-app frames** during drag — not C2e Playwright wall ms/move.

### 6.3 Numeric baselines for comparison (from accepted JSON — **initial** targets)

Use **percentage improvement vs frozen baseline** or **absolute ceiling** — never unsupported speedup multiples.

| Metric | Recipe | Frozen baseline (median) | Initial target (post OPT-2 class) | Stretch |
| --- | --- | ---: | --- | --- |
| Browser preview ms/step, block drag | C/75 | **96.35** (C2d.3 primary) | &lt; 50 | &lt; 20 |
| Browser preview ms/step, block drag | C/25 | **16.45** | &lt; 12 | &lt; 8 |
| Pointer sync wall ms/move (info) | C/75 block | **1 501** (derived) | &lt; 600 | &lt; 200 |
| Pointer sync wall / gesture | C/75 resize | **123 909** | &lt; 40 000 | &lt; 15 000 |
| Node moveBlock | C/75 | **~3.5 ms** (C2d.3 P1) | No regression | — |
| Commit vs preview | C/75 | commit ≪ preview (C2d.3) | Remain ≪ preview | — |

**Manual UX:** Spot-check sustained &lt;33 ms frames at C/75 block drag on dev build before declaring “flüssig” for that size.

---

## 7. Per-package benchmark selection

| Package | Primary compare | Secondary | Pointer / C2e |
| --- | --- | --- | --- |
| **OPT-0** | (this doc) | §3 frozen JSON | — |
| **OPT-1** | C2e diagnostic **1 sample** resize+port C/25 (authorized in OPT-1 only) | C2d.3 if preview count hooks added | Optional |
| **OPT-2** baseline deserialize | C2d.3 browser C/25+C/75, block drag diagnostic | Node P1 C/75 | Port-verify only |
| **OPT-3** incremental refresh | C2d.3 + diagnostic `segmentsProcessed` | Node refreshAll | Short pointer slice at milestone |
| **OPT-4** localized rebind | C2d.3 diagnostic render counters | C2e diagnostic excerpt (reuse JSON until remeasured) | Milestone |
| **OPT-5** coalescing | Pointer + Escape tests **after tests exist** | Frame samples | Required |
| **OPT-6** zoom/BlockNode | C2d.1 C/25+C/75 | C2d.2 counters | — |

---

## 8. Functional regression gates

### 8.1 Run on every optimization package (existing)

| Gate | Coverage |
| --- | --- |
| `bench:correctness` | Preview/commit, resize, placePort, stub bends, topology negatives, benchgen repeatability |
| `verify:bpsk2-ref` | Sender + full reference document |
| `selfcheck` | Core edit semantics, perf smoke |

### 8.2 Required before specific packages (gaps — **do not implement in OPT-0**)

| Requirement | Existing | Missing before package |
| --- | --- | --- |
| Baseline-independent preview | C2a `editSession-preview-commit` | Pointer-scale audit |
| One history entry per changed gesture | C2a TM gesture; C2e smoke | Formal Escape-cancel case |
| No history for unchanged / cancelled | Partial (C2a) | **Escape mid-gesture** (pointer) |
| Escape cancellation | — | **OPT-5 and any coalescing** |
| Pointer capture / cleanup | — | **OPT-5**, pointer packages |
| Undo **and** Redo | C2a undo/redo bends | **Redo after pointer commit** |
| Port / segment identity | C2a negatives | Pointer matrix optional |
| Unrelated object preservation | Topology intruder negative | Pointer-scale |
| Rigid stub translation | C2a, D5d.0-A docs | — |
| Guided ports | selfcheck | Micro-verify per kind |
| Manual wire / fixed waypoints | C2a fixed-bend suite | — |
| Net topology / disconnected fragments | C2a negative | — |
| Labels / arrowheads | BPSK verify | — |
| Hierarchy | Product manual | Automated gap |
| BPSK integrity | verify scripts | — |

**OPT-0 prerequisite for OPT-2 (edit path):** Acknowledge gaps; add **targeted** tests in the **same work order** as OPT-2 unless owner waives Escape/Redo deferral.

### 8.3 Port assertion policy (forward)

Use `verifyPortMovement` semantics (C2e port-verify); **reject** preview-only pass (see C2e report §14.8).

---

## 9. OPT-1 — proposed scope (not authorized)

**Question:** Why ~**80** previews / **40** resize moves and ~**60** / **30** port moves (C/25–C/50)?

**Not assumed:** Duplicate DOM listeners or duplicate Playwright events (delivered move count is **not** measured in C2e).

### 9.1 Minimal investigation procedure (OPT-1 only)

1. **Reuse evidence:** C2e diagnostic samples in frozen JSON (`gesturePreviewCalls` vs `pointerMovesPerGesture`).
2. **Single live run (~2–3 min):** Production preview URL `?benchmark&c2e=driver`, recipe **C/25**, instrumentation **on**, **one** resize + **one** port gesture; record `gesturePreviewCalls` and editing hooks (`snapshotEditingInstrumentation` peaks).
3. **Code trace (no fix):** Map event path resize (`onResizeMove`), port (`onPortMove`), and `recordGesturePreviewCall` — classify preview triggers per **product event**, not per Playwright loop.
4. **Optional:** Temporary counter distinguishing `preview()` invocations vs `placePort`/`setBlockFields` entry points (remove or gate behind flag before OPT-2).

### 9.2 OPT-1 acceptance criteria

| Criterion | Pass |
| --- | --- |
| Written report | At least one **evidence-backed** hypothesis for resize 2:1 and port 2:1 |
| DOM duplication | Explicitly **confirmed or ruled out** with method named |
| Semantic safety | Statement whether halving previews could break baseline semantics (**default: unknown until proven safe**) |
| Deliverable | Short doc or `docs/d5d0-opt1-preview-attribution.md` + optional tiny JSON |

### 9.3 OPT-1 non-goals

- No optimization patch  
- No full C2e matrix  
- No generator / schema change  

---

## 10. Required new baselines for OPT-0 sign-off

**None.** OPT-0 establishes protocol only. All numeric anchors in §6.3 come from **existing accepted JSON**.

Optional future baseline (not part of OPT-0 acceptance):

- C/100 C2d.3 browser row — **one** authorized run when first optimization claims C/100 fluidity.

---

## 11. Estimated routine verification cost

| Profile | Contents | Time |
| --- | --- | ---: |
| **Minimal** | §5.1 npm gates | ~2 min |
| **Standard edit package** | §5.1 + C2d.3 C/25+C/75 subset (when script/profile defined) | ~10–25 min |
| **Milestone** | Full C2d.3 3×3 + C2e diagnostic slice (not full matrix) | ~45–90 min |
| **Major checkpoint** | Full C2e or C/250 scale | Owner authorization |

---

## 12. Risks and unresolved questions

| Item | Note |
| --- | --- |
| C2d.3 vs C2e incomparable | Report both; never subtract |
| O1 “easy win” fallacy | OPT-1 before coalescing |
| Missing Escape/Redo tests | Blocks OPT-5; plan test work with OPT-2 |
| C/50 segment plateau | Compare using **segments** axis |
| Generator frozen | Re-baseline all comparisons if generator changes |
| Vue Flow | Optimize own path first (D5d.0-D accepted strategy) |

---

## 13. Review checklist (OPT-0 acceptance)

- [ ] Default matrix C/25,C/50,C/75 accepted  
- [ ] Historical JSON reuse rules accepted  
- [ ] No mandatory full C2e in routine  
- [ ] Regression gap table accepted before OPT-2  
- [ ] OPT-1 scope accepted for next authorization  

**Stop after OPT-0 acceptance.** Do not start OPT-1 without explicit authorization.

---

## 14. Changed files (this deliverable)

| File | Action |
| --- | --- |
| `docs/d5d0-opt0-optimization-baseline.md` | Created (this document, **uncommitted**) |
| `docs/d5d0d-benchmark-consolidation-and-optimization-plan.md` | Updated → **ACCEPTED** (Phase A commit) |
| `docs/d5d0c2-benchmark-center-spec.md` | D5d.0-D + OPT-0 status |
| `docs/d5d0c2e-pointer-gesture-benchmark.md` | D5d.0-D accepted pointer |