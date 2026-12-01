# D5d.0-OPT-4.0 — Local preview and reactivity architecture (review)

**Status:** **OPT-4.1b** frozen @ `0f35646`; **OPT-4.1c.1** + **4.1c.1-T** attribution (diagnostic, uncommitted). Reports: [`d5d0-opt4-1c1-performance-attribution.md`](d5d0-opt4-1c1-performance-attribution.md), [`d5d0-opt4-1c1-t-browser-trace-attribution.md`](d5d0-opt4-1c1-t-browser-trace-attribution.md). Next: **4.1c.2** comparison, then **4.1c.3-A/B/C** by measured priority.  
**Checkpoint:** `main` @ `91b328c` (OPT-3.2 closeout).  
**Prior packages:** OPT-3.2 `5fabd40`, OPT-3.2-L `d3a48c0`, diagnostics `1260cc5`, closeout docs `91b328c`.  
**Cross-refs:** [OPT-3.2 closeout](d5d0-opt3-2-closeout-report.md), [OPT-3.2-D](d5d0-opt3-2d-browser-bottleneck-attribution.md), [OPT-3.2-T](d5d0-opt3-2t-pointer-vs-p4-path-triage.md), [gesture baseline](d5d0-opt2-gesture-baseline-architecture.md), [canonical policy](diagram-lab-canonical-architecture-policy.md).

---

## Executive summary

OPT-3.x eliminated **redundant geometry** (notably full-sheet `refreshAll` and label live-end refresh). **Interactive performance (R10) remains inadequate** because each block-drag preview still:

1. **Deep-clones the entire active sheet** from the frozen baseline (`structuredClone`).
2. Replaces the **live `DiagramProject`** graph and **`doc` ref** via `rebindAfterProject`.
3. Rebuilds **full-sheet working lookups** and runs **full-sheet Vue computeds** (`flowNodes`, `wires`, `labels`) that materialise **1125+ presentation objects** per preview.

**Geometry closure** (15 segments) is already local. **Restoration closure** and **invalidation closure** are still **sheet-scale**. That mismatch explains why sync programmatic P4 can report ~11 ms/step on C/75 while **paced P4** reports **~1390 ms/step** with the same structural geometry counts.

**Recommendation (preliminary):** Pursue **Alternative A — closure-relative baseline restoration** in coordination with **scoped reactive publication**, not Vue-only tuning. Reject **Alternative C** as primary (dual geometry authority). Keep **Alternative B** concepts (changed-object sets) as an **implementation aid** inside A, not a second history.

---

## 1. Frozen reference baseline (do not re-run campaign)

**Artifact:** [`diagram-lab/benchmark-results/d5d0opt32l-label-fix-checkpoint-2026-11-30.json`](../diagram-lab/benchmark-results/d5d0opt32l-label-fix-checkpoint-2026-11-30.json)  
**Protocol:** warmup 1, n=3, **60** preview steps, **`nextTick` + `requestAnimationFrame`** per step, primary instrumentation **OFF**.  
**Git at capture:** `2f23f73` dirty tree (pre-checkpoint code; structural counters remain valid at `91b328c` for the same paths).

| Recipe | Median ms/step | Min | Max |
| --- | ---: | ---: | ---: |
| C/50 | **357.2** | 339.0 | 369.0 |
| C/75 | **1390.1** | 1264.2 | 1519.1 |

**Complementary (same OPT-3.2 era, different protocol — do not subtract):**

| Protocol | C/75 indicative | Source |
| --- | ---: | --- |
| Sync P4 (no rAF pacing) | **~10.8** ms/step | [OPT-3.2-D artifact](d5d0opt32d-browser-bottleneck-2026-11-30.json) incremental build |
| Pointer product path (headless) | **~1181–1420** ms/step | OPT-3.2-D pointer diagnostic; OPT-3.2-T |
| Paced P4 structural (post L-Fix) | 15 `geom:closure` / step; **0** `geom:liveEnds` | L-Fix checkpoint structural pass |

---

## 2. Four locality principles (coordinated)

