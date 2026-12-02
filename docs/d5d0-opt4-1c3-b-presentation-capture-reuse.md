# D5d.0-OPT-4.1c.3-B — Presentation capture reuse

**Status:** **Implementation verified** (automated gates + bounded browser/benchmark). **Manual user acceptance pending.**  
**Baseline commits:** source size `84b3f26`; frozen OPT-4.1c.3-A `fb99336`  
**Work tree:** uncommitted (no commit/push per assignment)

---

## 1. Objective

Reuse the **already-rendered idle presentation** for ordinary block **move** gestures: capture a deep-cloned snapshot **before** the first document mutation, then **clone into scoped buckets** on first scoped publish instead of re-running `flowNodesFull` / `wiresFull` / `labelsFull` after the preview draft exists.

Scope: `mode === 'move'` only (not duplicate / resize / port). Fallback: canonical full-eval capture when idle is missing or sheet id mismatches.

---

## 2. Architecture (source-backed)

| Piece | Role |
| --- | --- |
| `gestureIdlePresentationCapture.ts` | Module-local idle snapshot; `setIdlePresentationCaptureFromLive` deep-clones via `cloneFlowNodes` / `cloneWireList` / `cloneLabelList`; `takeIdlePresentationCapture` consumes once |
| `DiagramStage.vue` `onDragStart` | For `move`, times `presentation.idleSnapshot.acquire` and captures **before** `beginSheetLocalDocumentGesture()` |
| `ensureScopedPresentationCaptured` | Reuse idle → `presentation.capture.clone` only + `recordPresentationIdleCaptureReuse()`; else legacy `evalFlowNodes` / `evalWires` / `evalLabels` |
| `presentationPublicationInstrumentation.ts` | `presentationIdleCaptureReuses` counter |
| `opt41c3bSelfcheck.ts` | Headless parity (C75, 5-block fixture), reference isolation, stale sheet, missing-idle fallback, ordering regression |

**Not introduced:** cross-gesture cache, broader presentation framework, Package C work.

---

## 3. Snapshot ownership and lifecycle (inspection)

| Requirement | Result |
| --- | --- |
| Capture before first canonical geometry mutation | **Yes** — idle capture runs before `beginSheetLocalDocumentGesture()` |
| Records match active sheet | **Yes** — `sheetId` from `activeSheetId()`; `take` rejects mismatch |
| No shared mutable aliases | **Yes** — deep clone at capture; selfcheck mutates live array after capture, peek unchanged |
| Ordinary block move only | **Yes** — gated on `mode === 'move'` and `!scopedPresentationActive` |
| Cleared on commit / cancel / interruption | **Yes** — `clearIdlePresentationCapture` in `cancelActiveDocumentGesture`, `clearScopedDiagramPresentation`, failed `onDragStart` (`!base`, non-`MouseEvent`) |
| `take` single consumption | **Yes** — idle nulled after successful take |
| Invalid / missing idle → full eval | **Yes** — selfcheck + instrumentation `presentationIdleCaptureReuses === 0` on fallback |
| Selection / transient state | **Unchanged** — capture does not alter selection; browser ESC cancel restores home (verify) |

---

## 4. Correctness and quality gates

| Gate | Command | Result (2026-12-01) |
| --- | --- | --- |
| Typecheck | `npm run check` | **PASS** |
| Selfcheck (incl. `runOpt41c3bSelfcheck`) | `npm run selfcheck` | **PASS** |
| Correctness corpus | `npm run bench:correctness` | **PASS** |
| BPSK2 reference | `npm run verify:bpsk2-ref` | **PASS** |

**Headless parity (`opt41c3bSelfcheck`):** C75 and 5-block partial move vs fresh canonical build (blocks in closure, wire point counts); idle reference isolation; stale `sheetId` rejected; scoped publish **without** idle uses full path (ordering regression guard).

---

## 5. Browser verification (production build)

| Scenario | Script | Result |
| --- | --- | --- |
| C75 single-block drag + fixture single / ESC cancel | `npm run verify:opt41b-browser` | **PASS** (`summary.pass: true`, `zeroUncaughtPageErrors`) |
| Partial (2) + full (5) group pointer | `npm run verify:opt41b-group-scoped-pointer` | **PASS** (`pass: true`) |

**Artifacts:**

- `diagram-lab/benchmark-results/d5d0opt41b-browser-reactive-verify-2026-12-01.json`
- `diagram-lab/benchmark-results/d5d0opt41b-group-scoped-pointer-verify-2026-12-01.json`

**Counters (pointer paths, representative):**

- C75 steady drag: `presentationIdleCaptureReuses: 1` per gesture after first scoped publish; `presentationCacheCaptures: 1`; `skippedFullRebindCalls` equals preview count.
- 5-block partial group: `presentationIdleCaptureReuses: 1`, `endpointGaps: 0`, `scopedDuringDrag: true`.
- Combined `d5d0opt41b-browser-verify` **marquee** segments for partial/full group still show `scopedPublicationCalls: 0` (known harness limitation — dedicated group script is authoritative).

---

## 6. Performance attribution

**Command:** `npm run bench:opt41c1-attribution`  
**Artifact:** `diagram-lab/benchmark-results/d5d0opt41c1-performance-attribution-2026-12-01.json` (overwrites same-day pre-B file; pre-B numbers cited from OPT-4.1c.3-A doc / prior S1 structure).

