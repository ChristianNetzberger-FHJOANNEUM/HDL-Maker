# A2 — BPSK demonstrator 2

**Status:** **Closed / accepted** (28 Nov 2026). Sender reference **immutable**; full JSON **refreshed after P5c-Fix** (normalised LO geometry). **Next:** [D5d readiness](d5d-readiness-report-2026-11-28.md) — measure first.  
**Predecessor:** [BPSK demonstrator 1](diagram-lab-pilot-a2-bpsk-demonstrator.md) (accepted).  
**Editor baseline:** P6 (`9b7026b`); [P7a](diagram-lab-pilot-a2-p7a-port-marker-visibility.md) **10/10**; [P7b](diagram-lab-pilot-a2-p7b-movable-instance-name.md) **8/8**.  
**Close-out commit chain:** impl `006405b` → sender `b6050c2` → acceptance `86e6b8d` → workflow `071b293` → full artefacts (see Git log).

---

## 1. What this demonstrator proves

First **reference illustration** built only from **generic catalogue symbols** — no BPSK-specific library entries. Full sheet: TX → AWGN → coherent RX → scientific appendix (BER).

| Capability | Evidence |
| --- | --- |
| Generic Circle / block geometry + guided ports | TX/RX mixers, channel adder |
| Port direction + automatic arrowheads | End-to-end signal flow |
| Instance name offset (P7b) | Mixer titles above circles |
| Display text (LaTeX / Markdown) | Operators, integrals, decision rule |
| Wire labels (LaTeX) | `b[k]` … `\hat{b}[k]`, `n(t)`, `y(t)`, `r(t)=s(t)+n(t)` |
| Decorative layers (P6) | TX / AWGN / RX / annotation frames |
| Port marker visibility (P7a) | **Hidden** on full reference export (clean capture) |

**Architectural point:** The same editor models kommtech figures without a dedicated symbol library per application.

---

## 2. Reference artefacts

| Artefact | Canonical path | Status |
| --- | --- | --- |
| Sender JSON | [`a2-bpsk-demonstrator-2-sender.diagram.json`](examples/a2-bpsk-demonstrator-2-sender.diagram.json) | **Immutable** |
| Sender PNG | [`a2-bpsk-demonstrator-2-sender.png`](diagram-lab-demos/a2-bpsk-demonstrator-2-sender.png) | **Immutable** |
| Full JSON | [`a2-bpsk-demonstrator-2-full.diagram.json`](examples/a2-bpsk-demonstrator-2-full.diagram.json) | **Checked in** — P5c-Fix close-out: `refreshAll` + project export; LO `seg_d6d60a4a9ce8` **2** waypoints |
| Full PNG | [`a2-bpsk-demonstrator-2-full.png`](diagram-lab-demos/a2-bpsk-demonstrator-2-full.png) | **Checked in** — grid off, port markers hidden; **optional** re-capture after P5c-Fix if pixel parity with JSON required |
| Operations / workflow | §3, §7 | Closed |
| Presets finding | [application-block-presets](diagram-lab-application-block-presets.md) | Gated |
| SVG (D5e) | TBD | Deferred |

**Sender only:**

![BPSK demonstrator 2 — transmitter reference](diagram-lab-demos/a2-bpsk-demonstrator-2-sender.png)

**Full system:**

![BPSK demonstrator 2 — full reference](diagram-lab-demos/a2-bpsk-demonstrator-2-full.png)

**Reload:** Diagram-Lab **Project** → open either JSON (`rootDocumentId`; not a bare sheet export).

**Verify:** from `diagram-lab/` — `npm run verify:sender-ref`, `npm run verify:full-ref`, or `npm run verify:bpsk2-ref`.

**Preservation:** Do not edit or regenerate sender pair; extend future variants as **new** filenames only.

---

## 3. Operations report (P5e input — closed)

| Area | Observation | Package |
| --- | --- | --- |
| P7a port markers | Hidden on both reference exports | Closed |
| P7b instance names | Mixer offsets on circles | Closed |
| P6 decorative frames | Four section frames + appendix | Closed |
| LaTeX / Markdown | Wire + block math throughout | Confirmed |
| Automatic arrowheads | Low manual arrow editing | Convenience |
| Semantic wires + ports | User: faster than pure graphics (qualitative) | [Presets](diagram-lab-application-block-presets.md) |
| Multi-select | Not used | P5e gated |

---

## 4. Scientific annotations (as built)

| Region | Formula / label |
| --- | --- |
| Symbol mapping | `a[k]=1-2b[k]` (Mapper block) |
| Transmitter | `s(t)` on wire; `s(t)=A\cdot a[k]\cdot\cos(2\pi f_c t)` in appendix |
| AWGN channel | `n(t)`, `r(t)=s(t)+n(t)`; noise PSD on block |
| Receiver | `y(t)` after LO mixer; integrate & dump; decision rule |
| BER | `P_b=\frac{1}{2}\operatorname{erfc}\left(\sqrt{\frac{E_b}{N_0}}\right)` |

---

## 5. Close-out checklist (7/7)

| Step | Done |
| --- | --- |
| Middle frame → **AWGN Channel** | ✓ |
| Noise branch label **`n(t)`** | ✓ |
| RX mixer output **`y(t)`** | ✓ |
| Final screenshot (no grid, hidden port markers) | ✓ |
| Full project JSON export | ✓ |
| JSON + PNG in repository | ✓ |
| Formal D2 acceptance (§6) | ✓ |

---

## 6. Acceptance (demonstrator 2)

| ID | Criterion | Pass? |
| --- | --- | --- |
| D2-1 | Sender reference JSON opens and matches screenshot | ✓ |
| D2-2 | Full link TX → AWGN → RX → BER (generic symbols only) | ✓ |
| D2-3 | No regression vs P5c arrows, P4 labels, P6 layers | ✓ |
| D2-4 | P7a + P7b checklists closed on this build | ✓ |
| D2-5 | Sender artefacts immutable in §2 | ✓ |

**After accept:** **D5d** measure-first campaign → **P5e** (gated) → **D5e** SVG golden test.

---

## 7. User workflow evaluation (qualitative)

**Recorded:** 28 Nov 2026 — **not** a timed benchmark vs Visio / PowerPoint.

| Observation | Notes |
| --- | --- |
| Learning curve | Initial practice before fluent editing. |
| Perceived speed | Potentially faster than conventional drawing tools (subjective). |
| Integrated math | Major advantage vs pasted equation images. |
| Automatic arrowheads | Less manual arrow work. |
| Semantic connectivity | Port wiring fits kommtech diagrams (user impression). |
| Configuration repetition | Motivates [presets](diagram-lab-application-block-presets.md) (gated). |

**Feature freeze** continues through **D5d** root-cause analysis; then P5e / presets per roadmap.