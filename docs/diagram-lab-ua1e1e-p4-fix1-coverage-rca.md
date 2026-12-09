# UA1e.1e P4 Fix-1 — Coverage Gap RCA

## Observed manual failure (P4-m1)

After mixed Shift+Drag duplicate with large pointer travel, **selection chrome** for GraphicPath / Stroke could sit at the committed copy position while **visible ink / path geometry** appeared displaced (often near the originals). Block behaviour looked less obviously wrong in the first report.

## Root cause (product)

Two coupled defects in the P4 preview/commit composition:

1. **Commit re-paste on top of preview** — `applyMixedShiftDragDuplicateCommit` called `pasteFragmentWithIdentity` again on a draft that already contained preview instances. Stable IDs caused **second rows** in `doc.blocks` with the **same id**; `moveBlocksGroup` updated one row while Vue/SVG bound to another → chrome vs geometry split.
2. **Preview rebuild without removal** — On non-first preview frames outside a full TM restore, the same id push could duplicate rows (headless repro).
3. **Commit translation leg** — Applying snap/total pointer Δ on **Baseline B** without subtracting threshold paste `(dx₀,dy₀)` double-counted movement (paths/strokes more than blocks in some scenarios).

## Fixes (Fix-1)

- `removeFragmentPasteInstances` before each non-initial preview re-paste.
- Commit: **no re-paste**; only `applyMixedMoveFromBaselines` from **B** with snap on the **move leg** `(raw − base)`.
- `unlockFreshInstances` after each re-paste.

## Why prior automation passed

| Layer | What it checked | Why it missed P4-m1 |
| --- | --- | --- |
| `ua1e1eP4MixedDuplicatePack` | ID stability, offset sans `DUPLICATE_OFFSET`, undo, locked policy | No **uniform world centroid** after threshold+drag; commit test used tiny move leg; no duplicate-row detection |
| `d5d0-ua1e1e-p4-mixed-duplicate-user-path` | Block **count**, duplicate status string, mixed inspector/chrome **presence** | No **SVG points / ink `d` / chrome alignment**; full-sheet marquee; no G1-left partial selection |
| Headless TM tests | Correct when baseline restore clears between previews | Real `/` commit finalize re-pasted on live preview state |

**Missing assertion (central):** after threshold paste and large move, for each kind `centroid(copy) − centroid(source) = single rigid Δ` in the **canonical model**, and DOM `graphic-path` points / stroke ink bbox **match** selection chrome for the **copy id**.

Fix-1 adds `d5d0-ua1e1e-p4-fix1-pack.ts` and `d5d0-ua1e1e-p4-fix1-user-path.ts` for F1-a1…a5.