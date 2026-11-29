# D5d.0-C Package 2 — Result validation (read-only)

**Sources:** `diagram-lab/benchmark-results/d5d0c-pkg2-browser-2026-11-29.json`, terminal log `567655`, harness `d5d0cStageHooks.ts`, driver `d5d0c-browser-benchmark.ts`.  
**No rerun, no code changes in this step.**

---

## 1. Execution status

| Check | Result |
| --- | --- |
| Planned recipes | **8/8** present (C/10,25,50,75,100,200,250 + A/50) |
| Repetitions | Block drag: **2 warmup + 5 measured** per op (JSON `samples: 5`) |
| JSON complete | Yes — 1157 lines, all recipe objects with load + gestures |
| Markdown report | Written to `d5d0c-pkg2-browser-benchmark-report.md` |
| Recipe `errors` | **All `[]`** — no per-recipe failures recorded |
| Autobench completion | `limitations` includes **「All matrix recipes completed.」** |
| Browser status | `data-d5d0c-status=done` implied (results read before driver exit path) |

### Exit code 1 after ~45 minutes

| Evidence | Interpretation |
| --- | --- |
| Terminal `running_for_ms: 2705597` (~45.0 min) | Matches driver `totalTimeout = 45 * 60_000` and likely **shell max duration** |
| Stdout ends with successful `wrote …json` / `wrote …md` | **Autobench and file export completed** before process exit |
| No stderr / error line in terminal log | No recorded Playwright or `report.error` failure |
| Driver ends with `browser.close()` then `preview.kill()` | Hang or kill during teardown **possible** but unlogged |

**Conclusion:** Benchmark **data collection succeeded**; Exit 1 is **most consistent with a 45-minute host/shell cap or teardown after success**, not with a partial matrix. **Formal root cause of Exit 1: unresolved** (no post-write stack trace).

---

## 2. Gesture workload (60 vs 120 steps)

| Item | Block drag preview | Resize | Port drag | Pan | Zoom |
| --- | --- | --- | --- | --- | --- |
| **Intended steps (code)** | **`PREVIEW_STEPS = 60`** | 40 | 30 | 40 | 20 |
| vs D5d prep §9.2 | Target **120** — **deliberately halved** in Package 2 initial | ad hoc | ad hoc | ad hoc | ad hoc |
| Documented | `limitations[0]` in JSON + `d5d0cAutobench.ts` | — | — | — | — |
| Pointer / DOM events | **None** — direct `edits().preview(fn)` | same | same | viewport ref only | viewport ref only |
| Preview updates | **60×** `TransactionManager.preview` per measured sample | 40× | 30× | N/A | N/A |
| Frame opportunities | **Not measured** on drag (`rafSamples: 0`) | 0 | 0 | **40× `await rAF` per sample** | **20× rAF** |
| Deliberate pacing | **No** `await rAF` between drag previews | No | No | **Yes** (~16.7 ms/step → ~666 ms wall @ 40 steps) | **Yes** |
| Wall vs CPU | Drag wall = synchronous JS + Vue flush; **not** framed-paced | | | Pan/zoom wall **includes rAF waits** | |

**60 steps:** All **60 were executed** per sample (loop `for (step = 0; step < steps)`). Not a truncation failure — **protocol change** vs 120.

**C/50 normalisation:** Preview wall median **1783 ms** ÷ 60 ≈ **29.7 ms/step** (median). This is **not** the same as measured FPS; no frame timestamps were collected for drag.

---

## 3. Correctness status

| Layer | Checked? |
| --- | --- |
| Load | `validateBenchDocument` after `openInstalled` (throws on fail) |
| Gestures | **No** automated geometry/hash assert after drag/resize/port |
| Functional | Implicit pass = autobench finished without throw; `errors: []` |

Package 2 browser run is **timing-first**; gesture correctness is **not separately attested** in JSON.

---

## 4. Consolidated results (median ms; p95 in parentheses where useful)

Ports = **blocks × 15** (Topology C/A recipe). Times from browser JSON unless noted.

### 4.1 Load / mount (ms)

| Recipe | Blocks | Segments | Ports† | install | settle (3×rAF) | install+settle | generate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C/10 | 10 | 75 | 150 | 40.1 | 21.9 | 62.0 | 4.7 |
| C/25 | 25 | 375 | 375 | 173.8 | 42.0 | 215.8 | 8.4 |
| C/50 | 50 | 375 | 750 | 356.9 | 48.0 | 404.9 | 33.0 |
| C/75 | 75 | 1125 | 1125 | 1300.2 | 92.3 | 1392.5 | 25.8 |
| C/100 | 100 | 550 | 1500 | 1442.0 | 62.4 | 1504.4 | 11.6 |
| C/200 | 200 | 900 | 3000 | 5543.4 | 217.7 | 5761.1 | 40.1 |
| C/250 | 250 | 1875 | 3750 | 9152.9 | 69.3 | 9222.2 | 81.9 |
| A/50 | 50 | 100 | 750 | 201.4 | 32.6 | 234.0 | 4.2 |

†Nominal port count, not measured independently.

**Fit:** `fitToken` bump on load (fit-to-content); settle is **3× rAF** after install — included in mount path.

### 4.2 Block drag (60 preview steps, instrumentation OFF)

