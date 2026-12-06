# Diagram-Lab — UA1c.3.0 Numeric Appearance Control Consolidation

**Status:** **PENDING manual N0 sign-off** — automated **18/19 PASS** on agent closeout; local **git checkpoint prepared** (see §5). **Not pushed.**

**Parent:** UA1c.2 **ACCEPTED** (`882064a`). **Preflight:** [diagram-lab-ua1c.3-architecture-preflight.md](diagram-lab-ua1c.3-architecture-preflight.md) (D9–D12).

**Scope:** Variant B — shared numeric control lifecycle only. **No** new inspector features, **no** markers, **no** multi-select appearance.

---

## 1. Goal

Extract the duplicated **pointer / Esc / discrete-commit** path from `AppearanceOpacityControl` and `AppearanceWidthControl` into a small composable, preserve UA1c.2 behaviour (Fix3–Fix6 semantics), and implement **D10** preview cleanup without widening TransactionManager or Stage architecture.

---

## 2. Implementation summary

| Module | Role |
| --- | --- |
| `useAppearanceNumericGesture.ts` | Shared baseline, capture, `gestureMoved`, finish → cancel gesture + `appearanceDiscrete`, Esc + `gestureCancelled`, **abort on unmount** |
| `AppearanceOpacityControl.vue` | Opacity-specific clamp/DOM/range; **live opacity map** hook unchanged in spirit |
| `AppearanceWidthControl.vue` | Width-specific clamp/blur; gesture preview only (no live map) |
| `appearanceGesture.ts` | `AppearanceGestureHost.clearLiveOpacityPreviews` |
| `DiagramStage.vue` | `clearAppearanceLiveOpacityPreviews`; selection-id watch (D10); sheet navigation clears live map |

**Not changed:** colour control pattern, block appearance, transaction engine, paint resolvers.

---

## 3. Behavioural contract (must match UA1c.2)

| Area | Expectation |
| --- | --- |
| Opacity live preview | Line / poly / polygon stroke, polygon fill, freehand ink (gate 18 — five scenarios) |
| Width / brush | Gesture preview + discrete commit on release |
| Undo | One step per completed numeric gesture |
| Esc | No commit on trailing pointerup (gate 18 per case) |
| Unmount / selection change | **Cancel**, not commit (D10; supplemental gate 19) |
| Locked chrome, export, clipboard | Unchanged (UA1c.2 gates 1–17) |

---

## 4. Automated regression (closeout)

Fresh `npm run build` before browser gates. Baseline branch `main`, parent commit `882064a`.

| # | Gate | Result (agent) |
| --- | --- | --- |
| 1–17 | UA1c.2 suite (check through `d5d0-ua1c2-width-commit-regression.ts`) | **PASS** (full run with gate 18 in same session) |
| 18 | `d5d0-ua1c2-fix5-regression.ts` (five live opacity scenarios) | **PASS** |
| **19** | `d5d0-ua1c3.0-appearance-numeric-lifecycle.ts` (selection abort + live map clear) | **PASS** |

---

## 5. Manual acceptance (compact — user)

| ID | Scenario | Result |
| --- | --- | --- |
| N0-1 | Line opacity slider live + commit + undo | |
| N0-2 | Polygon fill opacity live | |
| N0-3 | Freehand ink opacity live | |
| N0-4 | Line width spinbox + Enter | |
| N0-5 | Brush size increment/decrement | |
| N0-6 | Esc during opacity drag (no spurious commit) | |
| N0-7 | Change selection mid-drag (cancel, values restored) | |
| N0-8 | No Fill / 0 % / 100 % opacity spot-check | |

**UA1c.3.0 ACCEPTED** only after N0-1…N0-8 **PASS** (or waived with record).

---

## 6. LOC (physical lines, `Measure-Object -Line`)

| Artifact | @ `882064a` | After UA1c.3.0 |
| --- | ---: | ---: |
| `AppearanceOpacityControl.vue` | 229 | 173 |
| `AppearanceWidthControl.vue` | 171 | 120 |
| `useAppearanceNumericGesture.ts` | — | 145 |
| **Numeric control subtotal** | **400** | **438** |
| `DiagramStage.vue` | 10 187 | 10 197 |
| **`DiagramStage` Δ** | | **+10** |

Duplicated finish/cancel/pointer blocks removed from both Vue controls; net +38 lines in appearance numeric layer reflects shared module overhead while keeping parameter-specific preview paths separate.

**Regression script (new):** `d5d0-ua1c3.0-appearance-numeric-lifecycle.ts` (~115 lines).

---

## 7. Remaining parameter-specific differences (intentional)

| Topic | Opacity | Width |
| --- | --- | --- |
| Live map | `setLiveOpacityPreview` | — |
| DOM | Range + number | Number + blur |
| Value domain | 0–100 % → 0–1 | min/max/step clamp |
| `ensureGestureStarted` | Yes | No |

---

## 8. Readiness for UA1c.3b

The composable accepts injectable `apply` / `clearEphemeralPreview` hooks and a stable `AppearanceGestureHost`. Multi-object work should:

- Loop targets inside `apply` passed to controls (unchanged host contract).
- Fan out `setLiveOpacityPreview` per `(kind, id)` (D10 bulk clear already on selection ids).

No further consolidation required before **UA1c.3b** unless manual acceptance finds a gap.

---

## 9. Abgrenzung

Not in UA1c.3.0: UA1c.3a markers, UA1c.3b multi-appearance, block widget migration (D11), colour control merge, property/transaction engines.