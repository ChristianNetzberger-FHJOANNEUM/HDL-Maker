# UA1b.3 — GraphicPath object operations (acceptance)

**Parent checkpoint:** `9ccf754c1914b26bc3360203bda473adc130123a` (UA1b.2 accepted)  
**Git checkpoint:** `feat(diagram-lab): complete graphic path object editing and multi-selection workflows` on `main` (immediate parent may be local `grafikpfade` / `c320e36`, not UA1b.2 `9ccf754` alone — UA1b.3 file set is self-contained). **Not pushed.** Hash: `git log -1 --oneline`.

**Status:** **ACCEPTED** — UA1b.3 including Fix1 and Fix2; user manual sign-off **2026-12-05**.

| Phase | Result |
|-------|--------|
| First manual matrix | **44/63** PASS, 7 FAIL, 12 OPEN (historical, preserved below) |
| Fix2 targeted (6 tests) | **6/6** PASS |
| Reduced remaining (R01–R12) | **12/12** PASS |
| **Consolidated acceptance** | **63/63** (traceable mapping — §0.1; not a full re-run of all 63) |

Functional scope delivered: block-like object ops on GraphicPaths (select, move, nudge, resize, clipboard, Ctrl+D, Shift+drag, lock, inspector, vertex edit, history, persistence/SVG); block/textbox/wire/freehand regressions confirmed in R10–R11.

---

## 0.1 Consolidated acceptance mapping (63/63)

**Method:** Original **44 PASS** rows stand. Each **FAIL**, **OPEN**, or blocked item is closed by **Fix1**, **Fix2**, targeted retest, or explicit **UA1b.4 / UA1e** deferral (unchanged scope). No claim that all 63 actions were re-executed sequentially in one session.

| Source | IDs / topic | Resolution |
|--------|-------------|------------|
| Original PASS | A–J matrix (44 items) | **PASS** (preserved from first acceptance) |
| Fix1 + Fix2 | **E03, E04** Shift+drag duplicate | **PASS** — Fix2 block-aligned duplicate drag; user Fix2 **6/6** |
| Fix1 | **F01, F02** inspector / lock discoverability | **PASS** — properties inspector + context menu; **R01** |
| Fix1 + user | **G02, I05** vertex mode regression | **PASS** — `preserveEditMode`; **R06**, **R07**; browser Esc during vertex drag in UA1b.2 smoke |
| Scope | **I04** freehand object edit | **UA1b.4** — not required for UA1b.3; **R11** confirms existing freehand draw/select/delete/undo |
| Original OPEN (12) | Lock, duplicate, vertex, integration, persistence gaps | **PASS** via **R01–R12** + Fix1/Fix2 + automated gates (see historical OPEN list in project notes) |
| Fix2 gate | Shift+drag automation | **PASS** — `d5d0-ua1b3-graphic-path-ops-smoke.ts` (Shift before LMB, single + multi) |

---

## 0.2 First manual acceptance (preserved, 2026-12-05)

Original user report (unchanged):

| Result | Count |
|--------|------:|
| PASS | **44** / 63 |
| FAIL | **7** |
| OPEN | **12** |

Reported failures: **E03, E04** (Shift+drag duplicate), **F01, F02** (lock/inspector discoverability), **G02** + **I05** (vertex mode regression), **I04** (freehand object edit — scope see below).

Scope-clarified tally (user): **6 FAIL**, **13 OPEN** when **I04** is deferred to UA1b.4 (whole-stroke move/copy/resize not required in Fix1).

### Fix1 failure → root cause (code-confirmed)

