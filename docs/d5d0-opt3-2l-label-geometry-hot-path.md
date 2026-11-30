# D5d.0-OPT-3.2-L — Label geometry hot-path architecture review

**Status:** Review complete. **Fix:** [OPT-3.2-L-Fix](d5d0-opt3-2l-fix-canonical-label-placement.md) (implemented; await manual R10).  
**Evidence:** [OPT-3.2-T](d5d0-opt3-2t-pointer-vs-p4-path-triage.md), [`d5d0opt32t-pointer-p4-triage-2026-11-30.json`](../diagram-lab/benchmark-results/d5d0opt32t-pointer-p4-triage-2026-11-30.json)  
**Placement context:** [OPT-3.2](d5d0-opt3-2-incremental-block-translation.md), [OPT-3.2-D](d5d0-opt3-2d-browser-bottleneck-attribution.md)

---

## 1. Review decision (accepted)

OPT-3.2-T findings stand. The interactive refresh-count gap is **not** a second placement refresh. It is **presentation-driven** geometry recomputation on every reactive `labels` pass.

| Share (C/75 stubs, **refreshSegment invocation count** per paced preview) | Count | % of calls |
| --- | ---: | ---: |
| Placement (`geom:closure`) | 15 | 1.32 % |
| Label path (`geom:liveEnds`) | 1125 | 98.68 % |

Count shares **do not** equal CPU time. They locate responsibility.

---

## 2. Call chains and responsibilities

### 2.1 Canonical geometry (authoritative model)

| Function | Responsibility | Mutates `doc`? |
| --- | --- | --- |
| `applyBlockPlacements` / `moveBlock` / `moveBlocksGroup` | Block motion, stub translation, rigid Port↔Port shifts; incremental **closure** `refreshSegmentsById` | **Yes** |
| `refreshSegment` (on live segment) | Pin terminals, normalize manual routes, or auto-reroute | **Yes** |
| `refreshAll` | Full-sheet refresh (resize, port drag, many edits) | **Yes** |

After a successful edit/preview on the product path, **closure or global refresh** has already brought affected canonical segment geometry up to date before `rebindAfterProject`.

### 2.2 Wire rendering (presentation)

```737:751:diagram-lab/src/view/DiagramStage.vue
const wires = computed(() => {
  recordWiresComputedEval()
  wireArrowRenderEpoch.value
  const analyses = netArrowAnalyses.value
  return doc.value.segments.map((segment) => {
    const markers = segmentArrowMarkers(doc.value, segment, analyses)
    return {
      id: segment.id,
      points: segment.points,
      ...
    }
  })
})
```

**Observation:** SVG polylines use **`segment.points` directly**. No `refreshSegment`, no `segmentWithLiveEnds`. Arrow metadata uses `segmentArrowMarkers` / `buildNetArrowAnalyses` (topology/direction), not full segment refresh.

**Architectural asymmetry:** Wires trust canonical points; labels do not.

### 2.3 Label placement (presentation)

```889:917:diagram-lab/src/view/DiagramStage.vue
const labels = computed(() => {
  recordLabelsComputedEval()
  return doc.value.labels.map((label) => {
    ...
    at: labelPlacement(doc.value, label.id),
    visible: label.visible !== false,
  })
})
```

| Function | Responsibility | Mutates canonical `doc`? |
| --- | --- | --- |
| `labelPlacement` | Resolve world `Point` for label anchor | **No** (read path) |
| `segmentWithLiveEnds` | Build **scratch copy** of segment, run `refreshSegment` on copy, return copy’s points | **No** on live segment |
| `segmentLabelPoint` | Map anchor (edge, distance, offset, shift) along polyline | **No** |

```656:671:diagram-lab/src/core/geometry.ts
export function labelPlacement(doc: DiagramDocument, labelId: string, origins?: Map<string, Point>): Point | null {
  ...
  const points = segmentWithLiveEnds(doc, segment, origins)
  return segmentLabelPoint(points, anchor)
}
```

**DiagramStage never passes `origins`.** The optional `origins` map (block-id → preview origin for `portAnchor` / `endpointPoint`) is unused in the Vue label path today. All 1125 C/75 stub labels invoke live-end refresh on every computed evaluation.

### 2.4 Rebind

`rebindAfterProject()` replaces `doc.value` with the live sheet reference after each preview. That triggers Vue recomputation (`flowNodes`, `wires`, `labels`, …). **Rebind does not call geometry itself**; it schedules presentation work that currently includes 1125× `geom:liveEnds`.

---

## 3. Why `segmentWithLiveEnds` exists

**Stated role (code):** Obtain polyline points with **terminals pinned to current port/junction/free positions** before measuring along-edge label position (P5a).

**Mechanism:** Clone segment → full `refreshSegment` on clone (pin terminals, normalize manual geometry, or auto-route if `routed === 'auto'`) → return points only.

**Historical intent (inferred from API + selfcheck):**

