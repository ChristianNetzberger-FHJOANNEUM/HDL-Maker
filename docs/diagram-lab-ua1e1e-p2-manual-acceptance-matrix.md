# UA1e.1e — P2 manual acceptance matrix (mixed pointer move)

**Scope:** Mixed **pointer move** only. Shift+drag duplicate = **P4**. Mixed resize/appearance remain blocked.  
**Status:** **ACCEPTED** — 13/13 PASS (incl. m11/m12 via [Fix 1](diagram-lab-ua1e1e-p2-fix1-manual-acceptance-matrix.md)).  
**Fixtures:** `npx tsx scripts/export-ua1e1e-manual-fixtures.ts` → load `wired-connectivity.project.json` on `/`.

| ID | Scenario | Steps (visible) | Pass criterion | Auto-only? |
| --- | --- | --- | --- | --- |
| **P2-m1** | Mixed block+path+stroke | Marquee mixed; drag **unlocked** path body ≥8px | Block+path+stroke move together; status mentions move; **one** undo restores | Partial (user-path) |
| **P2-m2** | P2-m1 | Repeat drag without re-select | Second move works; selection unchanged | User-path |
| **P2-m3** | Snap **off** | Mixed drag diagonal | World Δ matches pointer (no live grid jump) | Bench |
| **P2-m4** | Snap **on** | Off-grid start; drag; release | Commit-only snap; no initial jump; common Δ on all movable | Manual + bench |
| **P2-m5** | Below 4px | Drag & return without threshold | No history step | User-path |
| **P2-m6** | Wired fixture | Mixed drag | Wires rigid; topology intact; undo restores geometry | Digests in bench |
| **P2-m7** | Locked member in set | Drag | Locked fixed; unlocked move together | G33-5 pattern |
| **P2-m8** | All-locked mixed | Drag | No document change; no history | Manual |
| **P2-m9** | Stroke pressure | Mixed drag | Pressures unchanged | Bench G33-P1 fidelity |
| **P2-m10** | After move | Toolbar / inspector | Mixed chrome; canonical count stable | User-path |
| **P2-m11** | Block body drag | Mixed selection | Moves via **unified** owner; grab cursor on body | Fix1 user-path |
| **P2-m12** | Esc mid-drag | Cancel | Full baseline restore (all kinds) | Fix1 user-path |
| **P2-m13** | Homogeneous spot | Block-only drag | Unchanged vs pre-P2 | Gates 1–28 |

**Keyboard nudge (P1):** unchanged — one-axis snap still orthogonal (P2-m4 does not apply to nudge).