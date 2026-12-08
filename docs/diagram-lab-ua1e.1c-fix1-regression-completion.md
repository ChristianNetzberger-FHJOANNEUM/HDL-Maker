# UA1e.1c Fix 1 — Regression Completion Report

**Status:** **CLOSED** — automated regression **PASS**; manual **F1-1…F1-8 PASS**; UA1e.1c **ACCEPTED**.  
**No push.**

---

## 1. Pre–Fix-1 Nachweis

| Step | Result |
| --- | --- |
| Isolated worktree `.worktrees/ua1e1c-prefix-fix1` @ `a5fe7f8` + synced UA1e.1c sources | Done |
| `ua1e1c-restore-prefix-fix1-guard.ts` (only `sameDocument && memory` reverted) | Applied |
| `d5d0-ua1e1c-hierarchy-view-memory-user-path.ts` on **worktree preview** | **FAIL** (selection empty after Up — VM1) |
| Same test on **current tree** preview | **PASS** |

Script: `diagram-lab/scripts/run-ua1e1c-prefix-fix1-proof.ps1`

**Klassifikation:** Kontrollierte Rücknahme von **Fix A** — kein vollständiger historischer Produktstand vor Fix A und Fix B.

### Fix B isolated proof

| Step | Result |
| --- | --- |
| Worktree `.worktrees/ua1e1c-prefix-fix1b` + `ua1e1c-restore-prefix-fix1b-snapshot.ts` | Snapshot stash reverted |
| Hierarchy user-path on worktree preview | **FAIL** (single-block restore) |
| Current tree with Fix B | **PASS** |

Script: `diagram-lab/scripts/run-ua1e1c-prefix-fix1b-proof.ps1`

---

## 2. Produktkorrekturen (Fix 1)

1. **`showLocation`** — restore selection when `memory` exists (align with viewport; removes `sameDocument` gate). **Fix A**
2. **Hierarchy open via double-click** — `hierarchyOpenSelectionSnapshot` + `stashViewMemoryForHierarchyOpen` so parent mixed selection is not overwritten by click-before-open. **Fix B**
3. **Project File → Open** — `resetSheetTabsForLocation` after navigation root so sheet tabs exist for VM10. **Fix C**

---

## 3. VM1–VM12 Zuordnung

| ID | Szenario | Test | Ergebnis |
| --- | --- | --- | --- |
| VM1 | Parent → Child → Parent, mixed | hierarchy user-path + G31-11b | **PASS** |
| VM2 | Parent/child unterschiedliche Selection | hierarchy user-path **UI** + vm-bench | **PASS** |
| VM3 | Mehrfacher Wechsel | hierarchy user-path (triple Up) | **PASS** |
| VM4–VM9 | Homogenous / empty / locked / viewport | vm-bench | **PASS** |
| VM10 | Sheet-Tab-Wechsel (≥2 Tabs, mandatory) | hierarchy user-path | **PASS** |
| VM11 | Pruning | vm-bench + G31-11 | **PASS** |
| VM12 | Projektwechsel | vm-bench + snapshot bench | **PASS** |

---

## 4. Real User-Path Regression

| Script | Preview | Dev `:5174` |
| --- | --- | --- |
| `d5d0-ua1e1c-hierarchy-view-memory-user-path.ts` | **PASS** | **PASS** |
| `d5d0-ua1e1c-marquee-selectall-user-path.ts` (Gate 31b) | **PASS** | **PASS** |
| `d5d0-ua1e1b-mixed-selection-user-path.ts` (Gate 30b) | **PASS** | **PASS** |

---

## 5. Vollständige frische Regression (closure)

`diagram-lab/scripts/run-gates-1-31-ua1e1c.ps1` + dev user paths — log `export-artifacts/gates-1-31-final-ua1e1c.log` — **Gates 1–31 PASS**.

Includes: `d5d0-ua1e1c-snapshot-lifecycle-bench.ts`.

---

## 6. Manuelle Nachabnahme (F1)

| ID | Ergebnis |
| --- | --- |
| F1-1 … F1-8 | **PASS** (see [acceptance](diagram-lab-ua1e.1c-acceptance.md)) |

---

## 7. Git / STOP

Product checkpoint commit authorized; worktrees not committed. **STOP** — no UA1e.1d in this slice.