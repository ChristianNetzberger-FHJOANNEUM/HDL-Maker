# UA1e.1e P4 Fix-1 — Manual Acceptance Matrix

**Status:** **ACCEPTED** — 7/7 PASS (binding user sign-off).  
**Prerequisite:** P4-m1 reproduction scenario must PASS before continuing P4-m2…m12.

| # | Scenario | Steps | Pass criteria |
| --- | --- | --- | --- |
| 1 | Exact P4-m1 repro | G1/G2 foundation; select **left** path + stroke + block Ext; Shift+drag with **large** separation; release | Copies spaced correctly; **no** empty chrome / displaced ink |
| 2 | All bodies | Repeat #1 starting drag from block body, path body, stroke body | Same coherent placement |
| 3 | Chrome vs geometry | After #1: compare selection frames to visible path/stroke | Frames hug visible geometry at copy position |
| 4 | Reselect & move copies | Deselect all → reselect copies → normal mixed move | Single rigid move; chrome/geometry stay aligned |
| 5 | Snap ON/OFF | Toggle snap; duplicate with horizontal then vertical bias | One snap correction on commit; no extra 20px offset |
| 6 | Undo / Redo | After duplicate | Undo removes copies; redo restores positions and appearance |
| 7 | Escape cancel | Shift+drag past threshold; Esc while down; pointer up | Baseline restored; originals selected; no orphan copies |

Do not mark PASS without performing each step locally.