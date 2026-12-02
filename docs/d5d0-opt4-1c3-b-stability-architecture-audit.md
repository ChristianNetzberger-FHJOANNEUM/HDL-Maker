# D5d.0-OPT-4.1c.3-B-S — Stability and Architecture Audit

**Status:** Stability baseline audit **closed (documentation)** — **no production fix applied** (per assignment).  
**User acceptance:** PB10 **FAIL** (wire drawing); PB1–PB9 PASS; PB11–PB15 pending.  
**Package B:** **not approved** — timing / closeout / package C **suspended**.  
**Reproduction artifact:** `C:\Users\net\Downloads\my-test2.json` (user original, unchanged); read-only copy at `diagram-lab/audit-evidence/my-test2.json`.

---

## 1. Executive summary

| Question | Finding |
| --- | --- |
| Is PB10 a **package B–specific** regression? | **No evidence.** `git diff fb99336..working-tree` does **not** modify wire tool, `onPointerDown` wire path, or `acceptWire`. Idle capture touches block-drag only. |
| Is PB10 reproduced in **agent automation**? | **Partially.** Production builds at **B (uncommitted)** and **fb99336** behave **identically** in wire probes; user manual failure not fully replicated with port-accurate interaction. |
| Is the **cumulative optimization architecture** broken? | **Risks identified** around **scoped presentation lifecycle** and **pointer ownership** (ports vs world SVG), not a proven systemic collapse. |
| Geometry in `my-test2.json` causes PB10? | **No evidence.** Canonical endpoint audit shows **0** misalignments at ε=0.02; user Finding A does not match production `portAnchor`. |
| Classification | **B** (missing / inconsistent lifecycle & interaction contracts) **+ D** (need user T1–T3 and port-accurate repro). |

**Recommendation (architectural review):** **Freeze package B merge**; do **not** start package C; investigate PB10 with user T1–T3 before any Fix2; add **permanent cross-operation stability** gate; consider **tool-switch / gesture-end invalidation contract** for scoped presentation (design correction, not a cache workaround).

---

## 2. Reproduction and runtime observation

### 2.1 User-reported failure

- Wire tool active; status shows wire-drawing hints (UI mode correct).
- Wire creation **not operational** during manual acceptance (PB10).
- Prior steps PB1–PB9 (block drag family) **passed** — failure appears when switching to **heterogeneous** operation (wire after edit session).

### 2.2 Agent tests (requested T2 / T3 / drag→wire)

| Test id | Scenario | Result (production `vite preview`, C2E driver) |
| --- | --- | --- |
| T2 | Fresh load `my-test2.json` → wire | **No new segment** in bounded harness (`segmentDelta: 0`); no `polyline.preview`; status remains default wire hint |
| T3 | C/10 recipe → wire | Same |
| — | Block drag → wire (`my-test2`) | Same; `scopedPresentationActive: false` after drag in harness |
| — | Five-block fixture variants | Same |

**Artifacts:**

- `diagram-lab/benchmark-results/d5d0opt41c3b-stability-audit-2026-12-01.json` (build label: current working tree)
- Same filename under `.worktrees/fb99336-stability/diagram-lab/benchmark-results/` (checkpoint **fb99336**)

**Checkpoint comparison:** **No behavioral difference** between **fb99336** and package B working tree on these cases.

### 2.3 Wire mouse probe (deeper)

Script: `diagram-lab/scripts/d5d0opt41c3b-wire-mouse-probe.ts`

- Loaded `my-test2.json`: **21** canonical segments, **21** `svg.world polyline.wire` rendered (presentation **not** empty).
- Real `mouse.click` after wire tool: **no** draft preview, segment count unchanged.
- `elementFromPoint` at naive block-edge aim: hits **`TEXT`** (label/stacking), not `svg.world` — automation did not snap to port anchors.

**Interpretation:** Harness failure does **not** prove user manual failure, but shows **pointer-target fragility** on dense diagrams. User tests T1–T3 remain **critical**.

### 2.4 Console errors

- **Zero** uncaught page errors in stability audit and wire probe on both builds.
- PB10 is **not** explained by an obvious `ReferenceError` (contrast OPT-4.1c.3-A Fix1).

