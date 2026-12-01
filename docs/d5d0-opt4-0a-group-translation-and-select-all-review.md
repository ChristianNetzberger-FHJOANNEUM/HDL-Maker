# D5d.0-OPT-4.0-A — Group translation regression and Select All architecture review

**Status:** A4 **fixed and accepted** — see [`d5d0-opt4-0a-closeout-report.md`](d5d0-opt4-0a-closeout-report.md). **A3 (Ctrl+A)** not yet implemented.  
**Checkpoint:** OPT-4.0-A local git checkpoint (post-`91b328c`); OPT-4.0 review in [`d5d0-opt4-0-local-preview-reactivity-architecture.md`](d5d0-opt4-0-local-preview-reactivity-architecture.md).  
**User baseline:** Tests A/B **12 PASS / 1 FAIL (A4) / 4 deferred (C1–C4)** — functional baseline **before** OPT-4.1, not OPT-4.1 acceptance.

---

## Executive summary

**A4 is a confirmed canonical geometry defect**, not an OPT-3.2 incremental-refresh regression.

Reproduction on the user’s five-block project (junction + fixed-waypoint topology) shows:

- **Junction world coordinates are never translated** during `applyBlockPlacements`.
- **Port↔Port** manual wires (including long chains of `fixed: true` waypoints) **rigid-translate correctly** (G3 path).
- **Port↔Junction**, **Junction↔Junction**, and **junction-adjacent fixed-waypoint** segments **do not** receive a rigid **Δp**; they are **`refreshSegment` re-pinned** to **unmoved** junctions → visible branch distortion (matches user screenshots and circle-block branches).

**Select All:** Recommend **Approach A (staged)** — **Ctrl+A** selects **all unlocked blocks** on the **active sheet** (equivalent to full marquee), reusing existing `moveBlocksGroup` drag. **Does not** fix A4 until geometry policy is extended. **Do not** introduce mixed-object selection (Approach B) in the same package as A4-fix without an explicit S1 roadmap decision.

---

## 1. Inputs and evidence

| Input | Location | Notes |
| --- | --- | --- |
| User project | Original: user file `my-test1(2).json` | Not in HDL-Maker repo |
| Working copy for automation | [`diagram-lab/fixtures/reference/my-test1-junction-waypoint-5block.json`](../diagram-lab/fixtures/reference/my-test1-junction-waypoint-5block.json) | Copy of `~/Downloads/my-test1.json` (uncommitted) |
| Repo G3 fixture | `my-test1.json` (3 root blocks) | Does **not** include junction stress |

**Screenshots:** Two images attached in the Cursor session did **not** depict the A4 wire defect (Benchmark C/10; connection error). **Visual A4** relies on **user report** + **programmatic reproduction** below.

**Fixture counts (root sheet):** 5 blocks, 21 ports, 9 nets, 4 junctions, 20 segments, 16 labels, 2 child documents — matches user inventory.

**Segment endpoints (root):** 2 Port–Port, 8 Port–Free, 8 Port–Junction, 2 Junction–Junction.

---

## 2. Reproduction (deterministic)

**Procedure:** Parse project → record junctions + segment polylines → `moveBlocksGroup` with **uniform Δ = (+50, +40)** on **all five** root block ids → compare.

**Harness:** Headless `tsx` one-shot against fixture copy (not committed). Summary written to `~/Downloads/opt40a-repro.txt`.

### 2.1 Junctions

| Junction | Before (x, y) | After (x, y) | Expected if rigid |
| --- | --- | --- | --- |
| All 4 | unchanged | **unchanged** | **+50, +40** |

**Result:** `junction unmoved: true` — **confirmed**.

### 2.2 Segments (rigid Δ test on every polyline point)

| Segment id | Classification | Endpoint pattern |
| --- | --- | --- |
| `seg_6cb5c15e1738` | **RIGID** | Port–Port, fixed interior |
| `seg_2f5be285e404` | **RIGID** | Port–Port, many fixed waypoints |
| `seg_d2ecddede09b`, `seg_14cbae06034e`, … | **RIGID** | Stubs / partial rigid |
| `seg_7adce6ee27c6`, `seg_43f39f76aebf`, `seg_8bbd15a6e68d`, `seg_4b43b9745b46`, `seg_d287fc2dd72f`, `seg_3a175dc6861d`, `seg_5c250d7bdad1`, `seg_928bb64eeded`, `seg_fdc0fca5101c`, `seg_d8f465d9965b` | **DISTORTED** | Junction-involved |

**10 / 20** segments fail rigid translation under full-block group move — **all junction-topology** (plus none of the Port–Port failures).

---

## 3. Source-supported root cause

### 3.1 Product path (marquee / multi-select drag)

Identical to single-block drag — only `placements` cardinality changes:

```text
onStagePointerUp → selected block ids
onDragStart      → origin map for all selected
onDrag           → edits().preview → moveBlocksGroup → applyBlockPlacements
```

(`DiagramStage.vue` — no separate marquee geometry path.)

### 3.2 What `applyBlockPlacements` does today

