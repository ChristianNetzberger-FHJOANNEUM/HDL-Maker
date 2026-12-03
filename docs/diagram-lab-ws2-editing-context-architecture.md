# Diagram Lab — WS2 Editing Context Architecture

**Status:** Specification only — **no WS2 production implementation** authorized.  
**Prerequisite:** WS1 accepted (definition-based tabs, checkpoint after regression).  
**Baseline:** L2a-T `4c31547`; WS1 commit (this closeout).

**Related:** [diagram-lab-ws1-sheet-tabs-acceptance.md](diagram-lab-ws1-sheet-tabs-acceptance.md), [diagram-lab-universal-hierarchy-and-component-transformations.md](diagram-lab-universal-hierarchy-and-component-transformations.md), [diagram-lab-file-access-audit.md](diagram-lab-file-access-audit.md) (FA1).

---

## 1. Objective

One universal Diagram Editor hosts **multiple editing contexts** with:

- Single interaction engine (gestures, tools, rendering).
- Correct **transaction ownership** (project-wide vs isolated draft).
- **Dirty state** and safe close/discard semantics.
- No second Vue Flow pipeline; no Symbol Editor sidebar extensions.

---

## 2. Tab vs editing context

| Concept | Role | WS1 today |
| --- | --- | --- |
| **Tab** | Chrome: open definitions, switch, close without delete | `sheetTabs` + definition key |
| **Hierarchy path** | Instance navigation (U1 vs U2) | `navigation.steps` |
| **Editing context** | Project binding, undo owner, persistence, dirty | **Implicit** — one project + optional `librarySymbolDraft` |

**Rule:** Multiple tabs of one `DiagramProject` → **one** `TransactionManager`.  
**Rule:** Symbol authoring (UA2) → **isolated** scratch `EditSession` + draft buffer, not project undo.

---

## 3. Context types (target)

| Context kind | `DiagramProject` | `TransactionManager` | Dirty | Persist |
| --- | --- | --- | --- | --- |
| Project sheet tab (root or hierarchy) | Shared canonical project | **Shared** project TM | `tm.isDirty` vs saved fingerprint | Project save (FA1) |
| Second project tab (WS2b) | **Separate** project instance | **Per project** TM | Per project | Save / Save As |
| Library symbol draft (L2a / UA2) | None on sheet | Scratch `EditSession` | `draft.dirty` | Publish to library |
| Future component authoring | TBD | Isolated draft | Explicit | Publish component |

Do **not** allocate a TransactionManager per sheet tab.

---

## 4. State ownership inventory (`DiagramStage.vue`)

| State | Owner today | WS2 target |
| --- | --- | --- |
| `project` ref | Single active project | **Context registry** picks active project |
| `doc` / `navigation` | Active context | Per activation swap |
| `transactions` (`TransactionManager`) | One per loaded project | One per **project context** |
| `edits()` (`EditSession`) | Sheet-local adapter on TM | Unchanged for project sheets |
| `librarySymbolDraft` + scratch session | Ad hoc parallel context | Formal **authoring context** |
| `sheetTabs` | Workspace (definition tabs) | + optional project tabs later |
| `viewMemory` | Per `documentId` | Per definition within context |
| `selected`, wire drafts, drags | Transient / context-local | Clear on context switch |
| `navPast` / `navFuture` | Per project navigation | Per project context |
| Undo/redo UI | `TransactionManager` | Route to **active** context TM |

**Minimum WS2a abstraction (proposed):**

```typescript
type EditingContextKind = 'project' | 'symbol-draft' // later: 'project-packaged'

type EditingContext = {
  id: string
  kind: EditingContextKind
  label: string
  dirty: boolean
  activate(): void
  deactivate(): void // cancel gestures, snapshot tab state
}
```

Avoid moving all `DiagramStage` refs; wrap **activation lifecycle** only.

---

## 5. Reuse L2a-Fix2 draft isolation (verified)

| Piece | Location | WS2 reuse |
| --- | --- | --- |
| `librarySymbolEditDraft` | `symbolEditDraft.ts` | Canonical symbol authoring buffer |
| `scratchDocumentForDraft` | same | Scratch doc on main canvas (UA2) |
| `pullDraftFromScratch` / sync | `DiagramStage.vue` | Post-gesture library save |
| Isolated `EditSession` on scratch | `DiagramStage.vue` | **Not** project `TransactionManager` |
| `publishSymbolRevision` | `library.ts` | Explicit publish; instances not auto-upgraded |