1. **Safe read when canonical geometry might be stale** within one edit transaction before refresh.
2. **Support optional `origins`** to preview block positions without mutating stored `block.x` / `block.y` (legacy overlay pattern on `portAnchor` / `endpointPoint`).

**Selfcheck coverage:** `labelPlacement` after `moveBlock`, resize, rigid stub translate (`selfcheck.ts` P5a / S4). Tests assert **world positions**, not that live-end refresh runs.

**Does it modify canonical geometry?** **No** — only the scratch copy is refreshed.

---

## 4. Geometry validity by interaction

| Interaction | Canonical segment geometry before `labels` computed | Live-end recompute needed for labels? |
| --- | --- | --- |
| **Block drag (incremental placement)** | Moved block: **15 closure segments refreshed**; other stubs unchanged | **Redundant** for ~1110 unaffected segments on C/75; **redundant** for refreshed closure (points already current) |
| Multi-block drag (equal Δ) | Same policy | Same |
| Shift-duplicate preview | Topology changes; placement/refresh rules differ | Review at fix time; not C/75 hot path |
| **Resize** (`setBlockFields`) | **`refreshAll`** on geometry change | Theoretically redundant after full refresh |
| **Port / guided port drag** | **`refreshAll`** | Redundant after full refresh |
| Free-end / bend / span drag | Target segment(s) refreshed via edit APIs | Unaffected segment labels: unchanged geometry → redundant liveEnds |
| Junction move | **`refreshAll`** | Redundant after full refresh |
| Undo / redo / cancel / load | Full sheet from snapshot; geometry consistent with save path | Redundant if refresh already ran on edit |
| Hierarchy navigation | Sheet swap; no partial stale placement | N/A |

**Legitimate distinction:** Stored **`segment.points`** are authoritative after the edit pipeline runs. **LiveEnds** recomputes the same semantics on a copy for presentation without updating the model.

**Risk class for skipping liveEnds:** Any future path that **moves ports/blocks without refreshing attached segments** would break label positions. Today’s **canonical edit APIs** either call `refreshAll` or placement closure refresh before UI rebind on the product path.

---

## 5. Redundant work identified

| Redundancy | Evidence | Severity (C/75 block drag) |
| --- | --- | --- |
| Label path repeats full terminal refresh per segment | `geom:liveEnds` = 1125 per paced pass | **High call volume** |
| Labels computed evaluates **all** labels | Hidden labels still call `labelPlacement` | Medium (same 1125 on stubs fixture) |
| Wire path avoids duplicate refresh | `wires` use `segment.points` | Confirms redundancy is label-specific |
| Multiple labels per segment | Benchgen: **1 label / segment** | 1125 = segment count; real diagrams may share segments |

---

## 6. Architecture alternatives

### Alternative A — Direct consumption of resolved geometry (recommended baseline)

**Change:** In `labelPlacement`, when `origins` is **undefined** (normal DiagramStage path), use **`segment.points`** (and existing `segmentLabelPoint`) instead of `segmentWithLiveEnds`.

**Preserve:** When `origins` is provided, keep `segmentWithLiveEnds` for overlay semantics.

**Pros:** Minimal diff; aligns labels with wire rendering; eliminates 1125 `refreshSegment` on copy per reactive pass for block drag.

**Cons:** Relies on invariant “canonical geometry is current before presentation.” Must regression-test interactions that historically depended on liveEnds for stale states.

**Fits OPT-4?** Independent — does not require stable references.

### Alternative B — Shared resolved presentation geometry

Memoize per-segment display polylines once per doc generation / invalidation generation for **both** wires and labels.

**Pros:** Handles any future need for live overlay in one place.

**Cons:** Larger than A; needs invalidation contract (closure / OPT-4). Risk of a second non-authoritative geometry cache if done carelessly.

**Verdict:** **Defer** unless A proves insufficient for a specific gesture.

### Alternative C — Bundle only in OPT-4

Defer label fix until stable references and scoped rebind.

**Verdict:** **Not required** for the block-drag stub case. OPT-4 remains necessary for rebind/identity cost (separate bottleneck from OPT-3.2-D).

---

## 7. Recommended minimal correction (proposed scope — OPT-3.2-L-Fix)

**Not implemented in this package.**

1. **`labelPlacement` read path:** Use canonical `segment.points` when `origins == null` (default UI).
2. **Optional micro-optimization (same PR or follow-up):** In `labels` computed, skip `labelPlacement` when `label.visible === false` (presentation only; hidden labels need no position).
3. **Keep** `segmentWithLiveEnds` for `origins` callers and for any internal caller that documents stale-doc semantics.

**Out of scope for L-Fix:** OPT-4 rebind, baseline restore, resize/port incremental geometry.

---

## 8. Regression tests (required before L-Fix merge)

| Test | Purpose |
| --- | --- |
| Existing `selfcheck` P5a / S4 label + moveBlock / resize | **Must remain green** |
| **New (recommended):** C/75 parity — for each segment-attached label after single-block move, compare `labelPlacement` point **before vs after** A; expect &lt; 0.5 world ε |
| `opt32Selfcheck` closure differentials | Unchanged |
| BPSK / `my-test1` manual spot (per checklist) | User acceptance |
| Bounded paced P4: `geom:liveEnds` → **0** on block drag; `geom:closure` unchanged at 15/step |

