# Pkg-OPT-2 — Gesture baseline architecture (design, rev. 2)

**Status:** Architecture **accepted** (Rev. 2). **OPT-2.1** committed `f04f325`; **G3** `9898054`; **OPT-2.2** resize/port sheet-local in review — see `d5d0-opt2-2-resize-port-baseline-migration.md`, `d5d0-opt2-1-sheet-local-baseline-implementation.md`.  
**Parent:** Resize-Dedup accepted (`2f0ded9`); OPT-0/1 closed; evidence from C2d.3, C2e, OPT-1.  
**Rev. 2:** Responds to review — full-project clone **not** endorsed as permanent architecture; compact Node baseline probe added.

**Goal:** Remove or substantially reduce full-project baseline reconstruction during gesture previews **without** weakening baseline semantics — including **multi-sheet** projects where inactive sheets must not pay preview cost.

---

## 1. Current architecture (as implemented)

### 1.1 Two edit sessions

| Context | Implementation | Baseline storage |
| --- | --- | --- |
| Sheet-only (no project) | `EditSession` (`core/session.ts`) | `serialize(document)` string |
| Project open (DiagramStage) | `projectSheetAdapter` duck-types `EditSession` | `TransactionManager` gesture baseline = `serializeProject(project)` string |

Production gestures on bench diagrams use **project mode** (`openInstalled` → `TransactionManager`).

### 1.2 Gesture lifecycle (project mode)

```
DiagramStage gesture (block drag / resize / port / wire …)
  → beginDocumentGesture()
      → edits().begin() → TM.begin('Gesture')
          gesture.baseline ← serializeProject(store.get())   // full JSON string
  → pointer move
      → edits().preview(apply on sheet)
          → TM.preview:
              recordProjectPreviewBaselineRestore()
              store.set(parseProject(gesture.baseline))        // FULL project deserialize
              apply(sheet)  // moveBlock / setBlockFields / placePort → refreshAll on sheet
          → rebindAfterProject()                             // Vue doc ref, selection, nav
  → pointer up
      → commitDocumentGesture() → TM.commit()
          → compare serializeProject vs baseline; maybe push history; parseProject again on commit
```

**Every preview step:** `parseProject(baseline)` rebuilds **entire** `DiagramProject` (all `documents`, `components`), sheet mutation, then **`rebindAfterProject`** (browser).

### 1.3 What `parseProject` does beyond `JSON.parse`

From `core/project.ts` and `core/document.ts`:

| Step | Work |
| --- | --- |
| `JSON.parse` | Whole project string |
| Per document | `parseDocument` → `normalizeSegment` on every segment, `auditAssets` |
| Components | `parseComponent` validation |
| `extra` | Key routing into `extra` bag |

A naïve `structuredClone(JSON.parse(text))` is **not** equivalent to `parseProject` for **untrusted** input. For a baseline produced by our own `serializeProject` / prior `parseProject`, **`structuredClone` of a once-parsed tree matches `serializeProject` output** on C/50/C/75 bench recipes (verified in Node probe below).

### 1.4 Downstream costs (out of OPT-2 scope)

| Cost | Package | C/75 signal (accepted) |
| --- | --- | --- |
| `refreshAll` on active sheet | OPT-3 | C2d.3: 60 `refreshAll` / 60 previews; 67 500 segment ops/gesture |
| `rebindAfterProject` | OPT-4 | Browser ≫ Node (Pkg2 drag ~123 ms/step vs C2d.3 P3 ~6.8 ms/step) |
| Paint / Vue Flow | OPT-7 | C2e wall time |

---

## 2. Problem statement (revised)

**Single-sheet bench projects hide hierarchical scaling.** Today’s C/75 recipe is one root document (~520 kB project JSON). A teaching/HDL project may have **one active sheet (50 blocks)** and **many inactive implementation sheets (hundreds of blocks each)**. Full-project restore copies or reparses **all** documents every preview step even when the gesture only mutates `activeSheetId`.

Resize dedup (−51 % pointer wall) did not change per-preview baseline cost.

**Canonical OPT-2 success (structural):**

- Preview baseline work scales with **gesture dependency closure**, not total project block count, for sheet-local geometry gestures.
- **One** preview-restore implementation in `TransactionManager` (no permanent dual path).

**Canonical OPT-2 success (quantitative):** Measurable reduction on **Node P3** baseline-isolated time **and** on **browser P4** where baseline + rebind dominate — acceptance thresholds in §12.

---

## 3. Architectural alternatives (updated)

### A — Serialized baseline + `parseProject` (status quo)

| | |
| --- | --- |
| Preview | `store.set(parseProject(baseline string))` |
| Complexity | O(project JSON + all documents + validation) per preview |
| Multi-sheet | Touches every document |
| Verdict | Correctness reference; **not** target |

