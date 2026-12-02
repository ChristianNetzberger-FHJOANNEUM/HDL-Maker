# Spatial wire interaction correction (INT-1)

**Baseline:** `fb99336` (OPT-4.1c.3-A) without Package B idle snapshot.  
**Status:** **Accepted** — user manual verification **14/14 PASS** (2026-12-02, post–SVG icon fix). Stabilization campaign **closed**. Local checkpoint committed; **no push**.

## Change summary

Single canonical canvas handler `handleCanvasPointerDown` used by:

- `svg.world` (`onPointerDown`) — unchanged semantics for geometry hits.
- `.stage` — routes **Vue Flow pane** hits in wire/port/freehand tools to the same handler (fixes sub-stage client bounds gap).
- **Wire tool + port chrome:** `onPortDown` starts a wire from the port anchor when `tool === 'wire'`.

Stage-level `pointermove` forwards hover/preview when the pointer is over the pane but not `svg.world`.

No new presentation caches or duplicate model paths.

## Git / worktree procedure (non-destructive)

1. **Stable line:** develop on `main` with `DiagramStage` at `fb99336` + this correction (Package B files **not** in `src/`).
2. **Package B archive:** `diagram-lab/experimental/package-b-archive/` (moved out of `src/core` so gates stay green).
3. **Optional parallel worktree** (if resuming B later):

   ```powershell
   git worktree add .worktrees/package-b-exp HEAD
   # restore B files from archive or stash into that worktree only
   ```

4. Do **not** `reset --hard`, force-push, or delete `.worktrees/` or benchmark JSON.

## Manual acceptance (user 2026-12-02)

| ID | Test | Result |
| --- | --- | --- |
| INT-1 | Open `my-test2.json` | **PASS** |
| INT-2 | Wires upper canvas | **PASS** |
| INT-3 | Wires lower quarter | **PASS** |
| INT-4 | Left/right boundaries | **PASS** |
| INT-5 | After pan | **PASS** |
| INT-6 | After zoom | **PASS** |
| INT-7 | Wire from port click | **PASS** |
| INT-8 | Port-to-port complete | **PASS** |
| INT-9 | Stub double-click | **PASS** |
| INT-10 | Esc/Backspace wire undo step | **PASS** |
| INT-11 | Block move then wire | **PASS** |
| INT-12 | Undo/Redo | **PASS** |
| INT-13 | Save and reopen | **PASS** |
| INT-14 | Console inspection | **PASS WITH FINDING** → **resolved** (see below) |

**Formal closeout:** spatial wire interaction **accepted**; checkpoint commit pending user authorization.

## INT-14 — SVG console finding (root cause)

**Symptom:** `Error: <path> attribute d: Expected path command` (Chrome), often associated with `DiagramStage` (compiled line, not semantic producer).

**Root cause (verified):** Toolbar SVG icons used invalid `d` paths — typographical **`l` (line-to) written as `d`**, producing tokens like `M9 3d4` and `M7 3d5`:

| UI control | Broken `d` fragment | Fix |
| --- | --- | --- |
| **Redo** (sheet history) | `M9 3d4 4-4 4…` | `M9 3l4 4-4 4…` (+ normalize `-3.5` spacing) |
| **Forward** (hierarchy nav) | `M7 3d5 5-5 5…` | `M7 3l5 5-5 5…` |

**Predates INT-1:** **Yes** — identical broken paths in `fb99336` (`git show fb99336:diagram-lab/src/view/DiagramStage.vue`).

**Not caused by:** canvas pointer routing, wire geometry, symbols, or assets.

**Correction:** One-line `d` fixes in `DiagramStage.vue` template only.

## Technical gates (2026-12-02)

| Gate | Result |
| --- | --- |
| `npx tsx src/core/selfcheck.ts` | PASS |
| `npx vue-tsc --noEmit` | PASS (after B sources archived) |
| `npm run build` | PASS |
| `npx tsx scripts/d5d0-int1-svg-console-check.ts` | PASS (after icon fix; use fresh port, not stale preview) |

## Automated spatial probe

After fix, run:

```powershell
cd diagram-lab
$env:PLAYWRIGHT_BROWSERS_PATH='0'
$env:SPATIAL_USE_BENCH='1'
$env:AUDIT_BUILD_LABEL='spatial-fix-verify'
npx tsx scripts/d5d0opt41c3b-spatial-wire-probe.ts
```

**2026-12-02 post-fix (`spatial-fix-capture-v3`):** `wireHintCount` **23/30**, `paneSamplesWireHint` **16** (lower-band pane hits show `LMB: Add point` with `cursor-draw`). Geometry gap unchanged — pane hits now route correctly.

Artifact: `benchmark-results/d5d0opt41c3b-spatial-wire-probe-spatial-fix-capture-v3-2026-12-02.json`

## Manual acceptance protocol (PB10+)

Fixture: `diagram-lab/audit-evidence/my-test2.json` (copy; original user file unchanged).

1. **Load** `my-test2.json` → **Wire** tool.
2. **Lower canvas:** click empty area in bottom quarter of stage → status shows wire hint; dashed preview follows pointer.
3. **Upper / left / right:** same.
4. **Zoom** 50%, 100%, 200% — repeat lower-canvas click.
5. **Pan** then wire on empty lower area.
6. **Port start:** wire tool, click a port → draft starts (not port drag).
7. **Port-to-port** complete; **stub** double-click finish; **Esc** step undo; **Undo/Redo** after commit.
8. **Block move** (select) → wire on lower canvas.
9. **Hierarchy:** child sheet up/down → wire lower canvas.
10. Console: no SVG path errors / uncaught exceptions (INT-14).

## Roadmap (not in this package)

Wire maturity items (stub continuation, simplify, insert block) per [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md).