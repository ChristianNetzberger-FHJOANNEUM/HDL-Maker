# D5d — Readiness report (read-only rebaseline)

**Date:** 28 Nov 2026 (evening)  
**Gate:** **P5c-Fix** accepted **7/7**; BPSK 2 full JSON normalised (`seg_d6d60a4a9ce8` → 2-point LO run).  
**Scope:** Readiness review only — **no** D5d.0-B/C implementation, **no** optimisations, **no** editor feature work.

---

## 1. Release status

| Package | Prep doc | Implementation | Freigabe for benchmark run |
| --- | --- | --- | --- |
| **D5d.0-A** generator | [d5d0a-generator.md](d5d0a-generator.md) | **In tree** (`d5d0a-5` recipe) | ✓ (already shipped) |
| **D5d.0-A0** HDS inventory | [d5d-large-diagrams-prep.md](d5d-large-diagrams-prep.md) §5 | Done | ✓ |
| **D5d.0-B** Node harness | prep §3 | **Spec only** | ✗ — await first implementation package approval |
| **D5d.0-C** Browser harness | prep §3 | **Spec only** | ✗ |
| **D5d.0-C2** Benchmark Center | prep §3 | **Spec only** | ✗ |
| **D5d.0-D** baseline report | prep §3 | **Spec only** | ✗ |

**Editor freeze** after P5c-Fix remains: **P5e**, **presets**, **D5e**, **D5f** gated until D5d.0-D go/no-go.

---

## 2. Baseline references (post P5c-Fix)

| Artefact | Role |
| --- | --- |
| [BPSK 2 full JSON](examples/a2-bpsk-demonstrator-2-full.diagram.json) | Class **A**-scale real diagram (~17 blocks, 10 segments); normalised manual geometry |
| [BPSK 2 sender](examples/a2-bpsk-demonstrator-2-sender.diagram.json) | Immutable A2 acceptance pair |
| `benchSheet` in `acceptance.ts` | Class **A** synthetic (50 blocks / 350 segments) |
| `d5d0a-5` generator output | Class **B** anchor sizes 50–1000 |

Verifiers green after close-out: `npm run selfcheck`, `npm run check`, `npm run verify:bpsk2-ref`.

---

## 3. Measurement hypotheses (measure first)

From [D5d prep §2.1](d5d-large-diagrams-prep.md) and P5c close-out; each needs **isolated** probes before any code change:

| Id | Suspected bottleneck | Isolation idea |
| --- | --- | --- |
| **H-VF** | Vue Flow node count / edge sync | Same document: toggle block layer only vs full stage; time mount + pan |
| **H-REACT** | Vue reactivity on large `documents[]` | Core-only `parseProject` + `refreshAll` vs full UI mount (Node harness) |
| **H-HIST** | Serialize / undo depth | `TransactionManager` transact loop at 50 vs 500 blocks (selfcheck perf block extended) |
| **H-REFRESH** | Global `refreshAll` on gesture | Instrument `refreshAll` count during block drag / `setBlockStyle` burst (P5e hypothesis **D5d-H-P5e-1..3**) |
| **H-RENDER** | SVG wire paint / marker defs | Static open + zoom without model mutation |

**Observed symptoms (qualitative, pre-D5d):** ~50 blocks felt “practical”; ~1000-block synthetic load historically failed to open. **Root cause not assigned** until D5d.0-B/C baselines exist.

---

## 4. Size ladder reconciliation

Planning supplement [prep §4.2](d5d-large-diagrams-prep.md) (10 → 1000) **aligns** with generator anchor sizes (50 / 100 / 250 / 500 / 1000). **Gap:** harness recipes for **10, 25, 75, 200** not yet in generator — add in **first D5d.0-B implementation package**, not ad hoc in product code.

**BPSK full** ≈ **10-block** class for cold-load + interaction smoke; **benchSheet** = **50-block** reference.

---

## 5. First implementation package (proposed — not started)

Await user approval before coding:

1. **D5d.0-B minimal harness** — Node: cold `parseProject` + `refreshAll` ×1; wall time vs block/segment counts; output JSON metrics row per size.
2. **Counter hooks** — dev-only `refreshAll` invocation counter (no skip logic).
3. **Recipe extension** — generator entries for 10 / 25 / 75 / 200 blocks matching §4.2 intent.
4. **Report template** — single markdown table for D5d.0-D (load / move / undo / memory TBD).

**Explicitly out of package 1:** Benchmark Center UI, Vue Flow swaps, `refreshAll` skipping, P5e batch style, mapper, optimisations.

---

## 6. Stop line

This report completes the **read-only rebaseline and benchmark readiness review** requested at P5c-Fix close-out. **Next user action:** approve or revise §5 package 1; then implement D5d.0-B only as scoped.