# Pkg-OPT-1 — Resize-Dedup Micro-Fix

**Status:** **ACCEPTED** (30 Nov 2026) — committed as `D5d.0-OPT-1 resize dedup micro-fix accepted`.  
**Pointer primary JSON (post-fix):** `diagram-lab/benchmark-results/d5d0opt1-resize-pointer-primary-2026-11-30.json`  
**Root cause:** `docs/d5d0-opt1-redundant-preview-attribution.md` (ACCEPTED).  
**Verification JSON (new):** `diagram-lab/benchmark-results/d5d0opt1-resize-dedup-2026-11-30.json`  
**Frozen historical C2e timing:** `d5d0c2e-pointer-gesture-2026-11-29.json` (unchanged).

---

## 1. Root cause (reference)

Resize preview ran twice per pointer move via **two routes into `onResizeMove`**:

1. `DiagramStage.onResizeStart` → `window.addEventListener('pointermove', onResizeMove)`
2. `BlockNode` handle `@pointermove` → `emit('resizeMove')` → `DiagramStage @resize-move="onResizeMove"`

Block drag and port drag were unchanged.

---

## 2. Canonical event model (selected)

**Move processing:** `window` `pointermove` only — registered in `onResizeStart`, removed in `onResizeEnd` / cancel.

**Handle role:** `pointerdown` on handle → `resizeStart` → `onResizeStart` (gesture + window listeners). Optional `setPointerCapture` on handle for UX; **no** handle-level `pointermove` → parent emit.

**End / cancel:** Handle still emits `resizeEnd` / `resizeCancel`; window also listens `pointerup` / `pointercancel`. `onResizeEnd` is idempotent when `resizeDrag` already cleared.

**Rationale:** Matches port-drag pattern; moves work when pointer leaves handle; centralizes gesture in `DiagramStage`; removes duplicate path without debounce masks.

---

## 3. Changed files

| File | Change |
| --- | --- |
| `diagram-lab/src/view/BlockNode.vue` | Removed `resizeMove` emit, `onHandleMove`, handle `@pointermove` |
| `diagram-lab/src/view/DiagramStage.vue` | Removed `@resize-move` binding |
| `diagram-lab/scripts/d5d0opt1-preview-diagnostic.ts` | `--resize-only` timing mode (tooling, uncommitted with micro-fix) |

---

## 4. Preview counts (before / after)

Diagnostic: C/25–C/50, 40 Playwright steps, instrumentation on, DOM counter after `pointerdown`.

| Recipe | Metric | Before (OPT-1 pre-fix) | After (dedup) | Structural target |
| --- | --- | ---: | ---: | --- |
| C/25 | `gesturePreviewCalls` | **80** | **40** | ~40 |
| C/25 | DOM `pointermove` (capture) | 40 | 40 | — |
| C/25 | Previews / DOM pm | 2.00 | **1.00** | ~1 |
| C/50 | `gesturePreviewCalls` | **80** (same script class) | **40** | ~40 |
| C/50 | DOM `pointermove` | 40 (pre-fix) / **80** (post; 2 DOM per PW step) | 80 | — |
| C/50 | Previews / Playwright step | 2.00 (pre-fix) | **1.00** | 1 |

**Structural acceptance:** **One `edits().preview` per Playwright resize step** — **met** (40 previews / 40 steps at both recipes).

Playwright can deliver **multiple DOM pointermove events per step** (observed on C/50); previews no longer scale with duplicate **product** routes.

---

## 5. Pointer timing — comparable C2e primary (production, instrumentation **off**)

Compact run: `scripts/d5d0opt1-resize-pointer-primary.ts` — resize only, C/25 + C/50, warmup **2**, n=**5**, same trajectory as C2e (40×2 px, `se` handle). **Not** a full C2e matrix.

| Recipe | Metric | Frozen C2e primary (29 Nov) | Post dedup (30 Nov) | Δ median | Relative |
| --- | --- | ---: | ---: | ---: | ---: |
| **C/25** | median `syncGestureMs` | 13 999 | **6 503** | −7 496 ms | **−53,5 %** |
| C/25 | p95 | 15 397 | 6 928 | — | — |
| C/25 | max | 15 697 | 6 955 | — | — |
| C/25 | min | 13 632 | 6 266 | — | — |
| **C/50** | median | 30 761 | **14 991** | −15 770 ms | **−51,3 %** |
| C/50 | p95 | 34 086 | 15 988 | — | — |
| C/50 | max | 34 109 | 16 092 | — | — |
| C/50 | min | 29 389 | 14 015 | — | — |

