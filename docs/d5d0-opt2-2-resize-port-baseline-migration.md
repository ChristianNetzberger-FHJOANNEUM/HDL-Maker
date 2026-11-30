# D5d.0-OPT-2.2 — Resize and port drag sheet-local baseline migration

**Status:** **ACCEPTED** — manual **8/8** (incl. M8). Commit **pending**.  
**Depends on:** `f04f325`, `9898054`.  
**M8:** [`d5d0-opt22-m8-wire-translation-investigation.md`](d5d0-opt22-m8-wire-translation-investigation.md) — pre-existing geometry; **not** OPT-2.2 regression.  
**Closeout:** [`d5d0-opt22-opt-closeout-report.md`](d5d0-opt22-opt-closeout-report.md)

---

## 1. Manual acceptance — 8/8 PASS

Resize, port, hierarchy, mixed gestures — user complete. **M8** (same-owner wire) satisfied via M8 package.

---

## 2. Mutation closure

| Gesture | Active sheet only | `components[]` | Other docs | Symbols |
| --- | :---: | :---: | :---: | :---: |
| Block drag | ✓ | — | — | read |
| Resize | ✓ | — | — | read |
| Port drag | ✓ | — | — | not written |

Wire bend, labels, etc. retain **full-project** `beginDocumentGesture()` until reviewed.

---

## 3. Shared baseline

`beginSheetLocalDocumentGesture()` + `TransactionManager` `previewRestore: 'sheet-local'` for all three migrated gestures.

**Confirmed:** No full-project baseline parse per preview; no inactive deep clones (hierarchical selfcheck: block, resize, port).

---

## 4. Implementation files

- `DiagramStage.vue` — sheet-local begin for block / resize / port  
- `browserAdapter.ts` — `beginBenchGesture`  
- `gestureBaselineSelfcheck.ts` — OPT-2.2 hierarchical resize/port  
- `opt22SpotAutobench.ts`, `BenchmarkCenterView.vue` (`opt22spot=auto`)  
- `scripts/d5d0opt22-p4-spotcheck.ts`

OPT-1 resize dedup unchanged (window-only move).

---

## 5. Performance

**Spot-check:** `d5d0opt22-p4-spotcheck-2026-11-30.json` (C/50, C/75; n=3).  
**Limitation:** Node P3 single-sheet clone cost; browser rebind (OPT-4); not OPT-3 scope.

| C/50 ms/step (median, spot) | block | resize | port |
| --- | ---: | ---: | ---: |
| 30 Nov spot (n=3) | 101.0 | 29.4 | 25.9 |
| 29 Nov C2d.3 (n=5) | 25.6 | 25.0 | 20.4 |

Compare cautiously (sampling + sheet-local path).

**C/75:** block ~285.9, resize ~91.8, port ~87.0 ms/step (spot artifact).

---

## 6. Structural verification — PASS

See selfcheck + closeout report.

---

## 7. Automated regression — PASS

`check`, `selfcheck`, C2a **13+4**, BPSK refs.

---

## 8. Proposed commit

`D5d.0-OPT-2.2 resize and port sheet-local baseline` (see closeout §7; exclude M8 geometry).