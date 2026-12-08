# Diagram Lab — UA1e.1d Universal Object Operations

**Status:** **ACCEPTED** (manual + automated sign-off 2026-12-08).  
**Product baseline:** UA1e.1c **`9d9f1a9`** → UA1e.1d **`45049c0`** (see [implementation review](diagram-lab-ua1e.1d-implementation-review.md)).  
**Not pushed.**

---

## 1. Manual acceptance

**Gesamtergebnis: 20/20 PASS** (0 FAIL, 0 offen). No follow-up fix iteration.

| Group | IDs | Result |
| --- | --- | --- |
| Copy / paste / duplicate | M-d1, M-d2, M-d6, M-d9, M-d14, M-d16 | **6/6 PASS** |
| Delete / lock / history | M-d3, M-d4, M-d5, M-d8, M-d13, M-d15 | **6/6 PASS** |
| Connectivity / view memory | M-d7, M-d10, M-d11, M-d12 | **4/4 PASS** |
| UA1e.1c remainder | M-c6-FixC, SC-1, SC-2, SC-3 | **4/4 PASS** |

**UA1e.1d-specific checkpoints:** **16/16 PASS.**  
**UA1e.1c remainder (closed with this sign-off):** **4/4 PASS** — including **M-c6-FixC** (tabs after File → Open) and single-click/open/stash scenarios **SC-1…SC-3**.

**OS clipboard (M-d9):** manually confirmed real OS round-trip (MIME / project marker). **Not** classified as an automated OS regression test.

---

## 2. Automated regression (checkpoint)

| Step | Result |
| --- | --- |
| `npm run check` / `selfcheck` / `build` | **PASS** |
| `run-gates-1-32-ua1e1d.ps1` (preview, Gates 1–32 + 32e/atomicity/fidelity + preview user-paths) | **PASS** — `diagram-lab/scripts/last-gates-1-32-ua1e1d.log` |
| `run-ua1e1d-dev-user-paths.ps1` (30b, 31b, hierarchy, Gate 32 dev) | **PASS** |
| Gate 30b / 31b / hierarchy / 32 | **PASS** preview (in gate script) **and** dev (dedicated runner) |

### Fidelity assertions (Gate 32 — `d5d0-ua1e1d-gate32-fidelity-bench.ts`)

| Requirement | Assertion |
| --- | --- |
| Stroke pressure | Point `pressure` arrays match after `pasteFragment` |
| **Stroke opacity** | Explicit `stroke.opacity` (e.g. 0.41) preserved on paste |
| Path appearance | Full `style` JSON preserved |
| **Path strokeOpacity** | Explicit `style.strokeOpacity` (e.g. 0.62) preserved |
| **Path markers** | `markerStart` / `markerEnd` shapes preserved |
| Relative geometry | Path `x`/`y` + `DUPLICATE_OFFSET`; block position offset |
| Heterogeneous offset | Mixed fragment paste applies common offset |
| Locked sources | Driver: sources locked after lock-all + copy |
| Unlocked new instances | Driver: duplicate copies unlocked (OD-d3) |

---

## 3. Fixture preparation (manual)

From `diagram-lab/`:

```bash
npx tsx scripts/export-ua1e1d-manual-fixtures.ts
```

| Fixture | File | UI load |
| --- | --- | --- |
| **M-d1…M-d16, M-c6, SC-*** | Regenerate → `export-artifacts/ua1e1d-foundation.project.json` | **File** → Open |
| **M-d7 wired** | `export-artifacts/ua1e1d-wired-32e.project.json` or **G1/G2 sample** | File → Open or toolbar sample |

Generator: `scripts/export-ua1e1d-manual-fixtures.ts` (not committed export JSON — regenerate locally).

---

## 4. Manual matrix (reference)

See prior matrix in git history; all rows **PASS** 2026-12-08. **M-d2 / M-d16:** verified via visible paste offsets, undo depth, Copy→Duplicate→Paste without spurious paste-count stacking. **M-d9:** two-window / external clipboard inspection.

---

## References

- [Implementation review](diagram-lab-ua1e.1d-implementation-review.md)
- [Architecture preflight](diagram-lab-ua1e.1d-architecture-preflight.md)
- [UA1e.1 universal selection preflight](diagram-lab-ua1e.1-universal-selection-architecture-preflight.md)