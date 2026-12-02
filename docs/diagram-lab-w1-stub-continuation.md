# Diagram Lab — W1 Stub Continuation

**Status:** **ACCEPTED** (2026-12-02) — **16 manual** criteria PASS + **2 automated** (W1-12, W1-18); **0** failed.  
**Baseline:** Stabilization `a43c542` + INT-1/INT-14 (+ uncommitted W1 code).  
**Related:** [diagram-lab-validation-layers.md](diagram-lab-validation-layers.md), [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md).

---

## Manual vs automated acceptance

**Total acceptance criteria: 18** — not “18 manual passes”.

| Channel | Count | IDs |
| --- | ---: | --- |
| **Manual** (Cursor-integrated editor) | **16 PASS** | W1-01…W1-11, W1-13…W1-17 |
| **Automated** (model + browser) | **2 PASS** | W1-12, W1-18 |
| **Failed** | **0** | — |

| ID | Result | Notes |
| --- | --- | --- |
| W1-01 … W1-11 | **PASS** | Continuation, waypoints, cancel, undo/redo |
| W1-12 | **AUTOMATED** | See §12 — user NOT TESTED |
| W1-13 … W1-17 | **PASS** | Pan/zoom, lower canvas (**W1-14**), port wire, select drag, save/load |
| W1-18 | **AUTOMATED** | See §13 — user NOT TESTED |

---

## 1. Objective

Continue drawing from an existing **free stub end** using the ordinary wire draft (`wireClick` / preview / `finishFree` / single `commitWire`), preserving net id and existing segment geometry via canonical **`extendSegment`**.

---

## 2. W1 connection path (all structural checks)

Every successful completion calls **`acceptWire` → `probeWire` → `commitWire` → `extendSegment`**.  
There is **no** separate validation path for W1.

**Exception (known asymmetry):** Select-tool free-end drag uses **`probeConnectFreeEnd`** in addition to `probeWire` for port snap. W1 wire-tool completion uses **`probeWire` only**. See §12.3.

---

## 12. W1-12 — Invalid vs unsupported connections (current core)

### 12.1 Structural rules (`probeWire` / `commitWire`)

| Situation | Result | User-visible reason (typical) |
| --- | --- | --- |
| Ambiguous overlapping targets | **Rejected** | Two targets overlap. Choose one. |
| Start and end coincident (≈4px) | **Rejected** | That wire has no length. |
| **Two distinct nets** in one operation | **Rejected** | Two nets meet. Merge them explicitly. |
| Same net / new wire / single net touch | **Accepted** | (commit proceeds) |
| `resolveHit` segment split too close to corner | **Rejected** | That point is too close to a corner. |
| Missing segment/port/junction | **Rejected** | Segment not found. / … |

W1 **reuses** these rules unchanged via `extendSegment` after the same `probeWire` as new wires.

### 12.2 By scenario (reproducible)

| Scenario | W1 wire-tool continuation | Manual repro hint |
| --- | --- | --- |
| Complete at **compatible port** (same net) | **Accepted** | Port→Free stub → continue → click target `in` port on same sheet net |
| Complete at **new free** (dbl-click / Enter) | **Accepted** | Continue → bends → finish free |
| **Cross-net port** (other net’s port) | **Rejected** | Isolate block + net; continue stub toward its port → status / no edit |
| **Stub-to-stub** (click other free end, different nets) | **Rejected** | Second independent stub; continue into other tip → Merge message; doc unchanged |
| **Segment interior** (wire hit mid-span) | **Not W1 UX** | Would use `kind: 'segment'` + junction split on **new** wire path; continuation UX targets port/free/end only |
| **Geometric crossing** without junction | **No auto-connect** | Crossings unchanged |
| **Port direction** OUT→OUT, IN→IN | **Accepted** | No ERC; arrows/presentation only |
| **Reconnect to original source port** (continue onto own `pOut`) | **Allowed on wire path** | `probeWire` sees one net; **S5b.2 drag** still refuses (*That port is already on this wire.*) |

### 12.3 Drag vs wire-tool (documented asymmetry)

| Check | Select drag (S5b.2) | W1 continuation |
| --- | --- | --- |
| Self port on same segment | `probeConnectFreeEnd` **rejects** | `probeWire` **allows** |
| Cross-net port | **Rejects** | **Rejects** (`probeWire`) |

No new restrictions were added in W1; align drag and wire paths in a **future** hygiene package if desired.

### 12.4 Electrical / HDL validity

**Not enforced** in the editor core. See [diagram-lab-validation-layers.md](diagram-lab-validation-layers.md).

### 12.5 Automated W1-12 evidence

`selfcheck` block **「W1.12 structural connection rules」** — cross-net unchanged document, self-port asymmetry, same-net success, direction-agnostic connect, stub-to-stub refusal, zero-length probe.

---

## 13. W1-18 — Console verification (automated)

| Script | Scope |
| --- | --- |
| `d5d0-int1-svg-console-check.ts` | Load + SVG `path d` parse errors |
| `d5d0-w1-stub-continuation-check.ts` | Continuation pointer flow + `pageerror` + console + malformed `d` scan |

User does **not** need to repeat manual acceptance in an external browser for console sign-off.

---

## 14. Deferred capabilities

Stub-to-stub **merge UX**, segment-interior **branch UX**, INT-2 wire-mode port policy.

---

## 15. Automated verification commands

```bash
cd diagram-lab
npm run selfcheck
npm run build
npx tsx scripts/d5d0-w1-stub-continuation-check.ts
npx tsx scripts/d5d0-int1-svg-console-check.ts
```

---

## 16. Automated gate results (2026-12-02)

| Gate | Result |
| --- | --- |
| `npm run selfcheck` (incl. W1.12) | **PASS** |
| `npm run build` | **PASS** (same session as W1 impl.) |
| `d5d0-w1-stub-continuation-check.ts` | **PASS** (continuation + console/pageerror sweep) |
| `d5d0-int1-svg-console-check.ts` | **PASS** |

## 17. Readiness

- Functional acceptance: **16/18 manual PASS**, **0 FAIL**.  
- W1-12 / W1-18: **automated PASS** — substitutes manual NOT TESTED.  
- **Checkpoint commit:** awaits your explicit authorization (no commit/push without it).  
- **Next:** L0 planning after W1 checkpoint; no ERC in this package.