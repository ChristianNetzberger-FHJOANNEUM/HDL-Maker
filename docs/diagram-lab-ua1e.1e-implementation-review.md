# Diagram Lab — UA1e.1e Implementation Review

**Status:** **P1 ACCEPTED** (`3362990`) · **P2 ACCEPTED** (`a0d9c42`) · **P3 ACCEPTED** — [P3 closure](diagram-lab-ua1e1e-p3-closure-report.md) · **P4 readiness** — [P4 doc](diagram-lab-ua1e1e-p4-architecture-readiness.md).  
**Baseline product:** P1 checkpoint **`3362990`**.  
**P2 checkpoint:** **`a0d9c42`**. **Architecture closure:** **`b9f52c3`**. **Not pushed.**

---

## 1. P1 product (checkpoint `3362990`)

| Module | Role |
| --- | --- |
| `universalGeometryOperations.ts` | Mixed nudge coordinator (20 WU, snap anchor, rigid apply, connectivity via `moveBlocksGroup`) |
| `DiagramStage.vue` | Mixed arrow nudge wiring; `applyGeometryPlan` |
| `selectionCapabilities.ts` | Mixed **`nudge`** enabled |

---

## 1b. P2 product (checkpoint `a0d9c42`, after `3362990`)

| Module | Role |
| --- | --- |
| `universalGeometryOperations.ts` | `effectivePointerMoveDelta`, `captureMixedMoveBaselines`, `applyMixedMoveFromBaselines` |
| `DiagramStage.vue` | Unified **`mixedBodyDrag`** gesture owner (preview + commit-only snap) |
| `selectionCapabilities.ts` | Mixed **`move`** enabled |
| Bench / user-paths | Gate 33 P2 probes; `d5d0-ua1e1e-mixed-move-user-path.ts`; Gate 29 capability update |

---

## 2. Gate 30 — RCA (closed)

### Symptom

`waitForCanonicalIncludesKind(graphicPath)` timeout after block select + Shift+path click in bench (`UA1E1_GATE=30`). Canonical refs stayed block-only; `body.dataset.gpLastPathPointerDownShift` never set.

### Evidence (diagnostic session)

- Path hit `getBoundingClientRect()`: **height ≈ 0** (horizontal polyline).
- Click centroid **above** `.stage` client rect (`y≈218` vs stage `top≈241`).
- `elementFromPoint` → **`.sheet-tabs`** (not `graphic-path-hit`).
- No P1 handler change required for path pointer: failure was **aim point / chrome collision**, not mixed-kind logic.

### A / B / C comparison

| Variant | Product | Smoke/bench | Gate 30 |
| --- | --- | --- | --- |
| **A** `45049c0` worktree | Accepted checkpoint | Pre-P1 smoke | **PASS** after clean `npm ci` + `build` (same session) |
| **B** P1 uncommitted | P1 coordinator | P1 smoke + aim fix | **PASS** |
| **C** P1 product, pre-aim smoke | P1 | Old hit logic only | **FAIL** (same chrome collision) |

### Classification

**Test harness / hit-target + viewport readiness** (authorized correction).  
**Not** a P1 product regression. **Not** selection injection — still `mouse.click` on validated path-body pixels (`getScreenCTM` + `elementFromPoint`).

### Test correction (bench)

- `ensureArtworkHitsOnStage` — world-center pan into stage.
- `ensureGraphicPathBodyAimable` — iterates viewport until path hit maps inside stage and passes body hit test.
- `clickGraphicPathIndex` — `clientPointOnPathBodyHit` (UA1b3-style) + SVG `getScreenCTM` fallback (UA1e.1b-style).
- G30-C2 / C5a / G31-15 — mixed nudge assertions **positive** (history + geometry).
- C5a — block Δ via mixed selection id (not `W1` name on Gate‑30 fixture).

Worktree: `.worktrees/ua1e1e-g30-rca-45049c0` (read-only baseline, no destructive git).

---

## 3. Connectivity assertions (dual)

| Layer | Helper | Used where |
| --- | --- | --- |
| **A — Functional topology** | `connectivityTopologyDigest` | G30-C2, C5a, G33 node (port/junction keys; ignores free-pin coords) |
| **B — Geometric integrity** | `wiredGeometryDigest` | G30-C2, C5a (segment points, port x/y, labels); **must change** on nudge, **restore** on undo |
| **Structural** | `structuralConnectivityDigest` | G33 permutation/snap; block positions + segment endpoint keys |
| **Full bench digest** | `readConnectivityDigest` (smoke) | Undo after mixed delete (unchanged) |

`connectivityTopologyDigest` alone is **not** the only connectivity check.