| Principle | Current C/75 single-block drag (confirmed) | Direction |
| --- | --- | --- |
| **Locality of mutation** | `applyBlockPlacements` mutates **1 block**, incident ports’ derived geometry, **~15 segments** in closure | **Met** for placement geometry |
| **Locality of restoration** | **`structuredClone` entire active sheet** each preview (~1125 segments) | **Not met** — dominant structural gap |
| **Identity stability** | **0/75** block refs, **0/1125** port/segment refs stable across previews | **Not met** — forces full invalidation |
| **Locality of invalidation** | `flowNodes`, `wires`, `labels` iterate **full sheet**; paced path: **~75 BlockNode updates × 60** + **1125 label placements × 60** | **Not met** |

Stable model references alone are insufficient if `flowNodes` still allocates **75 new node DTOs** and Vue Flow receives a **new nodes array** every preview.

---

## 3. Four closures (distinct sets)

| Closure | Meaning (C/75, 1 block moved) | Approximate cardinality |
| --- | --- | ---: |
| **Geometry refresh closure** | Segments needing `refreshSegment` after placement | **15** |
| **Mutation closure** | Objects whose **canonical fields** change on this gesture step | **1** block + **~15** ports (anchor moves) + **~15** segments (+ scanned stubs; **no** net/topology change) |
| **Restoration closure** (to baseline before next preview) | Everything that must return to gesture baseline | **Today: full active sheet**; **Target: mutation-closure hull** (see §8) |
| **Invalidation closure** | Presentation derived state that must refresh | **Today: full sheet** (all blocks, wires, labels); **Target: moved block + ports on block + geometry-closure segments + dependent labels** |

**Example (user):** A segment in the geometry closure may require recomputation while the **label record** is unchanged; **`labels` computed** must still refresh **world `at`** for labels on that segment → invalidation ⊃ geometry for labels, but label **object identity** may remain stable.

**Confirmed:** `topologyFingerprint` does **not** change on pure translation; `stableTopologyEqual` → topology index **reused** 60/60 (OPT-3.2-D). Working lookup still **rebuilt** 60/60 because `buildGeometryWorkingLookup(doc)` runs after every preview on a **new** document graph.

---

## 4. Reference operation: C/75 single-block drag — call chains

### 4.1 Product path (pointer)

| Step | Location | Behaviour |
| --- | --- | --- |
| 1 | `DiagramStage.vue` — `onDragStart` | `beginSheetLocalDocumentGesture()` → `TransactionManager.begin({ previewRestore: 'sheet-local' })` |
| 2 | `gestureBaseline.ts` — `captureGestureBaseline` | Once: freeze all baseline documents; `recordProjectGestureBaselineCapture` |
| 3 | `gestureGeometryContext.ts` — `beginGestureGeometryContext` | Once: `buildGeometryTopologyIndex(active sheet)` |
| 4 | `DiagramStage.vue` — `onDrag` | Vue Flow `NodeDragEvent` → `edits().preview` |
| 5 | `DiagramStage.vue` — `projectSheetAdapter.preview` | `recordGesturePreviewCall`; `TransactionManager.preview` |
| 6 | `transaction.ts` — `restoreLiveProjectFromGestureBaseline` | `restoreProjectForSheetLocalPreview` → **`structuredClone` active sheet**; `store.set(new project)` |
| 7 | `transaction.ts` — `preview` apply | `moveBlocksGroup` → `applyBlockPlacements` |
| 8 | `geometry.ts` — `applyBlockPlacements` | Port capture on **moved blocks only**; incremental **`refreshSegmentsById` (closure 15)** |
| 9 | `DiagramStage.vue` — `rebindAfterProject` | `recordRebindAfterProject`; `doc.value =` live sheet from **new** project; filter selection |
| 10 | Vue reactivity | `flowNodes`, `wires`, `labels`, `pinKey`, … **re-evaluate** |
| 11 | `BlockNode.vue` | `onUpdated` → `recordBlockNodeUpdate` (~all nodes per drag step on pointer path) |
| 12 | SVG layer | Wire/label components consume new computed arrays |

