# D5d.0-OPT-3.1 — Scoped port capture and geometry dependency index

**Status:** Implementation delivered for review (no commit / no push).  
**Depends on:** OPT-2.2 `9bc94d1`, M8 `4073bfb`.  
**Parent:** [`d5d0-opt3-incremental-geometry-architecture.md`](d5d0-opt3-incremental-geometry-architecture.md).

---

## 1. OPT-3.1a — Scoped port-anchor capture

### Change

`applyBlockPlacements()` no longer calls `capturePortAnchors(doc)` over the full sheet. It:

1. Resolves a **geometry working lookup** (see §2).
2. Captures anchors only for ports listed under **moved block IDs** in the topology index (`capturePortAnchorsForMovedBlocks`).
3. Uses indexed **port → segment** lists for stub translation instead of scanning all segments per port delta.
4. Restricts the **rigid manual Port↔Port** pre-refresh loop to segments incident on moved blocks’ ports (still applies the same G3/M8 predicates).

The canonical N≥1 path is unchanged: one `applyBlockPlacements`, no cardinality-one bypass.

### Structural effect (C/75, bench recipe `C/75` seed 1)

| Metric | Pre-M8 global capture (design) | OPT-3.1a (measured, instrumentation on) |
| --- | ---: | ---: |
| Document ports | 1125 | 1125 |
| Ports inspected / captured (1 block move) | 1125 | **15** |
| `refreshAll` per placement | 1 | 1 (unchanged this package) |

Multi-block placement: captured set = **union** of ports on all keys in the placement map (selfcheck).

### Correctness

- G3 / M8 gesture baseline selfchecks unchanged.
- C2a **13+4** including `m8-same-owner-child-boundary`.
- Fixtures `my-test1.json` and `my-test1-m8-hierarchical-boundary.json` unchanged.

---

## 2. OPT-3.1b — Geometry dependency index (GDI)

### Modules

| File | Role |
| --- | --- |
| `geometryDependencyIndex.ts` | Build topology index + per-working-copy ID maps |
| `gestureGeometryContext.ts` | Gesture-scoped topology lifetime |
| `geometryPlacementInstrumentation.ts` | Structural counters (bench gate) |
| `gdiSelfcheck.ts` | Targeted GDI / 3.1a regressions |

### Topology index (derived, not persistent)

Built from the **active sheet** document graph:

- `portsByBlockId`
- `segmentsByPortId`
- `segmentsByJunctionId`
- `labelsBySegmentId`
- `fingerprint` — topology-only (ids, endpoint refs, routed mode, point **count**; no coordinates)

**Not** serialized, not in history, no schema changes, no duplicate net semantics.

### Working-copy lookup (per preview / per call)

Rebuilt whenever geometry runs on a document instance:

- `blockById`, `portById`, `segmentById`

Holds **live object references** for the current working copy only.

### Ownership

- **Canonical model:** `DiagramDocument` in the project store.
- **GDI:** runtime helper for the geometry core and sheet-local gestures.

---

## 3. Lifetime and invalidation

| Event | Topology index | Working lookup |
| --- | --- | --- |
| Sheet-local `TransactionManager.begin` | **Build once** from active sheet at gesture start | — |
| Topology-invariant preview (block drag / resize / port) | **Reuse** (fingerprint match) | **Rebuild** each preview (new clone) |
| Topology change in same gesture (e.g. shift-duplicate + move in one preview) | **Invalidate + rebuild** | Rebuild |
| `commit` / `cancel` / failed preview | Clear gesture context | — |
| `undo` / `redo` / `reset` / `resetHistory` | Clear gesture context | — |
| Direct edit (no open gesture) | Build ephemeral index per `applyBlockPlacements` call | Same call |

Wiring: `transaction.ts` calls `beginGestureGeometryContext` / `clearGestureGeometryContext`.

### Measured lifetime (C/75, 8 previews, instrumentation on)

| Counter | Value |
| --- | ---: |
| `topologyIndexBuilds` | 1 |
| `topologyIndexReuses` | 8 |
| `workingLookupBuilds` | 8 |
| `topologyIndexInvalidations` | 0 (topology-invariant drag) |

Shift-duplicate + move in one preview: `topologyIndexInvalidations ≥ 1` (selfcheck).

---

## 3.1 Working-copy lookup and topology build cost (OPT-3.1 acceptance)

### Complexity