### 2.5 Failure class (model vs presentation vs input)

| Class | Evidence |
| --- | --- |
| Input not delivered | **Plausible** when clicking block **port chrome** (see §5.3) |
| Guard rejects | `onPortDown` **returns immediately** when `tool !== 'select'` |
| Stale gesture | Not observed in harness (`scoped` false, no `groupDragOrigin` after drag) |
| Model commit fails | **Not reached** in harness (no draft started) |
| Presentation-only | Loaded wires **do** render; **new** wire not tested successfully |

---

## 3. Comparative checkpoint investigation

| Checkpoint | Role | Wire-related diff vs B tree |
| --- | --- | --- |
| **fb99336** (OPT-4.1c.3-A) | Primary compare | **None** on wire paths |
| **B working tree** | User test base | Idle capture + scoped capture reuse only |
| **0f35646 / 202919c / 91b328c** | Not re-run | Use only if port-routing issue predates 4.1c.3-A |

**Method:** Isolated worktree `.worktrees/fb99336-stability` — **no modifications** to main working tree.

**Conclusion:** PB10 is **not attributable to package B diff** on available evidence. If user failure is real in manual session, root cause is **older or orthogonal** (interaction ownership, transient state, dev/prod parity, hit targets).

---

## 4. Saved document geometry (`my-test2.json`)

**Path (original):** `C:\Users\net\Downloads\my-test2.json`  
**Counts (root document):** 6 blocks, 26 ports, 9 nets, 4 junctions, 21 segments, 17 labels; **3** documents in project.

### 4.1 Reference integrity

Programmatic scan: **no** missing port/net/junction/label references among inspected segments.

### 4.2 Finding A — `seg_6cb5c15e1738` / `prt_079679bc3561`

| Source | Endpoint y at port |
| --- | ---: |
| User note (block-local estimate) | **323.956** |
| Saved segment last point | **333.956** |
| **`portAnchor(doc, portId)` (canonical)** | **333.956** |

Full automated endpoint check (`endpointPoint` vs polyline ends, tol **0.02**): **0** violations.

**Conclusion:** Under **canonical** `portAnchor`, Finding A is **not** an invariant violation in the saved file. The 10-unit gap matches **naive** `block.y + height × t` without symbol/instance placement rules. **Cannot** prove when geometry was introduced; **not** linked to PB10.

Script: `diagram-lab/scripts/audit-my-test2-geometry.ts`

### 4.3 Finding B — `seg_2f5be285e404` fixed span P5→P6

- Δx = −30, Δy ≈ −2.8 between consecutive **fixed** points.
- **Permitted** by manual routing (`routed: "manual"`); orthogonality is **not** enforced on arbitrary fixed waypoints in the model.
- **Unrelated** to package B; **not** causal for wire tool failure.

---

## 5. Gesture / cache lifecycle architecture audit

### 5.1 Mechanism matrix (condensed)

| Mechanism | Owner | Cleared on commit | Cleared on cancel | Cleared on tool change | Risk |
| --- | --- | --- | --- | --- | --- |
| Transaction / gesture | `TransactionManager` | `commit` → `rebindAfterProject` | `cancel` → `rebindAfterProject` | `execute` cancels open gesture | Low if rebind always runs |
| Scoped presentation (4.1b) | `scopedPresentationBuckets` | via `rebindAfterProject` | via `rebindAfterProject` | **`chooseEditorTool` does not clear** | **Medium** — stale scoped `wires` if rebind skipped |
| Semantic net arrow (4.1c.3-A) | `gestureSemanticNetArrow` | `clearGestureGeometryContext` | same | N/A (gesture-local) | Low |
| Idle presentation (4.1c.3-B) | `gestureIdlePresentationCapture` | `take` consumes; clear on cancel/clearScoped | `clearIdlePresentationCapture` | not on tool change | Low — **block move only** |
| Wire draft | `wireDraft` ref | `acceptWire` / clear | ESC / `clearUiGestureState` | `chooseEditorTool` clears if leaving wire | Low |

**Package B change:** adds `clearIdlePresentationCapture` to `cancelActiveDocumentGesture` and `clearScopedDiagramPresentation` — **does not** remove scoped clearance on `rebindAfterProject`.