**Assumption (not measured per sub-stage on paced path):** Wall time is dominated by steps **6, 9–12** interleaved with **rAF** scheduling, not step 8 alone.

### 4.2 Paced P4 bench path

Same chain as §4.1 via `browserAdapter` / `opt32lAutobench` — **plus** per step:

```text
await nextTick()
await requestAnimationFrame(...)
```

(`opt32lAutobench.ts` — models interleaved Vue flush and frame boundary.)

### 4.3 Sync P4 bench path

`browserAdapter.runPreviewLoop`: **no** `nextTick`/rAF inside the preview loop → measures **synchronous** TM + geometry + **synchronous** rebind/computed work, not full paint cadence. Render-pipeline counters often **0** in this mode (instrumentation timing / no paced scheduling).

### 4.4 Node-only geometry path

`nodeMeasure` / selfcheck: `TransactionManager` + `moveBlock` **without** Vue → explains **~464 ms / 60** gesture class timings in OPT-3.2-D `nodeReference` — still includes **sheet clone + working lookup**, not UI.

---

## 5. Baseline restoration and mutation ownership

### 5.1 Gesture begin (once)

| Captured | Mechanism | Immutable during gesture? |
| --- | --- | --- |
| Full project fingerprint string | `serializeProject` | Baseline string immutable |
| `GestureBaselineHandle` | Parsed + per-doc `Object.freeze(structuredClone(doc))` | **Yes** (test guard optional) |
| GDI topology index | `buildGeometryTopologyIndex` | **Rebuilt** if topology fingerprint changes (not on pure drag) |

**Inactive hierarchical sheets:** Aliased from frozen baseline (**stable refs** across previews) — **confirmed** in `gestureBaselineSelfcheck`.

### 5.2 Each preview

| Operation | Code | Identity effect |
| --- | --- | --- |
| Sheet restore | `restoreProjectForSheetLocalPreview` | **New** `DiagramDocument` for active sheet; **new** `documents[]` array; **new** `DiagramProject` shell |
| Mutation | `applyBlockPlacements` on live sheet | Mutates objects inside **new** clone (not in-place on previous preview’s graph) |
| Publication | `project.value = next` (TM store) | Project root ref always replaced |
| View bind | `rebindAfterProject` | `doc.value` replaced even when navigation unchanged |

**Confirmed (OPT-3.2-D, 5 preview samples):** `blocksRefEqual === 0`, `portsRefEqual === 0`, `segmentsRefEqual === 0`, `movedBlockRefEqual === false` every transition.

**Active document identity:** Changes **every preview** — **confirmed**.

### 5.3 Port capture and geometry (OPT-3.1 + OPT-3.2)

| Metric | C/75 × 60 previews | Classification |
| --- | ---: | --- |
| `portsInspected` / `portsCaptured` | **900** total (**15**/preview on moved block) | **Confirmed** local |
| `refreshSegmentCalls` | **900** (**15×60**) | **Confirmed** geometry closure |
| `refreshAllCalls` | **0** | **Confirmed** |
| `segmentsScanned` (stub/rigid loops) | **1785** (~29.8/preview) | **Confirmed**; separate from refresh closure |
| Working lookup builds | **60** full (75+1125+1125 entries each) | **Confirmed** global |

### 5.4 EditSession / TransactionManager semantics (preserved invariants)

- **Baseline-relative** absolute positions: each preview restores baseline, then applies `origin + delta` — **confirmed** (`onDrag` + `moveBlocksGroup`).
- **Escape / cancel:** `restoreLiveProjectFromGestureBaseline` — **confirmed**.
- **Commit:** at most one history entry; unchanged gesture → no entry — **confirmed** (`transaction.ts`).
- **Trajectory independence:** restore-from-baseline prevents drift — **confirmed** design.

---

## 6. Identity analysis (model vs presentation)

### 6.1 Model graph (per preview, C/75)

