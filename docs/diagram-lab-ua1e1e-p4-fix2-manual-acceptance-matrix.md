# UA1e.1e P4 Fix-2 — Manual Acceptance Matrix (PENDING)

**Status:** **ACCEPTED** — 7/7 PASS (binding user sign-off).

| ID | Scenario | Steps | Expected |
| --- | --- | --- | --- |
| F2-m1 | Triple Shift+Click | Select tool; click block; Shift+click path; Shift+click stroke | Three objects remain selected **after** mouse release |
| F2-m2 | Four + toggle | Add fourth object with Shift+Click; Shift+Click one member to deselect | Count matches intent after each release |
| F2-m3 | Alt+Shift + locked | Alt+Shift+click locked path/stroke in a mixed selection | Locked members toggle per UA1e.1b policy |
| F2-m4 | Click vs drag | Shift+Click (no drag); then Shift+Drag past threshold on same selection | Click = selection only; drag = duplicate |
| F2-m5 | P4-m6 wired duplicate | Shift+Click W1, W2, path, stroke (Ext/U1 not selected); Shift+Drag duplicate | Single transaction; copies correct; originals unchanged |
| F2-m6 | Fix-1 geometry | Repeat Fix-1 spot check after mixed duplicate | Chrome aligns with ink/paths; no double rows |
| F2-m7 | Undo / Esc | Undo duplicate; redo; Escape during preview drag | History and cancel semantics unchanged |

**Operator notes:** Use `/` on current working tree (uncommitted Fix-2). Preview path should match dev for selection rows.