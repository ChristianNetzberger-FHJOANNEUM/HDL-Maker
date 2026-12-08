# Diagram Lab — Stability Baseline, Pointer Contract, and Safe Extensibility Roadmap

**Status:** Stabilization **complete** (2026-12-02). Baseline **fb99336 + INT-1/INT-14**; **WS1** (`4c30b97`); **H1a** (`6167c11`); **G0**; **G1/G2 + Fix1–Fix3** accepted — [diagram-lab-g1-g2-acceptance.md](diagram-lab-g1-g2-acceptance.md) (local checkpoint, closeout matrix PASS); **PLD0** prioritized next (HTML lab pilot); **S1/S2** deferred — [diagram-lab-mixed-selection-architecture.md](diagram-lab-mixed-selection-architecture.md); **UR0** design reuse [diagram-lab-universal-design-reuse-and-macro-library-architecture.md](diagram-lab-universal-design-reuse-and-macro-library-architecture.md); **FC1** (fragment completeness) optional after G2 sign-off; **ML1** after G2 + UR0 rules; **WS2** spec [diagram-lab-ws2-editing-context-architecture.md](diagram-lab-ws2-editing-context-architecture.md). Package B **archived** outside `src/`. Performance **suspended** (C50). **W1** manual **16/18**; automated stub check PASS (lower-band inconclusive preserved). **L1a/L2a** accepted.  
**Companion audit:** [d5d0-opt4-1c3-b-stability-architecture-audit.md](d5d0-opt4-1c3-b-stability-architecture-audit.md) (§13–§22).  
**Evidence:** `diagram-lab/benchmark-results/d5d0opt41c3b-spatial-wire-probe-*-2026-12-0*.json`, `diagram-lab/audit-evidence/my-test2.json`.

Legend: **Fact** = measured or code-backed; **Hypothesis** = plausible, needs fix verification; **Recommendation** = proposed decision; **Future** = not scheduled.

---

## 1. Revised quality priorities (product order)

| Priority | Goal | Practical bar |
| --- | --- | --- |
| **1** | Architectural stability | Canonical model operations, consistent interaction states, bounded regression gates |
| **2** | Core editing maturity | Professional wire editing on the full visible canvas |
| **3** | Safe composable extensibility | New features as composed model transactions, not ad-hoc view patches — [Command API vision](diagram-lab-programmable-drawing-and-command-api-vision.md); future geometric tools [supplement](diagram-lab-extensible-geometric-authoring-architecture-supplement.md) |
| **4** | Sufficient performance | Fluent editing at **~50 blocks** per active sheet / hierarchy level |

**Recommendation:** Suspend further **very large diagram** optimisation (C200-scale campaigns). Keep performance knowledge in docs; do not trade stability for marginal drag-path gains.

### 1.1 Architecture First – Pre-Production Freedom

**Fact:** No shipped Diagram-Lab-native document base yet requires internal backward compatibility or parallel “legacy” UI stacks for their own sake.

| Class | Treatment |
| --- | --- |
| **Functional stability** | **Required** — accepted milestones, gates 1–21+, undo/redo, transact preview/commit/cancel, HDL semantics, import of external designer libraries |
| **Internal implementation continuity** | **Not required** — data shapes, module boundaries, and inspector mechanisms may be **replaced or unified** when a preflight shows lower long-term complexity |
| **Regression tests** | Assert **intended behaviour**; fixtures may change with freigabe’d architecture shifts; **no** weakening tests to mask regressions |
| **True external compatibility** | HDL Designer import and (later) agreed public APIs — separate decisions |

Preflights should ask whether parallel mechanisms (e.g. block appearance vs path appearance) are **still optimal** or **historical forks** — see checklist in [diagram-lab-ua1c.3b-architecture-preflight.md](diagram-lab-ua1c.3b-architecture-preflight.md) §16. Strategic framing: [diagram-lab-strategic-vision.md](diagram-lab-strategic-vision.md) (Architecture First).

**Future:** When real production documents exist, introduce explicit **format versioning / migration** policy — timing not fixed here.

