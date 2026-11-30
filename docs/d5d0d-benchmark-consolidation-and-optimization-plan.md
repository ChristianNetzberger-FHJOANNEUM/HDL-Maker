# D5d.0-D — Benchmark consolidation and optimization plan

**Status:** **ACCEPTED** (30 Nov 2026) — strategic consolidation and optimization plan; no optimization **implementation** authorized by this document alone.  
**Parent checkpoint:** `5b52f47d69b2f874ac3c73efb075fdb61c3ed0aa` (C2e accepted).  
**Successor:** `docs/d5d0-opt0-optimization-baseline.md` (Pkg-OPT-0, review).  
**Benchmark development phase:** **Closed** — reuse frozen JSON; no new exploratory attribution packages without explicit authorization.

---

## 1. Purpose

Consolidate evidence from D5d.0-A through C2e into a single optimization-facing view: confirmed costs, comparability limits, a coherent target architecture, small verifiable optimization packages, performance acceptance criteria, and regression obligations — **without** duplicating raw JSON tables.

**Primary references**

| Package | Report | Key artifact |
| --- | --- | --- |
| D5d.0-A | `docs/d5d0a-generator.md` | Generator `d5d0a-5`, size ladder 10–1000 |
| D5d.0-B | `docs/d5d0b-pkg1-node-benchmark-report.md` | Node harness |
| D5d.0-C browser | `docs/d5d0c-pkg2-browser-benchmark-report.md` | Early browser wall |
| C2a/C2b | `docs/d5d0c2-benchmark-center-spec.md` | `npm run bench:correctness`, C2 node |
| C2c | Spec §19 | Benchmark Center UI frozen |
| C2d.1 | `docs/d5d0c2d1-viewport-performance-attribution.md` | Viewport / FlowBridge |
| C2d.2 | `docs/d5d0c2d2-render-pipeline-attribution.md` | Render pipeline counters |
| C2d.3 | `docs/d5d0c2d3-editing-operation-attribution.md` | `d5d0c2d3-editing-2026-11-29.json` |
| C2e | `docs/d5d0c2e-pointer-gesture-benchmark.md` | `d5d0c2e-pointer-gesture-2026-11-29.json` |

---

## 2. Consolidated evidence (by theme)

### 2.1 Load and serialization

| Conclusion | Class | Source |
| --- | --- | --- |
| Parse/serialize cost grows with document bytes but is not the dominant interactive cost at C/75 | **Supported, not isolated** | D5d.0-B, C2d.3 P3 vs P4 |
| Full JSON baseline restore (`parseProject`) on **every preview step** | **Confirmed** | C2d.3 diagnostics, C2e counters |
| History serialize on commit ≪ preview wall | **Confirmed** | C2d.3 |

### 2.2 Geometry refresh

| Conclusion | Class | Source |
| --- | --- | --- |
| `refreshAll` processes **all** segments per preview | **Confirmed** | C2d.3, C2e `segmentsProcessed ≈ previews × segmentCount` |
| Local edits do not narrow refresh scope today | **Confirmed** | C2d.3 |
| Attached-stub translation semantics correct but expensive at scale | **Supported** | D5d.0-A S4, C2d.3 |

### 2.3 Reactivity and rebind

| Conclusion | Class | Source |
| --- | --- | --- |
| `rebindAfterProject` per preview | **Confirmed** | C2d.3, C2e ≈1 rebind per preview |
| `computedWiresEval` per preview under real pointer | **Supported, not isolated** | C2e (was **unresolved** in C2d.3 sync-only window) |
| BlockNode update fan-out grows with diagram size during drag | **Supported** | C2e render counters |
| Vue Flow internal share of cost | **Unresolved** | No isolated A/B |

**Strategy (accepted):** Address **confirmed own-architecture costs** (O2–O5, investigate O1) before questioning Vue Flow as a platform choice. Vue Flow replacement is **not** a current optimization hypothesis.

### 2.4 Viewport and rendering

| Conclusion | Class | Source |
| --- | --- | --- |
| Pan/zoom cost includes FlowBridge + paint, not O(1) transform only | **Confirmed** | C2d.1 |
| SVG/layout/paint during interaction | **Supported** | C2d.2, C2e sync wall (not decomposed) |
| Zoom triggers broad BlockNode refresh | **Confirmed** | C2d.2 |
| Display FPS from C2e ms/move | **Not supported** | C2e §16 |

### 2.5 Pointer vs programmatic preview

| Conclusion | Class | Source |
| --- | --- | --- |
| C2d.3 browser programmatic loop **under-represents** per-step async/render vs real pointer | **Confirmed** | C2e vs C2d.3 (incompatible paths; do not subtract) |
| Super-linear C/25→C/75 scaling on sync gesture wall | **Supported** | C2e primary JSON |