| Entity | Ref stable across previews? | Required for correctness? |
| --- | --- | --- |
| `DiagramProject` shell | **No** | **No** — only sheet content must match baseline semantics |
| Active `DiagramDocument` | **No** | **No** |
| Inactive documents in project | **Yes** (baseline alias) | **Yes** (hierarchy isolation) |
| Blocks (74 untouched) | **No** (today) | **No** — coordinates identical |
| Ports / segments (unaffected) | **No** | **No** |
| Labels / nets | **No** | **No** for unchanged records |
| Shared `components` | Copied array each restore (`[...handle.components]`) | **Assumption:** shallow copy sufficient; verify on implement |

### 6.2 Vue / presentation

| Object | Per preview behaviour | Evidence |
| --- | --- | --- |
| `doc` ref | Reassigned | `rebindAfterProject` |
| `flowNodes` computed | **New array**; **75** node descriptors | Source: `computed(() => … flatMap …)` |
| `wires` computed | **1125** wire DTOs | Full `doc.segments.map` |
| `labels` computed | **1125** `labelPlacement` calls | `opt32l` structural: **67500** calls / 60 paced steps |
| Vue Flow nodes | Array replacement → node reconciliation | `@vue-flow/core` `:nodes="flowNodes"` |
| `BlockNode` updates | Pointer: **3075** / 40 steps (~77/step) | OPT-3.2-D pointer diagnostic |
| Paced structural | **3000** BlockNode / 60; **60** flowNodes eval | L-Fix checkpoint C/50 structural (similar class) |

**Vue proxy:** Model objects in reactive `doc` are proxied; identity discussion above refers to **raw** graph before/alongside proxying.

---

## 7. Reactive and presentation pipeline

### 7.1 Dependency graph (simplified)

```mermaid
flowchart TD
  PE[Pointer / P4 preview] --> TM[TransactionManager.preview]
  TM --> CLONE[structuredClone active sheet]
  CLONE --> PROJ[project ref]
  PROJ --> REBIND[rebindAfterProject]
  REBIND --> DOC[doc ref]
  DOC --> FN[flowNodes computed]
  DOC --> W[wires computed]
  DOC --> L[labels computed]
  DOC --> PK[pinKey / anchors / bindings]
  FN --> VF[Vue Flow nodes]
  W --> SVG[Wire SVG]
  L --> SVG
  FN --> BN[BlockNode onUpdated]
```

### 7.2 Global recomputation triggers

| Computed | Depends on | Local alternative (feasibility) |
| --- | --- | --- |
| `flowNodes` | Entire `doc` tree, selection, tool, math maps | **Investigate** per-block revision tokens / patch node `position`+`data` for moved id only — **medium** |
| `wires` | All segments + `netArrowAnalyses` | **Investigate** closure segment id list — **medium** |
| `labels` | All labels × `labelPlacement` | **Investigate** labels on closure segments + moved block ports — **medium–high** (arrow/net coupling) |
| `netArrowAnalyses` | All ports directions | Touches **full sheet** today — **harder** for local invalidation |
| `pinKey` | All ports | Full re-string every preview — **low-hanging cost** if doc identity stable |

**Confirmed:** Paced path runs **full** computeds **per preview step** (`computedFlowNodesEval` 60 on 60 steps).

**Not confirmed:** Paint/layout cost fraction; long-task observer **0** in reported diagnostics (does not prove cheap paint).

**Not confirmed:** Vue Flow is sole bottleneck — **sheet clone + label/wire materialisation** are commensurate hypotheses.

### 7.3 Vue Flow integration constraints

- Nodes passed as **computed array**; position updates on drag originate from Vue Flow internal state **and** from `flowNodes` refresh on each preview.
- **Individual node partial update** is plausible (`useVueFlow` / `updateNode`) but **not wired** today.
- **BlockNode** rebuilds port lists per props change — stable `data.ports` refs would reduce work if `flowNodes` stops deep-cloning port payloads every time.

---

## 8. Architecture alternatives

### 8.1 Alternative A — Closure-relative baseline restoration (preferred)

**Idea:** At gesture begin, keep today’s frozen baseline handle. On each preview, **restore only the restoration closure** from frozen snapshots **into the live sheet object graph** (field copy), then run **`applyBlockPlacements`** with absolute placement.