---

## 4. P1 automated coverage audit

| Requirement | Automated evidence |
| --- | --- |
| Mixed nudge 4 axes | G33 node (L/U/D + R); G30 homogeneous nudge sanity |
| Snap on / anchor axis | G33 `effectiveNudgeDelta`, permutation + structural digest |
| Snap off (raw 20) | G33 node default `snapEnabled: false` |
| Zoom-independent step | `NUDGE_STEP_WORLD === 20`; user-path `/` |
| Off-grid / permutation | G33-4 structural digest match |
| Locked partial / all-locked | G33-5, G33-7; user-path G33-7 locked status |
| Zero Δ / no history | G33-11 `planMixedNudge(0,0)` |
| Stroke pressure / path appearance | G33 node pressure + strokeWidth preservation |
| Wired topology + geometry | G30-C2, C5a, G33-14 + `wiredGeometryDigest` |
| One history transaction | G30-C2, C5a, G31-15 |
| Undo/redo geometry | G30-C2 wired geo undo; G33 user-path Ctrl+Z |
| Mixed move blocked | `onDragStart` / capabilities; G30 drag no-ops |
| Mixed resize/appearance blocked | G33-21/22; G30 resize handles |
| Homogeneous nudge unchanged | Gates 1–29, N1–N8 smoke paths |
| Real keyboard user-path | `d5d0-ua1e1e-mixed-nudge-user-path.ts` dev + preview |
| **Not in P1** (do not mark PASS) | Mixed pointer move, shift-dup, cancel lifecycle, Gate 33 full G33-12…23 |

---

## 5. Regression results (fresh — P1 closure session)

| Step | Result |
| --- | --- |
| `npm run check` | **PASS** |
| `npm run selfcheck` | **PASS** |
| `npm run build` | **PASS** |
| Gates **1–31** (`run-gates-1-33-ua1e1e.ps1`) | **PASS** (2nd full run) |
| Gate **32** | **PASS** on dedicated retry; 1st full run `preview exited` (infra flake) |
| Gate **33 P1** bench + preview user-path | **PASS** |
| 30b / 31b / hierarchy / 32 preview user-paths | **PASS** (in 1–31 runner) |
| `run-ua1e1e-dev-user-paths.ps1` | **PASS** (2026-12-08, frisch — `export-artifacts/ua1e1e-p1-dev-userpaths-log.txt`) |

Gate **33** = **P1 partial** only (see §4). P2–P5 Gates not claimed.

---

## 6. Manual P1 matrix

[`diagram-lab-ua1e1e-p1-acceptance-matrix.md`](diagram-lab-ua1e1e-p1-acceptance-matrix.md) — compact **P1-m1…P1-m15**.  
Full **M-e1…M-e29** remains in [`diagram-lab-ua1e.1e-acceptance.md`](diagram-lab-ua1e.1e-acceptance.md) for later UA1e.1e acceptance.

**Fixtures:** `npx tsx scripts/export-ua1e1e-manual-fixtures.ts` → `export-artifacts/ua1e1e-manual/`.

---

## 7. LOC (approximate) — **historischer P1-Stand** (pre-P2 checkpoint `3362990`)

| Bucket | Δ lines |
| --- | ---: |
| Product (`universalGeometryOperations` ~182, Stage, BUILD, Block, capabilities) | ~460 tracked + ~182 untracked |
| Bench/smoke/digest (G33, user-paths, runners, smoke, digest) | ~750 (teilweise untracked) |
| Docs (acceptance, review, P1-Matrix, Fix-1, closure) | ~550 |
| **Tracked diff vs `45049c0`** | **+569 / −133** (9 diagram-lab files) |
| **Total (Richtwert)** | **~1 500** |

---

## 8. Git status — **historischer P1-Stand**

- **Modified:** smoke, G31, digest, Stage, capabilities, acceptance/review docs, d5e fixture artifact.
- **Untracked:** `universalGeometryOperations.ts`, Gate 33 scripts/runners, fixture export, logs under `export-artifacts/`.
- **Worktree:** `.worktrees/ua1e1e-g30-rca-45049c0` @ `45049c0` (RCA only).
- **No commit. No push.**

---

## 9. P1 Fix 1 (selection + mixed drag)

See [`diagram-lab-ua1e1e-p1-fix1-nachabnahme.md`](diagram-lab-ua1e1e-p1-fix1-nachabnahme.md).

| Issue | Root cause | Fix |
| --- | --- | --- |
| **A** P1-m1…m3 | `rebindAfterProject` → `selected.value = …` homogenized canonical to blocks | Remove legacy assignment; `clearCanonical` on project file load |
| **B** P1-m13 | Per-node `draggable`; post-drag `node-click` replace | Mixed `draggable: false`; pointer capture + suppress click after drag; baseline `45049c0` same drag class |

