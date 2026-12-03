# Diagram Lab — WS1 Sheet Tabs — **ACCEPTED**

**L2a-T baseline:** `4c31547`  
**WS1 checkpoint:** `feat(diagram-lab): add definition-based sheet tabs and isolated navigation state` (parent `4c31547`; short hash in closeout report).  
**Acceptance date:** User manual WS1-Fix1 — **8/8 PASS** (2026-03-06).

**Not accepted:** Separate Symbol Editor UX; L2a milestone as a whole; unified symbol authoring (UA2+).

---

## 1. Summary

WS1 delivers **definition-based horizontal sheet tabs** inside one `DiagramProject`:

- One editor tab per **document definition** (`projectId:doc:documentId`).
- U1 and U2 share one **Counter** tab; hierarchy path remains instance-specific.
- Per-definition viewport memory; gesture-safe navigation; shared project undo.

---

## 2. Manual acceptance

### WS1-Fix1 (definitive — 8/8 PASS)

| ID | Result | Evidence |
| --- | --- | --- |
| WS1-F1 | PASS | Opening U1 creates Counter tab |
| WS1-F2 | PASS | Opening U2 activates same tab |
| WS1-F3 | PASS | Shared definition edits visible via both instances |
| WS1-F4 | PASS | Independent zoom/pan per definition (normal shell) |
| WS1-F5 | PASS | Selection isolation across definitions |
| WS1-F6 | PASS | Close/reopen tab without deleting document |
| WS1-F7 | PASS | Hierarchy + Back/Forward |
| WS1-F8 | PASS | Wire drawing + stub continuation |

### Original WS1 (WS1-01 … WS1-18) — mapping

| Original | Status | Fix1 / notes |
| --- | --- | --- |
| WS1-01 Multiple sheet tabs | **PASS** | Fix1 |
| WS1-02 Switch tabs | **PASS** | Fix1 |
| WS1-03 Active indication | **PASS** | Fix1 |
| WS1-04 Hierarchy sync | **PASS** | Fix1-F7 |
| WS1-05 No duplicate tabs | **PASS** | **Fixed by definition-based keys** (was OPEN) |
| WS1-06 Viewport restore | **PASS** | Fix1-F4 (manual; benchmark shell inconclusive for automation) |
| WS1-07 Selection leak | **PASS** | **Fix1-F5** (was OPEN) |
| WS1-08 Wire draft + switch | **PASS** | Automated + manual |
| WS1-09 No stray geometry | **PASS** | Automated |
| WS1-10 Project undo/redo | **PASS** | Manual / existing semantics |
| WS1-11 Close tab no delete | **PASS** | Fix1-F6 |
| WS1-12 Reopen closed sheet | **PASS** | Fix1-F6 |
| WS1-13 Save/reload | **PASS** | Manual (project format unchanged) |
| WS1-14 Wire after tabs | **PASS** | Fix1-F8 |
| WS1-15 Stub continuation | **PASS** | Fix1-F8 |
| WS1-16 No geometry regression | **PASS** | Manual |
| WS1-17 Responsiveness | **PASS** | Manual |
| WS1-18 Console errors | **PASS** | User environment previously NOT TESTABLE; **not** claimed from automation |

Automated browser checks cover console/pageerror for WS1 script runs only; they do **not** replace manual WS1-18 sign-off in the product shell.

---

## 3. Architecture semantics (accepted)

| Layer | Meaning |
| --- | --- |
| Component definition | Shared editable content (`DiagramDocument` + `component`) |
| Instance | `block` + hierarchy path (U1, U2) |
| Editor tab | View of one **definition** |
| Hierarchy path | Navigation chrome, not tab identity |
| Viewport | Per-definition `viewMemory` |

**Selection policy:** Clear when `documentId` changes; restore within same definition.

**History:** Tab/pan/zoom/navigation do not create undo entries; one `TransactionManager` per project.

---

## 4. Final regression gates (agent closeout)

| Gate | Exit | Notes |
| --- | --- | --- |
| `npm run selfcheck` | 0 | PASS |
| `npm run build` | 0 | PASS; chunk size warnings only |
| `d5d0-ws1-sheet-tabs-check.ts` | 0 | PASS |
| `d5d0-w1-stub-continuation-check.ts` | 0 | PASS; **inconclusive** lower-band wire start on fixture (known; manual W1-14 historically PASS) |
| `d5d0-int1-svg-console-check.ts` | 0 | PASS |
| `d5d0-l1a-library-persistence-check.ts` | 0 | PASS |
| `d5d0-l1a-block-symbol-fidelity-check.ts` | 0 | PASS |
| `d5d0-l1a-category-portability-check.ts` | 0 | PASS |
| `d5d0-l2a-svg-library-roundtrip-check.ts` | 0 | PASS |
| `d5d0-l2a-symbol-edit-lifecycle-check.ts` | 0 | PASS |

---

## 5. Implementation reference

- `diagram-lab/src/core/sheetTabs.ts`
- `diagram-lab/src/view/DiagramStage.vue` (`showLocation`, tab bar)
- `diagram-lab/scripts/d5d0-ws1-sheet-tabs-check.ts`
- Selfcheck WS1-F1 … WS1-F11

---

## 6. Remaining limitations

- No multi-project tabs, no per-context dirty asterisk (WS2).
- Symbol sidebar draft not integrated with workspace tab model (UA2).
- Tab label follows component name; instance names only in hierarchy.
- No workspace session restore.

---

## 7. Next step

**WS2** specification: [diagram-lab-ws2-editing-context-architecture.md](diagram-lab-ws2-editing-context-architecture.md) — implementation **not** authorized until explicit approval.