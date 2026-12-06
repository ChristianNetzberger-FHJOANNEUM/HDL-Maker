# UA1c.3b.1 Fix1 — Locked / mixed selection (Ist-Analyse, pre-fix)

**Scope:** Graphic paths primary; blocks and strokes surveyed. **Superseded by:** product fix in `DiagramStage.vue` + `interactionPolicy.ts` (same milestone, uncommitted).

---

## Repository Ist-Zustand (before Fix1)

### Graphic path click (`onGraphicPathPointerDown`)

| Modifier | Locked path | Unlocked path |
| --- | --- | --- |
| (none) | Ignored unless already selected **and** Shift (toggle off only) | Select / move |
| Shift | Toggle off if already selected; otherwise ignored | **Duplicate drag** (`blockDragMode`) — not additive select |
| Alt | Select path, then **`focusGraphicPathSelection([pathId])` again** → **replaces** entire selection | Select path, then locked branch skipped |
| Alt+Shift | Not distinguished — Alt path still **replaced** selection at end | Shift wins → duplicate |

**Root cause (M3b1-8):** After building a multi-selection, `if (path.locked) { if (alt) focusGraphicPathSelection([pathId]); return }` **always collapsed** selection to the single locked path. Alt+Shift could not add locked paths to an existing unlocked selection. Alt alone could not keep prior paths.

**Appearance adapter:** `appearanceGraphicPathSelection` uses **all** `selectedGraphicPathIds` (no lock filter). Failure was **upstream selection**, not inspector batching.

### Graphic path marquee (`onStagePointerUp`, domain `graphicPaths`)

- `Marquee` stored only `shift`, not `alt`.
- `pathHits` used `if (path.locked === true) return false` — **locked paths never marquee-selected**.
- Additive semantics: `box.shift ? union(previous, hits) : replace(hits)`.

### Stage pointer down (Alt, empty canvas)

- `if (event.altKey)` + `blockIdAtPoint(..., { lockedOnly: true })` → select locked **block**, **clear graphic path selection**, **return** (no marquee). Ran regardless of `selectionDomain`, blocking Alt+marquee when a locked block sat under the pointer.

### Blocks marquee (domain `blocks`)

- Same lock filter: `block.locked !== true` in hit test. **No Alt override** before Fix1.

### Freehand strokes (`onStrokePointerDown` + strokes marquee)

- **Same anti-pattern** as graphic paths: Alt+click replaced selection; marquee excluded `stroke.locked`.

### Shift+click additive (unlocked)

- Graphic paths: multi-select without marquee is historically **Shift+marquee** or duplicate-drag, not Shift+click toggle (Shift+click = duplicate per `blockDragMode`).

### Gate 22 (pre–Fix1 extension)

- Locked multi-appearance used `selectGraphicPathIds([...])` on the C2E driver — **did not exercise** Alt+click or Alt+marquee.

---

## M3b1-9 (user observation)

Open + closed **ungesperrt** multi-select should not require lock logic. When M3b1-8 prevented building **any** stable multi-selection with a locked path in the set, open+closed mixes were also hard to validate manually. After Fix1, pointer **Alt+Shift+marquee** and driver `selectGraphicPathIds([open, closed])` both exercise D4 intersection; Gate 22 covers both.

---

## Alt+Shift elsewhere

No document-level shortcut consumes **Alt+Shift+Click** on the diagram surface. Shift+click on unlocked paths remains **duplicate** unless **Alt+Shift** is held (additive toggle, Fix1).

---

*Analysis at product baseline `b85815f` + uncommitted 3b.1 slice.*