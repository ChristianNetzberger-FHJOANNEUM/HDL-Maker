# D5d.0-OPT-4.0-A — Final acceptance and closeout

**Date:** 1 Dec 2026  
**Package:** OPT-4.0-A (geometry + regression + Select All)  
**User acceptance:** Group translation **20/20**; Select All **10/10**; **217** subset regressions; keyboard browser **9/9**  
**Git:** `c31fbc2` (A geometry) · A3 checkpoint follows separately (`feat(diagram-lab): finalize select-all keyboard ownership`)

---

## 1. Original defect (A4)

**Symptom:** Full or partial block group translation on the five-block junction + fixed-waypoint reference design left **junctions untranslated** or **mixed rigid/refresh** behaviour → branch distortion, broken endpoint coincidence at stationary anchors (partial selection).

**Classification:** Canonical geometry / placement policy — not an OPT-3.2 incremental-refresh regression.

**Review artefact:** [`d5d0-opt4-0a-group-translation-and-select-all-review.md`](d5d0-opt4-0a-group-translation-and-select-all-review.md)

---

## 2. Fix packages

| Package | Problem | Corrective theme | Detail doc |
| --- | --- | --- | --- |
| **Fix1** | R1 full five-block move | Uniform multi-block path: junction + branched rigid translate; leader Δ group snap | [`d5d0-opt4-0a1-fix1-interactive-group-translation.md`](d5d0-opt4-0a1-fix1-interactive-group-translation.md) |
| **Fix2** | R1b alternating preview | Absolute pointer Δ from stable gesture baseline; ignore untrusted rebind drag events | [`d5d0-opt4-0a1-fix2-preview-geometry-stability.md`](d5d0-opt4-0a1-fix2-preview-geometry-stability.md) |
| **Fix3** | R3 partial group | `placementClosureFullyOnMovedBlocks` — rigid branch only when **all closure block anchors ⊆ moved** | [`d5d0-opt4-0a1-fix3-partial-group-translation.md`](d5d0-opt4-0a1-fix3-partial-group-translation.md) |

**Core code:** `geometry.ts`, `geometryDependencyIndex.ts`, `edit.ts`, `DiagramStage.vue`, headless `opt4aSelfcheck.ts` / `opt4aSubsetSelfcheck.ts`, Playwright `verify:opt40a-group-pointer`.

---

## 3. Automated regression (A2)

| Suite | Coverage | Result |
| --- | --- | --- |
| `runOpt4aSelfcheck` | Five-block rigid, G3, preview/commit instrumentation, Fix2 idempotence | pass |
| `runOpt4aSubsetSelfcheck` | **31** nonempty subsets × **7** displacement vectors (h±, v±, diagonal ±, zero) | **217** cases + R3 junction + Port–Port partial rigid |
| `bench:correctness` | Existing graph | pass |
| `verify:bpsk2-ref` | Reference project | pass |

**Displacement vectors (subset matrix):** `(13,-9)`, `(17,0)`, `(-17,0)`, `(0,14)`, `(0,-14)`, `(-11,-16)`, `(0,0)` — floating tolerance `OPT4A_RIGID_TOL` (0.02) blocks/junctions; endpoint consistency **0.5 px**.

**Pointer evidence (preserved, not re-run for closeout):** `diagram-lab/benchmark-results/d5d0opt40a-group-pointer-verify-2026-12-01.json`

**Rigid eligibility note:** Closure-wide rigid translation applies only when every **port anchor** in `blockPlacementRefreshClosure` is on a moved block. **Independent** Port↔Port pairs wholly inside a partial selection still rigid-translate (asserted on `seg_2f5be285e404`). No change required to policy in this closeout.

---

## 4. Final manual acceptance

| Area | Result |
| --- | --- |
| Partial / full / single block translation | PASS |
| Preview stability, snap on/off | PASS |
| Undo/Redo, Escape, Save/Reload | PASS |
| Consolidated original matrix | **20/20** |
| Fix3 R3a–R3l | **12/12** |

---

## 5. Non-blocking observation

**Reported:** With **four** blocks selected, occasional **short jumps** of individual wire portions during drag (user suspects routing constraint / overlap threshold changes).

**Stance:**

| Criterion | Classification |
| --- | --- |
| Broken endpoints / topology change | **Not observed** post-Fix3 |
| Flackering at rest pointer | **Not observed** post-Fix2 |
| Consistent geometry after commit + Undo | **PASS** |

Treated as **non-blocking** with **unconfirmed root cause**. Not classified as confirmed defect vs normal discrete routing transition. **No Fix4** in this package.

---

## 6. Remaining limitations

- Subset automation uses canonical `moveBlocksGroup` (not Playwright) per vector; pointer partial cases covered by existing verify artifact.
- Ctrl+A (OPT-4.0-A3) **not implemented**.
- Mixed-object selection **out of scope**.
- Performance gates C1–C4 **deferred** until OPT-4.1+.

---

## 7. Frozen invariants for OPT-4.1

1. One canonical placement algorithm (`applyBlockPlacements` / `moveBlocksGroup`).
2. Absolute displacement vs stable gesture baseline (Fix2).
3. Trajectory-independent previews; no VF `node.position` feedback for group Δ.
4. Topology-aware rigid eligibility (`placementClosureFullyOnMovedBlocks`).
5. Port and junction endpoint coincidence after every refresh path.
6. No duplicate translation on stubs + rigid paths.
7. Uniform group snapping (leader Δ).
8. Incremental geometry refresh (no global `refreshAll` on group drag).
9. Canonical label placement (OPT-3.2-L).
10. One history transaction per completed gesture; cancel / Undo restore baseline.

**Architecture handoff:** [`d5d0-opt4-0-local-preview-reactivity-architecture.md`](d5d0-opt4-0-local-preview-reactivity-architecture.md) — implement **OPT-4.1** only after explicit approval.

---

## 8. Quality gates (closeout run)

| Gate | Result |
| --- | --- |
| `npm run check` | pass |
| `npm run selfcheck` (incl. 31×7 subset matrix) | pass |
| `npm run bench:correctness` | pass |
| `npm run verify:bpsk2-ref` | pass |

---

## 9. Programme roadmap

| Order | Item | Status |
| --- | --- | --- |
| 1 | OPT-4.0 architecture review | **Done** |
| 2 | **OPT-4.0-A** group translation Fix1–Fix3 | **Accepted** (this closeout) |
| 3 | **OPT-4.0-A2** combinatorial regression | **Done** |
| 4 | **Git checkpoint** | This commit (local, no push) |
| 5 | **OPT-4.0-A3** Ctrl+A + Fix1 keyboard ownership | **Accepted 10/10** — [`d5d0-opt4-0a3-select-all.md`](d5d0-opt4-0a3-select-all.md), [`d5d0-opt4-0a3-fix1-keyboard-event-ownership.md`](d5d0-opt4-0a3-fix1-keyboard-event-ownership.md) |
| 6 | **OPT-4.1** local preview / reactivity | Next performance package |
| 7 | Performance C1–C4 acceptance | After 4.1 minimum |

---

## 10. Working tree after checkpoint

**Committed:** OPT-4.0-A implementation, fixture, tests, Fix1–3 + this closeout docs, OPT-4.0/3 cross-links where staged.

**Intentionally excluded from commit:** unrelated doc touch-ups (`d5d0-opt21-closeout-report.md`, `d5d0-opt22-opt-closeout-report.md`), local bench snapshots `diagram-lab/benchmark-results/.opt32d-*`.

**No push** unless authorised.