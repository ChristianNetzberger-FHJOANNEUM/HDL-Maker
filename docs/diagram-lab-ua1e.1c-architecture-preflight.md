# Diagram Lab — UA1e.1c Universal Marquee and Select All (Architecture Preflight)

**Status:** Architecture **ACCEPTED** — **implementation authorized** 2026-12-08; product **PENDING** manual M-c sign-off ([acceptance](diagram-lab-ua1e.1c-acceptance.md)).  
**Parent:** [UA1e.1 universal selection architecture](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md) (slice **e1.1c**).  
**Baseline product:** UA1e.1b **ACCEPTED** — commit **`780668e`** ([acceptance](diagram-lab-ua1e.1b-acceptance.md), [implementation review](diagram-lab-ua1e.1b-implementation-review.md)).  
**Out of scope:** mixed object operations (e1.1d–f), final legacy cutover (e1.1g), audio/TCP pilots, new dependencies, roadmap reorder.  
**No push.**

---

## 1. Verified starting point (UA1e.1b)

| Item | State |
| --- | --- |
| Canonical owner | `createUniversalSelectionOwner()` — single `canonicalSelection` |
| Mixed click | `canonicalObjectClick.ts` + `applyCanonicalObjectClick` in `DiagramStage.vue` |
| Mixed visualization | Path/stroke selection chrome; toolbar `[data-universal-selection-toolbar-count]`; block handles suppressed when mixed |
| Mixed-op guards | Nudge, delete, copy, duplicate, resize handles, drags — blocked with no document mutation |
| Gates | **1–30** + **30b** (preview + dev) PASS on acceptance run |
| Diagnostics | UA1e.1b trace hooks removed; `gpLastPathPointerDownShift` remains for unrelated regression tests |
| Product commit | **`780668e`** (~**509** product LOC Δ, ~**1334** test LOC Δ in commit numstat) |

---

## 2. Strategic documentation (Part A)

Updated [Extensible object architecture vision](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md):

- **Uniform Object Interaction — Specialized Object Semantics** reinforced; Education First — Engineering Capable.
- Layers: type definition, instance, shared editor infrastructure, inspector, runtime adapter.
- Domain vs geometric class composition hypothesis; six extension dimensions.
- **Passive audio pilot** + hypotheses + post-**e1.1g** decision gate; architecture benchmark criteria; didactic/distributed lab cross-refs.
- Explicit: finish UA1e.1c–g first; no pilot/registry/property-engine authorization.

---

## 3. Current architecture — marquee

**Entry:** `onStagePointerDown` → `marquee` ref; move updates box; `onStagePointerUp` commits (`DiagramStage.vue` ~7469–7598).

**Gating:** `allowMarquee`; ignores hits on nodes, path/stroke hits, ports, labels, props, etc. Empty-canvas drag only.

**Modifier capture (verified in code):**

| Field | Source |
| --- | --- |
| `shift` | `event.shiftKey` on pointer down — additive marquee |
| `alt` | `explicitLockedSelectionRequested(event.altKey)` — include locked |

**Pre-marquee Alt (blocks domain only):** Alt+down on empty canvas can pick a **single locked block** at point (`blockIdAtPoint` lockedOnly) and return without marquee — preserve in e1.1c.

**Commit branching — critical:** `onStagePointerUp` chooses **one** of three paths by `selectionDomain` (interaction context, not owner):

| `selectionDomain` | Hit test | Selection write |
| --- | --- | --- |
| `strokes` | `strokeGeometryBounds` AABB vs marquee | `focusStrokeSelection` — clears port/segment/path legacy |
| `graphicPaths` | `geometryBounds(path)` AABB vs marquee | `focusGraphicPathSelection` — clears stroke/block path legacy |
| `blocks` (default) | block rect AABB vs marquee | `selected.value = …` + group expand — clears stroke/path legacy |

**Lock filter:** `includeObjectInMarqueeSelection(locked, includeLockedMarquee)` — unlocked only unless Alt marquee (`interactionPolicy.ts`).

**Tiny marquee:** &lt;4px — replace clears all kinds (via legacy clears); shift-only tiny drag does not clear.

