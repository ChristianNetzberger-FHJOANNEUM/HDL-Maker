# P5c-Fix — Short wire arrowhead orientation (terminal geometry)

**Status:** **Closed — accepted 7/7** (28 Nov 2026). Close-out commit: see Git log (`P5c terminal geometry fix accepted`). **Next:** [D5d readiness](d5d-readiness-report-2026-11-28.md) — measure first.  
**Related:** [P5c arrowheads](diagram-lab-pilot-a2-p5c-wire-arrowheads.md), [BPSK demonstrator 2](diagram-lab-pilot-a2-bpsk-demonstrator-2.md), [canonical architecture policy](diagram-lab-canonical-architecture-policy.md).

**Rejected:** Option C — semantic Out→In vector override for SVG orientation. No minimum block spacing, no manual arrow-angle override.

---

## 1. Problem (accepted)

Automatic P5c semantics were correct; the **stored manual polyline** had a terminal **backtracking** edge from an **obsolete non-fixed helper vertex** (`p1` above the mixer **outer port anchor**, last span reversing along the true approach). SVG `orient="auto"` drew along that last edge — semantically wrong **for the intended route**, not because SVG failed.

**Distinction (manual confirmation, 28 Nov 2026):** When the RX oscillator moves **below vs above** the mixer input **anchor**, the **local terminal tangent** may legitimately flip (↑ vs ↓ on screen). **Output → Input** semantics stay fixed; only **geometry** changes. That is **expected**, not a defect.

Root causes:

1. **`pinTerminal`** returned early on `aligned()` before sliding the adjacent bend onto the port anchor.
2. **Obsolete non-`fixed` interior vertices** survived `refreshSegment` when blocks moved closer.

---

## 2. Canonical responsibilities (unchanged)

| Layer | Role |
| --- | --- |
| `wireArrowheads.ts` | Which endpoint gets the arrow |
| `geometry.ts` | Consistent polyline (this fix) |
| SVG renderer | Local tangent via `orient="auto"` at the receiving endpoint |

Arrow **placement** (which end) = semantic. Arrow **drawing direction** = last polyline segment at that end. Reference point for approach is the **outer port anchor** (guided circle lead / hit target), not the circle centre.

---

## 3. `Waypoint.fixed` policy (established)

**Prior use:** Only in `autoRoute` / `simplifyOrthogonal` — waypoints with `fixed: true` are not collapsed as redundant collinear bends. **Wire tool did not set `fixed` before this fix.**

| Vertex kind | `fixed` | Normalisation |
| --- | --- | --- |
| Auto helper / pinTerminal elbow | `false` (default) | May slide, collapse, or remove |
| Wire-tool interior bend | `true` after commit | Protected from backtrack removal |
| Span drag / add corner | `true` on affected bends | Protected |
| Port endpoints | — | Follow `pinTerminal` anchors |
| `translateSegmentGeometry` | Preserved on copy | Stub translation unchanged |

`fixed` means **user intent**, not immovable in space — rigid stub translation and block move still translate geometry.

**G3 (30 Nov 2026):** Group drag uses `moveBlocksGroup` so interior `fixed` bends on manual Port↔Port wires rigid-translate when **both** endpoint blocks move together. Partial single-block moves keep `pinTerminal` semantics. See `d5d0-opt21-g3-fixed-waypoint-group-translate.md`.

---

## 4. Implementation summary

| Change | File |
| --- | --- |
| `pinTerminal`: slide adjacent bend **before** `aligned` early-exit | `geometry.ts` |
| `normalizeManualWireGeometry`: drop consecutive duplicates; remove **non-fixed** terminal backtrack (dot product of last two edges &lt; 0) | `geometry.ts` |
| Called at end of `refreshSegment` for `manual` routes | `geometry.ts` |
| `stampUserFixedVertices` after `commitWire` | `nets.ts` |
| `markInteriorSpanFixed` on `moveSpan`; `addCorner` marks interiors | `nets.ts` |
| `setBlockFields`: skip `refreshAll` when geometry unchanged (no spurious undo) | `edit.ts` |
| Selfcheck block **P5c-Fix** | `selfcheck.ts` |

**Persistence:** Normalisation runs on **load/refresh** in memory. **BPSK full** JSON re-exported after accept (`seg_d6d60a4a9ce8` LO wire: 3 → 2 points). Sender pair unchanged.

---

## 5. Limitations

