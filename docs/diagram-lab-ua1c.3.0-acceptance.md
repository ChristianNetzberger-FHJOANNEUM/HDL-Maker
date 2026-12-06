# Diagram-Lab — UA1c.3.0 Numeric Appearance Control Consolidation

**Status:** **ACCEPTED** (2026-12-06). Manual **N0-1…N0-8: 8/8 PASS**. Automated regression **19/19 PASS** (see §4). Product checkpoint **`c080e9c`** (parent `882064a`). Branch `main`, **8 commits ahead** of `origin/main`. **Not pushed.**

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

## 4. Automated regression

Fresh `npm run build` before browser gates. Checkpoint `c080e9c`.

| # | Gate | Result |
| --- | --- | --- |
| 1–17 | UA1c.2 suite (check through `d5d0-ua1c2-width-commit-regression.ts`) | **PASS** |
| 18 | `d5d0-ua1c2-fix5-regression.ts` (five live opacity scenarios) | **PASS** |
| **19** | `d5d0-ua1c3.0-appearance-numeric-lifecycle.ts` (selection abort + live map clear) | **PASS** |

---

## 5. Manual acceptance (N0)

| ID | Scenario | Result |
| --- | --- | --- |
| N0-1 | Line opacity slider live + commit + undo | **PASS** |
| N0-2 | Polygon fill opacity live | **PASS** |
| N0-3 | Freehand ink opacity live | **PASS** |
| N0-4 | Line width spinbox + Enter | **PASS** |
| N0-5 | Brush size increment/decrement | **PASS** |
| N0-6 | Esc during opacity drag (no spurious commit) | **PASS** |
| N0-7 | Change selection mid-drag (cancel, values restored) | **PASS** |
| N0-8 | No Fill / 0 % / 100 % opacity spot-check | **PASS** |

**Milestone:** **UA1c.3.0 ACCEPTED** — 2026-12-06.

---

## 6. LOC (physical lines, `Measure-Object -Line`)

| Artifact | @ `882064a` | After UA1c.3.0 (`c080e9c`) |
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

No further consolidation required before **UA1c.3b**.

---

## 9. Abgrenzung

Not in UA1c.3.0: UA1c.3a markers, UA1c.3b multi-appearance, block widget migration (D11), colour control merge, property/transaction engines.

---

## 10. Next step

**UA1c.3a** — generalized built-in path markers (architecture: [diagram-lab-path-marker-architecture.md](diagram-lab-path-marker-architecture.md)); implement only after separate freigabe.