# UA1e.1e P3 — Acceptance Matrix (Connectivity Hardening)

**Status:** **ACCEPTED** (automated + manual 6/6)  
**Baseline:** P2 **`a0d9c42`** · **Product LOC Δ:** **0** (tests/scripts only)

Primary matrix from [architecture readiness](diagram-lab-ua1e1e-p3-architecture-readiness.md). Evidence: `d5d0-ua1e1e-p3-connectivity-pack.ts`, `d5d0-ua1e1e-p3-connectivity-user-path.ts`, Gates 1–33 (partial label).

| ID | Requirement | Class (pre) | Class (post) | Evidence |
| --- | --- | --- | --- | --- |
| **P3-c1** | Topology preserved mixed move/nudge | A | **A** | Pack P3-c1; Gate 33 P1/P2 probes |
| **P3-c2** | Wired geometry updates on move | A | **A** | Pack P3-c2; `wiredGeometryDigest` |
| **P3-c3** | Cancel restores wires + artwork | B | **B→closed** | Pack P3-c3 (snap on/off preview+cancel); P3 user-path Escape mid-drag |
| **P3-c4** | Undo/redo connectivity | A | **A** | Pack P3-c4 dual + partial-locked |
| **P3-c5** | Fan-out junction labels | B | **B→closed** | Pack P3-c5 (augmented G1/G2 foundation) |
| **P3-c6** | Free endpoint integrity | B | **B→closed** | Pack P3-c6 dual wired move + sticky stub augment |
| **P3-c7** | No double segment translate / single group apply | A | **A** | **Static** assertion: one `moveBlocksGroup(` in `applyMixedMoveFromBaselines` (P3-T12); dual-block Δ + graphic-only non-mutation — **not** runtime call metering |
| **P3-c8** | Locked block in selection | A | **A** | Pack P3-c8; Gate 33 G33-5 |
| **P3-c9** | Label position fidelity | B | **B→closed** | Pack P3-c9 `labelPlacement` + stable `wireLabelAnchorDigest` |
| **P3-c10** | Multi-sheet gesture cancel | A | **A** | Documented; Gate 31 hierarchy path (no new product) |

## Readiness §2 scenarios

| Scenario | Result | Notes |
| --- | --- | --- |
| Multi-segment / dogleg internal wire | **PASS** | Dogleg on `seg_w1_j`; rigid Δ with dual wired move |
| Junction drag after mixed move | **PASS** | `moveJunction` after dual apply; topology stable |
| Sticky free end near port | **PASS** | Augmented `seg_stub`; coords move with dual move |
| Wire label offset integrity | **PASS** | Anchor digest stable; placement shifts on nudge |
| Undo/redo partial locked selection | **PASS** | W2 locked in dual marquee apply |

## Remaining gaps (explicit)

| Gap | Owner |
| --- | --- |
| Window blur / pointer cancel wired geometry (headless) | P3 user-path covers Escape; blur not duplicated in pack |
| Lost pointer capture vs cleanup release | Documented lifecycle distinction (P2 closure) |
| Component unmount | P5 stability review |
| Full cartesian snap × gesture matrix | Out of scope (risk-oriented matrix) |

## STOP

**P3 ACCEPTED** — [closure report](diagram-lab-ua1e1e-p3-closure-report.md)