---

## 9. Expected structural improvement

| Metric | Sync P4 (today) | Paced / pointer (today) | Target after L-Fix (block drag) |
| --- | --- | --- | --- |
| `geom:closure` / preview | 15 | 15 | 15 |
| `geom:liveEnds` / preview | ~0 (no interleaved Vue) | 1125 | **0** |
| `labelPlacementCalls` / rebind | N/A | 1125 | 1125 (calls remain; work per call drops) |
| `refreshAllCalls` | 0 | 0 | 0 |

**Subjective R10:** Plausible improvement (removes ~98.7% of **refreshSegment invocations** on paced path); **not guaranteed** without wall-clock / manual checkpoint. Rebind + BlockNode + clone costs remain until OPT-4.

---

## 10. Bounded diagnostics (reuse)

From OPT-3.2-T (instrumentation ON):

| Phase | `labelPlacementCalls`* | `geom:closure` | `geom:liveEnds` |
| --- | --- | --- | --- |
| P4 sync 5-step | — | 75 | 0 |
| Paced P4 5-step | — | 75 | 5625 |
| Pointer 5-step (after settle) | — | 75 | 5625 |

\*Counter `labelPlacementCalls` added in working tree for future L-Fix validation; not present in captured 2026-11-30 JSON.

**Runtime:** No isolated wall-time for label path in this review. Do not equate call counts with milliseconds.

**Recommended future checkpoint:** Compact **paced P4** profile in Benchmark Center (documented below; **not** implemented here).

---

## 11. Benchmark methodology (roadmap)

| Layer | Measures |
| --- | --- |
| Node | Algorithmic / TM path without Vue |
| **Sync P4** | Synchronous preview throughput (geometry placement) |
| **Paced P4** (proposed) | Preview + interleaved `nextTick`/rAF (label reactive path) |
| **Pointer** | Full interactive stack |
| Manual R10 | Perceived usability |

Sync P4 remains valid for **placement** regression. **Paced P4** should accompany interactive optimization claims.

---

## 12. OPT-3.2 correctness review (explicit status)

| Item | Status |
| --- | --- |
| Outside-closure differential vs full refresh | **Completed** — documented §4 [OPT-3.2](../docs/d5d0-opt3-2-incremental-block-translation.md); closure JSON-equal; benign normalisation outside closure |
| Full-refresh idempotence | **Completed** via test-mode differential; outside-closure side effects **documented**, not equalized |
| Junction closure | **Completed** in `blockPlacementRefreshClosure` BFS; C/75 stubs have no junction peers in closure |
| Test-only full-refresh reference | **Completed** — `setBlockPlacementRefreshModeForTests`; `opt32Selfcheck.ts` |

Manual 9/9 functional acceptance is **separate** from the above and does not replace them.

---

## 13. Relationship to OPT-4

| Concern | OPT-3.2-L-Fix | OPT-4 |
| --- | --- | --- |
| Redundant label geometry | **Primary** | Optional shared invalidation |
| Stable object identities | — | **Primary** |
| Sheet-local clone / rebind | — | **Primary** |
| BlockNode / Vue churn | Partial relief | **Primary** |

**Order:** L-Fix first (measurable, small); OPT-4 after paced checkpoint and L-Fix acceptance.

---

## 14. Updated optimization roadmap

| Step | Status |
| --- | --- |
| OPT-3.1 GDI | Done (`35327f3`) |
| OPT-3.2 incremental placement | Implemented; 9/9 PASS |
| OPT-3.2-D | Done |
| OPT-3.2-T | Done |
| **OPT-3.2-L** | **This review** |
| **OPT-3.2-L-Fix** | Await approval |
| Checkpoint C/50/C/75 paced P4 + R10 | After L-Fix |
| OPT-4 preview/reactivity | After checkpoint |
| OPT-3.3 / 3.4 resize/port incremental | Re-prioritize after OPT-4 scoping |

---

## 15. Measurement limitations

- C/75 stubs: **1 label/segment** exaggerates label hot path vs sparse production diagrams.
- Callsite counters ≠ milliseconds.
- Headless pointer ≠ desktop GPU.
- Alternative A assumes edit-time refresh invariants; must be regression-proven per gesture class.

---

## 16. Working tree inventory

| Path | Change |
| --- | --- |
| `docs/d5d0-opt3-2l-label-geometry-hot-path.md` | This review |
| `diagram-lab/src/core/benchInstrumentation.ts` | `labelPlacementCalls` diagnostic counter |
| `diagram-lab/src/core/geometry.ts` | `recordLabelPlacementCall()` hook only |
| `diagram-lab/src/bench/c2eBenchDriver.ts` | Export `labelPlacementCalls` |
| (prior packages) OPT-3.2 / 3.2-D / 3.2-T files | Uncommitted |

**No commit / no push** per stop conditions.