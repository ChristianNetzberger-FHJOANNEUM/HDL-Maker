# UA1e.1e P1 Fix 1 — Nachabnahme (automation + RCA)

**Status:** **CLOSED** — Fix 1 manuell **10/10 PASS**; automatisierte Regression grün.  
**No product commit. Not pushed.**

---

## Historical manual sign-off (before Fix 1)

| Result | Count |
| --- | ---: |
| PASS | 10 |
| FAIL | 4 (P1-m1, P1-m2, P1-m3, P1-m13) |
| OFFEN | 1 (P1-m10) |

---

## Historical F1-A2 observation (superseded)

Erste Fix-1-Prüfung: Snap ON/OFF wirkte beim Benutzer zunächst unklar → **F1-A2** vorläufig FAIL.

**Nachträgliche genauere Beobachtung:** Verhalten korrekt — Snap OFF = raw **20 WU**; Snap ON = **gemeinsame Rasterkorrektur** am movable-union-Anchor (`snapValue` mit `prefs.snapSpacing`); effektives Δ kann von 20 WU und der Rasterweite abweichen oder **0** sein. **Kein Produktfix** für Snap nötig. **F1-A2 → PASS** (siehe Abschlussbericht §2).

---

## Final Fix-1 manual sign-off

| Result | Count |
| --- | ---: |
| **PASS** | **10/10** |
| FAIL | 0 |
| OFFEN | 0 |

| ID | Pass? |
| --- | --- |
| F1-A1 | **PASS** |
| F1-A2 | **PASS** (korrigiert, siehe oben) |
| F1-A3 | **PASS** |
| F1-B1 | **PASS** |
| F1-B2 | **PASS** |
| F1-H1 | **PASS** |

---

## RCA A — Mixed nudge dropped path/stroke (P1-m1…m3)

**Symptom:** After mixed arrow nudge with a block in the set, canonical selection collapsed to **blocks only**; repeat nudge impossible.

**Evidence:** `rebindAfterProject()` assigned `selected.value = new Set(…)` after `executeSheetTransaction` / mixed nudge. The `selected` setter routes through `setHomogeneousKindIds(..., 'block', …)` and **stripped** `graphicPath` / `stroke` refs.

**Fix:** Remove the legacy block-only prune line; rely on `pruneForSheet` + kind-normalize helpers. Clear canonical on project **file** load (`onFile`).

---

## RCA B — Mixed block drag (P1-m13)

**Baseline (`45049c0`):** Per-node `draggable: true` while global `nodes-draggable` was false — **pre-existing**.

**Fix:** Mixed `draggable: false`; drag/click guards; pointer capture + pending-click lifecycle; hierarchy diagram-block snapshot ohne Replace vor Double-Click.

---

## Automated regression (Fix 1)

| Step | Result |
| --- | --- |
| Gates **1–33** preview (`run-gates-1-33-ua1e1e.ps1`) | **PASS** |
| Dev user-paths (`run-ua1e1e-dev-user-paths.ps1`) 30b, 31b, hierarchy, 32, 33 P1 | **PASS** |

---

## Git

Working tree **dirty**. **No** product commit. **No** push.