### 2.6 Correctness and semantics

| Conclusion | Class | Source |
| --- | --- | --- |
| Baseline snapshot semantics for gestures | **Confirmed** | C2 harness, C2e smoke |
| Escape / capture / redo at pointer scale | **Unresolved / untested** | C2e gaps → mandatory regression before optim |
| Port drag produces geometry at C/75 (strict micro-verify) | **Confirmed** | `d5d0c2e-port-verify-c75-2026-11-30.json` |

### 2.7 History as primary bottleneck

| Conclusion | Class | Source |
| --- | --- | --- |
| History commit as **primary** drag bottleneck | **Not supported** | C2d.3 commit ≪ preview |

---

## 3. Measurement comparability (preserve)

| Comparison | Verdict |
| --- | --- |
| Node P3 vs Browser P4 wall | **Incompatible paths** — shared recipes only |
| C2d.3 per-preview browser vs C2e per-pointer sync | **Incompatible scheduling** |
| Pre–FlowBridge pan vs C2d.1 v2 | **Do not compare** (spec §20) |
| C/50 segment count (375) vs C/25 | **Same document segments** — block/port count differs (generator property) |
| `perPointerMoveMs` vs frame budget | **Derived macro metric** vs engineering 16.67 ms **per frame**, not per Playwright move |

---

## 4. Optimization candidates (O1–O8)

| ID | Candidate | Evidence | Investigation status |
| --- | --- | --- | --- |
| **O1** | Redundant preview executions (resize ~2×, port ~2× at C/25–50) | C2e diagnostic | **Open** — not proof of duplicate DOM handlers; may be multi-event handlers, extra preview calls inside one pointer event, or instrumentation boundaries |
| **O2** | Full baseline JSON deserialization per preview | C2d.3 **Confirmed** | Ready for architecture package |
| **O3** | Global `refreshAll` / all-segment processing | C2d.3, C2e **Confirmed** | Coupled with O4–O5 |
| **O4** | Full document rebind / object identity replacement | C2d.3, C2e **Confirmed** | Coupled with O2–O5 |
| **O5** | Repeated wire / computed evaluations | C2e **Supported** | Coupled with O3–O4 |
| **O6** | Zoom-dependent BlockNode fan-out | C2d.2 **Confirmed** | Orthogonal to edit path |
| **O7** | SVG paint / compositing | C2d.2, browser traces **Supported** | Needs frame tooling for package-level acceptance |
| **O8** | History / memory | D5d.0-B selfcheck | **Low priority** vs O2–O5 |

**Priority order (product owner, 30 Nov 2026):** O2–O4 **high**, O5 supported **high**, O1 investigate **high**, O6–O7 **medium**, O8 **low**.

**Priority hypothesis:** O2–O5 share one **preview execution path**; treat as a **single architectural program** with phased milestones, not independent micro-patches that fight each other.

---

## 5. Target architecture (incremental editing)

### 5.1 Current path (attributed)

```
Pointer move → product handler → TM preview
  → parseProject(baseline) [O2]
  → local geometry edit
  → refreshAll(all segments) [O3]
  → commit draft → rebindAfterProject [O4]
  → Vue computeds / Vue Flow [O5]
  → browser layout/paint [O7]
→ pointer up → deferred rAF commit → history +1
```

### 5.2 Target path (design intent — not implemented)

```
Pointer move → read-only gesture baseline (immutable for gesture duration)
  → local geometry preview from baseline + delta [no full deserialize]
  → incremental refresh(affected objects + dependency closure) [O3]
  → localized reactive patch; stable identities for unaffected nodes [O4–O5]
  → bounded frame work / coalesced previews where safe [O1]
→ pointer up → single canonical commit → one history entry
```

### 5.3 Invariants (must preserve)

Canonical document and net semantics; port/segment identity; disconnected same-net fragments; rigid stub translation; guided ports; manual wire geometry and fixed waypoints; labels and arrowheads; hierarchy; Escape and Undo/Redo; exactly one history entry per changed gesture.

**Non-goals:** Second canonical model, parallel history system, legacy dual-stack compatibility layer.

### 5.4 Mechanism neutrality

Implementation may use structural sharing, sheet-level dirty regions, computed caching, or gesture-scoped draft views — **trade-off study required** per package. Do not pre-select Vue patterns before dependency tracking design exists.

---

## 6. Optimization roadmap (proposed packages)

Packages are **proposals** for review — not authorized work orders.

### Pkg-OPT-0 — Measurement harness for optimizations

