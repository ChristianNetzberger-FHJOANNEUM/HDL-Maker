# D5d — Package 1 findings clarification (read-only)

**Scope:** Interpretation only — **no generator changes**. Feeds Package 2 (browser) comparison.

## 1. Segments vs blocks (Topology C / stubs)

Stub mode does **not** draw `round(15 × n)` segments. It runs `portPortSegments = round(15 × n)` **logical link iterations**, then materialises **one polyline per port** at most (`portNet` is keyed by `portId`).

| Blocks | Ports (15×n) | Target iterations | Actual segments | Segments/block |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 150 | 150 | 75 | 7.5 |
| 25 | 375 | 375 | 375 | 15.0 |
| 50 | 750 | 750 | 375 | 7.5 |
| 75 | 1125 | 1125 | 1125 | 15.0 |
| 100 | 1500 | 1500 | 550 | 5.5 |
| 200 | 3000 | 3000 | 900 | 4.5 |
| 250 | 3750 | 3750 | 1875 | 7.5 |
| 500 | 7500 | 7500 | 2750 | 5.5 |
| 1000 | 15000 | 15000 | 4500 | 4.5 |

**Why the ratio falls:** After each port is stubbed once, further iterations only reuse ports already in `portNet`. Unique stubs are capped at **`min(2 × portPortSegments, totalPorts)`** in practice bounded by **port reuse** in `pickSourceBlock` / `pickTargetBlock`, not by block count alone. This is **deterministic**, not a measurement artefact.

**Do not** normalise Node timings by `segments/block` alone when comparing sizes — effective segment count is non-monotonic in `n`.

## 2. Linear segment count vs supra-linear time

`refreshAll` calls `refreshSegment` once per segment (**linear in segment count**). Median wall time grows **faster than segments** (e.g. C/50 and C/25 both 375 segments but 1.09 ms vs 0.81 ms `refreshAll`; C/1000: 4500 segments, 105 ms ⇒ ~0.023 ms/segment vs ~0.002 ms/segment at C/25).

**Plausible contributors (hypotheses, not proven):**

- Per-segment work touches **document-wide** structures (`portAnchor`, net maps) — cost rises with ports/blocks even for one segment.
- Node harness **clones via parse(serialize)** around each sample — absent in isolated `refreshAll` microbench but present in `moveBlock` samples; amplifies with JSON size.
- Instrumentation branches are cheap; compare `preparationMs` (off) vs `durationMs` (on) in Package 1 JSON.

Package 2 must separate **core-only** preview (if exposed) from **project snapshot + Vue re-render** on the browser path.

## 3. Preview vs gesture-completion (history)

| Path | Node Package 1 | Browser (Package 2) |
| --- | --- | --- |
| Continuous move preview | Not measured (N/A) | `begin` → `preview`×N with rAF (instrumentation **off**) |
| Gesture completion | `EditSession.execute` / one `transact` | `commit()` after preview series (project `TransactionManager`) |
| History undo/redo | `EditSession` / `TransactionManager` measured separately | Same semantics, production UI |

**Expected:** Browser drag preview with an open **project** re-parses from gesture baseline each `preview()` — likely dominates over raw `moveBlock` + `refreshAll` (see `projectSheetAdapter.preview` in `DiagramStage.vue`). Package 2 reports **preview count**, **commit ms**, and **undo ms** separately.