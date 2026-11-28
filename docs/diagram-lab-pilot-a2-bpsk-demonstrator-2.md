# A2 — BPSK demonstrator 2 (in progress)

**Status:** **Partial — sender reference complete**; **full TX / AWGN / RX / BER sheet in manual build** (28 Nov 2026). Math typography confirmed (multiplication dots, upright function names e.g. cosine). Full artefacts (`…-full.*`) **not** checked in until polish + user accept.  
**Predecessor:** [BPSK demonstrator 1](diagram-lab-pilot-a2-bpsk-demonstrator.md) (accepted).  
**Editor baseline:** P6 closed (`9b7026b`); [P7a](diagram-lab-pilot-a2-p7a-port-marker-visibility.md) **10/10**; [P7b](diagram-lab-pilot-a2-p7b-movable-instance-name.md) **8/8** — accepted on sender reference, 28 Nov 2026.  
**Policy:** Feature freeze until this demonstrator is accepted; no further editor features unless acceptance-blocking.

---

## 1. What this demonstrator proves

First **reference illustration** built only from **generic catalogue symbols** — no BPSK-specific library entries.

| Capability | Evidence on sender sheet |
| --- | --- |
| Generic Circle / block geometry + guided ports | Mixer, multipliers, carrier path |
| Port direction + automatic arrowheads | Signal flow along TX chain |
| Instance name offset (P7b) | Names above circles (e.g. Mixer) |
| Display text (LaTeX) | Upright operators, centred math |
| Wire labels (Markdown / LaTeX) | Independent of block captions |
| Decorative layers (P6) | TX framing — fill/stroke opacity, dashed borders |
| Port marker visibility (P7a) | Clean scientific look when Interactive/Hidden |

**Architectural point:** The same editor models kommtech figures without a dedicated symbol library per application.

---

## 2. Reference artefacts (check in when ready)

| Artefact | Canonical path | How to produce | Status |
| --- | --- | --- | --- |
| Diagram JSON | [`docs/examples/a2-bpsk-demonstrator-2-sender.diagram.json`](examples/a2-bpsk-demonstrator-2-sender.diagram.json) | User export `bpsk-transmitter.json` (28 Nov 21:36) — **project wrapper**, unmodified | **Checked in** |
| Screenshot | [`docs/diagram-lab-demos/a2-bpsk-demonstrator-2-sender.png`](diagram-lab-demos/a2-bpsk-demonstrator-2-sender.png) | User capture, 28 Nov 2026 | **Checked in** |
| Operations report | §3 below (this doc) | Manual notes while building; feeds [P5e](../diagram-lab-multi-object-property-editing.md) | *Draft* |
| SVG reference (D5e) | TBD after D5e gate | Export parity test vs PNG + JSON | *Deferred* |

**Visual reference (sender only):**

![BPSK demonstrator 2 — transmitter reference](diagram-lab-demos/a2-bpsk-demonstrator-2-sender.png)

*Caption:* Digital transmitter (Bit Source → Mapper → Mixer × Oscillator) and scientific annotation with LaTeX — generic catalogue symbols only; decorative TX/annotation frames.

**Reload:** Diagram-Lab **Project** → open `a2-bpsk-demonstrator-2-sender.diagram.json` (contains `rootDocumentId`; not a bare sheet export).

**Verify (after JSON is present):** from `diagram-lab/`, run `npm run verify:sender-ref` — round-trip parse, presentation flags, PNG on disk; does not edit the artefact.

**Preservation rule:** Sender JSON + PNG stay immutable once checked in; extend the **full** demonstrator in separate `…-full.*` artefacts.

When the **full** TX / channel / RX sheet is done, add:

- `a2-bpsk-demonstrator-2-full.diagram.json`
- `a2-bpsk-demonstrator-2-full.png`

Optionally retire or keep the sender-only pair as a **regression slice** for typography and layering.

---

## 3. Operations report (P5e input — draft)

Structured friction log from manual construction.