| ID | Root cause |
|----|------------|
| **E03, E04** | Fix1 partial; **Fix2 closed:** two-phase shift gesture + snap at threshold; collective **north** resize handle above path hit stole Shift+LMB. **Fix2:** `beginGraphicPathBodyDrag(..., 'duplicate')` at stroke down (block parity); unsnapped `clientToWorld`; stroke wins over edge handles; Shift+corner = proportional resize only. **Smoke:** Shift-before-LMB+drag in UA1b.3 ops smoke. |
| **F01, F02** | Lock existed only in toolbar (`data-graphic-path-locked`); **no properties-panel inspector** for paths. **Fix:** minimal `data-graphic-path-inspector` + context-menu Lock/Unlock/Duplicate. |
| **G02, I05** | `onGraphicPathVertexHandleDown` → `focusGraphicPathSelection()` → **`setGraphicPathObjectEdit()`** reset Vtx on every vertex click. **Fix:** `preserveEditMode` + explicit `setGraphicPathVertexEdit()`. |
| **I02** (investigate) | Single preserve-aspect **block** resize used **`resizeBoxUniform`** (square box) instead of **`resizeBoxProportional`**. Import/block chrome geometry is already rectangular (`fitArtworkBlockSize`). **Fix:** `onResizeMove` single-block branch → proportional. Selection chrome follows block `width`×`height` (not changed). |
| **I04** | Missing move/copy/resize for strokes = **UA1b.4**. Fix1 verifies draw/preview/select/delete/undo only (freehand regression gate). |

### Prior smoke gap (why 10/10 missed user failures)

UA1b.3 smoke exercised shift+**click** multi-select, ordinary body **drag** move, copy/paste, and toolbar lock — **not** shift+**drag** duplicate on path body, vertex-click mode preservation, or properties inspector.

---

## 1. Automated regression gates (10/10)

Re-run at **UA1b.3 git checkpoint** — **10/10 PASS** required before commit (UA1b.3 smoke: Shift+drag single/multi; UA1b.2 smoke: vertex drag + **Escape during drag**; `npm run build` before preview smokes).

| # | Gate | Command | Result |
|---|------|---------|--------|
| 1 | TypeScript | `npm run check` | **PASS** |
| 2 | Selfcheck | `npm run selfcheck` | **PASS** |
| 3 | Build | `npm run build` | **PASS** |
| 4 | D5e export + structural | `npm run verify:d5e` | **PASS** |
| 5 | D5e visual + negative | `npm run verify:d5e-visual` | **PASS** (incl. negative PNG gates) |
| 6 | UA1b.1 browser smoke | `npx tsx scripts/d5d0-ua1b-graphic-path-smoke.ts` | **PASS** |
| 7 | UA1b.2 browser smoke | `npx tsx scripts/d5d0-ua1b2-graphic-path-edit-smoke.ts` | **PASS** |
| 8 | UA1b.3 browser smoke | `npx tsx scripts/d5d0-ua1b3-graphic-path-ops-smoke.ts` | **PASS** |
| 9 | Freehand regression | `npx tsx scripts/d5d0-freehand-regression.ts` | **PASS** |
| 10 | G1/G2 workflow | `npx tsx scripts/d5d0-g1g2-group-workflow-check.ts` | **PASS** |

---

## 2. Selection-domain policy (implemented)

State: `selectionDomain: 'blocks' | 'graphicPaths'` in `DiagramStage.vue`.

| Scenario | Behavior |
|----------|----------|
| **Project open** | Domain is **`blocks`** (default ref). No paths selected. |
| **Select a GraphicPath** | Domain → **`graphicPaths`**; block/wire/stroke selection cleared. |
| **Select a block** (node click) | Domain → **`blocks`**; path selection cleared. |
| **Empty canvas click** (small marquee, no shift) | All selections cleared; domain **unchanged** (stays at last domain). |
| **Escape → clear selection** | All selections cleared; domain reset to **`blocks`**. |
| **Sheet switch / navigate** | Block selection restored from view memory (same document) or cleared; paths cleared via `clearGraphicPathSelection()`; domain **not explicitly reset** (see normalize below). |
| **Project replace / rebind** | Block selection filtered to new sheet; `normalizeGraphicPathSelection()` drops missing path ids; if no paths remain selected → domain **`blocks`**. |
| **Marquee** | If domain is **`graphicPaths`**: marquee selects **unlocked** paths intersecting box (shift adds). If **`blocks`**: existing block marquee (unchanged). |
| **Ctrl/Cmd+A** (diagram surface) | If domain **`graphicPaths`**: all **unlocked** paths. If **`blocks`**: all unlocked blocks (OPT-4.0-A3 unchanged). |
| **Discoverability** | No persistent domain badge. **Indirect cues:** Obj/Vtx/Lock toolbar cluster appears only when paths are selected; block chrome vs path stroke selection look different. |