---

## 2. Stable baseline recommendation

### 2.1 Decision

**Recommendation A — Retain accepted production checkpoint `fb99336` (OPT-4.1c.3-A) as the architectural baseline and correct the spatial interaction defect with a targeted interaction-layer fix.**

Rollback to `91b328c` or `d68b185` is **not justified** by PB10 or spatial wire evidence (see §3).

### 2.2 Evidence summary

| Checkpoint | Role | Spatial gap (fact) | PB10 / Package B |
| --- | --- | --- | --- |
| **d68b185** | Pre–perf campaign | **~247 px** bottom band outside `svg.world` client bounds | N/A (no B stack) |
| **91b328c** | OPT-3.2 closeout | **Same ~247 px** | N/A |
| **202919c** | OPT-4.1a | **~283 px** (earlier probe) | N/A |
| **0f35646 → fb99336** | Scoped presentation era | **~283 px** | Wire paths **unchanged** vs B tree |
| **B (uncommitted)** | Idle presentation capture WIP | Same gap as **fb99336** | **No wire-path diff** vs A |

**Fact:** Automated spatial probes on **2026-12-02** with `my-test2.json`, wire tool, viewport after load:
- `91b328c` and `d68b185`: `gapBottomPx` ≈ **246.6**; **14/30** sample points outside world bounds; **28/30** top hit = `vue-flow__pane`.
- Later checkpoints: `gapBottomPx` ≈ **283** (bench workspace chrome; same mechanism).

**Fact:** The defect **predates OPT-4** (present at **d68b185** and **91b328c**).

### 2.3 Options compared

| Option | Advantages | Disadvantages | Risks |
| --- | --- | --- | --- |
| **A — Stay on `fb99336` + fix interaction** | Keeps OPT-3.x/4.1a geometry and scoped presentation investments; fix is local | Must implement and gate interaction contract | Fix wrong layer → recurrence |
| **B — Roll back to `91b328c` / `d68b185`** | Simpler gesture/cache stack | **Does not remove spatial gap**; loses 4.1x editing/perf work | False confidence; merge pain |
| **C — Simplify mechanisms on current tip** | Could drop idle snapshot while keeping A baseline | Requires explicit arch approval per mechanism | Partial simplification without wire fix fails acceptance |

### 2.4 Package B (separate decision)

**Fact:** No demonstrated Package B regression on wire code paths vs `fb99336`.  
**Recommendation:** **Remain frozen** (not approved). Absence of PB10 attribution **does not** obligate retaining idle gesture snapshot; if baseline **A** is approved, **re-evaluate B** only after spatial wire + cross-operation gates pass — adopt, defer, or drop based on measured benefit at C50, not C200.

---

## 3. Historical spatial wire investigation (complete)

### 3.1 Mechanism (hypothesis → strongly supported)

Two responsibilities are conflated in the DOM stack:

- **`svg.world`** — diagram geometry, wire tool handlers (`onPointerDown`), hits on segments/junctions.
- **`.stage` + Vue Flow pane** — full visible canvas; pan, block drag, marquee.

**Fact:** `worldStyle` applies `translate` + `scale` to **`svg.world`** (and `world-grid`). After **fit view**, `getBoundingClientRect()` on `svg.world` is **smaller** than `.stage` / `.vue-flow__pane`, leaving a **lower band** (and partially upper band) where `elementFromPoint` returns the **pane DIV**, not the world SVG.

Wire mode sets `pointer-events: auto` only on `svg.world.drawing` — clicks in the uncovered band **never** invoke `onPointerDown`.

### 3.2 Checkpoint table (updated)

| Checkpoint | Load method | Artifact |
| --- | --- | --- |
| package-B, fb99336, 0f35646, 202919c | C2E `openProjectJson` | `*-2026-12-01.json` |
| **91b328c** | File input (`SPATIAL_USE_BENCH=0`) | `d5d0opt41c3b-spatial-wire-probe-91b328c-2026-12-02.json` |
| **d68b185** | File input | `d5d0opt41c3b-spatial-wire-probe-d68b185-2026-12-02.json` |

