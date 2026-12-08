# UA1e.1e — P1 Abschlussbericht

**Date:** 2026-12-08  
**Slice:** P1 — universal geometry coordinator + **mixed keyboard nudge** + wired connectivity via `moveBlocksGroup`  
**Product baseline:** UA1e.1d **`45049c0`** · **No product checkpoint · Not pushed**

---

## Entscheidung

| Gate | Status |
| --- | --- |
| **P1** | **ACCEPTED** |
| **P2** (mixed pointer move) | **READY FOR AUTHORIZATION** — nicht gestartet |
| **P3–P5** | Unverändert **offen** |

---

## 1. Manuelle Abnahme

### Historisch (vor Fix 1)

| | Count |
| --- | ---: |
| PASS | 10 |
| FAIL | 4 (P1-m1, P1-m2, P1-m3, P1-m13) |
| OFFEN | 1 (P1-m10) |

Ursache der FAILs: Selection-Rebind (A) und Mixed-Drag-Policy (B) — siehe [`diagram-lab-ua1e1e-p1-fix1-nachabnahme.md`](diagram-lab-ua1e1e-p1-fix1-nachabnahme.md).

### Fix-1-Nachabnahme (aktuell)

| | Count |
| --- | ---: |
| **PASS** | **10/10** (F1-Matrix inkl. F1-A1…F1-H1) |
| FAIL | 0 |
| OFFEN | 0 |

**F1-A2-Korrektur:** Ursprüngliche Beobachtung „Snap verhält sich anders als erwartet“ war **kein Produktdefekt**. Nachträgliche genauere Prüfung:

- **Snap ON:** Roh-Δ ±20 WU, dann **Rasterkorrektur** am movable-union-Top-Left (`snapSpacing` / `snapValue`); effektives Δ nicht zwingend gleich Rasterweite oder 20 WU.
- **Snap OFF:** Feste **20 Welt-Einheiten** pro Pfeiltaste (`NUDGE_STEP_WORLD`).

Historische F1-A2-Notiz bleibt in der Fix-1-Nachabnahme nachvollziehbar.

**P1-m1…m15:** Mit Fix 1 sind die zuvor fehlgeschlagenen bzw. offenen P1-Punkte manuell geschlossen (Benutzerbestätigung finale 10/10 Fix-1-Matrix + P1-Inhalt).

---

## 2. Snap-Semantik (Bestätigung, keine Änderung)

**Implementierung:** `universalGeometryOperations.ts` — `planMixedNudge` → `effectiveNudgeDelta` (§14.1 / OD-e3, OD-e4).

| Aspekt | Verhalten |
| --- | --- |
| **Nominaler Rohschritt** | Keyboard liefert immer `rawDx`/`rawDy` = **±`NUDGE_STEP_WORLD` (20)** auf **einer** Achse; Zoom ändert diesen Rohwert nicht (Weltkoordinaten). |
| **Snap OFF** | `effectiveNudgeDelta` gibt **Roh-Δ unverändert** zurück → rigide Translation aller movable Members mit exakt ±20 WU. |
| **Snap ON** | **Kein** Ersatz des Rohschritts durch die Rasterweite als feste Δ. Stattdessen: **einmalige Rasterkorrektur** am **Anker** (union top-left der **movable** Menge, OD-e5): `target = snapValue(anchor.min + raw, …)`; **effektives Δ** = `target − anchor.min` auf der aktiven Achse; orthogonale Achse 0. Dieselbes effektives Δ auf Block/Path/Stroke. |
| **Snap-Distanz** | `activeSnapSpacing()` aus Editor-Prefs (Stage → `planMixedNudge`); `snapValue` rundet auf Vielfache von `spacing` (`edit.ts`). |
| **Große Snap-Distanz / Off-grid** | Effektives Δ kann von 20 WU abweichen oder **0** sein (`planMixedNudge` → noop, kein History-Schritt) — G33-4 Permutation, G33-3/G33-P1 Achsen-Checks. |
| **Homogen** | Mixed-Pfad nur bei heterogener Selection; block-/path-/stroke-only Nudge bleiben auf bestehenden Homogen-Pfaden (P1-m12). |