Gate **33** user-path: Fix **A** (repeat nudge + chrome) + Fix **B** (real drag). Gate **31** VM: hierarchy snapshot when mixed + diagram block pointer down.

**Manuelle Fix-1-Nachabnahme:** **10/10 PASS** (F1-A2 historisch korrigiert — kein Snap-Produktfix). Siehe Fix-1-Dokument.

---

## 10. Snap semantics (P1 — confirmed, no change)

Siehe [P1-Abschlussbericht §2](diagram-lab-ua1e1e-p1-closure-report.md): Rohschritt **20 WU**; Snap ON = **einachsige Korrektur** am movable-Union-Top-Left mit `prefs.snapSpacing` (nicht Ersatz des Rohschritts durch Rasterweite); Snap OFF = raw ±20; effektives Δ=0 möglich (off-grid / große Rasterweite). Entspricht Preflight §14.1; G33-Tests decken ab. **Keine Spezifikationsabweichung.**

---

## 11. Offene Risiken (historisch P1; siehe §13 für P2-Fix-1)

| Risiko | Hinweis |
| --- | --- |
| **P2 mixed-move snap** | **Erledigt in P2** — commit-only snap + unsnapped preview (Readiness akzeptiert) |
| **Preview-Infra** | Gate 32 einmalig `preview exited` (Retry PASS) — kein Produktdefekt |
| **Slice-Gesamt** | UA1e.1e M-e1…M-e29 vollständig erst mit P2–P5; Gate **33** = **P1+P2 partial** |
| **Git** | P2+Fix 1 committed **`a0d9c42`** über `3362990`; kein Push |

---

## 12. P2 reuse balance (pre–Fix 1 baseline; Fix 1 Δ in §13)

| Category | Detail |
| --- | --- |
| **P1 reused unchanged** | `movableUnionTopLeft`, `refsPermittedForOperation`, `applyRigidTranslation` (nudge path), `moveBlocksGroup`, `applyGeometryPlan` / `executeSheetTransaction`, `beginSheetLocalDocumentGesture`, Fix-1 selection guards |
| **P1 extended** | `selectionCapabilities` mixed `move`; Gate 29 smoke expectation |
| **P2 core** | `effectivePointerMoveDelta` (2D commit snap); baseline capture + apply from baselines |
| **P2 UI** | `mixedBodyDrag` + pending-click threshold bridge; no VF concurrent drag |
| **Transactions** | Same preview/commit/cancel; gesture-frozen snap |
| **Connectivity** | Single `moveBlocksGroup` per apply from baselines |
| **Tests** | Gate 33 bench P2; mixed-move user-path; nudge Fix-B positive move |
| **LOC (Δ vs `3362990`, commit `a0d9c42`)** | Product **+274** net; tests/scripts **+705** net; closure docs **+304** net; vision docs **+78/−6** (`873504f`) |
| **DiagramStage** | **`mixedBodyDrag`** gesture ref + pending-click bridge; VF drag suppressed for mixed; no second history stack |

**Separation:** Pointer handlers compute world Δ only; commit-only snap via `effectivePointerMoveDelta`; preview/commit geometry via baseline capture + `applyMixedMoveFromBaselines` + existing `applyGeometryPlan` / `moveBlocksGroup`. P1 `planMixedNudge` / `effectiveNudgeDelta` unchanged.

**Gate 33:** labeled **P1+P2 partial** (bench + user-paths); not full matrix a1–a16 exhaust.

---

## 13. P2 Fix 1 — manual 11/13, RCA, fixes, regression

### Manual

| Result | IDs |
| --- | --- |
| PASS | P2-m1…m10, m13 |
| FAIL | **P2-m11** block body (no grab / no mixed move start), **P2-m12** Escape (blocks only restored) |

### B1 RCA — block body (P2-m11)

Vue Flow sets `pointer-events: none` on nodes when **neither** `draggable` **nor** `selectable` is true (`elements-selectable=false` globally; mixed sets `draggable: false`). Block body never received hits; ports still showed grab via `.port { cursor: grab }`. Pending-click / `bodyDown` path existed but was unreachable.

**Fix:** `selectable: true` + `mixed-body-move` class for selected movable blocks in mixed mode; grab cursor CSS; capture-phase `bodyDown` with `preventDefault` (no VF drag re-enable).

### B2 RCA — atomic cancel (P2-m12)