**Conclusion (fact):** Spatial interaction defect **exists before OPT-4**; OPT-4.1b+ **did not introduce** the bottom-band gap (may have changed magnitude slightly with layout/chrome).

### 3.3 Manual verification (optional)

For any checkpoint worktree:

1. `cd diagram-lab && npm run build && npx vite preview --port 417x`
2. Open editor, **Load** `audit-evidence/my-test2.json`
3. **Wire** tool → open DevTools console:

```javascript
const s = document.querySelector('.stage').getBoundingClientRect();
const w = document.querySelector('svg.world').getBoundingClientRect();
console.log({ gapBottom: s.bottom - w.bottom, gapTop: w.top - s.top });
```

4. Click lower empty canvas: if status stays non–wire-hint and no `polyline.preview`, pane is consuming the event.

Probe driver: `diagram-lab/scripts/d5d0opt41c3b-spatial-wire-probe.ts` (file-input fallback when C2E lacks `openProjectJson`).

---

## 4. Pointer interaction ownership contract

### 4.1 Current ownership (fact)

| Surface | Attach point | Primary responsibilities |
| --- | --- | --- |
| **`.stage`** | `DiagramStage` root | Marquee (`onStagePointerDown`), context menu, wheel zoom, tabindex focus |
| **`.vue-flow__pane`** | Vue Flow | Pan (tool/space/MMB), receives events **under** uncovered world bounds |
| **`svg.world-grid`** | sibling | Paint-only grid; `pointer-events: none` |
| **`svg.world`** | sibling above VF (z-index 2) | Wire / port / freehand draft; segment/junction/bend/free-end hits |
| **Block nodes** | Vue Flow children | Block drag, resize, **port-down** (select tool only) |
| **Window** | capture listeners | Port drag, some gesture moves |

**Coordinate pipeline (fact):** `clientToWorld` / viewport state shared with `worldStyle` transform.

**Pointer capture (fact):** Used on world SVG, segment hits, free-end drag, port drag — tool-specific.

### 4.2 Expected contract (recommendation)

For the **entire visible editing canvas** (independent of zoom, pan, window size, diagram extent):

1. **Diagram tools** (`wire`, `port`, `freehand`) must receive **primary pointer down** on empty canvas anywhere inside `.stage` client bounds.
2. **World SVG** remains authoritative for **rendering** transformed geometry; **interaction** must not depend on transformed SVG client box covering the stage.
3. **Select tool:** blocks and ports keep current ownership; marquee on empty stage; wires/junctions on world hits.
4. **Pan:** unchanged — viewport pan must not cancel wire draft (existing D5b.5b rule).
5. **Port in wire mode:** connectivity must be reachable without forcing select tool (known gap: `onPortDown` gates on `tool === 'select'`; `BlockNode` stops propagation) — **orthogonal** to spatial gap, both affect PB10-like reports.

### 4.3 Correction strategies (not implemented)

| Strategy | Idea | Fits existing arch? | Notes |
| --- | --- | --- | --- |
| **Stage-level routing** | On `.stage` pointerdown, if tool is wire/port/freehand and target is pane/empty, forward to same logic as `onPointerDown` with `clientToWorld` | **Yes — simplest** | Reuses handlers; explicit tool guard |
| **Full-coverage interaction surface** | Absolute `inset:0` layer (div or svg) with `pointer-events:auto`, **no** viewport transform on element; inverse transform only in math | **Yes** | Decouples hit box from painted world transform |
| **SVG hit geometry fix** | e.g. oversized transparent rect in untransformed space | Partial | Transform on parent still shrinks client rect unless structure changes |

**Recommendation:** Prefer **stage-level routing** or **dedicated interaction surface** over more presentation caching. **Do not** add new caches to mask missed events.

Compare against: pan, zoom, selection, block drag, port drag, wire editing, scoped presentation — no change to model commit paths required for the fix.

---