### B — In-memory full-project clone (`structuredClone` or hand clone)

| | |
| --- | --- |
| Preview | Parse once at `begin`; each step `store.set(clone(entire project))` |
| Removes | Repeated `JSON.parse` on project string |
| Retains | Full graph allocation; all documents; unstable JS object identity |
| Multi-sheet | Still O(all documents) |

**Node measurement (30 Nov 2026, win32, same recipes as C2d.3):**

| Recipe | `parseProject` median | `structuredClone` (once parsed) | Clone speedup |
| --- | ---: | ---: | ---: |
| C/50 | 2.03 ms | 1.90 ms | ~1.07× |
| C/75 | 4.98 ms | 4.23 ms | ~1.18× |

**Full preview step (60× loop, `parseProject` + `moveBlock` + `refreshAll`, C/75):** median **6.60 ms/step** (parse) vs **6.84 ms/step** (`structuredClone`) — clone **not faster** end-to-end on Node when geometry included.

**Share of Node P3 step attributable to baseline restore alone (parse vs moveBlock+refresh, C2d.3 reference):**

| Recipe | C2d.3 P3 ms/step | Isolated `parseProject` | ~Share |
| --- | ---: | ---: | ---: |
| C/50 | 2.57 | 2.03 ms | **~79 %** |
| C/75 | 6.81 | 4.98 ms | **~73 %** |

On **Node**, replacing parse with clone saves at most ~15–20 % of the **baseline slice** (~11 % of total P3 step if clone were 1.18× on baseline only). **Amdahl with browser** differs: Pkg2 C/75 drag ≈ **123 ms/step** (instrumentation off) vs P3 **6.8 ms/step** — most browser time is **not** in TM baseline restore, so **OPT-2a full-project clone alone is an insufficient permanent architecture** and may not justify a throwaway implementation phase.

| Verdict B | |
| --- | --- |
| Permanent target? | **No** |
| Standalone package? | **Not recommended** unless paired immediately with sheet-local restore |
| Possible use | Parse **once** at `begin` into an immutable **baseline handle** (shared foundation for sheet-local restore — not repeated full parse per step) |

### C — Sheet-local baseline restoration (recommended canonical)

| | |
| --- | --- |
| Baseline handle | Immutable snapshot at `begin`: parsed project **or** equivalent; retain **per-document** immutable subtrees for untouched sheets |
| Preview | Build new live `DiagramProject`: **deep-restore active sheet only** from baseline; **reuse baseline object references** for sheets not in the gesture closure (safe while gesture applies only to active sheet and does not mutate shared project-level structures) |
| Cancel | `store.set(copyFromBaselineHandle())` — same restore primitive as preview |
| Commit | Unchanged string compare; `parseProject(after)` once for history isolation (existing semantics) |

**Gesture dependency closure (sheet-local geometry — block drag, resize, port drag on active sheet):**

| Touched | Untouched (typical) |
| --- | --- |
| Active `DiagramDocument` (blocks, ports, segments, nets, junctions on that sheet) | Other `documents[]` entries |
| — | `components[]` definitions (no edit during drag/resize/port) |
| — | Shared `symbols` on other sheets (unless gesture edits symbol — not these ops) |

**Cross-cutting concerns:**

| Topic | Sheet-local drag/resize/port |
| --- | --- |
| `activeSheetId` in UI | `DiagramStage` already applies on `documentById(proj, sheetId)` |
| Hierarchical implementations | Inactive component implementation **diagrams** are separate documents — **no restore/allocation** if not in closure |
| Cross-doc wires | Not typical for stub bench; production may need closure expansion — **document in gesture audit** before enable |
| History / undo | Still project-wide string snapshots; no second history |
| Logical IDs | Stable across previews (restored from baseline); JS object refs change on active sheet only |

**Scaling example (design target):** 1× active sheet 50 blocks + 19× inactive sheets ~50 blocks each → baseline work ∝ **~5 %** of full-project restore vs **100 %** today.

### D — Incremental affected-object restore (C refined)

Within the active sheet, future OPT-3 may avoid full-sheet `refreshAll`. OPT-2 can still restore **whole active document** from baseline per preview (correct, simpler) until incremental refresh exists — same canonical handle as C.

### E — Transient overlay (non-persistent preview state)

Unchanged from rev. 1: interesting long-term; large Vue/rebind overlap with OPT-4; **not** first implementation.

---

## 4. Recommended architecture (rev. 2)

### 4.1 Position on OPT-2a full-project clone

| Question | Answer |
| --- | --- |
| Temporary optimization step only? | **Only if rejected** — measured benefit too small on full step; hierarchical need dominates |
| Necessary foundation? | **Yes, partially:** “parse once at `begin`” → **baseline handle** — but **not** “full clone every preview” |
| Permanent preview architecture? | **No** — sheet-local restore is the canonical target |

