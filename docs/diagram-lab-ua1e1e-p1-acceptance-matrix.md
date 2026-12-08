# UA1e.1e — P1 manual acceptance matrix (compact)

**Scope:** Mixed **nudge** only (P1). Mixed pointer **move** = P2.  
**Units:** Nudge step = **20 world units** (not screen pixels).  
**Status:** **P1 ACCEPTED** — finale manuelle **10/10 PASS** (nach Fix 1). Historische 10/4/1 vor Fix 1 in [Fix-1-Nachabnahme](diagram-lab-ua1e1e-p1-fix1-nachabnahme.md).

**Load fixtures:**

```powershell
cd diagram-lab
npx tsx scripts/export-ua1e1e-manual-fixtures.ts
```

Open `export-artifacts/ua1e1e-manual/wired-connectivity.project.json` via **File** input on `/` (regular entry, not benchmark).

| ID | Scenario | Action | Pass criterion | Result |
| --- | --- | --- | --- | --- |
| **P1-m1** | Mixed block+path+stroke | Marquee or shift-click; **ArrowRight** | All movable +20 WU X; status mentions nudge; **one** undo restores | **PASS** |
| **P1-m2** | P1-m1 | **ArrowLeft / Up / Down** | Each axis ±20 WU; no orthogonal snap on single-axis nudge | **PASS** |
| **P1-m3** | Snap **on** | Mixed nudge | Deterministic effective Δ; anchor = union top-left; Δ may differ from 20 WU or be 0 | **PASS** |
| **P1-m4** | Snap **off** | Mixed nudge | Raw 20 WU on all movable | **PASS** |
| **P1-m5** | Zoom 50% / 150% | Mixed nudge | Same **world** Δ (20 WU), not pixel step | **PASS** |
| **P1-m6** | Off-grid positions | Reorder selection; repeat nudge | Identical translation (permutation invariant) | **PASS** |
| **P1-m7** | Mixed locked+unlocked | Nudge | Locked fixed; unlocked move together | **PASS** |
| **P1-m8** | All locked mixed | Nudge | **No** document change; **no** new history step | **PASS** |
| **P1-m9** | Wired G1/G2 + path | Mixed nudge | Wires rigid; topology intact; undo restores geometry | **PASS** |
| **P1-m10** | Stroke with pressure | Mixed nudge | Point pressures unchanged; ink not resampled | **PASS** |
| **P1-m11** | Path markers / stroke width | Mixed nudge | Appearance fields unchanged; rigid translation | **PASS** |
| **P1-m12** | Homogeneous spot | Block-only / path-only nudge | Same as pre–UA1e.1e | **PASS** |
| **P1-m13** | Mixed | Drag body | **Still blocked** (no move) — P2 scope | **PASS** (Fix 1) |
| **P1-m14** | Mixed | Resize / appearance | **Still blocked** | **PASS** |
| **P1-m15** | After mixed nudge | Copy / paste count | Clipboard unchanged vs before nudge | **PASS** |

**Note:** All-locked no-op (P1-m8) means no new history entry — Undo may stay enabled for prior steps.