### 5.2 Suspected architectural gap (presentation)

After block-drag preview, `scopedPresentationActive` is cleared on **successful** `rebindAfterProject` (commit/cancel). It is **not** cleared on:

- `chooseEditorTool('wire')` alone
- Any path that leaves `scopedPresentationActive === true` without calling `rebindAfterProject`

If that state occurs, `wires` computed serves **`scopedWires`** (frozen snapshot) while `acceptWire` mutates the model → **new segments invisible** (model vs presentation divergence). This is a **4.1b-class** risk, **not** introduced by B, but **matches** user hypothesis “wire works in model but not shown.”

**Not confirmed** in harness (scoped false after drag). Requires user repro with diagnostics (`document.body.dataset.scopedPresentation`, segment count vs DOM wire count).

### 5.3 Suspected architectural gap (interaction)

**Port pointer ownership:**

```3651:3653:diagram-lab/src/view/DiagramStage.vue
function onPortDown(blockId: string, portId: string, event: PointerEvent): void {
  if (tool.value !== 'select' || event.button !== 0 || resizing.value) return
```

`BlockNode` port buttons **stop propagation** and always emit `port-down`. In **wire** tool, handler **no-ops** — click **never** reaches `onPointerDown` wire path on `svg.world`.

**User-visible effect:** LMB on port **handles** does nothing in wire mode; user must click **world** near port (snap). Dense labels (probe: `elementFromPoint → TEXT`) worsen miss rate.

This is a **systemic interaction contract** issue, not package B. If users predominantly click ports, PB10 may feel like “wire is broken” without a runtime error.

### 5.4 Package B-specific invalidation

Idle snapshot is **irrelevant** to wire drawing (no `onDragStart`). No evidence B corrupts wire state.

---

## 6. Cross-operation transition matrix (bounded automation)

| # | Transition | Automated result (B = fb99336) |
| --- | --- | --- |
| 1 | Fresh load → wire | No segment delta (harness) |
| 2 | Block drag → wire | No segment delta; scoped **false** |
| 3 | Group drag | Not isolated (marquee harness known flaky) |
| 4–6 | Resize / port / duplicate → wire | **Not run** — extend suite |
| 7–9 | Undo/redo / cancel drag → wire | **Not run** |
| 10 | Wire → drag → wire | **Not run** |

**Gap:** Automation lacks **port-accurate** wire clicks and **non-benchmark** URL. User manual protocol required.

---

## 7. Canonical invariants

| Invariant | Status |
| --- | --- |
| Single authoritative model | **Holds** (harness) |
| Transaction ownership | **Holds** in tested paths |
| No gesture after completion | **Holds** in harness after drag |
| Scoped cache bounded to gesture | **Risk** if rebind skipped (§5.2) |
| Port/segment endpoint alignment (canonical) | **Holds** for `my-test2` |
| Presentation vs model | **Holds** for **existing** wires; **unverified** for **new** wire under stale scoped |
| No silent topology change | **Holds** in harness |
| Wire input contract | **Violation / gap**: port chrome not wired to `wireClick` |

---

## 8. Why existing gates missed PB10

| Gate | Coverage gap |
| --- | --- |
| `selfcheck` | Extensive **headless** `wireClick` / `commitWire` — **no** Vue port-button ownership |
| `verify:opt41b-browser` | Block **move** only; **no** wire tool afterward |
| `bench:opt41c1-attribution` | Block drag; **no** wire |
| OPT-4.1c.3-B selfcheck | Idle capture parity only |

**Missing:** **Cross-operation stability** — heterogeneous sequences in **real browser** with port hits and post-gesture state assertions.

---

## 9. Architecture assessment

**Primary classification: B — missing lifecycle / interaction contracts**

1. **Wire-on-port interaction** not integrated with wire tool (port-down select-only).
2. **Scoped presentation** not tied to **editor tool / mode** transitions — relies on rebind side effects.
3. Package **B** changes are **orthogonal** to wire; **do not roll back B alone** without user-confirmed B-specific defect (none found).

