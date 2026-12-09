# UA1e.1e P4 Fix-2 — Coverage Gap RCA

## Observed failure (P4-m6 prep / UA1e.1b regression)

Shift+Click could add a third mixed-kind object on pointerdown, but **pointerup** ran a second canonical toggle and removed it. Alt+Shift+Click used the immediate single-click path (no duplicate pending gesture) and did not double-toggle.

## Root cause (product)

P4 duplicate arbitration on `mixedKindClickPending`:

1. **Pointerdown** — `shift && gestureIntent === 'duplicate' && !selected` → `applyCanonicalObjectClick` (additive) so Shift+Drag can start from an unselected member.
2. **Pointerup** (sub-threshold) — same handler path called `applyCanonicalObjectClick` again → **toggle off**.

Fix: `additiveSelectionOnPointerDown` on pending state; pointerup skips the second click when already applied on down.

## Why P4-m3 could PASS while the third object failed

P4-m3 exercises **mixed marquee** and homogeneous/mixed **move** on a selection already formed by marquee, not repeated Shift+Click on a third kind after block+path. Marquee does not use `mixedKindClickPending` duplicate pending.

## Why Fix-1 / P4 user-paths missed it

| Layer | Gap |
| --- | --- |
| P4 mixed duplicate user-path | Mixed selection via **marquee**, not Shift+Click triple |
| Fix-1 user-path | Same marquee-left-cluster pattern |
| P4 pack / Fix-1 pack | Headless duplicate/move only; no pointerup click pairing |
| Gate 30 | **`waitForMixedTripleCanonical` timeout** — same double-toggle on third Shift+Click; **successful regression detection** once exercised on `/` |

## Gate 30 relationship

The mixed-triple timeout was **not** flaky noise: it failed because canonical selection stayed at two refs after the stroke Shift+Click sequence. After Fix-2, Gate 30 PASS without timeout inflation.

Gate 30 **G30-C2i** was aligned with P4 gesture arbitration: sub-threshold Shift+drag must not mutate the document; large Shift+drag duplicate is covered in P4 / Fix-2 user-path. C2h **Ctrl+D** is undone before C2i so overlay strokes do not block later clicks.

## Fix-2 automation added

- `d5d0-ua1e1e-p4-fix2-user-path.ts` — F2-a1…a12 + P4-m6 prep/duplicate; assertions on **selection chrome after pointerup**
- `d5d0-ua1e1e-p4-fix2-pack.ts` — Fix-1 + P4 pack regression bundle (F2-a11)
- `ua1e1bShiftClickFoundation.ts` — separated layout for reliable Shift+Click hits (distinct from dense G1/G2 sheet used for wired duplicate)

## Residual gaps

- Dev `UA1E1_DEV_URL` Fix-2 user-path: run via `run-ua1e1e-dev-user-paths.ps1` (not executed in every Fix-2 session unless gates dev bundle run).
- Alt+Shift on **locked** path in Fix-2 user-path defers to Gate 30 C3 (C2E lock mutation).