| Area | Observation | Severity | Package |
| --- | --- | --- | --- |
| P7a port markers | Hidden on sender reference; **Interactive** on full sheet | — | **10/10** |
| P7b instance names | Mixer title above circle | — | **8/8** |
| P6 decorative frames | TX / channel / RX / appendix frames | Low | Closed |
| LaTeX display text | `×`, `\cos`, `\operatorname{erfc}` upright | — | Confirmed |
| Automatic arrowheads | Flow direction with little manual arrow editing | Convenience | — |
| Semantic wires + ports | Faster connect/snap than purely graphical tools (user) | Convenience | — |
| Repeated block setup | Colours, visibility, text format per generic block | Medium | [Presets](diagram-lab-application-block-presets.md) (gated) |
| Multi-select properties | Not used on this build | — | P5e gated |

Add rows only for **repeatable** UX issues, not one-off content mistakes.

---

## 4. Scientific annotations (full system — target captions)

| Region | Formula (LaTeX) |
| --- | --- |
| Symbol mapping | `a[k]=1-2b[k]` |
| Transmitter | `s(t)=A\cdot a[k]\cdot\cos(2\pi f_c t)` *(on sender ref)* |
| AWGN channel | `r(t)=s(t)+n(t)` |
| Decision | `\hat b[k]=0` if `z[k]\geq0`, else `1` |
| Theoretical BER | `P_b=\frac{1}{2}\operatorname{erfc}\left(\sqrt{\frac{E_b}{N_0}}\right)` |

BER block: latin `b` subscripts; `\operatorname{erfc}` — same erratum as [demonstrator 1](diagram-lab-pilot-a2-bpsk-demonstrator.md).

---

## 5. Remaining build steps

1. ~~P7a / P7b on sender ref~~ — **done (18/18)**.
2. ~~Add AWGN + coherent RX + BER appendix~~ — **draft on sheet**; complete §7 polish.
3. Check in `…-full.json` + PNG; do **not** alter sender-only artefacts.
4. User accept D2-2 / D2-3 → **D5d**; **D5e** SVG vs PNG + JSON later.

---

## 6. Acceptance (demonstrator 2)

| ID | Criterion | Pass? |
| --- | --- | --- |
| D2-1 | Sender reference JSON opens and matches screenshot | ✓ |
| D2-2 | Full link TX → AWGN → RX → BER (generic symbols only) | |
| D2-3 | No regression vs P5c arrows, P4 labels, P6 layers | |
| D2-4 | P7a + P7b checklists closed on this build | ✓ |
| D2-5 | Sender artefacts in §2 checked in (immutable) | ✓ |

**After accept:** Resume roadmap — **D5d** → optional **P5e** impl → **D5e** SVG golden test from §2.

---

## 7. User workflow evaluation (qualitative)

**Recorded:** 28 Nov 2026, while building the **full** BPSK 2 sheet (user observations — **not** a timed benchmark vs Visio, PowerPoint, or other tools).

| Observation | Notes |
| --- | --- |
| Learning curve | Some initial practice before efficient operation. |
| Perceived speed (post-familiarisation) | User considers scientific diagram construction **potentially faster** than conventional drawing tools — **subjective**, not measured. |
| Integrated math | LaTeX/Markdown on blocks, wires, and annotations is a **major workflow advantage** vs pasting equation images. |
| Automatic arrowheads | Substantially reduces manual arrow editing along signal flow. |
| Semantic connectivity | Port-based wiring and snapping support kommtech-style diagrams better than pure polyline editors (user impression). |
| Configuration repetition | Many generic blocks need the same visibility, format, and colour tweaks — motivates [application and block presets](diagram-lab-application-block-presets.md) (gated; no impl in freeze). |

**Complementary mechanisms:** Application presets (before create) → block presets (at place) → [P5e](diagram-lab-multi-object-property-editing.md) (after place). See presets doc §1.

**Feature freeze:** Document only; continue manual demonstrator; then **D5d**; P5e and presets remain gated.

---

## 8. Full-sheet polish checklist (content, not editor)

Remaining **diagram content** fixes on the in-progress full sheet (user, 28 Nov 2026):

| Item | Target |
| --- | --- |
| Middle decorative frame title | **AWGN Channel** (not “Scientific Annotation”) |
| Noise branch wire / label | **`n(t)`** on noise → adder path |
| Coherent RX mixer output | Label **`y(t)`** on wire after local oscillator mixer |

After polish: export `a2-bpsk-demonstrator-2-full.diagram.json` + PNG; leave §2 sender pair immutable.