# Package B (OPT-4.1c.3-B) — archived experimental snapshot

**Status:** Not part of the stable `fb99336` baseline. Preserved for later quantified evaluation.

| File | Role |
| --- | --- |
| `gestureIdlePresentationCapture.ts` | Idle presentation snapshot on block drag start |
| `opt41c3bSelfcheck.ts` | Verification hooks for idle capture reuse |

The main tree integrates **spatial wire interaction correction** on `DiagramStage.vue` at `fb99336` without these modules.

To replay Package B work: apply imports and call sites from git history / worktree `.worktrees/fb99336-stability` Package B branch, or diff commit `84b3f26` working tree against `fb99336`.