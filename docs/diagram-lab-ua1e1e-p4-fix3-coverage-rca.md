# UA1e.1e P4 Fix-3 — Coverage Gap RCA

## User report (F2-m2 interrupted)

With mixed selection including locked paths/strokes, **U1** (hierarchical Counter instance) could not be reliably added or removed via Shift+Click / Alt+Shift+Click. Shift held, unintended **hierarchy navigation** occurred.

## Root cause (product)

1. **Mixed Shift+Click on openable blocks** — `onBlockBodyPointerDown` returned early for `blockOpenKind === 'diagram'|'other'` without calling `handleMixedKindObjectPointerDown`. Mixed `onNodeClick` ignores Shift/Alt → **no selection toggle** for U1 while mixed-kind active. *(Present since UA1e.1b; exposed by Fix-2 mixed Shift+Click usage.)*
2. **Unintended navigation** — `onNodeDoubleClick` did not respect Shift/Alt (or pending mixed gesture). Rapid modifier clicks could trigger Vue Flow `node-double-click` and `openInstance`.
3. **Parent snapshot on dblclick** — When hierarchy blocks later participated in `handleMixedKind` on every pointerdown, the first dblclick leg could shrink selection before stash; fixed by **modifier-only** mixed pointer handling on openable blocks plus `preserveParentMixedHierarchySnapshot()` (never replace a broader stash with a narrower selection).

## P3 checkpoint `8c5290a`

The hierarchy early-return in `onBlockBodyPointerDown` **already existed** at P3 — not a P4-only regression for (1). P4 Fix-2 increased reliance on mixed Shift+Click paths, making U1 the visible gap.

## Why prior tests missed it

| Layer | Gap |
| --- | --- |
| Fix-2 user-path | Layout without hierarchical block; generic blocks only in triple tests |
| Gate 30 / UA1e.1b smoke | Foundation blocks are flat templates, not `openAsDiagram` instances |
| Hierarchy user-path | Marquee mixed + dblclick **first** node (hierarchy block) relied on **no** mixed pointer mutation on plain dblclick legs |
| G1/G2 connectivity / P4 packs | U1 present for duplicate but not repeated Shift+Click in 9-of-10 mixed selection |

## Fix-3 automation

- `d5d0-ua1e1e-p4-fix3-user-path.ts` — F3-a1…a14 on test28 layout (`wired-connectivity` + locked artwork)
- `ua1e1eP4Fix3Test28Foundation.ts`
- Gate 33: fix-3 pack + user-path (preview); hierarchy user-path re-run required after product change

## Residual gaps

- Dev `UA1E1_DEV_URL` Fix-3 script (run via `run-ua1e1e-dev-user-paths.ps1`)
- F3-a11 mixed move/duplicate with U1 in full wired duplicate: covered by F3 core + existing P4 paths; not every drag entry permutation
- Block **edge vs centre** hit splits: same `.block` target as automation; no separate rim-only probe unless manual