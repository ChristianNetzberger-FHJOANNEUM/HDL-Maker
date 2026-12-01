# HDL-Maker — Source code size baseline (2026-12-01)

**Status:** Archived read-only inventory (first official size baseline).  
**Reference checkpoint:** `fb993362465b69f219759b194bc9f7d4b0c5bdc8` (`perf(diagram-lab): reuse semantic net arrow analysis during block drag`).  
**Measured:** 2026-12-01 (working tree at baseline commit; no production source differed from `HEAD` except unrelated doc/benchmark edits).

**Repeat policy:** Re-run only at major architectural or release milestones, using the same script and exclusion rules.

**Utility:** [`scripts/hdl-maker-source-inventory.py`](../scripts/hdl-maker-source-inventory.py) — `python scripts/hdl-maker-source-inventory.py`

---

## 1. Executive summary

| Metric | Value |
| --- | ---: |
| Engineering source (categories A–G) | **65 701** code-SLOC |
| Production source (A+B+C) | **41 997** code-SLOC |
| Documentation (`docs/` + `.md`) | **~231 900** words / **27 550** physical lines |
| Engineering source files (A–G) | **257** files |

HDL-Maker is a **medium-scale interactive engineering platform** in self-developed source (not a small teaching prototype). Diagram-Lab alone is **~55 %** of production SLOC and the largest functional area.

**QA and diagnosis:** categories D+E+F = **23 035** SLOC = **54,8 %** of production SLOC — a substantial verification layer alongside product code.

**Structural note:** `DiagramStage.vue` is **6 469** code-SLOC (**28,2 %** of Diagram-Lab production). Documented as a **future modularization candidate** only — **not** an authorized refactor while OPT-4.1c.3-B/C performance work is in progress.

---

## 2. Repository state at measurement

| Field | Value |
| --- | --- |
| Git `HEAD` (baseline) | `fb993362465b69f219759b194bc9f7d4b0c5bdc8` |
| Branch | `main` |
| Uncommitted at archive time | Benchmark JSON + unrelated opt21/22 doc edits; **no uncommitted Diagram-Lab/backend/frontend production source** |

Committed baseline numbers below match `git show fb99336:…` for production paths.

---

## 3. Counting methodology

| Topic | Rule |
| --- | --- |
| Tool | Python inventory script ( `cloc` / `tokei` / `scc` not available on measurement host ) |
| **Code-SLOC** | Physical line minus blank minus **heuristic** comment lines |
| Vue | Reported as language **Vue SFC** (no duplicate add to TypeScript) |
| History | `git ls-tree` + `git show commit:path` — no checkout, no extra worktrees |
| Python comments | **`#` line comments only** in counter — docstrings and block comments often classified as code → **comment share for Python is understated** |

### Exclusions (not in engineering totals)

`node_modules`, `.venv`, `.worktrees`, `dist`, `libs/` (legacy HDL-Designer imports), `workspace/` (vendored OSS CAD suite, ~3 300+ `.py` files), `release/` (PyInstaller bundles), `benchmark-results/`, binaries, `package-lock.json`.

**Vendored footprint (excluded):** counting `workspace/` + `release/` would add **on the order of 1 000 000+** third-party lines — not self-developed HDL-Maker code.

---

## 4. Functional breakdown (mutually exclusive)

Code-SLOC unless noted. Shares are % of **engineering** (65 701).

| Cat. | Scope | Files | Code-SLOC | % eng. |
| --- | --- | ---: | ---: | ---: |
| **A** | Diagram-Lab production (`src` excl. `bench/`, excl. `*Selfcheck*`) | 72 | **22 958** | 34,9 |
| **B** | Studio frontend (`frontend/`) | 30 | **6 995** | 10,6 |
| **C** | Backend / HDL import (`backend/app/`) | 61 | **12 044** | 18,3 |
| **D** | Tests & selfchecks | 38 | **14 511** | 22,1 |
| **E** | Browser verification scripts | 7 | **1 483** | 2,3 |
| **F** | Benchmark & performance attribution | 41 | **7 041** | 10,7 |
| **G** | Build & utilities | 8 | **669** | 1,0 |

**Production (A+B+C):** **41 997** (63,9 % of engineering).

**Non-production engineering (D+E+F+G):** **23 704** — includes tests, browser automation, bench harness, packaging scripts.

### Reconciled QA subset

| Metric | Value |
| --- | ---: |
| D + E + F | **23 035** SLOC |
| As % of production | **54,8 %** |
| D only (per 100 prod.) | **34,6** |
| E only (per 100 prod.) | **3,5** |
| F only (per 100 prod.) | **16,8** |

*(Prior agent summary incorrectly stated 22 035 for D+E+F; corrected here.)*

### Separate (not in A–G engineering)

| Cat. | Scope | Code-SLOC |
| --- | --- | ---: |
| **H** | Documentation | *(words/lines, not code-SLOC)* |
| **I** | Fixtures, examples, schemas JSON | **863** |

---

## 5. Language breakdown

All counted source files in the walk (engineering + fixtures + docs). **Markdown excluded** from engineering language roll-up.

| Language | Files | Physical | Blank | Comment* | Code-SLOC |
| --- | ---: | ---: | ---: | ---: | ---: |
| TypeScript | 142 | 39 039 | 2 761 | 1 435 | 34 843 |
| Vue SFC | **25** | **14 340** | 915 | 176 | **13 249** |
| Python | 83 | 18 783 | 2 472 | **14** | 16 297 |
| CSS | 2 | 1 223 | 187 | 9 | 1 027 |
| JavaScript | 2 | 219 | 16 | 5 | 198 |
| HTML | 2 | 25 | 0 | 0 | 25 |
| VHDL | 5 | 157 | 18 | 3 | 136 |
| PowerShell | 1 | 69 | 7 | 0 | 62 |
| Other | 5 | 727 | 0 | 0 | 727 |
| Markdown (docs) | 182 | 27 550 | 8 488 | — | — |