| Operation | Traversal | Objects (C/75) |
| --- | --- | ---: |
| `buildGeometryTopologyIndex` | All ports, segments, segment labels | 1125 ports, 1125 segments, 1125 label anchors |
| `buildGeometryWorkingLookup` | All blocks, ports, segments | 75 blocks, 1125 ports, 1125 segments |

Junctions are indexed only when present on segment endpoints (C/75 bench: **0 junctions**).

Each call allocates **three `Map` instances** and stores **live object references** (not clones). Topology maps store **ids only**.

### Reuse vs rebuild

| Phase | Topology index | Working lookup |
| --- | --- | --- |
| Gesture `begin` | Build once | — |
| Each topology-invariant preview | **Reuse** fingerprint maps | **Full rebuild** (fresh working copy after sheet-local restore) |

This rebuild is intentional: after `structuredClone`, old port/segment references must not be reused.

### Compact Node timing (instrumentation OFF, same-process `performance.now`, single sample)

| Recipe | Topology build | Working lookup build | Sheet totals |
| --- | ---: | ---: | --- |
| C/50 | ~0.73 ms | ~0.14 ms | 750 ports, 375 segments |
| C/75 | ~1.05 ms | ~0.17 ms | 1125 ports, 1125 segments |

Across **60** sheet-local block-drag previews on C/75, working lookup rebuild cost is **60 × O(n)** with n = full sheet — still far below a single full `refreshAll` on 1125 segments for one placement, but **not zero**.

### Remaining global scans (OPT-3.1)

- **`refreshAll`**: still **1× all segments** per `applyBlockPlacements`.
- **Working lookup**: full sheet per placement call.
- **Baseline restore**: unchanged (OPT-2).

### Performance verification status

Structural counts (port capture, index reuse) are **measured in Node** (`gdiSelfcheck`, instrumentation). **`gdiSelfcheck` includes a coarse 30-step gesture vs isolated timing bound** — not a formal before/after OPT-3.1 wall-clock campaign. **Browser performance improvement is not claimed** from counts alone. Combined OPT-3.1 + OPT-3.2 timing is deferred to OPT-3.2 checkpoint.

---

## 4. Integration in `applyBlockPlacements`

```
workingLookupForDocument(doc)
  → topology + lookup
capturePortAnchorsForMovedBlocks(doc, moved, topology)
  → place blocks via lookup.blockById
portAnchorDeltas + translateAttachedStubsByPortDeltasIndexed(lookup, topology, deltas)
segmentIdsIncidentOnBlocks(topology, moved)
  → rigid wire loop on candidates only
refreshAll(doc)   // unchanged in OPT-3.1
```

**Remaining global work this package:** full `refreshAll` on every placement; baseline restore (OPT-2); document rebind (OPT-4); rendering.

---

## 5. Compact Node verification

Bounded comparison in `gdiSelfcheck.ts` (not a browser proof):

- C/75 single-block move: ports captured ≪ document ports.
- 30× isolated `moveBlock` vs 30× sheet-local previews: gesture path within a generous bound (baseline + index reuse).
- Instrumentation reports `refreshAllCalls ===` preview count.

**Not claimed:** proportional reduction in browser frame time while `refreshAll` and rebind remain global.

---

## 6. Automated regression gates

| Gate | Result |
| --- | --- |
| `npm run check` | pass |
| `npm run selfcheck` | pass (includes `runGdiSelfcheck`) |
| `npm run bench:correctness` | 13+4 pass |
| `npm run verify:bpsk2-ref` | pass |

---

## 7. Manual acceptance

No new manual scenarios beyond existing OPT-2 / G3 / M8 acceptance. Optional: confirm block-drag preview still matches rigid-wire behaviour on `my-test1` and M8 child sheet (automated coverage above).

---

## 8. Prerequisites for OPT-3.2

OPT-3.2 may use:

- `segmentsByPortId` / incident closure for **affected-segment** refresh.
- Gesture-scoped topology reuse across previews.
- Working lookup pattern for O(1) access without stale refs.

Still required before hot-path `refreshAll` removal: incremental `refreshSegment` planner, differential harness (OPT-3.0 §6), and safety fallback policy.

---

## 9. Implementation decisions (accepted from review)

1. Implement **3.1a before** relying on GDI for capture (done in one change set, separately measured).
2. Keep **one** `applyBlockPlacements` path.
3. **ID-based** topology index with **fresh** working-copy maps after each baseline restore.
4. GDI stays a **thin** helper — no second document model.