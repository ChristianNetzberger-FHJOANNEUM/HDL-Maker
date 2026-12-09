# UA1e.1e P4 Fix-3 — Manual Acceptance (PENDING)

**Status:** **ACCEPTED** — 7/7 PASS on `prj_test28.json` (binding user sign-off).

Load `prj_test28.json` or G1/G2 + artwork equivalent on `/`.

| ID | Scenario | Expected |
| --- | --- | --- |
| F3-m1 | U1 add/remove in mixed | Shift+Click and Alt+Shift+Click toggle U1; stable after pointerup |
| F3-m2 | Selection orders | U1 first / middle / last in build-up |
| F3-m3 | 10/10 root objects | All blocks + locked paths/strokes via Shift / Alt+Shift per lock policy |
| F3-m4 | No stray navigation | Shift / Alt+Shift / rapid clicks on U1 do **not** open child sheet |
| F3-m5 | Normal navigation | Plain double-click U1 opens child; Up restores parent mixed selection |
| F3-m6 | Mixed move/duplicate | U1 in mixed selection; move and Shift+Drag duplicate behave as P2/P4 |
| F3-m7 | Fix-1 / Fix-2 spot | Geometry + triple Shift+Click still hold |

**Then:** F2-m2…m7, remaining P4 matrix as needed.