**Restoration closure (proposal for geometry-only block drag):**

- **Hull** of: moved block(s), ports on moved blocks, geometry refresh closure segments, any segment/port touched by rigid/stub translation scans, label fields if any preview touched them (none for pure drag).
- **Unaffected** blocks/ports/segments/labels: **retain JS identity**; no `structuredClone` sheet.

**Publication:** Prefer **mutating active sheet in place** + `project` store **without** replacing `documents` array when only active sheet content changes.

**Pros:** Aligns with OPT-2 sheet-local baseline; preserves canonical edit ops; hierarchy inactive docs unchanged.  
**Cons:** Must guarantee **no observable partial state** during restore+apply (§10). Requires careful ordering vs Vue watchers.

**Verdict:** **Recommend** for OPT-4.1+.

### 8.2 Alternative B — Transactional mutation journal

**Idea:** Canonical ops append reversible ops to a gesture-local journal; preview rollback uses journal instead of full sheet clone.

**Pros:** Precise changed-object set; foundation for composite commands.  
**Cons:** Second mechanism adjacent to baseline snapshots; risk of **parallel history** if persisted beyond gesture — **policy violation** if not tightly bounded.

**Verdict:** Use **only** as an **internal changed-object index** feeding A or scoped invalidation — **not** as independent history.

### 8.3 Alternative C — Transient preview overlay

**Idea:** Canonical model fixed during gesture; transient overlay holds positions/geometry for affected entities; commit merges.

**Pros:** Theoretically minimal canonical churn.  
**Cons:** **Competing geometry authority** for wires/labels/arrows; duplicates placement/refresh paths; breaks “one canonical representation” (policy P1).

**Verdict:** **Reject as primary** unless a narrowly scoped **presentation-only** overlay is proven (no second segment geometry truth). High review burden.

### 8.4 Alternative D — In-place sheet + deferred rebind (minimal)

**Idea:** Keep single live `DiagramDocument` ref for the gesture; restore by **copying baseline fields** into it; skip `rebindAfterProject` when navigation/project shell unchanged; bump **presentation epoch** counters scoped to invalidation closure.

**Relationship:** Practical stepping stone toward A; may ship before full closure restore if clone removed first.

**Verdict:** **Valid first implementation package** if atomicity tests pass.

---

## 9. Atomicity and publication

Requirements for any OPT-4 design:

| Concern | Requirement |
| --- | --- |
| Intermediate inconsistency | Watchers must not run between partial restore and completed `applyBlockPlacements` |
| Vue scheduling | Batch restore+apply in same synchronous transaction; optional single `nextTick` publish |
| Geometry validity | No wire/label read between restore-only and geometry-complete |
| Failure | Failed preview → full baseline restore (today’s behaviour) |
| Second document model | **Forbidden** as permanent architecture (work order §10) |

**Investigate:** `pauseTracking` / `triggerRef` / staging on `doc` shallow ref — implementation detail for packages, not decided here.

---

## 10. Gesture semantics and correctness (must preserve)

All OPT-2/3 invariants remain binding, including:

- G3 rigid multi-block; M8 same-owner; stub translation; junction fan-out; label ε parity; hierarchy isolation; Escape; single history entry; undo/redo.

**Shift+duplicate (`duplicateBlocks`):** **Topology-changing** — restoration closure = **full active sheet** (or duplicate-specific superset). **Explicitly out of OPT-4.1** reference path; may keep legacy restore path initially.

**Resize / port drag:** Still use `refreshAll` today — **OPT-3.3/3.4** deferred until after OPT-4 publication pattern exists.

---

## 11. Bounded diagnostic evidence (no new campaign)

Reused artifacts only:

| Observation | Source |
| --- | --- |
| Full identity reset | OPT-3.2-D `objectIdentity` |
| 1 rebind / preview | `rebindAfterProjectCalls` ≈ preview count |
| 60 working lookup rebuilds | OPT-3.2-D / L-Fix structural |
| Paced **1390 ms/step** C/75 | L-Fix checkpoint primary |
| Sync **~10.8 ms/step** C/75 | OPT-3.2-D incremental primary |
| Pointer reactive counters | OPT-3.2-D pointer (`computedWiresEval` 40, `blockNodeUpdateCalls` 3075) |
| Label placement volume | L-Fix structural `labelPlacementCalls` 67500 / 60 steps |