Sheet-local cancel with `blockPlacementPreviewMovedIds` used `restoreActiveSheetInPlaceFromBaseline`, which restored blocks/ports/wires but **omitted** `graphicPaths`, `strokes`, `groups`, `presentation`, `extensions`, `extra`. Blocks visually reverted via placement preview clear; paths/strokes stayed at preview coordinates → perceived partial cancel.

**Fix:** complete in-place sheet restore in `gestureClosureLocal.ts` (shared cancel path for Escape / pointer cancel / `cancelActiveDocumentGesture`).

### B3 — why automation missed it

| FAIL | Gate / script | Gap |
| --- | --- | --- |
| m11 | Gate 33 `mixed-move-user-path` | Drag from **path body only** (`graphicPathHitCenter`); G30 `tryBlockDragOnMixed` uses `nodeDragCenter` (benchmark driver), not `/` block body; **no cursor assertion** |
| m11 | Gate 33 bench | Node probes did not assert `selectable` / pointer policy |
| m12 | (none on `/`) | No Escape-during-drag with **document-level** geometry digest for path+stroke; smoke cancel paths did not use sheet-local + `setBlockPlacementPreviewMovedIds` |

**Closed by:** `runP2Fix1Probes` (bench, full doc digest cancel) + `d5d0-ua1e1e-p2-fix1-user-path.ts` (G33-F1-A/B on `/`).

### Fix 1 LOC (approx., cumulativ auf P2)

| Area | Δ |
| --- | --- |
| Product | +45 (`gestureClosureLocal`, `diagramPresentationBuild`, `BlockNode`, `DiagramStage`, `style.css`) |
| Tests | +280 (`p2-fix1-user-path`, bench probes) |
| Docs | Fix 1 matrix + this § |

### Regression (Fix 1)

`npm run check` · `selfcheck` · `build` · Gates **1–33** (incl. Gate 24, 30b, 31b, 32, 33 + Fix 1) · dev + preview user-paths — **PASS**.

---

## 14. P2 coverage audit (a1–a16 vs tests) — partial Gate 33

| Req | Core/bench | User path `/` | Manual |
| --- | --- | --- | --- |
| a1 move capability | G33 P2 bench | mixed-move, Fix1 A1 | m1 |
| a2 snap off/on commit | bench | partial (path drag) | m3–m4 |
| a3 zero Δ | bench | sub-threshold mixed-move | m5 |
| a4 2D commit snap | bench | — | m4 |
| a5 connectivity | bench digests | Fix1 A4 undo | m6 |
| a6 locked / partial | G33-5 | — | m7–m8 |
| a7–a9 preview/commit/cancel | — | Fix1 B1 Escape | m12 |
| a10–a11 stroke fidelity / chrome | G32/G33 P1 | mixed chrome helpers | m9–m10 |
| a12–a14 repeat drag / bodies | Fix1 A2/A3 | m1–m2, **m11** |
| a15–a16 homogeneous / ports | Fix1 A5 bench | m13 | m13 |

**Remaining gaps (explicit):** full G33-F1-B2…B4 matrix (snap on/off-grid cancel, locked mix, per-body cancel) — bench covers B1 document cancel; manual for edge polish. **Gate 33 remains P1+P2 partial** for full UA1e.1e slice.

---

## 15. P2 closure LOC (vs `3362990`, commit `a0d9c42`)

| Bucket | Δ (committed, net) |
| --- | ---: |
| Product | **+274** |
| Tests/scripts | **+705** |
| UA1e.1e closure docs (in `a0d9c42`) | **+304** |
| Vision docs (separate `873504f`) | **+78 / −6** |

---

## 16. P3 connectivity hardening (ACCEPTED)

| Item | Detail |
| --- | --- |
| Product Δ | **0** vs `a0d9c42` |
| Pack / user-path | P3-c1…c10 + readiness §2; manual **6/6 PASS** |
| P3-c7 | **Static** single `moveBlocksGroup` site — not runtime call count |
| Class C | **None** |
| Gate 33 | **P1+P2+P3 partial** |
| Full regression | **2026-12-08** — Gates 1–33 + dev user-paths **PASS** ([closure §1](diagram-lab-ua1e1e-p3-closure-report.md)) |

---

## 17. P4 / P5

| Slice | Status |
| --- | --- |
| **P4** Shift+drag duplicate | **READINESS** — [P4 architecture](diagram-lab-ua1e1e-p4-architecture-readiness.md) |
| **P5** | **Consolidation & Stability Review** — generic sheet restore investigation, lifecycle depth, bench modularization; **not** Extended Transforms / preset Restore Registry |

---

## STOP

**P1–P3: ACCEPTED** · **P4: readiness only** · **P5: not started** · **P3 checkpoint** *(P3 commit)* · **No push**