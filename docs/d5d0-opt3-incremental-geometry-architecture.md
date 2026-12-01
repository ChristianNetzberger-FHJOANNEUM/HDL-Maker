# D5d.0-OPT-3.0 — Incremental geometry architecture (design)

**Status:** OPT-3.1–3.2-L **implemented** and closed (`91b328c`). Remaining performance → **[OPT-4.0](d5d0-opt4-0-local-preview-reactivity-architecture.md)** (preview/reactivity, not further geometry micro-fixes).  
**Depends on:** OPT-2.1 `f04f325`, G3 `9898054`, OPT-2.2 `9bc94d1`, M8 `4073bfb`.  
**Cross-refs:** [`d5d0-opt22-opt-closeout-report.md`](d5d0-opt22-opt-closeout-report.md), [`d5d0-opt21-g3-fixed-waypoint-group-translate.md`](d5d0-opt21-g3-fixed-waypoint-group-translate.md), [`d5d0-opt22-m8-wire-translation-investigation.md`](d5d0-opt22-m8-wire-translation-investigation.md).

---

## 1. Current architecture and call paths

### 1.1 Gesture preview stack (migrated gestures)

```
beginSheetLocalDocumentGesture()
  → TransactionManager.begin({ sheet-local })
  → captureGestureBaseline (once)
preview loop:
  → restoreProjectForSheetLocalPreview (structuredClone active sheet)
  → apply mutation on active document
  → rebindAfterProject (browser / Vue)
commit / cancel
```

**Block drag (product):** `moveBlocksGroup` → `applyBlockPlacements`.  
**Resize:** `setBlockFields` → `refreshAll`.  
**Port drag:** `placePort` / `placeGuidedPort` → `refreshAll`.

### 1.2 Geometry core

| API | Typical trigger |
| --- | --- |
| `applyBlockPlacements` | Block move (N≥1) |
| `setBlockFields` | Resize |
| `placePort` / `placeGuidedPort` | Port drag |
| `refreshAll` | All above (full sheet) |
| `refreshSegment` | Per segment in `refreshAll` |
| `pinTerminal` | Manual wire endpoint sync |
| `translateAttachedStubsByPortDeltas` | Stubs |
| `translateSegmentGeometry` | Rigid internal wires (G3/M8) |

**refreshAll count:** Still **1×** per placement/resize/port call; **segments processed = all segments** on sheet.

---

## 2. Block-drag P4 regression investigation

### 2.1 Reported spot-check vs historical (29 Nov, programmatic P4)

| Recipe | Operation | Historical ms/step (n=5) | Spot 30 Nov (n=3) | Ratio |
| --- | --- | ---: | ---: | ---: |
| C/50 | blockDragPreview | 25.6 | 101.0 | ~3.9× |
| C/75 | blockDragPreview | 96.4 | 285.9 | ~3.0× |
| C/50 | resizeBlock | 25.0 | 29.4 | ~1.2× |
| C/75 | resizeBlock | 92.8 | 108.2 | ~1.2× |
| C/50 | placePort | 20.4 | 25.9 | ~1.3× |
| C/75 | placePort | 87.6 | 105.4 | ~1.2× |

**Artifact:** `d5d0opt22-p4-spotcheck-2026-11-30.json` vs `d5d0c2d3-editing-2026-11-29.json`.

### 2.2 Protocol differences (not equivalent work)

| Factor | Historical C2d.3 primary | OPT-2.2 spot |
| --- | --- | --- |
| Baseline restore | Full `parseProject` per preview (pre-2.2) | Sheet-local `structuredClone` |
| `beginBenchGesture` | No | Yes (all three ops in spot) |
| Samples / warmup | 5 / 2 | 3 / 1 |
| Build / HEAD | Pre OPT-2.2 chain | Post M8 |

Resize/port moved **~17–27%** with the **same** spot baseline path — consistent with OPT-2.1-style baseline cost class, not pure noise.

Block drag moved **~3–4×** — **outlier vs sibling gestures** in the **same** spot run → points to **block-specific** work, not baseline alone.

### 2.3 Confirmed code-level findings (M8 / `applyBlockPlacements`)

| Aspect | Pre-M8 `moveBlock` (G3 era) | Post-M8 `applyBlockPlacements` |
| --- | --- | --- |
| Port snapshot | `capturePortAnchors(doc, blockId)` | **`capturePortAnchors(doc)` — all ports** |
| Pre-refresh scan | None | **Full `doc.segments` loop** + `blockIdForPort` (linear port lookup) |
| Rigid wires | Group-only (N>1) | Equal-Δ internal wires |
| `refreshAll` | 1× all segments | 1× all segments (unchanged) |