**Avoid three sequential rewrites:** Do **not** ship OPT-2.1 full-project clone → OPT-2.6 sheet-local → incremental. **Implement sheet-local restore directly** on top of a baseline handle (one parse at `begin`, no per-preview `parseProject` string).

### 4.2 Canonical preview primitive (proposed)

```text
begin():
  handle ← captureBaselineHandle(store.get())   // parse once OR adopt validated in-memory graph; store immutable doc subtrees

preview(apply):
  store.set(restoreProjectForPreview(handle, activeSheetId, gestureKind))
  apply(documentById(store.get(), activeSheetId))

cancel():
  store.set(restoreProjectForPreview(handle, activeSheetId, gestureKind))

commit():
  existing string diff + parseProject on success paths (unchanged)
```

`restoreProjectForPreview`:

1. Shallow-copy project shell (`id`, `name`, `rootDocumentId`, `components`, `extra`).
2. For each `document` in baseline handle: if `document.id === activeSheetId` → `structuredClone` or dedicated `cloneDocument`; else → **reference immutable baseline document** (no allocation).
3. Validate gesture kind against allowed closure (sheet-local ops only in v1).

**Block drag first** — same API for resize and port drag (all sheet-local today).

### 4.3 Rollback flag (development only)

| Policy | Detail |
| --- | --- |
| Allowed | Short-lived flag, e.g. `gestureBaselineSheetLocal`, default **off** until tests + metrics pass |
| Not allowed | Two permanently maintained restore implementations |
| Removal | Flag **deleted** in the same acceptance PR that merges sheet-local restore — fallback = revert commit, not perpetual `parseProject` branch |

### 4.4 State ownership (unchanged policy)

| State | Owner |
| --- | --- |
| Persistent project | `TransactionManager` store |
| Gesture baseline | **Baseline handle** (immutable); optional retained string for debug only |
| History | String snapshots only |
| Live sheet in UI | `doc` ref after `rebindAfterProject` (OPT-4 later) |

---

## 5. Lifecycle diagram

```mermaid
sequenceDiagram
  participant UI as DiagramStage
  participant TM as TransactionManager
  participant H as BaselineHandle
  participant Store as ProjectStore

  UI->>TM: begin()
  TM->>H: parse once + freeze doc subtrees
  loop each preview
    UI->>TM: preview(apply on activeSheetId)
    TM->>Store: restore active doc clone + alias inactive docs
    TM->>Store: apply(sheet)
    UI->>UI: rebindAfterProject()
  end
  UI->>TM: commit() or cancel()
  TM->>Store: finalize (parseProject on commit path as today)
```

---

## 6. Required invariants → verification

| # | Invariant | Existing coverage | Gap before implementation |
| --- | --- | --- | --- |
| 1–2 | One model, one history | TM tests, `bench:correctness` | — |
| 3 | Preview independent of prior step | C2d.3 P3, `verifyP3GestureSemantics` | Node test: two previews same coords, no drift |
| 4 | No geometry drift | P3 verdicts | — |
| 5 | Exact cancel / Escape | `p3.cancel.restores` (Node) | **Playwright Escape** block drag (browser) |
| 6–8 | History, undo, redo | C2d.3 P3, selfcheck TM section | — |
| 9–10 | Stable **logical** IDs | Topology intruder, P3 stub tests | Multi-preview object identity **not** required globally |
| 11–13 | Wires, stubs, guided ports | selfcheck, manual R3/R4 | Resize/port pointer Escape |
| 14 | **Unrelated sheet preservation** | Weak (single-doc bench) | **New:** multi-doc harness — mutate sheet A, assert sheet B `serialize(document)` unchanged |
| 15 | Gesture cleanup | OPT-1 resize | Repeat gesture / capture release |

**Identity note:** Stable **block/port/net/segment ids** are required. Stable **JavaScript object references** are required only where the architecture explicitly aliases inactive baseline documents (read-only); the active sheet **must** get a fresh clone each preview.

---

## 7. Implementation stages (revised)

| Stage | Scope | Deliverable |
| --- | --- | --- |
| **2.0** | This document approved | — |
| **2.1** | `captureBaselineHandle` + `restoreProjectForPreview(handle, sheetId, kind)` | `gestureBaseline.ts` (or `project.ts`), unit tests |
| **2.2** | Wire `TransactionManager.begin/preview/cancel`; remove per-preview `parseProject(baseline string)` | `transaction.ts` |
| **2.3** | Counters: `projectPreviewSheetLocalRestores`, drop redundant json restore counter on new path | `editingInstrumentation.ts` |
| **2.4** | **Block drag** — Node P3 + compact browser slice | — |
| **2.5** | Resize + port (same restore primitive) | — |
| **2.6** | Gesture kinds that touch >1 sheet or `components` — explicit closure audit (defer if absent) | — |

