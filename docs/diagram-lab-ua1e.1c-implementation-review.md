# Diagram Lab — UA1e.1c Implementation Review

**Status:** **ACCEPTED** (2026-12-08).  
**Product baseline:** `780668e` (UA1e.1b).  
**Strategic docs checkpoint:** `a5fe7f8`.  
**No push.**

---

## 1. Docs checkpoint hash

Strategic documentation secured at **`a5fe7f8`** before product work:

- Universal Selection Architecture Review (§9–§10 policies).
- Extensible Object Architecture and Multimedia Content Vision (§A11).
- UA1e.1c Architecture Preflight.
- Programmable Educational Authoring Vision.
- Semantic Presentation Recording Vision.

Delivery docs in product checkpoint: preflight, acceptance, this review, Fix 1 notes.

---

## 2. Final architecture review (invariants)

| Invariant | Confirmation |
| --- | --- |
| **Single Selection Owner** | `canonicalSelection` / `setCanonical` remain the only authoritative selection; marquee and Ctrl+A write through `applyCanonicalObjectRefs` / shift-add. |
| **Independent Selection Visualization** | UA1e.1b chrome, toolbar, inspector reused; no parallel marquee-specific selection state. |
| **Consistent Selection Feedback** | Mixed and homogeneous selections use the same visualization paths as UA1e.1b. |
| **Real User-Path Regression** | Gates 30b, 31b, hierarchy view-memory scripts run on `/` with File → Open (not benchmark-only). |
| **Architecture First** | View memory and hierarchy snapshot are navigation aids, not new product features or HDL semantics. |
| **Uniform Object Interaction** | Candidates aggregated by kind in `selectionCandidates.ts`; specialized semantics (vertex edit, symbol, M-c10 locked pick) unchanged. |

**Confirmed negatives (out of scope):**

- No persistent selection in the document model.
- No additional undo/history entries for selection-only gestures.
- No HDL / connectivity semantic changes.
- Mixed object **operations** still blocked (UA1e.1d–f); selection-only paths unchanged.

**`selectionCandidates.ts`:** aggregates block / graphic-path / stroke hits for marquee intersection and unlocked select-all enumeration; group expand for blocks only on canonical write.

**Marquee and general Ctrl+A** do not branch on `selectionDomain` for candidate choice.

**View memory:** `Map` of per-location `{ viewport, selection: ObjectRef[] }`; restored via canonical setter + `pruneForSheet`; cleared on project switch with snapshot hygiene.

---

## 3. Hierarchy snapshot lifecycle (`hierarchyOpenSelectionSnapshot`)

**Purpose:** Preserve pre–hierarchy-open mixed selection for the **single** navigation gesture that opens a child sheet via double-click (Fix B). Not a restore queue and not durable state.

| Lifecycle event | Behavior |
| --- | --- |
| Load / idle | `null` (bench: `hierarchySnapshotProbe`) |
| First click on openable block | Snapshot = pre-click canonical refs (`onNodeClick` detail === 1) |
| Non-openable block click | Snapshot cleared |
| Successful `openInstance` | `stashViewMemoryForHierarchyOpen` writes snapshot to parent view memory, then **consumes** snapshot (`null`) |
| `showLocation` after stashed open | `remember: false` avoids overwriting stashed selection |
| Project switch / `viewMemory.clear()` | Snapshot cleared (with memory map) |
| Other navigation clears | Cleared alongside view memory reset (e.g. sheet/project teardown) |

**Regression coverage:**

| Case | Automated | Manual |
| --- | --- | --- |
| Consume on hierarchy open | `d5d0-ua1e1c-snapshot-lifecycle-bench.ts` | F1-8 **PASS** |
| Clear on project switch | Same bench | F1-8 **PASS** |
| Single click without dblclick | Snapshot pending until next clear/open; no stale restore without consume | F1-8 **PASS** |
| Selection changed before dblclick | New click overwrites snapshot on next openable click | F1-8 **PASS** |
| Dblclick different block | New gesture sets new snapshot path via `openInstance` stash | F1-8 **PASS** |
| Esc / cancelled gesture | No restore without successful navigation; snapshot cleared on competing navigation | F1-8 **PASS** |
| Sheet tab switch | Independent view memory per tab; snapshot not used for tab memory | F1-5 **PASS** |
| Project switch | Bench probe | F1-8 **PASS** |

No extra product complexity added beyond clear-on-`viewMemory.clear()` and consume-on-stash.

---

## 4. Coverage closure (Fix 1 report)

### A — Pre-fix proof

