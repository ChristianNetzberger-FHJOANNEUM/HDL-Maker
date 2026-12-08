# Diagram Lab — UA1e.1e Implementation Review

**Status:** **P1 ACCEPTED** — P1 + **Fix 1** (selection/drag); manuell **10/10 PASS**; Regression geschlossen ([Abschlussbericht](diagram-lab-ua1e1e-p1-closure-report.md)).  
**Baseline product:** UA1e.1d **`45049c0`**.  
**Architecture closure:** **`b9f52c3`**. **No product commit. Not pushed.**

---

## 1. P1 product (uncommitted)

| Module | Role |
| --- | --- |
| `universalGeometryOperations.ts` | Mixed nudge coordinator (20 WU, snap anchor, rigid apply, connectivity via `moveBlocksGroup`) |
| `DiagramStage.vue` | Mixed arrow nudge wiring; `applyGeometryPlan` |
| `selectionCapabilities.ts` | Mixed **`nudge`** enabled; **`move`** still P2 |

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

## 7. LOC (approximate)

| Bucket | Δ lines |
| --- | ---: |
| Product (`universalGeometryOperations` ~182, Stage, BUILD, Block, capabilities) | ~460 tracked + ~182 untracked |
| Bench/smoke/digest (G33, user-paths, runners, smoke, digest) | ~750 (teilweise untracked) |
| Docs (acceptance, review, P1-Matrix, Fix-1, closure) | ~550 |
| **Tracked diff vs `45049c0`** | **+569 / −133** (9 diagram-lab files) |
| **Total (Richtwert)** | **~1 500** |

---

## 8. Git status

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

## 11. Offene Risiken (nach P1-Abschluss)

| Risiko | Hinweis |
| --- | --- |
| **P2 mixed-move snap** | Preflight §14.1 — Policy live vs commit-only noch für Pointer-Move zu klären; P2-Vorgabe in [geometric supplement §6](diagram-lab-extensible-geometric-authoring-architecture-supplement.md) |
| **Preview-Infra** | Gate 32 einmalig `preview exited` (Retry PASS) — kein Produktdefekt |
| **Slice-Gesamt** | M-e1…M-e29 vollständig erst mit P2–P5; Gate **33** weiterhin **P1-Teil** |
| **Git** | P1+Fix 1 uncommitted; kein Checkpoint `45049c0`→P1 |

---

## STOP

**P1: ACCEPTED** · **P2:** nur nach expliziter Freigabe · **No product commit** · **No push**