**Gap:** No single artefact isolates **clone ms** vs **computed ms** vs **rAF wait** on paced path without new instrumentation (authorised only inside future packages).

---

## 12. Proposed structural acceptance criteria (C/75 single-block drag)

Targets are **feasibility goals** for implementation packages — not guaranteed outcomes.

| Criterion | Today (instrumented) | Target |
| --- | ---: | ---: |
| Active sheet deep-clone per preview | **1** | **0** |
| Stable block refs (unaffected) | **0/74** | **74/74** |
| Stable segment refs (outside closure) | **0** | **≥ 1110/1125** |
| Topology index rebuilds / gesture | **1** | **1** (reuse on drag) |
| Working lookup full rebuild / preview | **1** | **0** (incremental patch) or justified |
| `rebindAfterProject` / preview | **~1** | **0** when shell unchanged |
| `refreshSegment` / preview | **15** | **15** (preserve) |
| `geom:liveEnds` / preview | **0** | **0** |
| `labelPlacement` calls / paced preview | **1125** | **≈ labels on closure** (order tens, not thousands) |
| `blockNodeUpdateCalls` / paced step | **~50** class | **O(1–closure)** |

**Development goals (R10):** C/25–100 fluid; unchanged by this review.

---

## 13. Benchmark strategy (implementation packages)

| Layer | Protocol | Purpose |
| --- | --- | --- |
| Core | Node/sync TM + `moveBlock` | Restoration + geometry regressions |
| Structural | Instrumented 60-step P4 | Counters in §12 |
| Interleaved | Paced P4 (L-Fix protocol) | Compare to **357 / 1390 ms** frozen baseline |
| Product | Bounded pointer (40 step) | `blockNodeUpdateCalls`, rebind |
| Subjective | Manual R10 | C/50, C/75, C/100 checkpoint |

**Do not** subtract sync from paced or pointer totals to infer components.

---

## 14. Proposed implementation roadmap (await approval)

| Package | Scope | Depends | Risk | Rollback |
| --- | --- | --- | --- | --- |
| **OPT-4.1** | In-place **restoration closure** restore; eliminate per-preview `structuredClone` sheet; retain frozen baseline handle | — | Missed field → stale preview | Revert to `restoreProjectForSheetLocalPreview` |
| **OPT-4.2** | **Publication contract:** stable `doc` ref; conditional `rebindAfterProject`; TM `store.set` avoids new project shell when unnecessary | 4.1 | Stale navigation/selection | Flag to always rebind |
| **OPT-4.3** | **Incremental working lookup** patch maps for mutation+geometry closure | 4.1 | Stale lookup refs | Full rebuild fallback |
| **OPT-4.4** | **Scoped invalidation:** `flowNodes` / `wires` / `labels` keyed by closure; reduce `labelPlacement` fan-out | 4.2 | Arrow/net analysis coupling | Full computeds fallback |
| **OPT-4.5** | Vue Flow targeted node updates (position + dirty blocks) | 4.4 | Integration fragility | Array replacement path |

**Cohesion:** **4.1 + 4.2** should land together or in one review cycle — in-place restore without publication fixes yields little user-visible gain.

**Not in first package:** resize/port drag, Shift+duplicate topology, overlay model (C).

Each package: `opt4xSelfcheck` + extend `gestureBaselineSelfcheck` identity cases + paced checkpoint vs frozen baseline.

---

## 15. Future extensibility (design checks only)

| Future gesture | Architectural demand |
| --- | --- |
| Resize / port drag | Local **geometry refresh closure** (today `refreshAll`) + same restoration/invalidation pattern |
| Waypoint edit | Segment-local invalidation |
| Multi-property edit | Multi-id mutation closure |
| Topology edit / duplicate | Larger restoration closure; may require full-sheet restore path |
| GCD / AI batch edits | `transact` path unchanged; preview architecture should not block batch `apply` |
| Animation | Transient **presentation** only — must not fork canonical geometry |

