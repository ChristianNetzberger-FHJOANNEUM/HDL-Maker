# Diagram Lab — UA1e.1e Universal Geometry Operations

**Status:** **P1 ACCEPTED** · Slice UA1e.1e gesamt **PARTIAL** (P2–P5 offen).  
**Baseline product:** UA1e.1d **`45049c0`**.  
**P1 closure:** [`diagram-lab-ua1e1e-p1-closure-report.md`](diagram-lab-ua1e1e-p1-closure-report.md)  
**Architecture:** [Preflight §14 closed](diagram-lab-ua1e.1e-architecture-preflight.md). **No product checkpoint yet. No push.**

---

## 1. Manual acceptance

### P1 (mixed keyboard nudge) — **CLOSED**

| Scope | Result |
| --- | --- |
| P1-m1…P1-m15 | **PASS** ([matrix](diagram-lab-ua1e1e-p1-acceptance-matrix.md)) |
| Fix-1 F1-Matrix | **10/10 PASS** ([nachabnahme](diagram-lab-ua1e1e-p1-fix1-nachabnahme.md)) |

Historische Abnahme vor Fix 1: 10 PASS / 4 FAIL / 1 OFFEN — bleibt in Fix-1-Nachabnahme dokumentiert.

### UA1e.1e full slice (M-e) — **pending** (P2–P5)

| Group | IDs | Result |
| --- | --- | --- |
| Mixed move / nudge | M-e1…M-e7, M-e20…M-e22 | P1-nudge rows satisfied; **move** = P2 |
| Lock / all-locked | M-e3, M-e4, M-e8, M-e23 | P1-nudge subset **PASS**; remainder P2+ |
| Connectivity | M-e5, M-e24 | P1 **nudge** **PASS**; move = P2 |
| Shift+drag duplicate | M-e9…M-e11, M-e25 | _pending_ (**P4**) |
| Cancel / lifecycle | M-e12, M-e14…M-e16, M-e26…M-e28 | _pending_ (P2+) |
| Chrome / blocked ops | M-e17…M-e19 | P1 blocked resize/appearance/drag **PASS** |

---

## 2. Automated regression

| Step | Result |
| --- | --- |
| `npm run check` / `selfcheck` / `build` | **PASS** (P1 regression closure) |
| `run-gates-1-33-ua1e1e.ps1` (preview) | **PASS** Gates **1–33**; Gate **33** = **P1-Teilabdeckung** nur |
| `run-ua1e1e-dev-user-paths.ps1` (30b, 31b, hierarchy, 32, **33 P1**) | **PASS** (Abschlusslauf 2026-12-08 → `export-artifacts/ua1e1e-p1-dev-userpaths-log.txt`) |
| Gate 33 P1 (partial — not P2–P5) | **PASS** bench + preview + dev user-path |

Assertions unverändert.

---

## 3. Manual matrix (M-e)

**P1 manual only:** [`diagram-lab-ua1e1e-p1-acceptance-matrix.md`](diagram-lab-ua1e1e-p1-acceptance-matrix.md).  
**Fixture base:** `npx tsx scripts/export-ua1e1e-manual-fixtures.ts` → `export-artifacts/ua1e1e-manual/` (foundation + wired connectivity).

**Snap (P1):** Raw keyboard delta **20 WU** per axis; Snap ON = **one** §14.1 correction at movable-union top-left (`snapSpacing`); effective Δ may differ from 20 WU or spacing, or be **0** (see closure report §2).

| ID | Scenario | Action | Pass criterion |
| --- | --- | --- | --- |
| **M-e1** | Mixed block+path+stroke | Drag unlocked body on `/` | Common visible offset; undo **one** step restores |
| **M-e2** | Mixed | Arrow nudge (**20 world units**) | Movable shift together; locked fixed |
| **M-e3** | All locked mixed | **Nudge** (P1); drag = P2 | No document change; **no new history step** (undo may stay enabled for prior steps) |
| **M-e4** | Mixed locked+unlocked | Normal drag from **locked** hit | No move; selection unchanged unless click policy |
| **M-e5** | Wired G1/G2 + path | Mixed **nudge** (P1); move = P2 | Internal wires rigid; external segments stable |
| **M-e6** | Stroke with pressure | Mixed move | Ink shape rigid (no kinks) |
| **M-e7** | Snap on | Mixed nudge | Deterministic Δ; no per-sample quantisation |
| **M-e8** | All locked mixed | Shift+drag duplicate | New unlocked copies placed; one undo |
| **M-e9** | Mixed locked+unlocked sources | Shift+drag duplicate | All sources duplicated; copies unlocked |
| **M-e10** | After mixed dup drag | Ctrl+C / paste count | `clipPasteCount` / OS clip unchanged vs before dup |
| **M-e11** | After shift+drag | Undo → redo | Single step each; connectivity restored |
| **M-e12** | Mid shift+drag preview | Esc | No ghost objects; selection sane |
| **M-e13** | Homogeneous spot check | Block-only / path-only nudge | Same as pre-e1.1e behaviour |
| **M-e14** | Mid mixed move | Pointer cancel | Full baseline restore |
| **M-e15** | Mixed move | Tab switch | View memory per e1.1c |
| **M-e16** | Mixed move | Hierarchy up/down | No snapshot regression (SC policies) |
| **M-e17** | Mixed | Resize handles | **Not shown** / no mixed resize |
| **M-e18** | Mixed | Appearance controls | Still blocked (e1.1f) |
| **M-e19** | Mixed | Marquee + move | Gate 24 modifier priority preserved |
| **M-e20** | Snap off | Mixed nudge | Raw **20 WU** Δ on all movable |
| **M-e21** | Off-grid positions | Mixed nudge snap on | Same result regardless of selection order |
| **M-e22** | Reorder selection | Repeat M-e21 | Identical translation (anchor §14.1) |
| **M-e23** | Locked only in selection bbox | Mixed nudge | Locked excluded from snap union; not moved |
| **M-e24** | Fan-out / labels | Mixed block move | Labels/nets plausible; no duplicate segment transform |
| **M-e25** | Dup drag &lt; 4px | Release without threshold | No duplicate per `duplicateDragMoved` |
| **M-e26** | Gesture start | Mixed drag | No initial jump |
| **M-e27** | Drag back to start | Release | No history entry |
| **M-e28** | Open other project mid-gesture | Cancel | Clean state |
| **M-e29** | Duplicate preview visible | Sheet tab switch | Gesture cancelled or safe (document policy) |

---

## 4. Gate 33 traceability

Map automated tests to [preflight §16](diagram-lab-ua1e.1e-architecture-preflight.md) G33-1…G33-23 when scripts exist. **P1** claims G33-2…G33-14 + user-path only.

---

## References

- [Implementation review](diagram-lab-ua1e.1e-implementation-review.md)
- [P1 closure report](diagram-lab-ua1e1e-p1-closure-report.md)
- [UA1e.1e preflight](diagram-lab-ua1e.1e-architecture-preflight.md)