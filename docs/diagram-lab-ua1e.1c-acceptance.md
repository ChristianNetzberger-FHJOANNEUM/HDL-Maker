# Diagram Lab — UA1e.1c Universal Marquee, Select All, Sheet View Memory

**Status:** **ACCEPTED** (2026-12-08) — consolidated manual **10/10 PASS**; Fix 1 re-acceptance **8/8 PASS**; full automated regression **PASS**.  
**Product commit:** **`9d9f1a9`** (local; baseline UA1e.1b `780668e`).  
**Docs checkpoint:** `a5fe7f8` (strategic docs).  
**Decisions D1–D6:** APPROVED (see preflight). **No push.**

---

## 1. Manual acceptance

### First pass (before Fix 1)

| Result | Detail |
| --- | --- |
| **9/10 PASS** | **M-c6 FAIL** — hierarchical navigation lost mixed selection after child sheet and return |

**Root causes (Fix 1):**

- **A** — `showLocation` required `sameDocument && memory` for selection restore while viewport restored from `memory` alone; cross-document return from child → parent cleared selection.
- **B** — Click before double-click on hierarchy open reduced mixed selection to one block; `rememberView()` on leave stored only that block. Mitigation: `hierarchyOpenSelectionSnapshot` + `stashViewMemoryForHierarchyOpen` in `openInstance`.
- **C** (closure) — `File → Open` for `.project.json` did not call `resetSheetTabsForLocation`; sheet tabs empty until hierarchy open (blocked VM10 real tab switch). Introduced after F1 sign-off — see implementation review §15; compact manual **M-c6-FixC** recommended.

### Fix 1 re-acceptance (F1-1…F1-8)

| ID | Prüfung | Ergebnis |
| --- | --- | --- |
| F1-1 | Ursprünglicher M-c6-Fehler | **PASS** |
| F1-2 | Unabhängige Parent-/Child-Selection | **PASS** |
| F1-3 | Mehrfacher Hierarchiewechsel | **PASS** |
| F1-4 | Homogene Selections | **PASS** |
| F1-5 | Regulärer Sheet-Tab-Wechsel | **PASS** |
| F1-6 | Unabhängige Viewports | **PASS** |
| F1-7 | Chrome / Toolbar / Inspector | **PASS** |
| F1-8 | Snapshot-Lifecycle | **PASS** |

### Consolidated

| Matrix | Result |
| --- | --- |
| M-c1…M-c10 | **10/10 PASS** (M-c6 verified after Fix 1) |
| F1-1…F1-8 | **8/8 PASS** |

---

## 2. Automated regression (final closure run 2026-12-08)

| Step | Result |
| --- | --- |
| Gates **1–31** (`diagram-lab/scripts/run-gates-1-31-ua1e1c.ps1`) | **PASS** |
| Gate **30b** user path — preview (in script) | **PASS** |
| Gate **30b** user path — dev `:5174` | **PASS** |
| Gate **31** smoke + **G31-11b** — preview | **PASS** |
| Gate **31b** user path — preview | **PASS** |
| Gate **31b** user path — dev `:5174` | **PASS** |
| Hierarchy view memory user path — preview + dev | **PASS** |
| VM bench + snapshot lifecycle bench — preview (in script) | **PASS** |

Log: `diagram-lab/export-artifacts/gates-1-31-final-ua1e1c.log`

Detail: [implementation review](diagram-lab-ua1e.1c-implementation-review.md).

---

## 3. Manual acceptance matrix (M-c1…M-c10)

Fixture: **ua1e.1c-user-path foundation** — same as Gate 31b (`ua1b3` paths + `ua1b4` strokes + two blocks at **y=220**, spaced **x=80 / 460**). Load via **File → Open** on `/` (not benchmark).

| ID | Start state | Action | Expected | Result |
| --- | --- | --- | --- | --- |
| **M-c1** | Select tool; foundation loaded | Empty-canvas marquee over blocks + paths + strokes (no Shift) | Mixed selection; chrome on all kinds; toolbar total; mixed inspector; no block resize handles | **PASS** |
| **M-c2** | One block selected | Shift + marquee over paths/strokes | Prior block retained + new kinds; still mixed | **PASS** |
| **M-c3** | One graphic path **locked** | Alt + marquee covering locked + unlocked | Locked included when Alt held; excluded without Alt | **PASS** |
| **M-c4** | Focus on stage (not text field) | Ctrl+A | All unlocked blocks, paths, strokes on sheet; mixed if >1 kind | **PASS** |
| **M-c5** | Focus in inspector text input with text | Ctrl+A | Native text selection only; diagram selection unchanged | **PASS** |
| **M-c6** | Mixed selection on sheet A | Hierarchy open + return **or** sheet tab switch and back | Same canonical selection (valid refs only) | **PASS** (after Fix 1) |
| **M-c7** | Mixed after M-c1 or M-c4 | Visual check | Toolbar count = inspector; path/stroke frames + block `.selected` | **PASS** |
| **M-c8** | Mixed selection | Delete, Copy, Nudge, Appearance drag | Blocked / no document or history change (UA1e.1b rules) | **PASS** |
| **M-c9** | Wired demo project | Port/segment wire edit | Unchanged vs pre-e1.1c | **PASS** |
| **M-c10** | Blocks domain; locked block on canvas | Alt + click empty canvas on locked block | Single locked block pick (legacy) | **PASS** |

---

## 4. Scope delivered (summary)

- `selectionCandidates.ts` — typed candidate aggregation for marquee and select-all.
- Universal marquee → single canonical write / shift-add (independent of `selectionDomain`).
- Universal Ctrl+A in general object context (D3 guards for vertex/symbol).
- View memory stores `ObjectRef[]` snapshots; **not** a second selection owner; no document persistence.
- Fix A/B/C hierarchical and sheet-tab view memory (see Fix 1 docs).
- Bench hooks: marquee, select-all, view memory probes, hierarchy navigation, `hierarchySnapshotProbe`.

---

## References

- [UA1e.1c architecture preflight](diagram-lab-ua1e.1c-architecture-preflight.md)
- [UA1e.1c implementation review](diagram-lab-ua1e.1c-implementation-review.md)
- [Fix 1 hierarchical view memory](diagram-lab-ua1e.1c-fix1-hierarchical-view-memory.md)
- [Fix 1 regression completion](diagram-lab-ua1e.1c-fix1-regression-completion.md)
- [UA1e.1b acceptance](diagram-lab-ua1e.1b-acceptance.md)