### 6.1 Programmatic S1 (`opt41c1S1`) — bypasses `onDragStart`

| Metric | Post-B (this tree) | Interpretation |
| --- | ---: | --- |
| `presentationIdleCaptureReuses` | **0** | Expected — `beginBenchGesture` + `applyScopedPreview` never hits idle capture |
| `presentation.capture` (init) | **~1155 ms** | Unchanged full eval (`evalFlowNodes` ~190 + `evalWires` ~291 + `evalLabels` ~674 ms) |
| Steady `preview.syncTotal` median | **~17 ms** | Consistent with Package A steady state |

**Do not** use S1 alone to judge Package B; it measures the **fallback** capture path only.

### 6.2 Pointer S3 (Playwright `mouse.down` on block 0) — exercises `onDragStart`

| Metric | Post-B | Pre-B expectation (4.1c.3-A era) |
| --- | ---: | --- |
| `presentationIdleCaptureReuses` | **1** | 0 |
| `wiresFullEvaluations` at scoped capture | **0** | 1 at first `ensureScopedPresentationCaptured` |
| `presentationCacheCaptures` | **1** | 1 |
| `buildNetArrowAnalysesCalls` (mid gesture) | **1** | 1 (init; steady reuse from A) |
| `rebindAfterProjectCalls` | **0** | 0 |
| `scopedDuringDrag` | **true** | true |

**Attribution conclusion (counter-based):** the **second** full presentation evaluation at scoped capture is eliminated on the real pointer path (`wiresFull` / `labelsFull` not invoked inside `ensureScopedPresentationCaptured` when idle is valid). Work moves to **`presentation.idleSnapshot.acquire`** at drag start (clone of displayed `flowNodes` / `wires` / `labels`).

### 6.3 Measurement boundary caveat (important)

The attribution harness enables `setBenchInstrumentation` on S3 but **does not** currently call `setPreviewAttributionTiming(true)` on the pointer scenario. Therefore the JSON artifact **does not** yet report:

- `presentation.idleSnapshot.acquire` duration
- Split `presentation.capture.clone` vs eliminated `eval*` phases on pointer init

**Total user-visible initialization** = idle acquire + first preview sync (including semantic/geometry init from A), not `presentation.capture` alone on S1.

**Recommended follow-up (small harness-only):** enable preview attribution on S3 and assert:

- `presentation.capture.evalWires` / `evalLabels` **calls: 0** on pointer init
- `presentation.idleSnapshot.acquire` + `presentation.capture.clone` summed vs pre-B ~1250 ms capture wall

Subjective **90–99 % capture latency** targets remain **hypotheses** until pointer phase timing is recorded (see §8).

---

## 7. Before / after (pointer gesture, C75)

| Phase | Pre-B (4.1c.3-A accepted) | Post-B (verified counters) |
| --- | --- | --- |
| Idle snapshot | — | Captured on `onDragStart`; deep clone |
| First scoped capture | Full `flowNodesFull` + `wiresFull` + `labelsFull` (~1.15 s instrumented on S1) | **Reuse** + clone only (`presentationIdleCaptureReuses: 1`; `wiresFullEvaluations: 0` at capture) |
| Steady preview | Scoped patch; semantic net-arrow reuse (A) | Unchanged |
| S1 programmatic bench | Full eval at capture | **Unchanged** (by design) |

---

## 8. Manual acceptance protocol (user)

1. Fresh production or dev build after pull; hard-reload Diagram Lab.
2. Load Topology **C**, **75** blocks, seed **1**; select tool.
3. Single-block drag: first movement should feel less “stuck” before wire motion; DevTools → no uncaught errors.
4. Repeat on 5-block reference fixture: partial group (2 blocks) and full group (5) via pointer selection (not marquee-only).
5. **ESC** mid-drag → block returns home; second drag still aligned endpoints.
6. **Undo / redo** after commit → geometry and labels consistent.
7. Optional: Performance recording — compare drag-start long task vs pre-B recording (same machine); expect reduced spike at **first preview** with cost shifted toward **pointer down** (idle clone).

Pass criteria align with automated verify: zero page errors, endpoint alignment, scoped presentation during drag, one idle reuse per eligible move gesture.

---

## 9. Changed files (Package B)

- `diagram-lab/src/core/gestureIdlePresentationCapture.ts` (new)
- `diagram-lab/src/core/opt41c3bSelfcheck.ts` (new)
- `diagram-lab/src/core/selfcheck.ts`
- `diagram-lab/src/core/presentationPublicationInstrumentation.ts`
- `diagram-lab/src/core/previewAttributionTiming.ts`
- `diagram-lab/src/view/DiagramStage.vue`

---

## 10. Roadmap

| Package | Status |
| --- | --- |
| OPT-4.1c.3-A | **Frozen** `fb99336` |
| OPT-4.1c.3-B | **Verified** — awaiting manual NA + optional S3 phase timing harness |
| OPT-4.1c.3-C | Not started |
| OPT-4.1d Performance acceptance | Open |

---

## 11. Verification sign-off (agent)

| Item | State |
| --- | --- |
| Snapshot lifecycle / reference safety | **Pass** (code + selfcheck) |
| Differential presentation parity | **Pass** (selfcheck C75 + 5-block) |
| Four standard gates | **Pass** |
| Browser bounded verify | **Pass** |
| Counter-based performance attribution | **Pass** with S1 bypass + S3 timing gap documented |
| Commit / push | **Not performed** (per assignment) |