## 5. Core editing maturity inventory (wire)

Status key: **Verified** (selfcheck/docs/acceptance) · **Partial** · **Defect** · **Planned** · **Missing**

| Capability | Status | Notes |
| --- | --- | --- |
| Port-to-port wire creation | **Verified** | `wireClick` + `commitWire`; selfcheck |
| Port-to-free stub (finish) | **Verified** | S5a / D5c.5 double-click / `finishFree` |
| Continue open stub in **Wire** tool from existing free end | **Accepted (W1)** | [diagram-lab-w1-stub-continuation.md](diagram-lab-w1-stub-continuation.md) |
| Free-end → port connect | **Partial** | S5b.2 snap on **drag**; not same as wire-tool continuation from stub |
| Stub-to-stub connection | **Partial** | By-name / unique net rules; no single-gesture stub merge in wire tool |
| Branching from existing segment | **Partial** | Junction model + placement; wire tool commits to junction/port — **branch UX** not fully documented as wire-tool flow |
| Junction-based connections | **Verified** | `snapTarget` junction hits; selfcheck branch nets |
| Endpoint detachment / reconnect | **Partial** | Free-end **drag** (S5b); no explicit “detach to dangling port” command |
| Segment dragging (orthogonal span) | **Verified** | `onSpanDown` / `spanDrag` |
| Waypoint / bend editing | **Verified** | Bend handles; selfcheck |
| Local wire simplification | **Partial** | `simplifyOrthogonal` in geometry/**autoRoute** paths — **not** exposed as user “simplify this wire” |
| Explicit rerouting | **Partial** | Auto-route on some edits; manual routes preserved (selfcheck) — no dedicated reroute command |
| Snap / hit-testing | **Partial** | P4a gaps on some bend paths; spatial **defect** breaks empty-canvas hits in lower band |
| Draft cancellation / point undo | **Verified** | S5a.1 `undoWireStep`, Esc / Backspace |
| Transactional Undo/Redo | **Verified** | `TransactionManager` + sheet gestures; wire finish = one edit |

**Known defects:** Spatial pane band (**Fact**); wire-mode port click blocked (**Fact**); automation/harness false positives on status text.

**Planned / backlog (docs, not new packages yet):** D5c.7 deferred wire copy; marquee without wires; fit control — see [diagram-editor-usability-backlog.md](diagram-editor-usability-backlog.md).

**Existing S5 work (do not duplicate):** S5a, S5a.1, S5b, S5b.2 — closed or accepted in docs under `docs/d5d0a-s5*.md`.

### 5.1 Incremental wire editing roadmap (future proposals)

Ordered for **stability first**; each item needs interaction + model gate, not presentation-only:

1. **INT-1** — Full-canvas wire tool delivery (blocks acceptance of PB10).
2. **INT-2** — Wire-mode port forwarding (or shared hit router) without breaking port drag in select mode.
3. **W1 / WIRE-1** — Continue existing stub from wire tool (**accepted**).
4. **WIRE-CONN-1** (backlog) — Unify structural connection probes: wire-tool `probeWire` vs select drag `probeConnectFreeEnd` (e.g. self-port). Pre-W1 asymmetry; not a W1 blocker. Target: one canonical probe per operation class.
5. **WIRE-2** — Local simplify command (wrap `simplifyOrthogonal` on selected segment, transactional).
6. **WIRE-3** — Insert block into wire / register + clock (see §6 examples).

---

## 6. Safe and composable feature extensibility

### 6.1 Architectural quality objective

New editor capabilities should **compose** from canonical model operations inside **transactions**, with **interaction** as a thin imperative shell — not one-off view mutations.

### 6.2 Principles vs current implementation

| Principle | Supported today | Needs improvement |
| --- | --- | --- |
| Separation of concerns | Core geometry/nets vs `DiagramStage` | Interaction split across stage/world/VF without contract |
| Information hiding | `commitWire`, `moveBlock`, `TransactionManager` | Presentation scoped caches leak into gesture timing |
| Open-closed | Command-style `edits().execute` | New features often touch `DiagramStage` monolith |
| Command / composite command | `TransactionManager`, gesture begin/commit | Cross-sheet/project rules still awkward (backlog P1) |
| Design by contract / frame conditions | selfcheck-heavy core | Missing **interaction** contracts in CI |
| Transactional editing | Strong on sheet | Tool-switch + presentation lifecycle underspecified |
| Functional core / imperative shell | Core pure functions testable | View still mixes routing + state |
| Property / model-based testing | Bench recipes, some selfcheck | No property tests for pointer→world mapping |

**Recommendation:** Strengthen **existing** `execute` / `transact` paths; **no** parallel command framework.

### 6.3 Evaluation examples (architecture tests)

| Feature | Mutation scope | Invariants | Reusable operations | Interaction |
| --- | --- | --- | --- | --- |
| Continue wire stub | One segment terminal, net id | Orthogonal legs, unique net rules, stub geometry sane | `wireClick` seed, `commitWire` / `placeFreeEnd` | Wire tool hit on free end; **stage router** |
| Simplify wire locally | Segment points | Preserve endpoints & net membership | `simplifyOrthogonal`, `refreshSegment` | Select segment + command; preview gesture |
| Insert block into wire | Blocks, ports, 1–2 segments | No orphan endpoints; by-name policy | `splitSegment`, `linkPorts`, `moveBlock` | Drop on span hit; snap |
| Insert register + clock | Block + 2+ segments | Clock net naming, direction | `placeTemplate`, `commitWire`, hierarchy APIs | Palette + wire tool; hierarchy nav |
| Higher-level patterns | Multi-entity | Component boundaries, bindings | Composed transactions | Wizard or script driver (HDL-Maker / script book) |

---

## 7. Permanent stability verification (proposal)

Bounded **cross-operation** suite (browser + model), run incrementally per feature:

| Sequence | Validates |
| --- | --- |
| Load → wire (upper **and** lower canvas fractions) → cancel | Pointer contract + draft |
| Block move → wire → undo | Scoped presentation reset (if enabled) |
| Resize → port drag → wire | Geometry + interaction |
| Duplication → delete → undo/redo | Transaction stack |
| Hierarchy navigatation → save → reload | Project + sheet identity |
| Zoom 0.5 / 1 / 2 + pan → wire empty click | Spatial grid (fractional stage samples) |

**Tooling:** Extend `d5d0opt41c3b-spatial-wire-probe.ts` metrics (`inWorldBounds`, `paneTopHits`) + existing stability audit script; add **non-bench** load path for all checkpoints.

**Policy:** New feature **contracts** ship with a minimal gate in the same change — not deferred to end of phase.

---

## 8. Open architectural decisions (awaiting approval)

1. Confirm baseline **A** (`fb99336` + interaction fix) vs **C** (simplify caches on current tip).
2. Package B: adopt, defer, or remove idle snapshot after INT-1 passes.
3. Wire-mode port policy: forward events vs dual hit targets on ports.
4. Whether to add explicit **Fit** control as part of stability baseline (usability backlog P1).
5. Execution order: INT-1/INT-2 before any new WIRE-* features.

---

## 9. Restrictions observed

Read-only product code in this review cycle; documentation and audit scripts only. No Package B completion, S3 timing, package C, broad refactor, rollback, commit, or push.

**INT-1 closeout (2026-12-02):** Manual acceptance **14/14 PASS** (INT-14 included). Technical gates: selfcheck, vue-tsc, build, spatial probe, `d5d0-int1-svg-console-check`. See [d5d0-spatial-wire-interaction-correction.md](d5d0-spatial-wire-interaction-correction.md).

**Scientific authoring track (planning only):** [diagram-lab-scientific-content-authoring-vision.md](diagram-lab-scientific-content-authoring-vision.md) — first product milestone **after Phase S** is the six-step **Scientific Authoring Vertical Slice** (save symbol, import SVG/photo, library, portable save, viewer/export). No overlap with INT-1 acceptance.