| Step | Handler | Junction / waypoint effect |
| --- | --- | --- |
| 1 | Move block **x/y** | Ports follow via `portAnchor` |
| 2 | `translateAttachedStubsByPortDeltasIndexed` | Port↔Free stubs: **rigid** |
| 3 | `manualPortWireBothEndsOnBlocksLookup` + `translateSegmentGeometry` | **Only** manual **Port↔Port** with **both** owners in `moved` and **equal Δ** |
| 4 | `blockPlacementRefreshClosure` + `refreshSegmentsById` | **`refreshSegment`** on closure segments |

**Gaps (confirmed in `geometry.ts`):**

1. **`doc.junctions[].x/y` never updated** on block placement.
2. **No rigid translate** for Port↔Junction, Junction↔Junction, or Port↔Junction with fixed interior waypoints.
3. **`refreshSegment` (manual):** `pinTerminal` to port + **fixed junction coords** → `normalizeManualWireGeometry` reshapes interior — **not** **p' = p + Δ**.

### 3.3 OPT-3.2 interaction

| Question | Answer |
| --- | --- |
| Introduced by incremental closure refresh? | **No evidence** — same placement semantics at OPT-2.2/M8; only refresh **count** changed. |
| Classify A4 | **Pre-existing / incomplete group-translation policy** (junction layer absent from G3). |
| A5 user PASS vs A4 FAIL | Consistent — A5 likely **local refresh** looks plausible; **global rigid shape** of junction branches fails (user visual). |

### 3.4 Four closures (link to OPT-4.0)

| Closure | Group move (all blocks) |
| --- | --- |
| **Geometry refresh** | Incident + junction BFS peers (OPT-3.2) — **runs** |
| **Mutation** | Blocks + stubs + Port–Port rigid; **junctions omitted** |
| **Restoration** | Full sheet clone (preview) — separate OPT-4 issue |
| **Invalidation** | Full presentation — separate OPT-4 issue |

**Locality principle:** Incremental refresh is **local** but **incorrect** for junction-owned geometry until mutation closure includes **junctions + dependent manual polylines**.

---

## 4. Failure classification

| Hypothesis | Verdict |
| --- | --- |
| Selection incomplete (blocks not all in `placements`) | **Unlikely** if user marquee’d all five — drag uses `selected` set |
| Marquee vs Ctrl+A semantics | **N/A** — Ctrl+A not implemented |
| G3 Port–Port regression | **Rejected** — Port–Port still **RIGID** on this fixture |
| Junction / waypoint policy gap | **Confirmed root cause** |
| Label / arrow defect | **Rejected** for A4 (user A7 PASS) |

---

## 5. Proposed canonical group translation semantics

**Policy (topology-aware, net-id agnostic):**

1. Compute **uniform Δ** per connected placement component (existing equal-Δ check for Port–Port).
2. Identify **wire-connected geometric components** whose **terminal anchors** (ports, free ends, junctions) are all **owned by the moving block set** or are **junctions only used by moving blocks’ nets** within the sheet closure.
3. For each **fully moved** component:
   - Rigid-translate **junctions** (x, y).
   - Rigid-translate **manual segment polylines** (all points + fixed flags preserved).
   - Rigid-translate **free endpoints** attached to moving stubs **already covered**.
4. **Partial moves** (stationary block): retain today’s **`refreshSegment`** semantics for straddling wires.
5. **Disconnected by-name** fragments: do **not** move because of shared `netId` alone.
6. **Hierarchy:** child documents unchanged (existing baseline).

**Compatibility:** Extends G3/M8 — **does not replace** stub or Port–Port rules.

**Alternative rejected for primary fix:** Full `refreshAll` after group move — corrects some visuals but **violates** OPT-3.x performance goals and **does not** replace junction translation policy.

---

## 6. Select All architecture

### 6.1 Current selection model

| Mechanism | Scope |
| --- | --- |
| `selected: Set<blockId>` | Blocks only |
| Marquee | Blocks in rect; **shift** adds to selection (`onStagePointerUp`) |
| `selectedPort`, `selectedSegment`, `selectedStroke` | Singletons — **cleared** on marquee |
| Keyboard | **No Ctrl+A**; Ctrl+Z/Y; Esc stack (`onKey`) |
| Group drag | All `selected` unlocked blocks → `moveBlocksGroup` |

Roadmap: **S1 mixed selection / S2 wire marquee** **deferred** ([`status-handoff-2026-11-26-d5d.md`](status-handoff-2026-11-26-d5d.md)).

### 6.2 Options

| Option | Description | Pros | Cons |
| --- | --- | --- | --- |
| **A** | Ctrl+A → all unlocked blocks on **active sheet** | Minimal; same drag path; no new selection store | Wires not “selected”; **A4 must be fixed separately** |
| **B** | Full mixed-object selection | Matches “whole diagram” UX literally | Second selection architecture; delete/copy/duplicate semantics explosion |
| **C (recommended)** | **A now** + document path to **S1** later | Smallest coherent step | User must understand “diagram move” = **block selection + geometry policy** |

### 6.3 Recommended Ctrl+A semantics

