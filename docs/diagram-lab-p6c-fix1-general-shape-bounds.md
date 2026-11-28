# A2-P6c-Fix1 — General library shape bounds

**Status:** **Accepted** (28 Nov 2026) with P6b/P6c/Fix2 bundle — screenshot + user sign-off; see [P6 §17](diagram-lab-pilot-a2-p6-decorative-graphics.md).  
**Policy:** [Canonical architecture (pilot)](diagram-lab-canonical-architecture-policy.md) — **no legacy symbol coexistence** required.  
**Related:** [P6 decorative graphics](diagram-lab-pilot-a2-p6-decorative-graphics.md), [P5d generic circle](diagram-lab-pilot-a2-p5d-generic-circle.md).

---

## 1. Problem (resolved)

Port-less **General** primitives drew catalog shapes inset **10 px** inside an **88×64** box while **block bounds** and **selection** used the full box → ~**53%** artwork area vs selection (rounded rectangle most visible).

**Root cause:** `catalog.ts` `rect()` default inset + `fitSymbolShapes` (correct scaler). **Not** Vue Flow or selection CSS.

**Secondary (unchanged this slice):** `flushBody` still overrides inset rects for **ported** single-rect symbols — see §5.

---

## 2. Implementation summary

| Area | Change |
| --- | --- |
| `catalog.ts` | `rectFull()`, `ellipseFull()`; **full-bleed** for `sym_rectangle`, `sym_roundrect`, `sym_ellipse`, `sym_textbox`; catalog **revision 2** on shapes (text box **revision 3** after Fix2) |
| Unchanged | `sym_block` inset, `sym_generic_circle` P5d body/guides, Flowchart/Logic/Signal libraries |
| `SymbolFace.vue` | `cornerRadius()` — **constant diagram-unit `rx`**, clamped to `min(w,h)/2` at draw time (**no** `fitShape` rx scale) |
| `selfcheck` | `P6c-Fix1:*` regression block |
| **Not done** | `flushBody` removal; global `fitShape` rx policy; “Corner radius” inspector property |

### P6c-Fix2 — text box caption

| Item | Change |
| --- | --- |
| `sym_textbox` | Removed embedded `SymbolLabel` `"Text"`; **displayText** (P2) is the only editable caption |
| Audit | Other General port-less primitives had **no** embedded labels; functional Signal labels (`1/s`, `H`, …) unchanged |

---

## 3. Corner radius policy

| Policy | Behaviour in Fix1 |
| --- | --- |
| **Constant rx** (preferred for decorative frames) | Definition stores `rx: 14`; `fitShape` does **not** scale `rx` with width → **14 diagram px** after resize |
| **Proportional rx** | Not implemented — would need explicit symbol or appearance field |
| **Clamp** | `SymbolFace.cornerRadius` caps rx at half the smaller side (SVG-safe on tiny boxes) |

---

## 4. `flushBody` investigation

**Location:** `BlockNode.vue` → `SymbolFace` with `flushBody: true` when **one rect shape** and **`ports.length > 0`**.

| Question | Answer |
| --- | --- |
| Necessary long term? | **No** — artwork extent should come from definition. |
| Historical workaround? | **Yes** — compensates for default `rect(10,…)` insets on ported builtins (Signal gain, filters, etc.). |
| Redundant after Fix1? | **Partially** — General port-less shapes no longer need it (catalog full-bleed). Ported inset catalogs **still** rely on it. |
| Removed in Fix1? | **No** — would regress Signal/Logic boxes without a cross-library catalog pass (out of scope). |

**Exit path:** Normalize inset catalogs to intentional geometry (full-bleed or explicit inset in data) → delete `flushBody` + port-gated condition.

---

## 5. Pilot compatibility (superseded)

Earlier drafts required revision-1/2 coexistence and frozen embedded definitions. **Withdrawn** under [canonical policy](diagram-lab-canonical-architecture-policy.md):

- No legacy rendering path.
- Dev sheets with old embedded insets: **recreate or re-place** from current catalog as needed.
- `adoptLibrarySymbol` still refuses a **second different body** under the same `symbolId` (safety for edited symbols); pilot does not require parallel revisions.

---

## 6. Automated acceptance (selfcheck)

| Id | Check |
| --- | --- |
| Fix1-A1 | Four General primitives revision **2**, artwork `0,0,width×height` |
| Fix1-A2 | Text box label centred |
| Fix1-A3 | `sym_block` / `sym_generic_circle` geometry unchanged |
| Fix1-A4 | New placement: fitted rect matches block bounds; `rx===14` in definition |
| Fix1-A5 | Save/load preserves full-bleed embedded definition |

---

## 7. Manual acceptance (G1–G12)

| Id | Criterion |
| --- | --- |
| **G1** | New **Rectangle**: visible fill/stroke aligns with selection (± outline-offset / half stroke). |
| **G2** | New **Rounded rectangle**: same; corners ~14 px at default size. |
| **G3** | New **Ellipse**: full oval to block bounds. |
| **G4** | **Text box**: frame only when empty; **displayText** only (no static “Text” artwork). |
| **G5** | Resize handles on visible extent (no large empty margin). |
| **G6** | Resize H / V / diagonal — artwork tracks block; rx stays visually constant. |
| **G7** | P6c solid / dashed / dotted / none stroke on full-bleed frame. |
| **G8** | P6c fill/stroke opacity and width on frame. |
| **G9** | P6b background / foreground layer order unchanged. |
| **G10** | **Generic circle**: P5d body, guides, radial ports unchanged. |
| **G11** | **Generic block**: intentional inset body; ports on box edges. |
| **G12** | Duplicate, undo/redo, save/load on a decorated frame — geometry stable. |

**Bundled gate:** P6b + P6c + Fix1 manual sign-off together → then **P6d**.

---

## 8. Constraints met

| Constraint | |
| --- | --- |
| Option B / legacy override | Not implemented |
| Global renderer refactor | No |
| P5d / P6d / P5e | Not in this slice |
| Commit / push | Not done |