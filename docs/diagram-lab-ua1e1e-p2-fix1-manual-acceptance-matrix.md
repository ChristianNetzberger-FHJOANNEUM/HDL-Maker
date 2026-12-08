# UA1e.1e — P2 Fix 1 manual acceptance matrix

**Context:** Original manual P2 **11/13** — **P2-m11** and **P2-m12** failed; Fix 1 applied.  
**Status:** **ACCEPTED** — **10/10 PASS** (incl. **F1-B2…B5**, **F1-reg**).  
**Fixture:** `npx tsx scripts/export-ua1e1e-manual-fixtures.ts` → `wired-connectivity.project.json` on `/`.

| ID | Scenario | Steps | Pass | Auto |
| --- | --- | --- | --- | --- |
| **F1-m11** | Mixed block body | Grab on body; drag ≥8px | Combined move; selection stable | G33-F1-A1/A2 |
| **F1-m12** | Escape cancel | Drag; Esc with LMB down; release | All kinds + wires restored; no undo | G33-F1-B1 |
| **F1-m13** | After cancel | Drag again | Normal move | G33-F1-B5 |
| **F1-m14** | Path / stroke entry | Drag from each body | Same operation | G33-F1-A3 |
| **F1-m15** | Homogeneous block | Block-only drag | VF drag unchanged | G33-F1-A5 bench |
| **F1-B2** | Snap ON cancel | *(manual)* | No snap on cancel | Bench-light |
| **F1-B3** | Locked mix cancel | *(manual)* | Locked unmoved; unlocked restore | G33-5 patterns |
| **F1-B4** | Per-body cancel | *(manual)* | Same atomic restore | Partial Fix1 path |
| **F1-B5** | Post-cancel move | After Esc | No sticky ownership | G33-F1-B5 |
| **F1-reg** | P2-m1…m10, m13 | Re-run prior matrix | All PASS | Partial |

**P2 closure:** [diagram-lab-ua1e1e-p2-closure-report.md](diagram-lab-ua1e1e-p2-closure-report.md)