**Secondary: D — insufficient evidence** for user exact session (HMR, click target, T2/T3 outcomes).

**Not C (full redesign)** unless investigation proves pervasive stale scoped + gesture desync across operations.

---

## 10. Recommended strategy (no implementation in this audit)

1. **User:** Run T1–T3 from assignment; report console errors and whether click targets are **ports** vs **canvas**.
2. **Do not** ship package B or C until PB10 root cause is **confirmed** and fixed under architectural review.
3. **Targeted correction directions** (for **future** authorized work only):
   - Route **wire tool** port hits to `wireClick` (or forward to world handler) — **interaction contract**, not a cache.
   - On **tool change** or **gesture end**, assert `clearScopedDiagramPresentation()` when leaving scoped block-drag — **invalidation contract**.
   - Optional diagnostic: dev-only assert `!scopedPresentationActive` when `tool === 'wire'` and `!isGesturing`.
4. **Permanent regression:** `npm run verify:cross-op-stability` (thin script) — minimal cases: fresh wire, drag→wire, undo→wire, assert segment delta + `scopedPresentation` + zero page errors + port-click path.

---

## 11. Deliverables produced

| Item | Location |
| --- | --- |
| This audit | `docs/d5d0-opt4-1c3-b-stability-architecture-audit.md` |
| Stability audit JSON | `diagram-lab/benchmark-results/d5d0opt41c3b-stability-audit-2026-12-01.json` (+ fb99336 worktree copy) |
| Geometry audit script | `diagram-lab/scripts/audit-my-test2-geometry.ts` |
| Cross-op audit script | `diagram-lab/scripts/d5d0opt41c3b-stability-audit.ts` |
| Wire probe script | `diagram-lab/scripts/d5d0opt41c3b-wire-mouse-probe.ts` |
| Evidence copy | `diagram-lab/audit-evidence/my-test2.json` (copy of user file) |

**Not done (per stop order):** production fix, package B timing, package C, commits, pushes.

---

## 12. Awaiting architectural review

Confirm user T1–T3 results, then decide:

- **Fix interaction contract** (port + scoped lifecycle) vs broader simplification of scoped presentation;
- Whether to **revert** idle capture (B) preemptively or only after confirmed regression;
- Adoption of **cross-operation stability** as fifth quality gate.

---

## 13. Update — spatial wire failure (user evidence)

### 13.1 User observation

Wire drawing works in roughly the **upper** canvas region and fails in the **lower** region. Screenshot shows a **dashed blue wire preview** in the working zone — the wire pipeline is **not globally disabled**.

This pattern is **inconsistent** with port-only routing or package-B idle capture as the sole explanation.

### 13.2 Root cause candidate (DOM evidence — **not yet fixed**)

Production-build probe (`d5d0opt41c3b-spatial-wire-probe.ts`) with `my-test2.json` and wire tool active:

| Layer | Client rect (representative) |
| --- | --- |
| `.stage` / `.vue-flow__pane` | ~1160×692 px (full stage column) |
| `svg.world` (transformed) | ~911×544 px, **vertical extent ends ~283 px above stage bottom** |

**Gap:** stage bottom − world bottom ≈ **283 px** on lower stage area.

In that lower band, `document.elementsFromPoint` hits **`vue-flow__pane`** (DIV), **not** `svg.world`. Pointer events for wire tool (`onPointerDown` on `svg.world`) **do not run** there.

Rows with stage fraction **Y ≥ ~0.76** had **0/5** sample points inside the world SVG’s reported client bounds (package B probe).

**Matches user report:** upper half ≈ inside world hit target; lower half ≈ vue-flow pane only.

**Mechanism (hypothesis):** CSS sets `svg.world` to `position: absolute; inset: 0; width/height 100%`, but after viewport `transform`, **getBoundingClientRect** (and effective hit testing) tracks the **transformed content box**, not the full stage. Vue Flow pane remains full-size underneath and receives clicks in the uncovered band.

This is a **hit-target / stacking** defect, **not** package B scoped capture.

### 13.3 Spatial probe artefacts

