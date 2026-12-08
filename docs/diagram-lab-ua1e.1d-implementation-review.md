# Diagram Lab — UA1e.1d Implementation Review

**Status:** **ACCEPTED** — see [acceptance](diagram-lab-ua1e.1d-acceptance.md).  
**Baseline:** UA1e.1c **`9d9f1a9`**.  
**Product commit:** **`45049c0`** (`feat(diagram-lab): complete UA1e.1d universal object operations`, not pushed).  
**Not pushed.**

---

## 1. Manual acceptance

| Metric | Result |
| --- | --- |
| **Total manual** | **20/20 PASS** |
| UA1e.1d (M-d1…M-d16) | **16/16 PASS** |
| UA1e.1c remainder (M-c6-FixC, SC-1…SC-3) | **4/4 PASS** — closed with UA1e.1d sign-off |
| OS clipboard (M-d9) | **Manual PASS** — not an automated OS test |
| Fix iterations | **None** |

---

## 2. Implemented architecture

| Invariant | Implementation |
| --- | --- |
| Single selection owner | All op results via `universalSelection.setCanonical` in `applyObjectOperationPlan` |
| Single transaction | One `executeSheetTransaction` per paste/duplicate/delete/lock intent |
| Copy no history | `copySelection` sets `clip` only |
| Duplicate no clipboard | `planDuplicate` → `pasteFragment`; does not touch `clip` / `clipPasteCount` |
| New copies unlocked | `unlockFreshInstances` after paste (OD-d3) |
| Mixed capability | `selectionSupportsOperation` — mixed allows copy/duplicate/delete/lock only |
| Permission subset delete | `planDelete` + `refsPermittedForOperation` |
| HDL closure | Unchanged `captureFragment` / `deleteBlocks` / `pasteFragment` |

---

## 3. P1–P5 results

| Phase | Status | Notes |
| --- | --- | --- |
| **P1** Lock/Unlock | **Done** | `planLockUnlock`, mixed inspector buttons, homogeneous inspectors delegate |
| **P2** Delete | **Done** | `planDelete`, vertex/port/segment specialized paths retained |
| **P3** Copy/Paste | **Done** | `captureSelectionFragment`, `planPaste` |
| **P4** Duplicate | **Done** | `planDuplicate` (fragment + paste, no clip) |
| **P5** Consolidation | **Done** | Single coordinator path for canonical mixed selection ops |

---

## 4. Removed / reduced product paths

- Mixed early-return guards on copy/duplicate/delete (coordinator).
- Triplicated homogeneous delete branches for objects (coordinator).
- Dead code path in `runGraphicPathContextLock` replaced by coordinator.

**Not removed:** per-kind drag duplicate, `selectionDomain`, appearance/move/nudge mixed blocks, specialized port/segment/wire modes.

---

## 5. Legacy structures (e1.1e/f/g)

`selectionDomain`, specialized port/segment/wire modes, homogeneous Shift+drag duplicate, `mixedKindSelectionActive` on move/nudge/appearance — unchanged until **UA1e.1g** cutover.

---

## 6. Final evidence review

### 6.1 Fidelity (`d5d0-ua1e1d-gate32-fidelity-bench.ts`)

| Requirement | Assertion |
| --- | --- |
| Stroke pressure | Point `pressure` arrays equal after heterogeneous `pasteFragment` |
| **Stroke opacity** | Explicit `stroke.opacity` (0.41) preserved — **not** inferred from pressure |
| Path appearance | Full `style` JSON match |
| Path strokeOpacity | Explicit `style.strokeOpacity` (0.62) preserved |
| Path markers | `markerStart.shape === 'circleFilled'`, `markerEnd.shape === 'arrowFilled'` |
| Relative geometry | Path `x`/`y` + block position vs `DUPLICATE_OFFSET` |
| Heterogeneous offset | Common offset on mixed fragment |
| Locked sources | Driver lock-all; sources remain locked after duplicate |
| Unlocked instances | Duplicate selection copies unlocked (OD-d3) |

### 6.2 Regression integrity (older gates)