On C/75 bench: **~1125 ports**, **~1125 segments**. Single-block bench drag touches **one block (~15 ports)** but M8 snapshots **all ports** and scans **all segments** before the existing full `refreshAll`.

**Resize** still uses `capturePortAnchors(doc, blockId)` for geometry changes — explains smaller P4 delta vs block.

### 2.4 Narrow Node probe (M8, no browser)

Isolated `moveBlock` on C/75 generated doc (30 iters, median): **~6.8 ms** — dominated by `refreshAll`, not 4× vs historical Node class alone.

**Conclusion:** The **~3× browser block-drag gap** is **plausibly multi-causal**:
1. **Confirmed:** extra **O(ports) + O(segments)** work in `applyBlockPlacements` per preview step (scales with sheet size).
2. **Likely:** spot vs historical **protocol mismatch** (baseline path, sampling).
3. **Hypothesis (unproven fraction):** browser **rebind** × 60 steps amplifies geometry cost; not separately measured here.

**Not dismissed as sampling alone** — block is an outlier **within** the spot matrix.

### 2.5 OPT-3.0 mitigation direction (design, not implemented)

- **Scoped port capture:** union of ports on moved blocks only.
- **Dependency-indexed segment visit:** only segments incident to moved blocks’ ports (+ rigid same-Δ closure).
- **Incremental refresh:** replace global `refreshAll` when topology unchanged.

---

## 3. Geometry dependency and mutation analysis

### 3.1 `refreshAll` / `refreshSegment`

- Visits **every** segment.
- Manual: `pinTerminal` both ends; interior fixed points immobile unless pre-translated (G3/M8).
- Auto: full `autoRoute` with fixed waypoint preservation.

### 3.2 `applyBlockPlacements` mutation closure

| Touched | Scope |
| --- | --- |
| Moved blocks | x/y |
| Stubs | Port-attached Port↔Free via deltas |
| Internal manual Port↔Port | Rigid translate when equal Δ |
| All segments | **refreshAll** (even unaffected nets) |
| Labels | Via segment refresh / anchors |

### 3.3 Resize (`setBlockFields`)

- Block geometry; port anchors on block; stub deltas; **refreshAll**.
- Guided/symbol geometry: reads `doc.symbols`, does not write project components.

### 3.4 Port drag

- Instance port fields only; stub deltas; **refreshAll**.
- Does not mutate `ComponentDefinition`.

### 3.5 Indirect dependencies (beyond “attached segments”)

| Mechanism | Why wider than stub list |
| --- | --- |
| Junction endpoints | Segments through junction may need coordinated updates |
| Auto-routed nets | Rubber-band / re-route |
| Segment labels | `labelPlacement` reads segment geometry after refresh |
| Multi-hop manual | Partial endpoint move — not full rigid closure |

**C/75 “15 touching segments”** (C2d.3) is **direct block attachment count**, not proven total geometry closure.

---

## 4. Proposed derived Geometry Dependency Index (GDI)

**Non-persistent.** Built from current `DiagramDocument` working copy. **Not** a second canonical model.

### 4.1 Minimum suggested maps (IDs only)

| Index | Purpose |
| --- | --- |
| `blockById` | O(1) block |
| `portById` | O(1) port |
| `portsByBlockId` | Ports on block |
| `segmentById` | O(1) segment |
| `segmentsByPortId` | Segments using port |
| `segmentsByJunctionId` | Junction incidence |
| `labelsBySegmentId` | Labels anchored on segment |

Build: **one pass** over `ports`, `segments`, `labels`, `junctions` (if present in schema).

### 4.2 Index lifetime vs sheet-local preview

| Event | Index |
| --- | --- |
| Gesture `begin` | Optional lazy build on first preview |
| Each preview | **New** active sheet object graph → **rebuild or invalidate** |
| Topology change | Full rebuild |
| Geometry-only move | **Reuse topology maps** if segment/port IDs stable |

**Strategy (recommended):** **ID-keyed maps only** — no stored references to `Segment` objects across preview restores. Rebuild cost amortized when topology unchanged (copy maps, clear coordinate caches).

**Do not** retain indices on frozen baseline documents.

### 4.3 Commit / undo / sheet navigation

- Commit replaces project → drop index.
- Undo/redo → same as new working graph.
- Sheet switch → new active doc → rebuild.

---

## 5. Incremental geometry operation design (target)

### 5.1 Shared planner

Input: **transformation descriptor** (block placement set, resize box, port move).  
Output: **affected set** `{ segmentIds, labelIds, … }` + ordered processing list.

| Transform | Primary seed | Expand |
| --- | --- | --- |
| Block placement Δ | Ports on moved blocks | `segmentsByPortId`, rigid manual closure, stubs, junction peers |
| Resize | Block ports + dimensions | Attached + auto-routed dependents |
| Port move | One port | Attached segments, stubs |