| Field | Content |
| --- | --- |
| Objective | Standard before/after matrix per package |
| Evidence | C2c center + frozen C2d.3/C2e JSON |
| Matrix | C/25 + C/75; ops: block drag (C2e short sample **or** C2d.3 browser 10-step diagnostic), resize 10-step; **not** full 89 min C2e |
| Regression | `check`, `selfcheck`, `bench:correctness`, `verify:bpsk2-ref` |
| Acceptance | Documented comparability note per run |
| Rollback | Git checkpoint per package |

### Pkg-OPT-1 — Preview call inventory (O1)

| Field | Content |
| --- | --- |
| Objective | Attribute resize/port preview doubling |
| Motivation | C2e ~80/40 and ~60/30 patterns |
| Dependencies | None (instrumentation only) |
| Architecture | None |
| Impact | Unknown until attributed — **no speedup claims** |
| New tests | Listener leak / double-fire detector (future) |
| Benchmark | C2e diagnostic **single** recipe resize+port, 1 sample |
| Acceptance | Written root-cause hypothesis with evidence |
| Rollback | Remove extra counters |

### Pkg-OPT-2 — Gesture baseline without full parse (O2)

| Field | Content |
| --- | --- |
| Objective | Replace per-step `parseProject` with gesture-scoped immutable baseline + patch application |
| Evidence | C2d.3 `projectPreviewBaselineRestores` |
| Dependencies | Pkg-OPT-0 |
| Architecture | Gesture baseline handle; sheet clone or structural diff |
| Impact | Expect largest win on preview path — quantify via Pkg-OPT-0 matrix |
| Regression | C2a harness + C2e port-verify + stub topology cases |
| Benchmark | C2d.3 diagnostic browser + short C2e block drag |
| Acceptance | ≥ measurable median drop on C/75 preview step **or** documented blocker |
| Rollback | Feature flag `gestureBaselineV2` off |

### Pkg-OPT-3 — Incremental geometry refresh (O3)

| Field | Content |
| --- | --- |
| Objective | `refreshAffected` instead of `refreshAll` for preview |
| Evidence | 75:1 processed vs attached ratio at C/75 |
| Dependencies | Dependency graph from edit targets; likely after Pkg-OPT-2 design |
| Architecture | Affected block set → segment subset |
| Regression | Stub drag, net topology, fixed bends |
| Acceptance | Correctness 14/14 + editing targets unchanged on BPSK |
| Rollback | Flag `incrementalRefresh` |

### Pkg-OPT-4 — Localized rebind (O4–O5)

| Field | Content |
| --- | --- |
| Objective | Narrow `rebindAfterProject` and wire computeds during preview |
| Evidence | C2e rebind ≈ preview count |
| Dependencies | Pkg-OPT-2/3 stable draft semantics |
| Impact | Coupled to Vue layer — measure `computedWiresEval` and frame time |
| Acceptance | Counter drop + no correctness regression |
| Rollback | Full rebind path preserved behind flag |

### Pkg-OPT-5 — Frame budgeting / preview coalescing (O1 + O7)

| Field | Content |
| --- | --- |
| Objective | Safe coalescing of preview under pointer flood |
| Dependencies | Pkg-OPT-1 findings; must not break baseline semantics |
| Risk | Highest UX risk — late in sequence |
| Acceptance | Pointer verify + Escape tests **must exist first** |

### Pkg-OPT-6 — Viewport / BlockNode zoom path (O6)

| Field | Content |
| --- | --- |
| Objective | Reduce zoom-driven full-node refresh |
| Evidence | C2d.2 |
| Independence | Can parallel early work if touch-edit path untouched |
| Acceptance | C2d.1 pan/zoom short matrix |

**Suggested order:** OPT-0 → OPT-1 → OPT-2 → OPT-3 → OPT-4 → (OPT-5, OPT-6 as parallel tracks).

---

## 7. Performance targets

### 7.1 Product usability (qualitative north star)

| Blocks | Target experience |
| ---: | --- |
| 25, 50, 75, 100 | **Flüssig** — continuous drag without visible stutter (**development objectives**; productive use does **not** require C/1000 fluid edit) |
| 250 | **Gut bearbeitbar** |
| 500 | **Praktisch bearbeitbar** |
| 1 000 | **Stabil ladbar**, navigation OK |

### 7.2 Engineering budgets (60 Hz reference)

| Class | Ideal | Good | Noticeable lag | Poor |
| --- | ---: | ---: | ---: | ---: |
| Frame budget | 16.67 ms | 33.33 ms | 100 ms | 200 ms |

Apply to **in-app frame intervals** and **User Timing** where instrumented — **not** to raw C2e Playwright sync wall per move.

### 7.3 Proposed measurable acceptance (initial vs stretch)