**Architektur:** Entspricht [Preflight §14.1](diagram-lab-ua1e.1e-architecture-preflight.md) (raw Δ + eine gemeinsame Korrektur am movable-Union-Top-Left). **Keine Spezifikationsabweichung festgestellt.** Keine Semantikänderung in diesem Abschluss.

---

## 3. Automatisierte Regression

### Preview (bereits verifiziert)

`diagram-lab/scripts/run-gates-1-33-ua1e1e.ps1`:

- Gates **1–33 PASS** (inkl. Gate **24** Interaction Stability).
- Gate **33** = **P1-Teilabdeckung** nur (G33-2…G33-14, Fix A/B User-Path); **kein** P2-Move-Implementierungsanspruch.

### Dev-User-Paths (frisch — Abschlusslauf 2026-12-08)

`diagram-lab/scripts/run-ua1e1e-dev-user-paths.ps1` @ `http://127.0.0.1:5176/`:

| Gate | Script | Result |
| --- | --- | --- |
| **30b** | `d5d0-ua1e1b-mixed-selection-user-path.ts` | **PASS** |
| **31b** | `d5d0-ua1e1c-marquee-selectall-user-path.ts` | **PASS** |
| **Hierarchy** | `d5d0-ua1e1c-hierarchy-view-memory-user-path.ts` | **PASS** |
| **32** | `d5d0-ua1e1d-mixed-ops-user-path.ts` | **PASS** |
| **33 P1** | `d5d0-ua1e1e-mixed-nudge-user-path.ts` | **PASS** |

Assertions unverändert (keine Abschwächung).

---

## 4. Lieferumfang P1 + Fix 1

| Bereich | Inhalt |
| --- | --- |
| Produkt | `universalGeometryOperations.ts`, `DiagramStage` mixed nudge + Fix-1 Selection/Drag, `selectionCapabilities`, `diagramPresentationBuild`, `BlockNode` |
| Bench | Gate 33 P1, mixed-nudge user-path, Digest-Erweiterungen, Gates-1–33 Runner, dev user-paths |
| Docs | Acceptance, Implementation Review, P1-Matrix, Fix-1-Nachabnahme, [geometric/spatial supplement](diagram-lab-extensible-geometric-authoring-architecture-supplement.md), dieser Abschlussbericht |

### LOC-Bilanz (≈, vs. `45049c0` / uncommitted)

| Bucket | Δ Zeilen (Richtwert) |
| --- | ---: |
| Produkt (`universalGeometryOperations` ~182, Stage/BUILD/Block/Capabilities) | ~350 (+ **460 / −59** tracked in `diagram-lab/` vs HEAD) |
| Bench / Scripts (Gate 33, User-Paths, Smoke/Digest, Runner) | ~750 |
| Dokumentation | ~400 |
| **Summe** | **~1 500** |

---

## 5. Offene Risiken

| Thema | Status |
| --- | --- |
| P2 Snap-Policy für Mixed-Pointer-Move | Architektur offen (Preflight §14.1) — **kein** P1-Blocker |
| Vollständige UA1e.1e M-e-Matrix | Wartet auf P2–P5 |
| Produkt-Checkpoint | Ausstehend explizite Commit-Freigabe |

---

## 6. Git

- Working tree **dirty** (P1 + Fix 1).
- **Kein** Produkt-Commit · **Kein** Push.

---

## STOP

- **P1: ACCEPTED** (manuell + automatisiert im autorisierten Umfang).
- **P2:** nur nach **expliziter Freigabe**; nicht implementiert.
- Keine Roadmap-Änderung · keine zusätzlichen Features oder Refactorings in diesem Abschluss.