| Recipe | preview wall med (p95) | ms/step (med) | commit med (p95) | undo med | redo med |
| --- | --- | ---: | --- | ---: | ---: |
| C/10 | 156.5 (167) | 2.6 | 1.9 (2.0) | 1.9 | 1.9 |
| C/25 | 1335.1 (1398) | 22.3 | 8.2 (11.8) | 8.1 | 7.9 |
| C/50 | **1783.2 (1813)** | **29.7** | **9.8 (12.9)** | 8.8 | 10.0 |
| C/75 | 7382.6 (8048) | 123.0 | 26.2 (41.8) | 22.3 | 23.3 |
| C/100 | 4238.0 (4450) | 70.6 | 16.5 (17.2) | 15.4 | 16.0 |
| C/200 | 12545.2 (13334) | 209.1 | 52.7 (64) | 27.3 | 29.9 |
| C/250 | 30037.7 (30148) | 500.6 | 49.7 (63.9) | 52.1 | 46.6 |
| A/50 | 326.0 (332) | 5.4 | 3.2 (3.6) | 3.0 | 3.6 |

**Node reference (Pkg1, C/50):** `moveBlock` median **1.14 ms** (single call, clone+instrumentation) — **not** comparable 1:1 to 60-step project preview wall.

### 4.3 Resize (40 steps) / port (30 steps) — med wall (p95) / commit med

| Recipe | resize wall | resize commit | port wall | port commit |
| --- | --- | ---: | --- | ---: |
| C/10 | 137 (142) | 1.9 | 67 (72) | 2.0 |
| C/25 | 736 (737) | 8.0 | 504 (506) | 8.7 |
| C/50 | 1165 (1246) | 9.6 | 739 (741) | 10.4 |
| C/75 | 4165 (4353) | 25.5 | 2851 (2870) | 25.9 |
| C/100 | 2568 (2574) | 19.7 | 1871 (1875) | 16.5 |
| C/200 | 7897 (8200) | 47.4 | 5331 (5382) | 28.0 |
| C/250 | 18765 (18877) | 59.8 | 14063 (14494) | 66.6 |
| A/50 | 218 (223) | 3.5 | 163 (164) | 3.4 |

### 4.4 Pan / zoom (includes rAF pacing per step)

| Recipe | pan med (p95) | zoom med (p95) | pan ms/step≈ | zoom ms/step≈ |
| --- | --- | --- | ---: | ---: |
| C/10 | 666 (667) | 333 (334) | 16.7 | 16.7 |
| C/25 | 667 (667) | 352 (369) | 16.7 | 17.6 |
| C/50 | 667 (667) | 454 (584) | 16.7 | 22.7 |
| C/75 | 798 (828) | 947 (964) | 20.0 | 47.4 |
| C/100 | 667 (667) | 770 (787) | 16.7 | 38.5 |
| C/200 | 898 (901) | 1109 (1155) | 22.5 | 55.5 |
| C/250 | 1441 (1443) | 1684 (1684) | 36.0 | 84.2 |
| A/50 | 667 (667) | 333 (334) | 16.7 | 16.7 |

Pan/zoom **at 10–50 blocks (C)** show ~666 ms pan / ~333 ms zoom at 40/20 rAF steps — **largely pacing-dominated**, weak function of diagram size until C/75+.

### 4.5 Diagnostic (instrumentation ON, 15 previews, single sample)

| Recipe | refreshAllCalls | refreshSegmentCalls (15×seg/refresh) |
| --- | ---: | ---: |
| C/50 | 15 | 5625 (=15×375) |

Confirms each preview invokes **project-level replay** + core `refreshAll` per drag step (not isolated).

---

## 5. Preliminary attribution (measured vs hypothesis)

| Cost bucket | Measured? | C/50 indication |
| --- | --- | --- |
| Diagram core `moveBlock` only | Node Pkg1 | ~**1.1 ms** |
| Browser 60× project `preview` + Vue/VF/SVG | Browser | ~**1783 ms** wall (~30 ms/step) |
| Gesture `commit` | Browser | ~**9.8 ms** — **not** dominant vs preview |
| Undo/redo (project) | Browser | ~**8–10 ms** |
| Mount `install` + settle | Browser | ~**405 ms** |
| Pan/zoom harness | Browser | ~**667 / 454 ms** with **built-in rAF pacing** |

**C/50 ~1.8 s drag preview does not include deliberate rAF between preview steps** — wall time reflects **synchronous preview work** (JS + reactivity + render), not idle frame pacing.

**Do not attribute full Node/browser gap to Vue Flow or SVG alone** — current probe measures **combined UI stack**; diagnostic counters only separate **refreshAll/segment** frequency inside that stack.

**Scaling (install+settle vs blocks):** Sublinear settle at C/250 vs C/200; **install** dominates mount growth (C/200 **5.5 s**, C/250 **9.2 s**). Preview wall grows **~30 ms/step (C/50)** to **~500 ms/step (C/250)** — strong segment-count correlation (375→1875 segments) with **non-linear ms/step** growth.

---

## 6. Package 2 acceptance note

**Status (29 Nov 2026):** **Accepted as provisional browser performance baseline** — not proof of real pointer-gesture FPS or correctness of gesture outcomes. See [D5d.0-C2 spec](d5d0c2-benchmark-center-spec.md) §1.

| Criterion | Status |
| --- | --- |
| Matrix executed | **Yes** (8 recipes) |
| Method deviation | **60** preview steps (not 120) — documented |
| Exit code | **Exit 1 unresolved**; data **complete** |
| Ready for D5d.0-D comparison | **Yes** with documented limitations |
| Regression gate until correctness asserts | **No** — required in C2 engine |

**C2:** Architecture spec — [d5d0c2-benchmark-center-spec.md](d5d0c2-benchmark-center-spec.md). **Implementation not released.**