**Overlap rule (today):** axis-aligned **intersection** of object bounds with marquee (not full containment). **Decision point (D1):** keep intersection for all kinds in e1.1c vs require full containment for paths/strokes — **recommendation:** keep per-kind rules unchanged unless manual acceptance proves inconsistency.

**Canonical impact today:** legacy setters (`selected`, `selectedGraphicPathIds`, `selectedStrokeIds`) are `customRef` writers that call `setHomogeneousKindIds` → **homogeneous-only** canonical set. Marquee never creates mixed selection.

---

## 4. Current architecture — Select All

**Handler:** `onKeySelectAllCapture` (capture phase).

**Zone policy:** `resolveSelectAllKeyboardZone` / `selectAllKeyboardAction` (`interactionPolicy.ts`):

| Zone | Ctrl/Cmd+A |
| --- | --- |
| Text editing | Native |
| Diagram surface | **diagram-blocks** action |
| Editor chrome / unknown | Suppress browser default only |

**Within diagram-blocks action**, **second** branch on `selectionDomain`:

| Domain | Behavior |
| --- | --- |
| `strokes` | `selectAllUnlockedStrokeIds()` → `focusStrokeSelection` |
| `graphicPaths` | `selectAllUnlockedGraphicPathIds()` → `focusGraphicPathSelection` |
| `blocks` | `applySelectAllBlocks()` — all unlocked block ids, clears paths/strokes |

**Gesture guard:** `blockSelectAllBlockedByGesture` during active drags/gestures.

**Canonical:** same homogeneous-only writes as marquee; never mixed.

---

## 5. Sheet view memory and tab switch

**Store:** `viewMemory: Map<string, { viewport, selection: string[] }>` keyed by `viewMemoryKeyForLocation` (`DiagramStage.vue` ~1274, 4861).

**Remember:** `rememberView()` persists viewport + **`[...selected.value]` only** (block ids).

**Restore:** `showLocation` — if same `documentId`, restores filtered block ids; **always** `clearStrokeSelection()`, `clearGraphicPathSelection()`, port/segment cleared; does **not** read or write `canonicalSelection` explicitly (legacy block set drives canonical via owner).

**Gap for e1.1c:** mixed or path/stroke-only selections are **not** round-tripped across tabs or hierarchy navigation. Canonical pruning exists (`pruneForSheet`) on document refresh (~5039) but memory format is pre-UA1e.1.

---

## 6. Legacy paths and chrome (relevant to e1.1c)

| Mechanism | Role |
| --- | --- |
| `universalSelectionOwner` | Authoritative canonical; legacy sets derived |
| `selectionDomain` | Marquee zone, Ctrl+A zone, Esc empty context (cleared when canonical non-empty via watch) |
| `focus*Selection` helpers | Homogeneous canonical replace + domain set |
| Port/segment selection | `selectedPort` / `selectedSegment` — orthogonal; marquee/select-all clears them when object hits committed |
| Inspector | Mixed via `[data-universal-mixed-inspector]`; homogeneous per-kind panels |
| Toolbar count | Canonical length |

**e1.1c should not** add bidirectional sync or a second owner. Prefer **`setCanonical` / `addCanonical` / `toggle`-style** bulk updates from unified hit lists.

---

## 7. Target architecture (UA1e.1c)

### 7.1 Universal marquee

1. **Collect** hits per kind using **existing** geometry predicates (block, `geometryBounds`, `strokeGeometryBounds`).
2. Build `ObjectRef[]` (deduped).
3. Apply modifier algebra:

| Modifier | Canonical update |
| --- | --- |
| None | Replace with hit set (subject to lock filter) |
| Shift | Add hits to current canonical |
| Alt | Include locked instances in hit filter |
| Alt+Shift | Additive including locked |

4. **Single write:** `universalSelection.setCanonical` or `addCanonical` / remove for shift-off toggle semantics — **no** sequential `focusStrokeSelection` then `focusGraphicPathSelection` pattern.

5. **Optional e1.1c cleanup:** deprecate `selectionDomain` for marquee **start** only — domain may still drive Esc empty-click and tool context until e1.1g; document remaining uses.

### 7.2 Universal Select All