### Intentional path-only marquee (without mixed selection)

1. Click any GraphicPath once (activates **`graphicPaths`** domain), **or**
2. Draw/commit a path (auto-selects new path → domain **`graphicPaths`**), then
3. Click empty canvas once (small marquee clears selection but **keeps** domain), **or**
4. Use **Escape** only if you accept domain returning to **`blocks`** (then repeat step 1).

Then drag a marquee on empty canvas: path-only hits apply.

**Limitation (until UA1e):** Cold start from **`blocks`** domain cannot path-marquee until a path has been selected at least once in that session (unless domain was left on **`graphicPaths`** via step 3).

---

## 3. Lock policy vs blocks (audit)

Closeout aligned GraphicPath with established **block** lock conventions (Alt-select, marquee excludes locked).

| Operation | Locked block | Locked GraphicPath (after closeout) |
|-----------|--------------|-------------------------------------|
| Ordinary click | No selection | No selection |
| **Alt+click** | Select single block | Select single path |
| Shift+click | Toggle in block set | Toggle in path set (locked paths can be in set for lock UI) |
| Marquee | Skips locked | Skips locked |
| Select All | Skips locked | Skips locked |
| Move / resize / vertex | Blocked | Blocked |
| Delete / nudge | Blocked | Blocked (only unlocked ids deleted) |
| Copy | Allowed | Allowed (locked paths in fragment) |
| **Ctrl/Cmd+D duplicate** | Duplicates all selected blocks (copies lock flag) | **All selected paths** (Fix1 — copies lock flag; originals unchanged) |
| Shift+drag duplicate | Unlocked drag members | **All selected paths** in duplicate gesture; locked originals never move |
| Paste / duplicate instance | Preserves `locked` on new instances | Preserves `locked` on pasted copies |
| Unlock | Inspector / toolbar | Toolbar Lock checkbox |

### Mixed locked + unlocked path selection

| Operation | Behavior |
|-----------|----------|
| Move / nudge / resize preview | **Unlocked members only** |
| Delete | **Unlocked only**; message if none deletable |
| Copy | **All** selected paths (including locked) |
| Duplicate (Ctrl+D) | **All selected** (including locked — new copies only) |
| Collective resize overlay | Bounds/handles from **unlocked** subset only |

Not atomic “all-or-nothing” for move/resize — partial application on unlocked members (same pattern as multi-block drag skipping locked blocks).

### Keyboard shortcut audit (lock)

No project-wide **Lock/Unlock** shortcut is assigned today. **Proposal (not implemented — needs global shortcut review):** **Ctrl/Cmd+Shift+L** toggle lock for current selection (blocks and paths), matching common design-tool patterns without colliding with browser/OS defaults.

---

## 4. Keyboard nudge (audit)

| Source | Step (world units) | Shift modifier |
|--------|-------------------|----------------|
| **Blocks** (`BlockNode.vue`) | **20** | Not used |
| **GraphicPaths** (`DiagramStage.vue`, closeout) | **20** | Not used |

Arrow keys apply when path selection is active on diagram surface (not in text fields). Blocks nudge via focused node key handler; paths via stage `onKey`.

**Closeout change:** GraphicPath nudge was initially 1 / Shift+10; aligned to **20** to match accepted block convention without changing block behavior.

---

## 5. Clipboard test coverage

