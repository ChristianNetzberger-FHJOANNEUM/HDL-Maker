# UA1a-Fix1 — Clipboard ownership

**Status:** Implemented (Dec 2025); pending user verification of OS clipboard sequences. **Not committed.**

## Root cause

UA1a initially used a fixed precedence (OS image → OS text → in-memory fragment). Diagram Lab **Ctrl+C** updated only the in-memory `clip`, not the OS clipboard, so stale OS content could win on **Ctrl+V**.

## Mechanism

On native block copy:

1. `copySelection()` captures the canonical `Fragment` (unchanged model).
2. The browser **`copy`** event writes the fragment to `clipboardData`:
   - Primary: `application/vnd.diagram-lab.fragment+json`
   - Fallback: `text/plain` with prefix `\u2060DLFRAG1:` + JSON payload (`clipboardFragment.ts`)

On main-canvas paste (`paste` event):

1. If the clipboard carries a Diagram Lab fragment → `pasteFragment` (with offset stacking).
2. Else if an OS **image** is present → `importArtworkToSheet`.
3. Else if non-empty **plain text** without the fragment marker → textbox.
4. Else explicit status (no silent in-memory fallback).

**Ctrl+C** sets `stageCopyPublish` so the following **`copy`** event can populate the OS clipboard without duplicate handlers.

## Browser notes (Chromium target)

- Custom MIME types on `clipboardData.setData` / `getData` work during `copy`/`paste` handlers without extra permission prompts.
- If a host strips custom types, the `text/plain` marker remains the source of truth.
- `navigator.clipboard.write` is **not** required for keyboard copy/paste.
- Automated tests (`ua1aFix1Selfcheck.ts`) simulate `DataTransfer` only; sequences A–D require manual or OS-level verification.

## Context menu

**Paste copy again** repeats the in-memory copy with stacking offset. It does **not** read the OS clipboard. **Ctrl+V** reads the OS clipboard via the rules above.

## Regression matrix (automated unless noted)

| ID | Result |
| --- | --- |
| F1-01 … F1-05, F1-07, F1-09, F1-12 | **Automated** (`runUa1aFix1Selfcheck`) |
| F1-06, F1-08, F1-10, F1-11, F1-13 | **Manual / pending** |
| F1-14 | **Automated** (`selfcheck`, `verify:d5e`) |

## Remaining limitations

- Cross-application paste of fragments depends on the OS preserving custom MIME or the marker `text/plain` line.
- Extremely large selections may produce clipboard payloads some hosts reject; user sees a read failure message instead of wrong content.