# UA1e.1e P3 — Manual Acceptance Matrix

**Status:** **ACCEPTED** (2026-12-08)  
**Fixture:** Load via **File → Open** the project exported by `npx tsx scripts/export-ua1e1d-manual-fixtures.ts` (or dev export of `buildUa1e1dConnectivityFoundation` JSON).  
**Editor:** `npm run dev` → `http://127.0.0.1:5173/` (select tool).

| ID | Focus | Result |
| --- | --- | --- |
| **P3-m1** | Fan-out + label | **PASS** |
| **P3-m2** | External feed | **PASS** |
| **P3-m3** | Free stub | **PASS** |
| **P3-m4** | Cancel (Escape mid-drag) | **PASS** |
| **P3-m5** | Partial lock (W2) | **PASS** |
| **P3-m6** | Undo / redo | **PASS** |

**Gesamt: 6/6 PASS, 0 FAIL, 0 OFFEN.**

**Not repeated:** P2 mixed body grab, snap commit-only semantics (already **ACCEPTED**).