Derived ms/move (median ÷ 40): C/25 **163** (was **350** frozen); C/50 **375** (was **769** frozen).

**Comparability:** Same Playwright sync-wall definition as C2e §16; git `57dd3b1` + uncommitted dedup sources (`gitDirty: true` at capture). Minor machine variance possible — relative improvement is the primary claim, not exact ms.

**C/75 pointer:** Not re-run (authorized skip).

### 5.1 Diagnostic wall (instrumentation on — directional only)

| Recipe | Frozen C2e primary (off) | Post diagnostic (on) |
| --- | ---: | ---: |
| C/25 | 13 999 | 6 998 |
| C/50 | 30 761 | 16 066 |

---

## 6. Functional regression (automated)

| Gate | Result |
| --- | --- |
| `npm run check` | Pass |
| `npm run selfcheck` | Pass |
| `npm run bench:correctness` | Pass 14/14 (`positive/resize-block` included) |
| `npm run verify:bpsk2-ref` | Pass |

**Automated gap:** Pointer Escape, capture edge cases, Redo after resize — **manual** (see §7).

**Not added in this package:** New Playwright correctness file — resize structural count covered by OPT-1 diagnostic script.

---

## 7. Manual acceptance (user, 30 Nov 2026)

| ID | Test | Result |
| --- | --- | --- |
| R1 | Normal resize / handles | **PASS** |
| R2 | Mouse outside handle during resize | **PASS** |
| R3 | Generic Circle | **PASS** |
| R4 | Wires and stubs | **PASS** |
| R5 | Escape | **PASS** |
| R6 | Undo / Redo | **PASS** |
| R7 | Repeated gestures | **PASS** |
| R8a | Benchmark Center C/50 + C/75 (18/18 correctness) | **PASS** |
| R8b | Subjective performance vs before | **Open** (not a functional blocker) |

### 7.1 Informational — Benchmark Center (dev build, programmatic preview)

User session `d5d0c2-benchmark-center-1796041695639.json` — **not** pointer resize path; does **not** validate dedup directly. Reference for OPT-2 scaling (ms/preview step):

| Operation | C/50 | C/75 |
| --- | ---: | ---: |
| Block drag | 22,39 | 91,54 |
| Resize | 20,60 | 105,93 |
| Port drag | 20,50 | 87,52 |

Orientierung vs C2d.3 — preview engine unchanged except resize pointer dedup.

---

## 8. Limitations

- Full preview pipeline still runs per resize step (baseline parse, `refreshAll`, rebind) — OPT-2+ scope.
- Handle `resizeEnd` + window `pointerup` both fire; end path relies on idempotent `onResizeEnd`.
- Port-drag ratios unchanged by this fix.
- No change to historical benchmark JSON.

---

## 9. Final acceptance recommendation

**Recommend: Accept Resize-Dedup Micro-Fix** for commit when authorized.

| Criterion | Status |
| --- | --- |
| Structural 80 → 40 previews | **Met** |
| Comparable pointer primary timing | **Met** (~−52 % median vs frozen C2e on C/25 + C/50) |
| R1–R7 manual | **All PASS** |
| Standard regression gates | **Pass** (30 Nov re-run) |
| R8b subjective | Open — non-blocking |
| Historical JSON preserved | Yes |
| OPT-2 / engine changes | None |

**Next:** Local commit of product + docs + new JSON artifacts (not `d5d0c2e-pointer-gesture-2026-11-29.json`); then authorize **OPT-2**. No push unless requested.

---

## 10. Git status (30 Nov 2026)

| State | Paths |
| --- | --- |
| Committed | OPT-0, OPT-1 attribution (`57dd3b1` …) |
| **Uncommitted** | `BlockNode.vue`, `DiagramStage.vue`, this doc, `d5d0opt1-resize-dedup-2026-11-30.json`, `d5d0opt1-resize-pointer-primary-2026-11-30.json`, `scripts/d5d0opt1-resize-pointer-primary.ts`, script updates |