| Context | Behavior |
| --- | --- |
| Diagram focused, not typing | `selected = all unlocked block ids` on `doc`; clear port/segment/stroke; **do not** start gesture |
| Text field / property editor | Native select-all (`typingTarget` guard — already used in `onKey`) |
| Locked blocks | Excluded (same as marquee) |
| Child sheets | Only **active** document |
| After Ctrl+A + drag | Same as marquee all → **requires A4 geometry fix** for junction branches |

**Do not** change Delete/Copy/Duplicate scope silently when adding Ctrl+A.

---

## 7. OPT-4 compatibility

| OPT-4 concern | Impact of A4-fix |
| --- | --- |
| Geometry refresh closure | May grow to include **junction BFS** already; rigid translate may **reduce** reliance on `refreshSegment` for group moves |
| Mutation closure | Must include **junction records** + junction-adjacent segments |
| Restoration closure | Unchanged |
| Invalidation closure | Labels on junction segments already invalidate via closure — unchanged |
| Identity stability | In-place junction mutation compatible with OPT-4.1 |
| Preview performance | Prefer **rigid translate** over wide refresh — **aligned** with OPT-4 |

**Principle:** Correctness of mutation closure **must** be complete before shrinking restoration/invalidation closures — supports user’s OPT-4 sequencing.

---

## 8. Proposed implementation packages (await approval)

| Package | Scope | Depends | Rollback |
| --- | --- | --- | --- |
| **OPT-4.0-A1** | Topology-aware **junction + branched manual wire** rigid translate in `applyBlockPlacements` / helper | — | Revert to G3-only rigid |
| **OPT-4.0-A2** | Fixture `my-test1-junction-waypoint-5block.json` + automated **R1–R5** (headless) | A1 | Remove fixture tests |
| **OPT-4.0-A3** | **Ctrl+A** (Approach C phase 1) in `DiagramStage.vue` | Optional after A1 | Remove shortcut |
| **OPT-4.1** | Preview/reactivity (existing OPT-4.0 plan) | After A1 accepted | — |

**Do not** bundle A1 with OPT-4.1 publication unless review approves — correctness fix is **orthogonal** and should land **before** performance work for meaningful C1–C4 retest.

---

## 9. Regression and acceptance test plan

### Automated (proposed)

| ID | Assertion |
| --- | --- |
| **R1** | All 5 blocks moved Δ — fixture rigid on **all 20** segments + **4** junctions |
| **R2** | Branched `fixed: true` paths (e.g. `seg_4b43b9745b46`, `seg_3a175dc6861d`) |
| **R3** | Partial selection — one block moved; junction wire to stationary block **≠** full rigid |
| **R4** | Junction–junction `seg_8bbd15a6e68d` |
| **R5** | Disconnected stub free end unchanged when unrelated block moves |
| **R6** | Child document serialize unchanged after root group move |
| **R7** | TM escape / undo / single history entry |
| **R8** | Ctrl+A + group drag (manual UI once A3 exists) |
| **R9** | Ctrl+A in text field does not clear diagram selection |
| **R10** | Locked block excluded from Ctrl+A |

### Manual

- Repeat user **A4** on fixture with circle/rect topology.
- Re-run **A1–A3, A5–A7, B1–B6** after A1.

---

## 10. Remaining uncertainties

| Item | Status |
| --- | --- |
| Exact **geometric component** algorithm for partial selections | To specify in A1 design note |
| Guided circle ports (`guideU`) under group move | Spot-check on fixture circles — reproduction used **post-move** port anchors via existing path |
| Whether **A5** pass was weaker visual criteria | User retest after A1 |
| Screenshot archival in repo | Not stored — optional attach to future commit |

---

## 11. Roadmap (user proposal — recorded)

| Order | Item |
| --- | --- |
| 1 | OPT-4.0 Local Preview Architecture — **done** |
| 2 | **OPT-4.0-A (this review)** — **done** |
| 3 | **A4 fix (A1+A2)** — after approval |
| 4 | **Select All (A3)** — after selection architecture approval |
| 5 | OPT-4.1 preview implementation |
| 6 | Performance C1–C4 |

---

## 12. Working tree (investigation close)

| Path | State |
| --- | --- |
| `docs/d5d0-opt4-0a-group-translation-and-select-all-review.md` | **New** (uncommitted) |
| `docs/d5d0-opt4-0-local-preview-reactivity-architecture.md` | Uncommitted (prior OPT-4.0) |
| `diagram-lab/fixtures/reference/my-test1-junction-waypoint-5block.json` | **New copy** (uncommitted) |
| `docs/d5d0-opt3-2-closeout-report.md`, `d5d0-opt3-incremental-geometry-architecture.md` | Prior cross-refs |
| `docs/d5d0-opt21/22-closeout`, `.opt32d-*-working.ts` | Unrelated, still open |

**No commit. No push. No production code changes.**

---

## 13. Handoff

Approve **OPT-4.0-A1** (geometry) before **OPT-4.0-A3** (Ctrl+A). Approve **OPT-4.1** separately per [`d5d0-opt4-0-local-preview-reactivity-architecture.md`](d5d0-opt4-0-local-preview-reactivity-architecture.md).