| Scenario | Core selfcheck | Browser | Manual |
|----------|----------------|---------|--------|
| Path-only fragment (`blocks:[]`, `graphicPaths`) | `ua1b3GraphicPathSelfcheck` | UA1b.3 smoke (copy/paste) | Cross-project portable paste |
| Legacy fragment without `graphicPaths` | selfcheck empty legacy parse | — | — |
| Block-only / artwork fragments | Existing selfcheck / D5e / UA1a | G1/G2, D5e visual | — |
| Malformed JSON fragment | selfcheck | — | — |
| Fresh ids + independent geometry | selfcheck | smoke paste | — |
| Lock preserved on paste | selfcheck serialize | smoke lock | Paste locked copy |
| Same-sheet repeated paste (offset stack) | — | partial (smoke) | D04 matrix |
| Root ↔ child sheet paste | — | — | D04 matrix |
| OS image / plain-text paste | — | D5e / UA1a paths | I-area |
| Native MIME + text marker | parse API | execCommand path | — |
| Mixed block+path clipboard | — | — | **Not implemented (UA1e)** |

---

## 6. Reference fixtures (Windows paths)

| Artifact | Path |
|----------|------|
| UA1b.3 smoke + manual base | `c:\_Git\HDL-Maker\diagram-lab\fixtures\ua1b3\graphic-path-ops.diagram.json` |
| Editable workcopy | `c:\_Git\HDL-Maker\diagram-lab\fixtures\ua1b3\ua1b3-editing-workcopy.diagram.json` |
| UA1a / UA1b.2 reference (preserved) | `c:\_Git\HDL-Maker\diagram-lab\fixtures\artwork-reference\` |
| Regenerate UA1b.3 fixture | `npx tsx scripts/ua1b3-materialize-fixture.ts` |

---

## 7. Manual acceptance matrix

Open workcopy; tool **Select** unless noted. Mark PASS/FAIL.

### A — Selection and domains

| ID | Action | Expected |
|----|--------|----------|
| A01 | Fresh open | Domain blocks; no path toolbar |
| A02 | Click path | Domain graphicPaths; Obj/Vtx/Lock visible |
| A03 | Click block | Domain blocks; path selection cleared |
| A04 | Shift+click second path | Both paths selected |
| A05 | Shift+click selected path | Removed from selection |
| A06 | Path domain + empty click | Selection cleared; marquee path domain still possible |
| A07 | Path domain + marquee | Unlocked paths in box selected |
| A08 | Esc | All cleared; domain blocks |
| A09 | Path domain + Ctrl+A | All unlocked paths selected |
| A10 | Blocks domain + Ctrl+A | All unlocked blocks (unchanged) |
| A11 | Single path Tab | Toggles Obj/Vtx |
| A12 | Multi path Tab | No vertex mode (object only) |

### B — Move and nudge

| ID | Action | Expected |
|----|--------|----------|
| B01 | Multi drag body | All unlocked members move live |
| B02 | Snap on grid | Collective snap |
| B03 | Esc mid-drag | Restored |
| B04 | Arrow key nudge | 20 world units |
| B05 | Mixed lock selection nudge | Only unlocked move |

### C — Collective resize

| ID | Action | Expected |
|----|--------|----------|
| C01 | Multi free resize | Relative layout preserved |
| C02 | Shift proportional | Aspect constant |
| C03 | H/V degenerate paths | Handles usable |
| C04 | Esc | No commit |

### D — Clipboard

| ID | Action | Expected |
|----|--------|----------|
| D01 | Copy/paste paths same sheet | Offset copies; new ids |
| D02 | Repeated paste | Stair-step offset |
| D03 | Child sheet paste | Paths on child |
| D04 | Export project JSON → new project → paste | Portable fragment works |

### E — Duplicate

| ID | Action | Expected |
|----|--------|----------|
| E01 | Ctrl+D multi | Unlocked copies; selected |
| E02 | Shift+drag duplicate | New ids; cancel if no motion |
| E03 | Ctrl+D with locked selected | Locked skipped (see §3) |

### F — Lock

| ID | Action | Expected |
|----|--------|----------|
| F01 | Lock toolbar | Move/resize/delete blocked |
| F02 | Alt+click locked | Select for unlock |
| F03 | Ordinary click locked | No selection |
| F04 | Save/reopen | Lock persists |

### G — Delete

| ID | Action | Expected |
|----|--------|----------|
| G01 | Del multi unlocked | All removed |
| G02 | Del with locked in set | Unlocked only |
| G03 | Single vtx mode Del | Vertex removed |

### H — History

| ID | Action | Expected |
|----|--------|----------|
| H01 | Undo move/paste/lock | Restored |
| H02 | Zero drag | No history entry |

### I — Integration

| ID | Action | Expected |
|----|--------|----------|
| I01 | Block group drag | Unchanged |
| I02 | Wire select | Paths cleared |
| I03 | Freehand draw/delete | Unchanged |

### J — Persistence / SVG

| ID | Action | Expected |
|----|--------|----------|
| J01 | Save/reopen paths | Geometry + lock |
| J02 | Fit view | Includes paths |
| J03 | SVG export | Paths visible; no handles |

---

## 8. Closeout code changes (no commit)

- GraphicPath **nudge → 20** world units (match `BlockNode.vue`).
- Locked path **ordinary click** no longer selects (match blocks); **Alt+click** selects.
- Path **marquee** skips locked paths (match blocks).
- **Escape** clear resets selection domain to `blocks`.

---

## 9. Known limitations

- No mixed block/path selection (UA1e).
- No persistent path groups (UA1e).
- Path-only clipboard authoring.
- Domain not labeled in UI.
- Ctrl+D duplicate policy differs for locked blocks vs paths (§3).

---

## 10. UA1b.3-Fix1 manual retest matrix

Focus on previously failed / blocked IDs. Open workcopy: `ua1b3-editing-workcopy.diagram.json`.

| ID | Action | Expected (Fix1) |
|----|--------|-----------------|
| E03 | Shift+drag one path body | Duplicate with live preview; one undo entry; Esc cancels |
| E04 | Multi-select + shift+drag member | Full selection duplicated; originals unchanged |
| F01 | Properties panel with path selected | `Graphic path` inspector + Locked checkbox |
| F02 | Context menu on path | Lock / Unlock / Duplicate |
| G02 | Vtx mode → click vertex | Stays Vtx; active vertex selected |
| I05 | Vtx drag | Vtx mode throughout |
| I02 | Landscape/portrait image block | Rectangular selection frame; proportional corner resize (not forced square) |
| I04 | Freehand | Draw/select/delete/undo OK; **no** whole-stroke move (UA1b.4) |

---

## 11. Grouping / mixed selection (architecture only)

- **Today:** `selectionDomain` separates blocks vs paths — **temporary** (UA1b.3).
- **UA1e goal:** ordinary Shift+click across object kinds; **no** permanent per-type “select all kinds” command.
- **Groups today:** `BlockGroup { blockIds }` only — no `GraphicPathGroup` in Fix1.
- **Evolution sketch:** universal `ObjectGroup` with `members: ObjectRef[]` (`block` | `graphicPath` | `stroke`) — see architecture doc.

---

## 12. Roadmap (post–UA1b.3)

| Milestone | Scope |
|-----------|--------|
| **UA1b.4** | Freehand **object** editing (whole-`Stroke` ops; preserve samples/pressure). [Architecture](diagram-lab-ua1b-graphic-path-architecture.md#ua1b4--freehand-object-editing-roadmap-only). |
| **UA1c** | Lines, widths, arrows, fills, transparency. |
| **UA1d** | Extended text authoring. |
| **UA1e** | Mixed selection; persistent universal grouping. |
| **Future** | Aspect-ratio unlock; affine transforms (vision). |
| **Proposal** | Ctrl/Cmd+Shift+L lock toggle — not implemented (§3). |

**UA1b.4 acceptance:** Cursor runs systematic regressions; user validates a **small set of representative manual flows**.

**Long-term architecture (documentation only):** [diagram-lab-parametric-graphics-and-presentation-vision.md](diagram-lab-parametric-graphics-and-presentation-vision.md) — separation of universal editing, parametric properties, and specialized modules; animation as time-varying properties; document vs presentation. **UA1c hint:** model stroke/fill as persistent semantic fields, not presentation-only CSS.