| Proof | Method | Result |
| --- | --- | --- |
| **Fix A** | Worktree + `ua1e1c-restore-prefix-fix1-guard.ts` (revert `sameDocument && memory` only) | Hierarchy user-path **FAIL** with guard; **PASS** with Fix A |
| **Fix B** | Worktree + `ua1e1c-restore-prefix-fix1b-snapshot.ts` (revert snapshot stash) | User-path **FAIL** (single-block restore); **PASS** with Fix B |

**Classification:** Controlled rollback of **Fix A** or **Fix B** on top of current UA1e.1c sources — **not** a full historical binary before both fixes. Scripts: `run-ua1e1c-prefix-fix1-proof.ps1`, `run-ua1e1c-prefix-fix1b-proof.ps1`. Worktrees local only (`.worktrees/ua1e1c-prefix-fix1*`), not committed.

### B — VM2 (different parent/child selection via UI)

`d5d0-ua1e1c-hierarchy-view-memory-user-path.ts` — DOM navigation, distinct signatures parent vs child.  
`d5d0-ua1e1c-view-memory-vm-bench.ts` — bench probe **retained**.

### C — VM10 (real sheet tabs)

Hierarchy user-path: **≥2** sheet tabs required (no skip-if-one-tab PASS); after Fix C (`resetSheetTabsForLocation` on project File → Open). **PASS** preview + dev.

### D — Snapshot lifecycle

`d5d0-ua1e1c-snapshot-lifecycle-bench.ts` in `run-gates-1-31-ua1e1c.ps1` — load clear, consume on open, clear on project switch.

---

## 5. Implemented architecture (summary)

| Area | Behavior |
| --- | --- |
| **Universal marquee** | `marqueeCandidateRefs` — intersection (**D1**); replace vs shift-add; Alt includes locked (**D5**). |
| **Universal Ctrl+A** | `selectAllUnlockedObjectRefs` when general object context (**D2–D4**). |
| **View memory** | `ObjectRef[]` on leave; restore + `pruneForSheet`; Fix A cross-document restore. |
| **Hierarchy open** | Snapshot + stash (Fix B); sheet tabs on project load (Fix C). |
| **Mixed safety** | UA1e.1b blocked operations unchanged. |

---

## 6. Modules

| Module | Role |
| --- | --- |
| **New** `diagram-lab/src/core/selectionCandidates.ts` | Marquee + select-all aggregation. |
| **Modified** `diagram-lab/src/view/DiagramStage.vue` | Universal marquee/Ctrl+A, view memory, Fix A/B/C, snapshot, bench hooks. |
| **Modified** `diagram-lab/src/bench/browserAdapter.ts`, `c2eBenchDriver.ts` | Probes + hierarchy navigation + `hierarchySnapshotProbe`. |
| **New** scripts | Gate 31 smoke, 31b/30b user paths (via runner), hierarchy user path, VM bench, snapshot bench, prefix proof helpers, `run-gates-1-31-ua1e1c.ps1`. |
| **New** `diagram-lab/scripts/lib/ua1e1cFoundationProject.ts`, `ua1e1cUserPathHelpers.ts` | Shared fixture and `/` helpers. |

---

## 7. Remaining `selectionDomain` (UA1e.1g)

~20 references in `DiagramStage.vue`: interaction owner hints, stroke/path focus helpers, empty-canonical normalize, M-c10 Alt locked pick, edit-mode select-all branches, bench diagnostics. **Universal marquee and general Ctrl+A do not use it for candidates.**

---

## 8. New state requirements

- View memory: `{ viewport, selection: ObjectRef[] }`.
- Ephemeral module variable: `hierarchyOpenSelectionSnapshot` (navigation gesture only).
- No document fields, no history entries, no second owner.

---

## 9. LOC (UA1e.1c + Fix 1 vs `780668e`)

| Bucket | Lines (approx.) |
| --- | ---: |
| **Product** `selectionCandidates.ts` | 72 |
| **Product** `DiagramStage.vue` (net) | +30 |
| **Product** bench adapter/driver | +48 |
| **Test/scripts** (`*ua1e1c*`, lib helpers, runners, prefix restore) | ~1,640 |
| **Docs** (ua1e.1c acceptance/review/preflight/fix1) | ~900 |

Product and test LOC reported separately; DiagramStage monolith size tracked below.

---

## 10. DiagramStage.vue size

| | Lines (`Get-Content` count) |
| --- | ---: |
| Before UA1e.1c (`780668e`) | 11,148 |
| After UA1e.1c + Fix 1 (acceptance) | 11,178 |

---

## 11. Gate / user-path results (final)

