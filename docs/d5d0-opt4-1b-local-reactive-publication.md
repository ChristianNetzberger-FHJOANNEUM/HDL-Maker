# D5d.0-OPT-4.1b — Closure-local reactive presentation publication

**Baseline:** OPT-4.1a @ `202919c`  
**Status:** **Functionally accepted** (14/14 RP) — closeout [`d5d0-opt4-1b-closeout-report.md`](d5d0-opt4-1b-closeout-report.md); verification [`d5d0-opt41b-v-verification-report.md`](d5d0-opt41b-v-verification-report.md). **Subjective performance unchanged** vs OPT-4.1a.  
**Scope:** Block move / group move **preview** publication only.

---

## 1. Problem (from OPT-4.1a closeout)

OPT-4.1a removed per-preview active-sheet `structuredClone` but each block-drag preview still called **`rebindAfterProject()`**, which reassigns `doc`, filters selection, and (via full computeds) rebuilt **all** `flowNodes`, `wires`, and `labels` — ~75+ nodes and 1125 wires/labels on C/75.

---

## 2. Mechanism

### 2.1 Integration point

`projectSheetAdapter.preview` in [`DiagramStage.vue`](../diagram-lab/src/view/DiagramStage.vue):

- When `getBlockPlacementPreviewMovedIds()` is non-empty after `TransactionManager.preview`, run **scoped publication** instead of `rebindAfterProject()`.
- Commit, cancel, navigation, undo/redo, resize/port/duplicate previews still use **full** `rebindAfterProject()`.

### 2.2 Presentation dependency closure

[`presentationClosureLocal.ts`](../diagram-lab/src/core/presentationClosureLocal.ts) — `computeBlockPlacementPresentationClosure`:

| Category | Rule |
| --- | --- |
| Blocks | Mutation hull block ids |
| Segments | Geometry refresh closure (same as hull segments) |
| Junctions | Hull junction ids (for DOM reads; junctions still bound to `doc.junctions`) |
| Labels | Segment-anchored labels on hull segments |

Presentation closure **≥** mutation hull; currently equals hull blocks/segments plus dependent labels.

### 2.3 Stable presentation caches

[`scopedPresentationPublish.ts`](../diagram-lab/src/view/scopedPresentationPublish.ts):

1. **First** block-placement preview in a gesture: clone full `flowNodesFull` / `wiresFull` / `labelsFull` into `shallowRef` caches (`captureScopedPresentationFromFull`).
2. **Each** preview: in-place `patch*` on affected ids only; `triggerRef` on the shallow arrays.
3. **Full rebind** (`rebindAfterProject`, navigation): `resetScopedPresentation`.

Builders live in [`diagramPresentationBuild.ts`](../diagram-lab/src/view/diagramPresentationBuild.ts) (shared with headless differential tests).

### 2.4 View routing

| Mode | `flowNodes` / `wires` / `labels` source |
| --- | --- |
| Normal | Full Vue computeds (`*Full`) |
| Scoped preview active | Stable `scoped*` shallow arrays |

When scoped is active, full `flowNodes` computed evaluation is bypassed (`recordScopedFlowNodesEvalBypass`).

---

## 3. Identity and update evidence (headless)

`runOpt41bSelfcheck` (in `npm run selfcheck`) on C/75 single-block preview:

- Patched moved block/node and closure wires **match** a fresh full build from the same canonical sheet.
- **Unaffected** block flow-node object and wire object **references stable** across patch.
- OPT-4.1a model path unchanged (`setBlockPlacementPreviewMovedIds`, closure restore).

Instrumentation (bench instrumentation on): `presentationPublicationInstrumentation.ts` — scoped publish count, skipped full rebinds, per-category patch counts.

**Browser metrics** (BlockNode updates, paced ms/step): not captured in this package — reuse OPT-4.0 pointer scripts with instrumentation enabled during manual acceptance (OPT-4.1c compares).

---

## 4. Remaining global work (known)

| Operation | Still global on block-drag preview |
| --- | --- |
| `buildNetArrowAnalyses` | Full sheet per scoped publish (arrow markers) |
| `buildGeometryWorkingLookup` | Full sheet (OPT-4.1a model path) |
| Initial capture | One full `flowNodesFull` / `wiresFull` / `labelsFull` eval per gesture |
| Stage `data-block-pos` / `pinKey` / `anchors` | Full-sheet computeds; may still drive parent re-renders |
| Junction circles | `v-for` on `doc.junctions` (in-place coord mutation) |

These are documented limitations for OPT-4.1c measurement, not silent regressions.

---

## 5. Publication path table

| Operation | After 4.1b |
| --- | --- |
| Block / group move preview | **Scoped** |
| Commit / cancel / undo / redo | Full rebind |
| Document navigation | Full rebind |
| Resize / port / duplicate preview | Full rebind (unchanged) |

---

## 6. Quality gates

| Gate | Result (local) |
| --- | --- |
| `npm run check` | PASS |
| `npm run selfcheck` | PASS (includes `runOpt41bSelfcheck`) |
| `npm run bench:correctness` | PASS |
| `npm run verify:bpsk2-ref` | PASS |

---

## 7. Manual acceptance (suggested)

Reuse OPT-4.1a LA1–LA13 matrices plus:

1. C/75 single-block drag — visual parity, Esc/Undo/Redo.
2. Partial / full group (5-block fixture + Select All group).
3. Pointer hold / direction reversal / zero-displacement release.
4. Resize, port drag, Shift+duplicate unchanged.
5. Optional: re-run `verify:opt40a-group-pointer` → store as `*-opt41b.json` (instrumentation on for BlockNode counts).

Subjective performance vs OPT-4.1a belongs to **OPT-4.1c** (no speedup claim here).

---

## 8. Changed / new files

| Path | Role |
| --- | --- |
| `presentationClosureLocal.ts` | Presentation dependency closure |
| `presentationPublicationInstrumentation.ts` | Scoped publish counters |
| `diagramPresentationBuild.ts` | Pure builders + patch helpers |
| `scopedPresentationPublish.ts` | Cache capture + incremental publish |
| `DiagramStage.vue` | Preview adapter, dual publication mode |
| `opt41bSelfcheck.ts` | Headless differential + identity |

---

## 9. OPT-4.1b-V verification (2026-12-01)

- Artifact: [`d5d0opt41b-browser-reactive-verify-2026-12-01.json`](../diagram-lab/benchmark-results/d5d0opt41b-browser-reactive-verify-2026-12-01.json)
- Report: [`d5d0-opt41b-v-verification-report.md`](d5d0-opt41b-v-verification-report.md)
- C/75 scoped drag: **0** preview rebinds, **11** scoped publishes, Vue Flow transform tracks model.
- `blockNodeUpdateCalls`: ~160 over 11 steps — **locality not proven**; further work in 4.1c.
- Group scoped: **`verify:opt41b-group-scoped-pointer`** — partial (marquee 2 blocks) + full five-block (`pass=true`, 2026-12-01).

---

## 10. Closeout and OPT-4.1c handoff

See [`d5d0-opt4-1b-closeout-report.md`](d5d0-opt4-1b-closeout-report.md). **OPT-4.1c.1** prioritizes **performance attribution** (gesture start, lookup, geometry, net arrow, scoped publish, Vue/Flow/DOM) before further code changes. Comparison benchmarks (`4.1c.2`) and targeted optimization (`4.1c.3`) follow measured evidence only.