| Build label | Artifact |
| --- | --- |
| package-B-uncommitted | `benchmark-results/d5d0opt41c3b-spatial-wire-probe-package-B-uncommitted-2026-12-01.json` |
| fb99336 | `benchmark-results/d5d0opt41c3b-spatial-wire-probe-fb99336-2026-12-01.json` |
| 0f35646 | `benchmark-results/d5d0opt41c3b-spatial-wire-probe-0f35646-2026-12-01.json` |
| 202919c | `benchmark-results/d5d0opt41c3b-spatial-wire-probe-202919c-2026-12-01.json` |
| 91b328c | `benchmark-results/d5d0opt41c3b-spatial-wire-probe-91b328c-2026-12-02.json` |
| d68b185 | `benchmark-results/d5d0opt41c3b-spatial-wire-probe-d68b185-2026-12-02.json` |

**Probe caveat:** early probe version marked “draft started” on bogus status (`Select.`, `Segment moved.`). Correct interpretation uses **`polyline.preview`**, world-bounds inclusion, and status text — not raw `draftHint` alone.

### 13.4 Clicks on populated diagram

Where the stack hits `svg.world` children (`.hit` polylines, labels), wire mode may still **not** start a draft; instead segment drag / label handlers consume the event (e.g. status `Segment moved.`). Dense lower diagrams exacerbate the problem.

---

## 14. Historical checkpoint comparison (spatial layout)

Bottom **gap below `svg.world` client bounds** measured at (magnitude depends on bench chrome; mechanism identical):

| Checkpoint | Package | Spatial gap repro | Notes |
| --- | --- | --- | --- |
| **package B** (working tree) | 4.1c.3-B WIP | **Yes** | Idle capture unchanged vs A |
| **fb99336** | 4.1c.3-A | **Yes** | Identical layout numbers |
| **0f35646** | 4.1b scoped publication | **Yes** | Identical layout numbers |
| **202919c** | 4.1a local mutation restore | **Yes** | Identical layout numbers |
| **91b328c** | OPT-3.2 closeout | **Yes** (~247 px gap) | File-input load probe `2026-12-02` |
| **d68b185** | pre–perf campaign | **Yes** (~247 px gap) | Same probe; no C2E driver |

**Earliest affected (fact):** **d68b185** and **91b328c** — defect **predates OPT-4** (same pane-band mechanism as later checkpoints).

**Package B:** **not** the introduction point for spatial wire failure.

**c31fbc2:** not probed (no worktree this session — add if needed).

---

## 15. Stable architecture evaluation (50-block goal)

| Checkpoint | Function / interaction | Arch. simplicity | Perf @50 blocks | Spatial gap |
| --- | --- | --- | --- | --- |
| **d68b185** | Pre–OPT-3.2 campaign stack | **Highest** | Adequate for C50 | **Yes** (~247 px) |
| **91b328c** | OPT-3.2 geometry incrementals | **High** | Good for C50 | **Yes** (~247 px) |
| **202919c – fb99336** | OPT-4.1 presentation path | Medium | Good for C50 | **Yes** (~283 px) |
| **B (working tree)** | A + idle snapshot (WIP) | Lower | Good for C50 (not C200 goal) | Same as **fb99336** |

**Recommended development baseline (stability-first, for architectural approval):**

**Option A (preferred):** Retain **`fb99336`** as accepted functional baseline; implement **interaction-layer correction** (see companion [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md) §4). **Do not rollback** — rollback does **not** remove the spatial defect.

**Option B:** Roll back and cherry-pick — **not recommended** given pre-OPT-4 reproduction.

**Option C:** Simplify OPT-4.1 presentation mechanisms on current tip while keeping **fb99336** behaviour — only after A’s interaction fix is specified.

Package **B** remains **frozen**; lack of PB10 attribution does not require keeping idle snapshot.

Retain **docs**, **benchmark scripts**, **audit artifacts** on current inventory branch regardless of baseline choice.

---

## 16. Safe rollback / parallel development (no execution)

### 16.1 What to preserve

| Asset | Action |
| --- | --- |
| Current `main` @ `84b3f26` + commits | Keep; documents + inventory |
| Uncommitted package B | Stash or `git worktree` copy (already have full tree) |
| Worktrees | `.worktrees/fb99336-stability`, `0f35646-stability`, `91b328c-stability`, `d68b185-stability`, `opt41a` @ 202919c |
| `my-test2.json` | User original untouched; `audit-evidence/` copy |
| Benchmark JSON | All under `diagram-lab/benchmark-results/` |