Values are **development proposals**, not pre-agreed acceptance gates — **Pkg-OPT-0** (`d5d0-opt0-optimization-baseline.md`) defines the routine comparison protocol.

| Operation | Size | Metric layer | Initial target (median) | Stretch |
| --- | --- | --- | --- | --- |
| Load/install | C/100 | Node parse+mount | TBD from D5d.0-B baseline | 50% of baseline |
| Block drag | C/75 | C2d.3 browser ms/preview step | &lt; 40 ms | &lt; 16 ms |
| Block drag | C/75 | C2e-derived ms/move (informational) | &lt; 500 ms | &lt; 150 ms |
| Resize | C/75 | C2e short sample sync | &lt; 60 s/gesture | &lt; 15 s |
| Port drag | C/75 | port-verify + 10-step sample | Functional + &lt; 20 s | &lt; 5 s |
| Pan | C/75 | C2d.1 wall/step | no regression vs accepted JSON | 30% reduction |
| Commit / undo | C/75 | C2d.3 commit / undo | remain &lt;&lt; preview | keep |
| Memory | digital+200 | selfcheck hist40 | no regression | TBD |

**Desktop UX:** Qualitative “flüssig” at C/75 requires **sustained** sub-33 ms frames during drag — validate with Performance panel spot checks, not Playwright alone.

---

## 8. Benchmark strategy during optimization

| Rule | Detail |
| --- | --- |
| Reuse | Benchmark Center, `bench:c2d3`, short C2e slice, `bench:correctness` |
| Freeze | Historical JSON filenames and git tags at acceptance |
| Before/after | Pkg-OPT-0 matrix per change |
| Expensive | Full `bench:c2e` only at **major checkpoints** |
| Fingerprints | Record `totalSegments`, block 0 profile, definition id |
| Comparability | Document path (Node vs browser vs pointer) in every report |

---

## 9. Functional regression strategy

### 9.1 Always run (per package)

- `npm run check`
- `npm run selfcheck`
- `npm run bench:correctness` (14 cases)
- `npm run verify:bpsk2-ref`

### 9.2 Required before first edit-path optimization (tests not in this work order)

| Area | Existing coverage | Gap |
| --- | --- | --- |
| Move block | C2a positive | — |
| Preview/commit | C2a | Pointer Escape |
| Port place | C2a, C2e smoke | Strict `t` on all recipes |
| Stub topology | C2a negatives | Pointer-scale identity audit |
| Undo/redo | C2a fixed-bend | Redo after pointer commit |
| BPSK | verify scripts | Visual optional |

### 9.3 Port assertion policy

Future benchmarks: **reject** preview-only pass; require `verifyPortMovement`-class checks (see C2e report §14.8).

---

## 10. Risks and open questions

| Risk | Mitigation |
| --- | --- |
| Optimizing one layer while rebind/refresh remain global | Package order OPT-2→4 |
| O1 misread as “easy delete half the previews” | OPT-1 attribution first |
| Playwright metrics mistaken for UX | Dual metrics: in-app frame + wall |
| C/50 segment plateau confuses scaling law | Chart segments axis in Benchmark Center |
| Guided vs border ports diverge | Separate micro-verifies per port kind |
| Generator change invalidates history | **No generator changes** during optim phase without re-baselining |

**Open:** Exact cause of resize 80/40 previews; whether coalescing is semantically safe; minimal dependency graph for incremental `refreshAll`; Vue Flow upgrade interactions.

---

## 11. Benchmark phase closure

| Phase | Status |
| --- | --- |
| Infrastructure (C2a–C2c) | **Closed** |
| Attribution (C2d.1–C2d.3, C2e) | **Closed** |
| Consolidation (this document) | **Closed (ACCEPTED)** |
| OPT-0 baseline protocol | **Closed (ACCEPTED)** |
| OPT-1 preview attribution | **Closed (ACCEPTED)** |
| Resize-dedup micro-fix | **Closed (ACCEPTED)** |
| OPT-2 gesture baseline (architecture) | **Review** |
| Optimization implementation (OPT-1+) | **Not started** |

No new exploratory benchmark packages without explicit authorization. Product work (shape library, SVG export, Ginko, learning platform) remains **out of scope** for D5d benchmark track.

---

## 12. Acceptance record (30 Nov 2026)

- [x] Evidence classifications agreed  
- [x] O1–O8 priorities and OPT package sequence  
- [x] Target architecture invariants complete  
- [x] Performance objectives documented as **development goals** (not blockers for productive use)  
- [x] Regression gaps acknowledged before OPT-2  
- [x] **Pkg-OPT-0** authorized (baseline protocol only — no optimization code)

**Next:** Accept **OPT-0** document, then authorize **OPT-1** attribution (investigation only).