Authoring context must **not** call `extractComponent` against live project while draft open without explicit guard.

---

## 6. Dirty state and safe closing (proposed semantics)

**Verified:** `TransactionManager.isDirty` compares live project serialize to `savedFingerprint` (`transaction.ts`).

| Action | Project sheet tab close | Project context close | Symbol draft close |
| --- | --- | --- | --- |
| Close tab | Remove chrome only | N/A | N/A |
| Close last tab / app | N/A | If `isDirty` → prompt Save/Discard | If `draft.dirty` → prompt Publish/Discard |
| Discard | N/A | `reset` to last saved fingerprint or reload | `cancel` scratch session |

**Not in WS2 prep:** File System Access API, new backends (FA1).

**Save / Save As / Publish:** distinct operations; project undo does **not** reverse library publish.

---

## 7. Context switch lifecycle (extends WS1)

On `activateContext(next)`:

1. `cancelActiveDocumentGesture()` (project + UI drags).
2. `rememberView()` for current definition (WS1).
3. Clear or isolate selection (document change).
4. `clearScopedDiagramPresentation()`.
5. Swap `project` / `doc` / `transactions` / `librarySymbolDraft` bindings.
6. Restore viewport from `viewMemory` for target document.
7. Invalidate presentation caches; single active canvas.

Inactive contexts: no pointer capture, no live wire draft, no TM mutation.

---

## 8. Cross-context clipboard (deferred)

Reuse: block copy, `adoptLibrarySymbol`, stub transfer, identity allocation (`createId`).

Rules (future):

- Paste **instance** vs paste **definition** explicit.
- No silent net merge across contexts.
- Symbol draft → project: place via palette revision policy (L2a guards).

---

## 9. Hierarchy operations vs WS2 (H1a / H1b)

**Verified:** `extractComponent`, `expandComponent`, `makeUnique` mutate via **project TransactionManager** only.

| Package | Requires WS2? |
| --- | --- |
| **H1a** Hierarchy UX (rename commands, eligibility docs) | **No** — same single project context |
| **H1b** Project Components palette provider | **No** — read-only view over `project.components` |
| **H1** with second project open | **Yes** — WS2b |

Recommendation: H1a/H1b may proceed after WS1 checkpoint **without** WS2, in a separate small package.

---

## 10. Incremental WS2 slices (proposed)

| Slice | Deliverable | User value |
| --- | --- | --- |
| **WS2a** | Context registry + activation contract in `DiagramStage` | Explicit switch hooks; symbol draft as first-class context |
| **WS2b** | Second `DiagramProject` tab + own TM + dirty | Multi-project workstation |
| **WS2c** | Close/discard dialogs wired to `isDirty` + `draft.dirty` | Data-loss protection |

Prefer **WS2a vertical slice** first (authoring context formalization) before multi-project tabs.

Each slice: focused browser test + manual checklist; no `DiagramStage` wholesale split.

---

## 11. Acceptance scenarios (WS2 — future)

**Automated (candidates):**

- Two project contexts: edit A, switch B, undo in B does not affect A.
- Symbol draft: edit scratch, cancel, library JSON unchanged.
- Tab close vs context discard paths.

**Manual:**

- WS2-M1 multi-project dirty indicators.
- WS2-M2 Publish vs Save distinction.
- WS2-M3 Keyboard undo routes to active context.
- WS2-M4 Hierarchy extract with draft closed.

---

## 12. Risks and open decisions

1. **Tab asterisk:** per-project dirty vs per-definition (suggest: project-level for all tabs sharing TM).
2. Whether symbol authoring tab shares **workspace tab bar** or separate chrome (UA2).
3. `markSaved` timing on project load / import (FA1).
4. Restoring workspace session (open tabs) — defer past WS2c.

---

## 13. Unresolved — requires user approval

- Order: WS2a before H1a, or parallel H1a after WS1 only?
- Multi-project tab UX (horizontal project tabs vs modal switch).
- Draft tab dirty glyph independent of project tabs.

---

*Await explicit approval before WS2 implementation.*