**Skipped as primary milestone:** full-project-only clone without sheet-local behavior.

**OPT-3 dependency:** Sheet-local restore still runs `refreshAll` on the active sheet; OPT-3 reduces geometry cost **after** restore. No implicit OPT-3 in OPT-2.

**OPT-4 dependency:** `rebindAfterProject` still runs every preview; localized rebind is independent.

---

## 8. Expected changed modules

| Module | Change |
| --- | --- |
| `core/transaction.ts` | Baseline handle; sheet-local restore |
| `core/gestureBaseline.ts` (new) | Handle capture + restore |
| `core/editingInstrumentation.ts` | Counter updates |
| `view/DiagramStage.vue` | Pass `activeSheetId` / gesture kind into TM if needed; **no** gesture fork |
| Tests | Multi-sheet preservation; Escape; P3 parity |

---

## 9. Compact performance verification plan

| Measurement | Context | Recipes |
| --- | --- | --- |
| Isolated baseline restore | Node only | C/50, C/75 — `parseProject` vs active-sheet-only restore |
| C2d.3 `blockDragPreview` ms/step | Node P3 | C/25, C/50, C/75 before/after |
| Synthetic multi-doc probe | Node (optional) | 1× active C/50 + N× frozen C/50 inactive — baseline ms vs full project |
| Browser P4 / C2e short slice | After P4 path | C/75 block drag — **not** full C2e matrix |
| Counters | Diagnostic | Inactive doc clone count = 0 per preview |

**Do not** claim browser speedup from Node baseline probe alone. **Do not** rerun full C2e matrix.

### Reference numbers (incompatible contexts)

| Metric | C/75 |
| --- | ---: |
| C2d.3 P3 ms/step (Node, 29 Nov) | 6.81 |
| Pkg2 browser drag ms/step (historical) | ~123 |
| Isolated `parseProject` (Node probe) | 4.98 ms |
| Full-project `structuredClone` (Node probe) | 4.23 ms |

Replacing parse with full-project clone ≈ **1.18× on baseline slice only**; browser end-to-end benefit of B alone likely **well below** user-facing targets.

---

## 10. Risks and rollback

| Risk | Mitigation |
| --- | --- |
| Accidental alias on inactive sheet | Multi-doc test; `serialize(document)` fingerprint per sheet |
| Gesture mutates project-level data | Closure table by gesture kind; refuse unknown kinds |
| `structuredClone` on large active sheet | Acceptable v1; OPT-3 later |
| Cross-sheet coupling edge case | Audit before enabling hier. editing gestures |

**Rollback:** Revert single merge; no permanent dual implementation.

---

## 11. Open decisions (require approval before OPT-2.1 code)

1. **Inactive document aliasing:** Immutable baseline + live store aliasing for untouched sheets — confirm acceptable for all v1 gestures (drag/resize/port).
2. **Active sheet clone:** `structuredClone` vs typed `cloneDocument` (normalizeSegment parity).
3. **Begin path:** Keep serialize string at `begin` for compare + handle from `parseProject` once — **recommended**.
4. **Multi-doc test fixture:** Minimal synthetic project in selfcheck vs generated bench extension.
5. **Acceptance threshold (proposal):** Node P3 C/75 ms/step **≥25 %** reduction **or** synthetic 20:1 inactive:active doc count shows **≥80 %** baseline-only reduction; browser C/75 drag **≥15 %** median on compact slice **or** documented blocker with OPT-4 dependency.

---

## 12. Relation to OPT-3+

| Package | Relationship |
| --- | --- |
| OPT-3 incremental refresh | Active sheet only; benefits more once restore is sheet-local |
| OPT-4 rebind | Dominates browser today; OPT-2 does not reduce rebind |
| OPT-5 coalescing | Escape tests still required |

---

## 13. Stop condition

**Rev. 2 approved.** OPT-2.1 (block drag, sheet-local) delivered for review. Resize/port migration pending OPT-2.2.

---

## Appendix — Node baseline probe (30 Nov 2026)

**Method:** `prepareRecipe` C/50/C/75; `performance.now()`; 80 iterations median; same machine as dev.  
**Not committed** (ad-hoc probe; reproduce via `prepareRecipe` + timed `parseProject` / `structuredClone`).

**Semantic check:** `serializeProject(structuredClone(parseProject(snap))) === serializeProject(parseProject(snap))` — **true** for C/50/C/75.

**JSON.parse (project root) only:** C/75 ~1.90 ms vs full `parseProject` ~4.98 ms — document parsing + validation ≈ **62 %** of parse cost; remaining work is not removed by clone alone.