| Gate | Target | Result |
| --- | --- | --- |
| **1–31** | `run-gates-1-31-ua1e1c.ps1` | **PASS** |
| **30b** | Preview + dev | **PASS** |
| **31** smoke | Preview | **PASS** |
| **31b** | Preview + dev | **PASS** |
| **Hierarchy VM** user path | Preview + dev | **PASS** |
| **VM bench** | Preview | **PASS** |
| **Snapshot lifecycle** | Preview | **PASS** |

Log: `diagram-lab/export-artifacts/gates-1-31-final-ua1e1c.log`

Assertions not weakened; no action retries to mask failures.

---

## 12. Manual acceptance

See [acceptance](diagram-lab-ua1e.1c-acceptance.md) — **10/10** M-c, **8/8** F1.

---

## 13. Open points and risks

| Item | Notes |
| --- | --- |
| `selectionDomain` | Remains until **UA1e.1g** final cutover. |
| Mixed operations | Still blocked; **UA1e.1d** next authorized slice. |
| `d5e-fix3` fixture | Gate 4 materialize churn — **excluded** from product commit. |
| Worktrees / workcopies | Local only; not committed. |
| Prefix proof worktrees | Safe to remove after verifying no local edits worth keeping. |

---

## 14. Product checkpoint commit

**Authoritative hash:** **`9d9f1a9`** (local; not pushed). Single UA1e.1c product checkpoint on baseline `780668e`.

Earlier short hashes in draft notes (`9981655`, `d482ad4`, …) are **obsolete amend-chain artifacts** — do not use for baselines.

---

## 15. Fix C (post–Fix-1-F1 closure) — documentation addendum

**Not** covered by manual F1-1…F1-8 sign-off (Fix C landed after that matrix).

| Item | Detail |
| --- | --- |
| **Root cause** | `onFile` handler for `.project.json` set `navigation.value` but left `sheetTabs` empty until a later `ensureOpenSheetTab` (e.g. hierarchy open). Root sheet had no tab UI → **VM10** could not exercise real tab switching after File → Open. |
| **Before** | Project File → Open: navigation bound, `sheetTabs = []`, first navigation added tabs ad hoc. |
| **After** | `resetSheetTabsForLocation(navigation.value)` immediately after `navigation.value = rootLocation(nextProject)` (same pattern as new-project / sample load at ~5233, ~5521). |
| **Semantics** | Aligns project open with other project-entry paths: always one tab for the active location; `ensureOpenSheetTab` / hierarchy open unchanged; view-memory keys remain document-id tabs (`sheetTabs.ts`). No HDL or selection-owner change. |
| **Automated proof** | `d5d0-ua1e1c-hierarchy-view-memory-user-path.ts` — **VM10** requires `>=2` tabs, clicks tab, asserts selection restore (preview + dev). Gates 1–31 include this script. |
| **Manual follow-up** | Compact check recommended: **M-c6-FixC** — File → Open foundation project on `/`, confirm ≥1 visible sheet tab before hierarchy; switch tabs with mixed selection (same as M-c6 sheet-tab path). **Not** yet classified as user-signed manual PASS. |

---

## 16. Snapshot lifecycle — evidence map (precise)

Do **not** treat **F1-8** as proof of every Esc / cancel / mid-gesture edge without the rows below.

| Scenario | Automated | Manual |
| --- | --- | --- |
| Idle / after load — no pending snapshot | `d5d0-ua1e1c-snapshot-lifecycle-bench.ts` (`hierarchySnapshotProbe`) | — |
| Consume on successful hierarchy open | Same bench (`navigateOpenInstance` driver path) | F1-8 **PASS** |
| Clear on project switch | Same bench | F1-8 **PASS** |
| Full hierarchy mixed restore (parent selection) | `d5d0-ua1e1c-hierarchy-view-memory-user-path.ts` VM1 | F1-1 **PASS** |
| Parent vs child different selections | Hierarchy user-path VM2 UI + vm-bench | F1-2 **PASS** |
| Sheet tab switch + view memory | Hierarchy user-path VM10 | F1-5 **PASS** |
| Single click without dblclick | — | F1-8 **PASS** (no spurious restore) |
| Selection changed before dblclick | — | F1-8 **PASS** |
| Dblclick different block / Esc / cancel | — | F1-8 **PASS** only (no dedicated automated Esc test) |

Gap: **Esc / cancelled hierarchy gesture** — manual F1-8 only; no permanent bench test yet (acceptable per closure; optional Gate 32+ hardening).

---

## STOP

UA1e.1c **ACCEPTED** (`9d9f1a9`). UA1e.1d = preflight only until freigabe.