Process each affected segment **once**; deterministic order (e.g. stable sort by segment id).

### 5.2 Preserve G3/M8 semantics

Rigid translate and partial-endpoint rules remain in **shared low-level** ops; incremental path must call same primitives.

### 5.3 Global refresh policy

| Keep full `refreshAll` | Move to incremental |
| --- | --- |
| Schema load / import | Block / resize / port preview |
| Topology edit (new wire, net merge) | Geometry-only preview |
| Unknown / safety fallback | Hot-path editing gestures |

One geometry semantics implementation; two **orchestration** entry points during migration.

---

## 6. Correctness verification strategy

**Differential harness (test-only):**

For each transform fixture (G3, M8, C2a, BPSK2, bench C/25–C/75):

1. Run canonical **full refresh** path (reference).
2. Run **incremental** path (candidate).
3. Assert: coordinates, ids, `routed`, `fixed`, label anchors.

Failure modes:
- Incremental defect vs reference pass.
- Both fail → existing full-refresh bug (do not blame OPT-3).

Not a permanent production double-path.

---

## 7. Structural and timing acceptance criteria

### 7.1 Structural (before wall-clock claims)

| Criterion | Target |
| --- | --- |
| Segments processed per block preview | ∝ **affected closure**, not `segments.length` |
| Port anchor snapshots | ∝ **moved blocks’ ports** |
| `refreshAll` on hot path | **0** for geometry-only block/resize/port preview |
| G3/M8 fixtures | Bit-exact differential pass |

C/75 motivation: 1125 total vs ~15 direct attachments — **75:1** motivation only, not measured speedup.

### 7.2 Timing (post OPT-3.5)

Re-measure with **matched** protocol vs OPT-2.2 spot (or full C2d.3 when authorized). Separate:
- Baseline restore (OPT-2 / OPT-4)
- Index build
- Geometry
- Rebind/render

---

## 8. Implementation roadmap (proposed)

| Package | Content | Depends on |
| --- | --- | --- |
| **OPT-3.1a** | Scoped port capture in `applyBlockPlacements` | — (done) |
| **OPT-3.1b** | GDI + gesture lifetime + working lookup | — (done) |
| **OPT-3.2** | Incremental block placement + differential tests | 3.1 |
| **OPT-3.3** | Incremental resize | 3.1 |
| **OPT-3.4** | Incremental port drag | 3.1 |
| **OPT-3.5** | Remove hot-path `refreshAll`; spot/full verify | 3.2–3.4 |

**Combine** 3.2–3.4 if one planner covers all three transforms.

**Quick win (pre-3.2):** Scope `capturePortAnchors` and rigid-wire scan in `applyBlockPlacements` via GDI — **delivered in OPT-3.1a/3.1b** (see companion doc).

### Rollback

Feature flag or compile-time branch only during migration; default remains full refresh until differential pass.

---

## 8.1 Composite domain commands and GDI (strategic cross-ref)

Future **composite topology** operations (e.g. Insert Register — see [`diagram-lab-strategic-vision.md`](diagram-lab-strategic-vision.md) §3.12) may perform many elementary mutations in one transaction. Architectural expectations:

- **No** full GDI rebuild after every elementary step unless a sub-step must query the modified graph.
- **One** controlled rebuild or invalidation boundary per successful command is acceptable.
- Geometry-only previews continue to reuse topology-derived maps; topology-changing commands clear or refresh the gesture-scoped index at defined boundaries.
- The generic core remains free of HDL-specific command semantics.

No composite command implementation or incremental index-maintenance framework is in scope for OPT-3.x geometry packages.

---

## 9. Risks and open decisions

| Risk | Mitigation |
| --- | --- |
| Incomplete dependency closure | Differential tests + junction/guided cases |
| Index stale after preview | ID-only maps; rebuild on topology change |
| Dual semantics drift | Shared `translateSegmentGeometry` / `pinTerminal` |
| Over-engineered index | Start minimal; extend from failed diffs |

**Open:** Junction and guided-port incremental rules — need traced cases before coding.

---

## 10. Strategic summary

| Phase | Proven benefit |
| --- | --- |
| OPT-2 | Hierarchical baseline cost ↓; structure ↑ |
| G3/M8 | Correct rigid translation; unified placement |
| Measured single-sheet edit speed | **Not improved**; block P4 **regressed** in spot matrix |

**OPT-3** must convert canonical placement + sheet-local baseline into **bounded geometry work** per preview. **OPT-4** remains responsible for rebind/reactivity.

---

## 11. Phase A commit record

| Package | Hash |
| --- | --- |
| OPT-2.2 | `9bc94d1` |
| M8 | `4073bfb` |

No push.