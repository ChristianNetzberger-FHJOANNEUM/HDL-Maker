# D5d.0-OPT-4.0-A3-Fix1 — Keyboard event ownership and native text selection

**Baseline:** OPT-4.0-A3 initial implementation (7/10 manual).  
**Acceptance:** **10/10 PASS** — Fix1 manual retest SA1a, SA5a–c, SA8 **5/5 PASS**.  
**Symptom (before fix):** Ctrl+A selected diagram blocks **and** triggered browser page text selection (SA1, SA5, SA8).

---

## 1. Confirmed root cause

1. **Bubble-phase `preventDefault` on `window`** ran after the browser could already commit **Select All** on focused `body` / non-focusable chrome.
2. **Keyboard context used `event.target`**, not **`document.activeElement`**, and the stage was **not focusable** — canvas clicks did not move focus off `body`.
3. Inspector/library clicks left focus outside the diagram, but the shortcut still ran **diagram block Select All** while the browser also ran **page Select All**.

Classification: **keyboard ownership**, not selection or geometry logic.

---

## 2. Event path (after fix)

```
keydown (capture, window)
  → isSelectAllChord?
  → resolveSelectAllKeyboardZone(activeElement)
  → selectAllKeyboardAction(zone)
       text-editing     → return (native)
       editor-chrome    → preventDefault + stopPropagation
       unknown          → preventDefault + stopPropagation
       diagram-surface  → preventDefault + stopPropagation + applySelectAllBlocks()

Escape clear-selection → existing block clear + clearIncidentalNativeTextSelection()
                         (only when not in a text field)
```

Bubble `onKey` no longer handles Ctrl/Cmd+A (capture owns it).

---

## 3. Focus policy

| Surface | Mechanism |
| --- | --- |
| `.stage` | `tabindex="-1"`, focused on stage/world pointer down and block click |
| `.props`, `.palette`, `header`, `footer` | `tabindex="-1"` + pointer down on non-input chrome focuses panel |

Zone detection: `interactionPolicy.resolveSelectAllKeyboardZone` using `activeElement.closest(...)`.

---

## 4. Browser regression

`npm run verify:opt40a3-select-all-keyboard`

| Case | Expectation |
| --- | --- |
| sa1a-canvas-blocks | 5 blocks selected |
| sa1a-no-native-text | `getSelection()` empty |
| sa5a-props-chrome-no-native | no page text |
| sa5b-inspector-field-select | full field selected |
| sa5b-diagram-unchanged | block count unchanged |
| sa5c-palette-no-native | no page text |
| sa8-clears-blocks / sa8-no-native-text | Escape clears both |

Artifact: `benchmark-results/d5d0opt40a3-select-all-keyboard-verify-*.json`

---

## 5. Quality gates

| Gate | Result |
| --- | --- |
| `npm run check` | pass |
| `npm run selfcheck` | pass |
| `npm run bench:correctness` | pass |
| `npm run verify:bpsk2-ref` | pass |
| `verify:opt40a3-select-all-keyboard` | **pass** (9 cases) |

---

## 6. Manual retest (SA1a–SA8)

See [`d5d0-opt4-0a3-select-all.md`](d5d0-opt4-0a3-select-all.md) §7 plus:

- **SA1a:** Canvas focus → Ctrl+A → blocks only, no blue chrome text.
- **SA5a–c:** Chrome focus → Ctrl+A → no page-wide text; SA5b field native only.
- **SA8:** Canvas Ctrl+A → Esc → no blocks, no blue text.

---

## 7. Checkpoint

Delivered with OPT-4.0-A3 closeout commit. Browser evidence preserved in repo. No push unless authorised.