# UA1e.1e P4 — Manual Acceptance Matrix (Mixed Shift+Drag Duplicate)

**Status:** **ACCEPTED** — 12/12 PASS (binding user sign-off; P4-m6 rechecked via F2-m5).  
**Fixture:** Load UA1e.1d connectivity foundation (P3 pack JSON) or any sheet with **≥1 block + ≥1 graphic path + ≥1 stroke** (mixed selection).

| # | Scenario | Steps | Pass criteria |
| --- | --- | --- | --- |
| 1 | Mixed Shift+Drag duplicate | Marquee-select block(s), path, stroke → **Shift+LMB** on path body → drag ≥4px → release | Copies appear under pointer; status mentions duplicate; originals unmoved |
| 2 | Gesture entry bodies | Repeat #1 starting drag from **block body**, **path body**, **stroke body** (same mixed selection) | Duplicate starts from each body; no Vue Flow-only move for mixed blocks |
| 3 | Shift+Click & threshold | Shift+click path (no drag); Shift+drag &lt;4px then release | Additive selection / no new instances |
| 4 | Preview selection chrome | During #1 drag after threshold: inspect Properties title + selection count | Chrome/inspector/count describe **copies** only; originals not selected |
| 5 | Snap ON/OFF | Toggle snap in preferences; repeat duplicate drag along X then Y | Commit snaps once; no extra 20px duplicate offset; copies share rigid translation |
| 6 | Wired duplicate | Use wired foundation; duplicate mixed set with internal wires | New connectivity complete; originals’ wire topology unchanged |
| 7 | Locked sources | Lock one selected block; Shift+drag duplicate | Locked source copied; new instance unlocked; original stays locked and fixed |
| 8 | All-locked selection | Select only locked path+stroke (Alt if needed); Shift+drag | Duplicates still created unlocked |
| 9 | Escape + pointerup | Start Shift+drag duplicate; **Esc** while LMB down; release LMB | All preview copies gone; original selection restored; no undo entry |
| 10 | Undo / redo / repeat | After successful duplicate: Undo, Redo, duplicate again | Single undo step removes all copies; redo restores identities; second gesture works |
| 11 | Appearance & clipboard | Duplicate styled path/stroke/block; check clipboard counters / Ctrl+D | Object & OS clipboard unchanged; fill/line/stroke attributes match sources |
| 12 | Homogeneous regression | Homogeneous-only selection: Shift+drag block; path; stroke | Same behaviour as pre-P4 (no mixed regression) |

**Notes**

- Intent is fixed at pointerdown (releasing Shift mid-gesture must not switch move/duplicate).
- Do not mark PASS without performing the step yourself; automated scripts are supplementary.