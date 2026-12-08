# UA1e.1e — P3 Architecture Readiness (Connectivity Hardening)

**Status:** **P3 ACCEPTED** — [closure report](diagram-lab-ua1e1e-p3-closure-report.md).  
**P2:** **ACCEPTED** — [P2 closure](diagram-lab-ua1e1e-p2-closure-report.md).  
**Principle:** P2 **already** moves wires via `moveBlocksGroup`; P3 is **not** first-time connectivity.

---

## 1. Scope (authorized intent when freigabe comes)

Harden and prove connectivity integrity for mixed geometry operations under preview, commit, cancel, undo, redo — without a second engine.

---

## 2. Systematic assessment

| Topic | P2 state | P3 intent |
| --- | --- | --- |
| Internal wires | `moveBlocksGroup` on block delta | Add edge-case fixtures (multi-segment, dogleg) |
| External port connections | Same hull refresh | Fan-out + port-on-moved-block cases |
| Fan-out / junctions | Topology digests in Gate 33/32 | Explicit junction-drag-after-mixed-move |
| Free endpoints | Move with block hull | Sticky free-end near port after mixed move |
| Wire labels | Move with geometry refresh | Label offset integrity assertions |
| Locked blocks | Excluded from movable; hull unchanged | Regression lock in mixed set |
| Mixed movable + fixed endpoints | Supported via closure | Strengthen bench + manual row |
| Preview / commit / cancel / undo | Baseline restore Fix 1 | Per-scenario digests (B2–B4) |
| Topology vs geometry | Both asserted in tests | No topology-only tests for cancel |
| `moveBlocksGroup` reuse | Single pass per apply | Count passes = 1 (no double translate) |

---

## 3. Classification legend

| Class | Meaning |
| --- | --- |
| **A** | Implemented and evidenced (P2) |
| **B** | Implemented; test depth insufficient |
| **C** | Product gap |
| **D** | Later / outside P3 |

---

## 4. P3 acceptance matrix (compact)

| ID | Requirement | Class | P2 evidence | P3 proposal |
| --- | --- | --- | --- | --- |
| P3-c1 | Topology preserved mixed move | A | G33 bench, Gate 30 C5a, Fix1 A4 | Keep |
| P3-c2 | Wired geometry updates on move | A | `wiredGeometryDigest` | Keep |
| P3-c3 | Cancel restores wires + artwork | B | Fix1 bench B1; path/stroke user Escape | Add snap ON/off-grid cancel bench |
| P3-c4 | Undo/redo connectivity | A | Mixed-move user-path | Repeat after locked partial move |
| P3-c5 | Fan-out junction labels | B | Gate 32e partial | Dedicated fixture + digest |
| P3-c6 | Free endpoint integrity | B | Homogeneous drag patterns | Mixed move + free end |
| P3-c7 | No double segment translate | A | Single `moveBlocksGroup` in apply | Static/assert hook in bench |
| P3-c8 | Locked block in selection | A | G33-5 | Manual + user-path |
| P3-c9 | Label position fidelity | B | — | Label digest on mixed move |
| P3-c10 | Multi-sheet gesture cancel | A | `showLocation` cancel | Document only |

---

## 5. Bounded implementation proposal (when authorized)

1. **Bench pack** — 3–5 headless scenarios extending `ua1e1dConnectivityFoundation` (fan-out, free end, label).
2. **User-path** — optional row: mixed move on wired fixture + undo + redo + connectivity DOM/bench hook.
3. **No** new coordinator; **no** HDL semantic change; **no** second `moveBlocksGroup` call site in mixed apply.

Estimated product Δ: **tests only** unless gap **C** found (then minimal fix + RCA).

---

## 6. Explicit non-goals (P3)

- Shift+drag duplicate (P4)  
- Affine transforms · plugins · axis lock  
- Sheet restore registry refactor (P5 theme)

---

## STOP

**P3 ACCEPTED** · **Product LOC Δ = 0** · **P4 readiness:** [P4 doc](diagram-lab-ua1e1e-p4-architecture-readiness.md).