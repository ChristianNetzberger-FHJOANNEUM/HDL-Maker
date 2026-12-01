# D5d.0-OPT-4.0-A3 — Select All blocks

**Baseline:** OPT-4.0-A accepted @ `c31fbc2`  
**Status:** **Accepted 10/10** (Fix1 SA1a–SA8 retest 5/5). Local checkpoint after this closeout.  
**Scope:** Selection command only — no new geometry or mixed-object selection.

---

## 1. Existing selection architecture

| Path | Behaviour |
| --- | --- |
| Click / Shift+click | Toggle block in `selected` ref |
| Marquee (select tool) | Unlocked blocks in rect; replace or Shift-add |
| Vue Flow | `selection-key-code=null` — VF does not own selection |
| Bench | `setSelectedBlockIds` clears port/segment/stroke |

**Authoritative state (view):** `selected`, `selectedPort`, `selectedSegment`, `selectedStroke` on the **active** `doc` computed from project navigation.

---

## 2. Implementation

**Policy** (`interactionPolicy.ts`):

- `selectAllUnlockedBlockIds(blocks)` — same inclusion rule as marquee replace: `locked !== true`; decorative blocks included.
- `resolveSelectAllKeyboardZone` / `selectAllKeyboardAction` — stage vs text vs chrome (Fix1).
- `isSelectAllChord` + capture handler — Ctrl/Cmd+A ownership.
- `blockSelectAllBlockedByGesture` — no-op during preview/drag resize/etc.

**View** (`DiagramStage.vue`):

1. **Capture** `onKeySelectAllCapture` — owns Ctrl/Cmd+A before browser default (Fix1).
2. **Zones** via `resolveSelectAllKeyboardZone(document.activeElement)` (not `event.target`).
3. **Focus** — `tabindex="-1"` on stage and chrome panels; pointer down sets keyboard owner.
4. **Escape** `clear-selection` also clears incidental native text selection when not typing.
5. Bubble `onKey` does not handle Select All.

**Fix1:** See [`d5d0-opt4-0a3-fix1-keyboard-event-ownership.md`](d5d0-opt4-0a3-fix1-keyboard-event-ownership.md).

---

## 3. Keyboard context

Uses existing `isTextEditingTarget` (inputs except checkbox/radio, textareas, contenteditable, selects).

Does not run when:

- Transaction or pointer manipulation gesture is active.
- Target is a text-editing control.

---

## 4. History and persistence

Select All touches **only** ephemeral view refs. No `edits().execute`, no `refreshHistory`, no sheet mutation, no inactive documents.

---

## 5. Automated regression

`runOpt4a3SelectAllSelfcheck` (in `npm run selfcheck`):

| # | Check |
| --- | --- |
| 1 | All unlocked root blocks |
| 2 | Locked block excluded |
| 3 | Child sheet scope (1 block, not root ids) |
| 4 | Partial selection superseded |
| 5 | N/A in headless — port/segment clear covered by view + marquee parity |
| 6 | Empty sheet |
| 7 | Idempotent helper |
| 8 | Text target guard |
| 9 | No document mutation via helper |
| 10 | Select-all id set + `moveBlocksGroup` → full rigid translation (OPT-4.0-A1) |

**Browser keyboard:** `npm run verify:opt40a3-select-all-keyboard` — **9/9 pass** (artifact `d5d0opt40a3-select-all-keyboard-verify-2026-12-01.json`).

---

## 6. Quality gates

| Gate | Result |
| --- | --- |
| `npm run check` | pass |
| `npm run selfcheck` | pass |
| `npm run bench:correctness` | pass |
| `npm run verify:bpsk2-ref` | pass |

---

## 7. Manual acceptance (SA1–SA10)

**Consolidated result:** **10/10 PASS** (initial 7/10 + Fix1 retest 5/5 on SA1a, SA5a–c, SA8).

### Keyboard ownership policy (frozen)

| Zone | Ctrl/Cmd+A |
| --- | --- |
| Diagram stage (focused) | All unlocked blocks on active sheet |
| Editable text field | Native field selection only |
| Non-editable editor chrome | Suppress browser page Select All only |
| History / document | No mutation, no history entry |

1. **SA1:** Junction fixture → Ctrl+A → five blocks selected.  
2. **SA2:** Drag group → rigid wire geometry (regression R1).  
3. **SA3:** Lock one block → Ctrl+A → locked block not selected.  
4. **SA4:** Open child sheet → Ctrl+A selects only that sheet’s blocks.  
5. **SA5:** Inspector text field → Ctrl+A selects text, not blocks.  
6. **SA6:** Partial selection → Ctrl+A replaces with full unlock set; wires/ports deselected.  
7. **SA7:** Double Ctrl+A unchanged; empty sheet safe.  
8. **SA8:** Escape behaviour unchanged.  
9. **SA9:** Copy/Duplicate on select-all set.  
10. **SA10:** Undo stack depth unchanged; save file unchanged.

---

## 8. Roadmap

| Item | Status |
| --- | --- |
| OPT-4.0-A Fix1–3 | Accepted |
| **OPT-4.0-A3** Select All + Fix1 | **Accepted** |
| **OPT-4.1** local preview | Next (authorised after explicit package approval) |

See [`d5d0-opt4-0a-closeout-report.md`](d5d0-opt4-0a-closeout-report.md).

---

## 9. Checkpoint

Committed with message `feat(diagram-lab): finalize select-all keyboard ownership` (see closeout report for hash). No push unless authorised.