1. Diagram-surface Ctrl+A builds refs for **all** unlocked blocks + graphic paths + strokes on active sheet (respect lock policy consistently).
2. **Alt+Ctrl+A** — **decision point D2:** if product lacks Alt+Select-All today, do **not** invent without explicit approval; scope v1 to unlocked triple union mirroring marquee lock defaults.
3. Preserve text-native and chrome suppress paths unchanged.
4. Do not override symbol-edit / vertex-edit modes — **decision point D3:** verify whether Select All in vertex mode should remain domain-homogeneous; **recommendation:** if `graphicPathEditMode !== 'object'`, keep native/homogeneous specialized behavior.

### 7.3 Sheet view memory

**Target:** store **`ObjectRef[]`** (or normalized keys) per sheet tab key; restore via `setCanonical` + prune invalid refs.

| Event | Behavior |
| --- | --- |
| Tab switch away | `rememberView` saves canonical snapshot + viewport |
| Tab return | Restore canonical; `pruneForSheet`; rebuild legacy views |
| Object delete / undo | Existing `pruneForSheet` on sheet mutations |
| Project replace | `viewMemory.clear()` (existing) |
| Cross-document tabs | No selection leak; refs pruned per sheet |

**No** selection in document history JSON.

### 7.4 Presentation (Fix 2 carry-forward)

Mixed selection from marquee/Ctrl+A must show chrome on **all** members, toolbar total count, mixed inspector, **no** incompatible handles — reuse e1.1b presentation path.

### 7.5 Mixed-op safety

Identical to e1.1b: creating mixed selection via marquee/Ctrl+A does **not** enable copy/move/delete/appearance/duplicate until later slices.

---

## 8. Modules to reuse vs change

| Reuse | Change / extend |
| --- | --- |
| `universalSelection.ts` normalize/toggle/add | Marquee/select-all orchestration in `DiagramStage.vue` |
| `universalSelectionOwner` | `rememberView` / `showLocation` memory format |
| `includeObjectInMarqueeSelection`, lock policies | Unified hit aggregation helper (new small module or `interactionPolicy`) |
| `canonicalObjectClick` (clicks) | Not required for marquee; keep separate code paths |
| `selectionCapabilities` / mixed guards | No relaxation |
| Gate 30 / 30b | Remain mandatory; add Gate 31 |

**e1.1c may remove** redundant `clearGraphicPathSelection` chains inside marquee when canonical replace subsumes. **Avoid** large refactors; defer legacy ref removal to e1.1g.

**Future hook (not e1.1c scope):** unified candidate aggregation should accept a later **selection-filter** pass and must not block command-level **editing permissions** or **template protection** ([universal selection review §9–§10](diagram-lab-ua1e-universal-selection-architecture-review.md); [extensible object vision §A11](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md)).

---

## 9. New state — minimal

| State | Needed? |
| --- | --- |
| New selection owner | **No** |
| New parallel marquee engines | **No** |
| View memory shape | **Yes** — extend to canonical refs |
| `selectionDomain` | **Retain** for interaction context until e1.1g; reduce marquee dependence |

---

## 10. Open decisions

| ID | Topic | Alternatives | Recommendation |
| --- | --- | --- | --- |
| D1 | Marquee overlap vs containment | Intersection (status quo) vs contain-all for thin paths | Keep intersection |
| D2 | Alt+Ctrl+A | Add locked select-all vs marquee-only Alt | Marquee Alt only in v1 unless user expands scope |
| D3 | Select All in path vertex edit | Domain strokes/paths/blocks vs universal | Preserve specialized mode — universal only in object-level select tool |
| D4 | Empty sheet Ctrl+A | Clear vs noop | Clear canonical (replace empty) |
| D5 | Shift+marquee subtract | Not in current product | **Out of scope** unless code already supports |
| D6 | Bench marquee clicks | Driver vs user-path | Gate 31 user-path required; bench supplements |

---

## 11. Expected implementation scope (estimate)

| Area | LOC (order of magnitude) |
| --- | --- |
| Product (`DiagramStage`, memory, policy helper) | +180–320 |
| Tests (Gate 31 smoke + user-path) | +250–400 |
| Docs / acceptance | +80–120 |

---

## 12. Gate 31 — regression design

