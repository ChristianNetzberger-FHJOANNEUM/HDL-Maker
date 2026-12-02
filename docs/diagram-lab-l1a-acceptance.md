# Diagram Lab — L1a Lightweight Library (Acceptance)

**Package:** L1a — persistent browser user library, block→symbol export, import/export JSON.  
**Baseline:** W1 committed (`6e6a0e7`).  
**Status:** **Accepted** (2026-12-02) — manual Fix1 15/15, Fix2 6/6, automated gates 8/8.  
**Storage:** IndexedDB (`diagram-lab` / `libraries` / `lib_user`) with JSON import/export backup.  
**Not in scope:** local FastAPI provider, remote URL provider, Library Manager redesign, ZIP sidecars.

---

## Final acceptance record (2026-12-02)

| Track | Result |
| --- | --- |
| L1a-Fix1 F01–F15 | **PASS** (15/15) |
| L1a-Fix2 C01–C06 | **PASS** (6/6) — includes cross-browser library re-import and category name recovery |
| **Manual total** | **21/21** |

### Technical gates (automated, 2026-12-02 closeout)

| # | Gate | Exit |
| --- | --- | --- |
| 1 | `npm run selfcheck` (L1a-R, F, C) | 0 |
| 2 | `npm run check` (vue-tsc) | 0 |
| 3 | `npm run build` | 0 |
| 4 | `d5d0-l1a-library-persistence-check.ts` | 0 |
| 5 | `d5d0-l1a-block-symbol-fidelity-check.ts` | 0 |
| 6 | `d5d0-l1a-category-portability-check.ts` | 0 |
| 7 | `d5d0-w1-stub-continuation-check.ts` | 0 (lower-band fixture warn; manual W1-14 passed) |
| 8 | `d5d0-int1-svg-console-check.ts` | 0 |

Manual L1a-01…L1a-17: covered by Fix1/Fix2 subset + prior sessions; **L1a-16** (IDB failure) not fully automated.

---

## Automated gates

| Gate | Command |
| --- | --- |
| Selfcheck (incl. L1a-R0…R8, L1a-F1…F12) | `npm run selfcheck` in `diagram-lab/` |
| Typecheck + build | `npm run build` in `diagram-lab/` |
| IndexedDB smoke (exit 0) | `npm run build && tsx scripts/d5d0-l1a-library-persistence-check.ts` |
| Configured block→symbol (browser) | `npm run build && tsx scripts/d5d0-l1a-block-symbol-fidelity-check.ts` |
| Category metadata import (browser) | `npm run build && tsx scripts/d5d0-l1a-category-portability-check.ts` |

---

## Manual protocol (L1a-01 … L1a-17)

Use a **stable origin** (same host/port) for persistence tests. Changing `localhost` port or browser profile creates a different IndexedDB database.

| ID | Step | Pass criteria |
| --- | --- | --- |
| L1a-01 | Place **Generic block**, configure appearance/ports/name | Block is a symbol instance |
| L1a-02 | **Save block as library symbol** (props panel) | Prompt for name; status confirms save; diagram unchanged |
| L1a-03 | Inspect **My Library** in palette | New symbol listed; geometry/ports match configuration |
| L1a-04 | Place symbol twice | Two instances, distinct port ids, shared symbol definition ids in doc |
| L1a-05 | Save diagram JSON, reopen | Instances render; wires/labels intact |
| L1a-06 | Reopen diagram on machine **without** re-importing library file | Embedded symbols still render (L1a-07) |
| L1a-07 | Open saved diagram in fresh tab **without** library | Embedded copy sufficient |
| L1a-08 | Reload application (F5) | **My Library** still lists saved symbol |
| L1a-09 | Restart browser, same origin | **My Library** persists |
| L1a-10 | **Export library** → JSON file | Valid `lib_user` payload |
| L1a-11 | Clear storage or use other profile; **Import library** | Symbols restored |
| L1a-12 | Import library containing duplicate id | Diagnostics; **no silent overwrite** |
| L1a-13 | Edit library symbol / publish revision | Existing diagram instances **unchanged** until explicit update |
| L1a-14 | Symbol Editor + palette built-ins | General, Flowchart, Logic still place/edit |
| L1a-15 | W1 stub continuation + INT-1 SVG/console scripts | No regressions |
| L1a-16 | Simulate IDB failure (private mode / quota) if feasible | User-visible error; no silent drop to session-only |
| L1a-17 | Browser console | No uncaught exceptions during save/place/import flow |

Reference motif: **oscillator / signal generator** (generic block + instance ports).

---

## L1a-Fix2 (category metadata)

Library JSON includes a `categories: [{ id, name }]` catalog. Import now merges category metadata before symbols (`mergeCategoryCatalog`). Placeholder labels (`name === id`) are upgraded from imported files. **Recovery:** re-import your existing `lib_user.json`; names should return if they were present in the file (open the JSON and check the `categories` array).

---

## L1a-Fix1 (configured appearance)

Saving a block copies reusable presentation into `SymbolDefinition.instanceDefaults` (fill, caption, text format, name/port visibility). `instantiateSymbol` applies these defaults on place. Palette preview uses the same fill/stroke hints. Minimal save dialog: name, category, port policy, live preview.

---

## Known limitations (L1a)

- IndexedDB is bound to **origin** (host, port, scheme) and **browser profile**.
- IndexedDB quota / private-mode failure handling: **manual** only (L1a-16).
- Component instances cannot be exported as library symbols in L1a.
- Built-in libraries remain multiple **Standard — …** catalogs; unified “Standard Library” grouping is a later UI polish.
- Palette previews do not render full Markdown/LaTeX artwork (instance defaults used for fill/caption hints only).
- Advanced library management UI remains deferred.
- Remote and workspace providers are documented only (see L0 §8).
- Save uses blob download with `{id}.json` names; professional Save/Save As/File System Access API is **backlog** — [diagram-lab-file-access-audit.md](diagram-lab-file-access-audit.md).

**Next milestone (proposal only):** [diagram-lab-l2a-svg-import-proposal.md](diagram-lab-l2a-svg-import-proposal.md).