### 16.2 Suggested workflow (after authorization only)

1. `git worktree add ../HDL-Maker-stable-91b328c 91b328c` (or chosen SHA).
2. New branch `stable/diagram-editor-2026-12` from that worktree.
3. Port **selective** docs/scripts from `main` (no cherry-pick of OPT-4.1b+ presentation files).
4. Package B implementation stays on current worktree for later replay **if** architecture approves.

**Explicitly forbidden without approval:** `git reset --hard`, rewriting history, dropping benchmark assets.

### 16.3 Targeted correction vs rollback

| Approach | When |
| --- | --- |
| **Targeted fix** | If product owner accepts **one** layout/interaction fix: full-stage wire hit layer (or world SVG fixed to stage bounds) + wire-mode port forwarding — **no new cache** |
| **Rollback branch** | If you want zero risk from OPT-4.x stacks while fixing fundamentals |

Both are compatible with keeping learned perf knowledge in docs for later.

---

## 17. Revised classification

| ID | Assessment |
| --- | --- |
| **A** | Isolated port-routing gap (wire tool vs port buttons) — still valid but **insufficient** for spatial symptom |
| **B** | **Primary:** presentation/viewport **hit-target contract** broken between `svg.world` and Vue Flow pane (≥ 202919c) |
| **C** | Scoped/idle caches — secondary risk for model vs presentation, **not** spatial split cause |
| **D** | Reduced — spatial evidence is strong; exact dev/HMR role still optional |

**Package B:** **Retain in abeyance** — not a rollback driver. Spatial defect is **not** introduced by B idle capture.

---

## 18. Updated deliverables

| Item | Location |
| --- | --- |
| Spatial wire probe | `diagram-lab/scripts/d5d0opt41c3b-spatial-wire-probe.ts` (file-input fallback for legacy checkpoints) |
| Spatial JSON (per checkpoint) | `diagram-lab/benchmark-results/d5d0opt41c3b-spatial-wire-probe-<label>-2026-12-0*.json` |
| Architecture roadmap | [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md) |
| Worktrees (local) | `c:\_Git\HDL-Maker\.worktrees\*-stability` |

**Still not done:** production fix, rollback execution, commit, push.

---

## 19. Final historical comparison (2026-12-02)

| Metric | d68b185 | 91b328c | fb99336 / B |
| --- | --- | --- | --- |
| `gapBottomPx` | ~246.6 | ~246.6 | ~283 |
| Points outside `svg.world` (30-grid) | 14 | 14 | 14+ (same row pattern) |
| Lower rows (Y≥0.76) outside world | 5/5 | 5/5 | 5/5 |
| Top hit `vue-flow__pane` | 28/30 | 28/30 | 25/30 (prior run) |

**Conclusion:** Wire interaction failure from **incomplete hit coverage** is **independent of OPT-4** and **independent of Package B**.

---

## 20. Baseline decision record (pending user approval)

| Question | Answer |
| --- | --- |
| Is Package B responsible for PB10 spatial symptom? | **No** |
| Is OPT-4.1b responsible? | **No** (gap at 91b328c) |
| Did defect exist before OPT-4? | **Yes** (d68b185, 91b328c) |
| Is rollback necessary for wire fix? | **No** |
| Recommended baseline | **fb99336 + interaction fix (Option A)** |

Full rationale: companion roadmap §2–§4.

---

## 21. Pointer ownership — audit cross-reference

Canonical contract and correction options are documented in the companion roadmap **§4** (stage router vs full-coverage surface vs SVG geometry). This audit retains DOM measurements in **§13**; implementation **explicitly deferred**.

---

## 22. Awaiting explicit architectural approval

Before any implementation:

1. Approve baseline **A** vs **C** (§20).
2. Approve interaction strategy (roadmap §4.3).
3. Unfreeze Package B only after INT-1 gate passes.

Until then: **no production changes**, **no Package B merge**, **no rollback**.