- Collinear **non-fixed** interior points are **not** auto-collapsed on refresh (avoids disturbing multi-bend resize wires); only **terminal backtrack** and duplicates are handled.
- Legacy sheets without `fixed` on intentional bends may still normalise if misclassified as helpers — re-save after editing bends, or drag span to mark `fixed`.
- Option B (degenerate-edge-only) not needed beyond duplicate removal.

---

## 6. Automated verification

```bash
cd diagram-lab
npm run selfcheck   # includes P5c-Fix tests
npm run check
npm run verify:bpsk2-ref
```

Selfcheck **P5c-Fix** asserts removal of **obsolete terminal backtrack**, **idempotence**, **stable waypoint count** under repeated `moveBlock`, and save/load refresh — **not** preservation of exact coordinates or user `fixed` bends. **Manual acceptance** must confirm coordinates, orthogonal legs, and protected corners where listed below.

---

## 7. Acceptance policy (clarified)

| Behaviour | Verdict |
| --- | --- |
| Arrow **geometric** direction changes because the **actual** terminal wire approach changed (e.g. oscillator below vs above mixer anchor) | **Correct** |
| Arrow flips due to **obsolete redundant non-fixed** helper vertex (unintended backtrack) | **Defect** (fix target) |
| Arrow follows intentional **U-route** or multi-bend **fixed** path | **Correct** |
| Arrow **opposes** the visible last segment at the receiver (wire and arrow disagree) | **Defect** |
| Port **directions** change when only moving blocks | **Defect** |

**Pass criterion:** No **unjustified** flip from degenerate or stale terminal geometry. **Justified** geometric reversal when the user’s routing genuinely approaches the anchor from the other side is **allowed**.

---

## 8. Final user acceptance (7/7)

Record **Pass / Fail / Open** and short notes. Maps to §9 policy; numbering may differ from earlier draft M1–M7 labels.

| # | Step | Pass? | Notes |
| --- | --- | --- | --- |
| 1 | Open **BPSK full** — LO arrow on input end; **no** unjustified backtrack on load | ✓ | M1 |
| 2 | Move oscillator **vertically** — arrow may flip with real approach change; **no** orphan-helper flip | ✓ | M2 |
| 3 | Move oscillator **sideways** — orthogonal run; arrow follows **last edge** | ✓ | M3 |
| 4 | Cross anchor Y **multiple times** — no extra/obsolete bends; **stable** polyline (coords + count) | ✓ | M4 |
| 5 | Deliberate **U-route** — `fixed` bends kept; local arrow correct | ✓ | M5 |
| 6 | **Undo / Redo** after edits — geometry exactly restored | ✓ | M6 |
| 7 | **Save / Load** — wire shape and arrow direction preserved (re-save optional) | ✓ | M7 |

**All seven Pass** required before close-out (§10). Automated suite is necessary but **not sufficient**.

---

## 9. Expected behaviours (reference)

| Focus | Expected |
| --- | --- |
| Oscillator **below** mixer anchor | Straight or simple run; arrow **up** along approach |
| Oscillator **beside** mixer | Orthogonal legs; arrow = local last segment |
| Oscillator **above** anchor | Geometric arrow flip **allowed**; Out→In unchanged |
| Repeated anchor crossings | No accumulating helpers; idempotent normalisation |
| U-route / user bends | Protected when `fixed`; no renderer override |

**Stability:** Native SVG `orient="auto"` only — supports **D5e** and path animation without a second arrow model.

---

## 10. Close-out sequence (after §8 all Pass)

| Step | Action | Status |
| --- | --- | --- |
| A | P5c-Fix implementation | **Done** |
| B | `selfcheck` / `check` / `verify:bpsk2-ref` | **Green** |
| C | §8 manual acceptance | **7/7 Pass** |
| D | BPSK full JSON (normalised LO) | **Done** — PNG refresh optional (see [BPSK 2 §2](diagram-lab-pilot-a2-bpsk-demonstrator-2.md)) |
| E | Git checkpoint | **Done** (close-out commit) |
| F | **D5d** measure-first campaign | **Readiness** — [report](d5d-readiness-report-2026-11-28.md); await package-1 freigabe |

**D5d entry (no optimisation yet):** Separate measurements to attribute ~50-block practical limit vs ~1000-block load failure — Vue Flow, reactivity, history, `refreshAll` / global geometry — per [D5d prep §4.2](d5d-large-diagrams-prep.md). **P5e**, **presets**, **D5e**, **D5f** remain gated.

After user records §8 passes: update §8 table + set **Status** at top to *Accepted*; then execute D–F on user request only.