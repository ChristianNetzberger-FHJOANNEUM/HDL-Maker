# Diagram Lab — UA1e.1e Universal Geometry Operations

**Status:** **PENDING** (implementation + manual sign-off).  
**Baseline product:** UA1e.1d **`45049c0`**.  
**Architecture:** [Preflight §14 closed](diagram-lab-ua1e.1e-architecture-preflight.md). **No product checkpoint yet. No push.**

---

## 1. Manual acceptance

Record results here after implementation. **Target:** all rows PASS.

| Group | IDs | Result |
| --- | --- | --- |
| Mixed move / nudge | M-e1…M-e7, M-e20…M-e22 | _pending_ |
| Lock / all-locked | M-e3, M-e4, M-e8, M-e23 | _pending_ |
| Connectivity | M-e5, M-e24 | _pending_ |
| Shift+drag duplicate | M-e9…M-e11, M-e25 | _pending_ |
| Cancel / lifecycle | M-e12, M-e14…M-e16, M-e26…M-e28 | _pending_ |
| Chrome / blocked ops | M-e17…M-e19 | _pending_ |

---

## 2. Automated regression (required before manual sign-off)

| Step | Result |
| --- | --- |
| `npm run check` / `selfcheck` / `build` | _pending_ |
| `run-gates-1-33-ua1e1e.ps1` (preview) | _pending_ |
| `run-ua1e1e-dev-user-paths.ps1` (30b, 31b, hierarchy, 32, **33**) | _pending_ |
| Gates 1–32 unchanged | _pending_ |

---

## 3. Manual matrix (M-e)

**Fixture base:** `npx tsx scripts/export-ua1e1d-manual-fixtures.ts` (foundation + wired); extend or add `export-ua1e1e-manual-fixtures.ts` when implemented for off-grid / all-locked layouts.

**Snap:** document grid snap toggle in UI; nudge step **20** world units (homogeneous parity).

| ID | Scenario | Action | Pass criterion |
| --- | --- | --- | --- |
| **M-e1** | Mixed block+path+stroke | Drag unlocked body on `/` | Common visible offset; undo **one** step restores |
| **M-e2** | Mixed | Arrow nudge (20px) | Movable shift together; locked fixed |
| **M-e3** | All locked mixed | Nudge + drag | No-op; undo disabled / no new step |
| **M-e4** | Mixed locked+unlocked | Normal drag from **locked** hit | No move; selection unchanged unless click policy |
| **M-e5** | Wired G1/G2 + path | Mixed move/nudge | Internal wires rigid; external segments stable |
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
| **M-e20** | Snap off | Mixed nudge | Raw 20px Δ on all movable |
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

Map automated tests to [preflight §16](diagram-lab-ua1e.1e-architecture-preflight.md) G33-1…G33-23 when scripts exist.

---

## References

- [Implementation review](diagram-lab-ua1e.1e-implementation-review.md)
- [UA1e.1e preflight](diagram-lab-ua1e.1e-architecture-preflight.md)