No speculative APIs in this review.

---

## 16. Risks, limitations, unresolved questions

| Item | Status |
| --- | --- |
| Exact restoration closure for rigid wire scanning | **Unresolved** — enumerate from `applyBlockPlacements` code paths |
| `netArrowAnalyses` localisation | **Unresolved** |
| Vue Flow partial update contract | **Unresolved** — spike in 4.5 |
| Atomic publish API in Vue 3 | **Unresolved** |
| Whether paced **1390 ms** is mostly clone, computeds, or rAF | **Unsupported split** without bounded new timers |
| C/100+ behaviour | **Not measured** in frozen artifact |

---

## 17. Optimisation programme roadmap (updated)

| Order | Item | Status |
| --- | --- | --- |
| 1 | OPT-3.2 closeout | **Done** (`91b328c`) |
| 2 | **OPT-4.0 architecture review** | **Done** (this document) |
| 2a | **OPT-4.0-A** group translation Fix1–Fix3 | **Accepted** — [`d5d0-opt4-0a-closeout-report.md`](d5d0-opt4-0a-closeout-report.md) |
| 2b | **OPT-4.0-A3** Ctrl+A + Fix1 | **Accepted** — [`d5d0-opt4-0a3-select-all.md`](d5d0-opt4-0a3-select-all.md) |
| 3a | **OPT-4.1a** closure-local baseline restore (block drag) | **Accepted** — [`d5d0-opt4-1a-closeout-report.md`](d5d0-opt4-1a-closeout-report.md) |
| 3b | **OPT-4.1b** local reactive publication | **Accepted** (functional) — [`d5d0-opt4-1b-closeout-report.md`](d5d0-opt4-1b-closeout-report.md) |
| 4.1 | **OPT-4.1c.1** performance attribution | **Done** — [`d5d0-opt4-1c1-performance-attribution.md`](d5d0-opt4-1c1-performance-attribution.md) |
| 4.1-T | **OPT-4.1c.1-T** trace + capture/settle split | **Done** — [`d5d0-opt4-1c1-t-browser-trace-attribution.md`](d5d0-opt4-1c1-t-browser-trace-attribution.md) |
| 4.1b | **OPT-4.1c.2** checkpoint comparison | **Next** |
| 4.1c | **OPT-4.1c.3-A/B/C** targeted optimization | Net arrow / capture eval / frame path — **after 4.1c.2** |
| 4.2 | **OPT-4.1c.2** checkpoint comparison | After 4.1c.1 |
| 4.3 | **OPT-4.1c.3** targeted optimization | Only if attribution justifies |
| 4.4 | **OPT-4.1d** performance acceptance | After measurable gains |
| 5 | OPT-4.2 resize/port migration | After block-drag path optimized |
| 4 | Performance checkpoint C/50–C/100 | After 4.1+4.2 minimum |
| 5 | Reassess OPT-3.3 resize / OPT-3.4 port drag | After OPT-4 publication pattern |

---

## 18. Working tree inventory (review close)

Uncommitted (intentional):

| Path | Note |
| --- | --- |
| `docs/d5d0-opt21-closeout-report.md` | Unrelated edits |
| `docs/d5d0-opt22-opt-closeout-report.md` | Unrelated edits |
| `diagram-lab/benchmark-results/.opt32d-*-working.ts` | Local bench snapshots (not committed) |

New (this review, uncommitted until authorised):

| Path |
| --- |
| `docs/d5d0-opt4-0-local-preview-reactivity-architecture.md` |

**No commit. No push. No implementation.**

---

## 19. Handoff

**OPT-4.1b** frozen functionally (scoped publication on block-placement preview). Do **not** optimize on speculation — **OPT-4.1c.1** must attribute dominant preview cost (net arrow, working lookup, Vue/Flow/DOM). **OPT-4.2** remains after block-drag performance acceptance. Reference gesture: **C/75 single-block drag**.