**Script:** extend `d5d0-ua1e1-universal-selection-smoke.ts` or sibling `d5d0-ua1e1c-marquee-selectall-smoke.ts`; wired foundation fixture for G31-C connectivity parity.

| ID | Scenario |
| --- | --- |
| G31-1 | Marquee over block + path + stroke → mixed canonical |
| G31-2 | Marquee partial subset per kind |
| G31-3 | Marquee replace clears prior |
| G31-4 | Shift+marquee additive |
| G31-5 | Locked excluded default marquee |
| G31-6 | Alt+marquee includes locked |
| G31-7 | Alt+Shift+marquee additive locked |
| G31-8 | Universal Ctrl+A all unlocked kinds |
| G31-9 | Ctrl+A with text input focus → native |
| G31-10 | Empty / homogeneous sheets |
| G31-11 | Tab switch away and back — selection restored |
| G31-12 | Deleted id pruned from memory and canonical |
| G31-13 | Canvas chrome + inspector + toolbar consistent |
| G31-14 | No mixed resize/edit handles |
| G31-15 | Mixed copy/nudge/delete blocked post-marquee |
| G31-16 | Wired fixture connectivity unchanged |
| G31-17 | Port/segment specialized selection still works |
| G31-18 | No spurious history entries on selection-only |

**Gate 31b (permanent):** user-path on `/` — real pointer marquee + Ctrl+A; visible chrome/CSS; **no** click/marquee retries masking flakes; preview + optional dev URL.

**Binding:** full Gates **1–31** + **30b** on each acceptance run.

---

## 13. Manual acceptance matrix (compact)

| ID | Check |
| --- | --- |
| M-c1 | Cross-kind marquee replace |
| M-c2 | Shift+marquee add |
| M-c3 | Alt marquee locked |
| M-c4 | Ctrl+A all kinds |
| M-c5 | Text field Ctrl+A native |
| M-c6 | Tab memory mixed |
| M-c7 | Toolbar/inspector/chrome |
| M-c8 | Mixed ops still blocked |
| M-c9 | HDL wire edit unchanged |
| M-c10 | Locked-only Alt pick on canvas (blocks) preserved |

---

## 14. Risks and scope limits

| Risk | Mitigation |
| --- | --- |
| Legacy setter re-homogenizes | Code review + Gate 31 mixed assertions |
| View memory leaks cross-sheet | Prune + integration tests |
| Gate false positives (bench overlay) | Gate 31b user-path; reuse e1.1b stage-safe pointer lessons |
| Accidental mixed-op enable | Re-run Gate 30 mixed-op tests |
| HDL regression | G31-16 wired snapshot |

**Out of scope:** UA1e.1d–g features, audio pilot, roadmap edits, `selectionDomain` removal (e1.1g).

---

## 15. Git status (preflight snapshot)

| Path | Note |
| --- | --- |
| `780668e` | UA1e.1b product **committed** |
| Working tree | `diagram-lab/fixtures/d5e-fix3/…` modified (gate artifact — **not** in e1.1b commit) |
| Untracked | `.worktrees/`, `.checkpoint-wip-3b3/`, `ua1b3-editing-workcopy` — local only |
| This preflight + vision doc | Staged in docs checkpoint |

---

## 16. Authorization

| Item | Status |
| --- | --- |
| UA1e.1c product implementation | **ACCEPTED** (see [acceptance](diagram-lab-ua1e.1c-acceptance.md)) |
| Gate 31 / 31b / hierarchy VM / snapshot bench | **Done** (automated PASS) |
| Strategic vision updates | **Yes** (documentation) |
| Push | **No** |

---

## References

- [UA1e.1b acceptance](diagram-lab-ua1e.1b-acceptance.md) — **`780668e`**
- [UA1e.1b architecture preflight](diagram-lab-ua1e.1b-architecture-preflight.md)
- [Extensible object vision (updated)](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md)
- [Application controllers & external I/O vision](diagram-lab-application-controllers-dataflow-and-external-io-vision.md)
- [Backend services & AI vision](diagram-lab-backend-service-architecture-and-ai-agent-integration-vision.md)
- [Strategic vision](diagram-lab-strategic-vision.md)