\*Heuristic; see §3.

### Language ↔ functional reconciliation

| Identity | SLOC |
| --- | ---: |
| Categories **A–G** (engineering) | **65 701** |
| Category **I** fixtures (code) | **863** |
| **Sum of non-Markdown language code-SLOC** | **66 564** |
| Check: 65 701 + 863 | **66 564** ✓ |

Vue **14 340 physical lines** = **all 25** `.vue` files combined — **not** `DiagramStage.vue` alone.

---

## 6. `DiagramStage.vue` (clarified)

| Measure | All 25 Vue SFC | `DiagramStage.vue` only |
| --- | ---: | ---: |
| Physical lines (`splitlines`) | 14 340 | **6 954** |
| Code-SLOC (heuristic) | 13 249 | **6 469** |
| Share of Diagram-Lab production | — | **28,2 %** (6 469 / 22 958) |
| Share of all Vue code-SLOC | — | **48,8 %** (6 469 / 13 249) |

Non-blank section lines (all Vue files, supplementary): script ~3 220, template ~2 211, style ~1 414.

**Future modularization (conceptual only — not scheduled):** gesture, selection, wire interaction, presentation, viewport, keyboard controllers around a canonical diagram core — see programme architecture docs. **No implementation order** until after current performance packages.

---

## 7. Largest production modules (code-SLOC)

| File | SLOC | Role |
| --- | ---: | --- |
| `diagram-lab/src/view/DiagramStage.vue` | 6 469 | Main stage: Vue Flow, gestures, scoped preview/publish |
| `diagram-lab/src/core/geometry.ts` | 981 | Geometry closure, placement, refresh |
| `diagram-lab/src/view/benchmark/BenchmarkCenterView.vue` | 938 | Benchmark Center UI |
| `diagram-lab/src/core/hierarchy.ts` | 927 | Hierarchy and navigation |
| `diagram-lab/src/core/edit.ts` | 924 | Edit model and mutations |
| `diagram-lab/src/core/nets.ts` | 871 | Nets and topology |
| `diagram-lab/src/core/benchgen.ts` | 740 | Synthetic diagram generation |
| `diagram-lab/src/view/SymbolEditor.vue` | 626 | Symbol editor |
| `diagram-lab/src/core/interface.ts` | 603 | Interface / port model |
| `diagram-lab/src/core/references.ts` | 601 | Cross-references |

---

## 8. Historical growth (same rules, git snapshots)

Meilensteine on the time axis — **not** uniform calendar spacing.

| Checkpoint | Label | Engineering | Production | Diagram-Lab prod. | Vue files |
| --- | --- | ---: | ---: | ---: | ---: |
| `d68b185` | D5d.0 preparation | 39 147 | 31 219 | 12 180 | 23 |
| `91b328c` | OPT-3.2 closeout | 60 784 | 40 806 | 21 767 | 25 |
| `202919c` | OPT-4.1a | 62 568 | 41 289 | 22 250 | 25 |
| `0f35646` | OPT-4.1b | 63 728 | 41 751 | 22 712 | 25 |
| `851061a` | OPT-4.1c diagnostic | 65 449 | 41 907 | 22 868 | 25 |
| `fb99336` | **Baseline (OPT-4.1c.3-A)** | **65 701** | **41 997** | **22 958** | 25 |

### Growth since `d68b185`

| Series | Δ SLOC | Δ % |
| --- | ---: | ---: |
| Engineering | +26 554 | **+67,8** |
| Production | +10 778 | **+34,5** |
| Diagram-Lab production | +10 778 | **+88,5** |

### Growth since OPT-3.2 (`91b328c` → `fb99336`)

| Component | Δ SLOC |
| --- | ---: |
| Production (A+B+C) | **+1 191** |
| Non-production (D+E+F+G) | **+3 726** |
| **Engineering total** | **+4 917** |

~**76 %** of post–OPT-3.2 engineering growth is tests, browser verification, benchmarks, and utilities — not net new product surface.

---

## 9. Documentation scale

| Metric | Value |
| --- | ---: |
| Documentation files (`.md` in walk) | 182 |
| Physical lines (`docs/` category H) | 27 550 |
| Word count (`docs/` + repo `.md`) | **231 874** |
| Book-page equivalent (250–350 words/page) | **~663–928** pages |

Long-term distinction: **durable architecture policy** vs **historical development reports** (agent context management).

---

## 10. Composition vs production (engineering view)

| Ratio | Value |
| --- | ---: |
| Production / engineering | 63,9 % |
| Documentation words / production SLOC | ~552 words per 100 prod. SLOC |

---

## 11. Long-term scale (scenario, not estimate)

At **100 000** engineering-SLOC scenario: current **65 701** ≈ **65,7 %** → **~34 300** SLOC remaining in that scenario (factor **1,52×** from today). This is **not** a completion percentage for product vision.

---

## 12. Limitations

- Heuristic comment detection (especially Python, Vue templates, block comments).
- Functional categories are path- and name-heuristic (`*Selfcheck*`, script naming).
- `benchgen.ts` counts as production (used in product paths) though it supports benchmarks.
- Inventory performed by agent; baseline archived from reconciled figures above.

---

## 13. Related documents

- [OPT-4.0 local preview architecture](d5d0-opt4-0-local-preview-reactivity-architecture.md)
- [Diagram-Lab strategic vision](diagram-lab-strategic-vision.md)