| Gate | Change | Scope |
| --- | --- | --- |
| **23** F1-4 | Expect pasted copies **unlocked** (OD-d3) | `d5d0-ua1c3b2-multi-path-fill-appearance.ts` only |
| **29–30** | Mixed **positive** capability for copy/paste/duplicate/delete where OD-d enables | `d5d0-ua1e1-universal-selection-smoke.ts` |
| **30** `clickBlock` | `setSelectedBlockIds` in **`?benchmark&c2e=driver`** smoke only | Stabilizes hit-order; **does not** replace user-path |

**Pointer user-path proof retained:** `d5d0-ua1e1b-mixed-selection-user-path.ts`, `d5d0-ua1e1c-marquee-selectall-user-path.ts`, `d5d0-ua1e1c-hierarchy-view-memory-user-path.ts`, `d5d0-ua1e1d-mixed-ops-user-path.ts` use **real** toolbar/mouse/file-open on `/` (no `c2e=driver`).

---

## 7. LOC vs `9d9f1a9` (architecture observation)

Physical lines (including blanks):

| Area | Baseline → UA1e.1d | Δ |
| --- | ---: | ---: |
| `DiagramStage.vue` | 11 178 → 11 146 | **−32** |
| New `universalObjectOperations.ts` | — → **298** | **+298** |
| `diagram-lab/src/` (tracked delta) | — | **+284 / −228** net in diff stat |
| Bench hooks (`browserAdapter`, `c2eBenchDriver`) | — | **+85** |
| UA1e.1d scripts + libs (new) | — | **~1 057** |
| UA1e.1d docs (acceptance + review + preflight updates) | — | _(see git)_ |

Consolidation milestone **~11 050 → ~10 570** (−480) removed duplicate product pipelines; closure re-added **bench-only** surface in Stage (~+576 vs that snapshot). **Net vs baseline:** small Stage reduction + new coordinator module.

---

## 8. Modules

| Module | Role |
| --- | --- |
| `src/core/universalObjectOperations.ts` | Coordinator |
| `selectionCapabilities.ts` | Mixed operation capability |
| `DiagramStage.vue` | `applyObjectOperationPlan`, UI wiring, bench hooks |
| `browserAdapter.ts`, `c2eBenchDriver.ts` | Gate 32 probes |
| Gate 32 scripts + `ua1e1dConnectivity*` libs | Regression + manual fixture generators |

---

## 9. Regression (acceptance checkpoint, 2026-12-08)

| Test | Result |
| --- | --- |
| `npm run check` / `selfcheck` / `build` | **PASS** |
| `run-gates-1-32-ua1e1d.ps1` | **PASS** — `diagram-lab/scripts/last-gates-1-32-ua1e1d.log` |
| Gate 32e / atomicity / fidelity | **PASS** |
| Gate 30b / 31b / hierarchy / 32 **preview** | **PASS** (in gate script) |
| `run-ua1e1d-dev-user-paths.ps1` | **PASS** (`:5176`) |

---

## 10. UA1e.1g review item — bench modularisation (document only)

**Title:** Modularisation of Bench and Diagnostic Infrastructure.

**Question (UA1e.1g Final Cutover & Stability Review):** Can bench/diagnostic hooks grown inside `DiagramStage.vue` be separated from productive editor logic without hurting regression coverage, observability, or real user-path proofs?

**Investigate in UA1e.1g:**

- Coupling of bench hooks to stage-internal reactive state.
- Extraction into dedicated test adapters (driver already partial).
- Production bundle size if bench remains import-adjacent.
- Maintainability vs single-file ergonomics.
- Preserving Gates 1–32 + dev/preview user-paths.

**Not in UA1e.1d:** no refactor, no LOC-driven split.

---

## 11. Extensibility

Coordinator is framework-independent (`ObjectRef[]` + `DiagramDocument`). UI still owns clipboard events and inspector affordances. New geometric kinds extend capture/partition + `pasteFragment`. No registry or pilot types.

---

## References

- [Acceptance](diagram-lab-ua1e.1d-acceptance.md)
- [Preflight](diagram-lab-ua1e.1d-architecture-preflight.md)
- Semantic evolution vision (separate docs commit `bd9cbc6`) — not part of UA1e.1d product scope