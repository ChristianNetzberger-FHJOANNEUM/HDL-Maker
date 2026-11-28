# Application and Block Presets — architecture finding (gated)

**Status:** **Finding only** (28 Nov 2026). **No implementation.** **Not** released during BPSK demonstrator 2 feature freeze.  
**Related:** [P5e multi-object properties](diagram-lab-multi-object-property-editing.md), [P5 roadmap §5d](diagram-lab-pilot-a2-p5-roadmap.md), [canonical architecture policy](diagram-lab-canonical-architecture-policy.md), [BPSK 2 workflow §7](diagram-lab-pilot-a2-bpsk-demonstrator-2.md).

**Origin:** Qualitative user workflow from [BPSK demonstrator 2](diagram-lab-pilot-a2-bpsk-demonstrator-2.md) — semantic connectivity, automatic arrowheads, and integrated math typography reduced manual polish vs conventional drawing tools. Repeated per-block configuration suggested **application-specific defaults** and **placement templates**.

---

## 1. Three efficiency layers (workflow model)

| Mechanism | When | Purpose |
| --- | --- | --- |
| **Application preset** | Before / at sheet start | Diagram-wide presentation and defaults for **new** blocks |
| **Block preset** | On place from palette | Preconfigured **generic** symbol instance (ports, text, style, visibility) |
| **P5e** | After placement | Explicit batch edit of **existing** instances |

**Goal:** Minimize retrospective property tuning. P5e complements presets; it does not replace them.

**Gate order (provisional):** BPSK 2 accept → **D5d** → **P5e** impl → **Presets** investigation + freigabe → later packages.

---

## 2. Application presets (discussion draft)

**Concept:** In diagram settings, choose an intended use case (e.g. **Scientific diagram**). Preview shows derived defaults; values below are **discussion proposals**, not normative product spec.

### Scientific Diagram (example)

| Setting | Proposed default |
| --- | --- |
| Arrowhead default | Automatic |
| Port marker visibility | Interactive |
| Grid | Visible |
| Grid snap | Enabled |
| New blocks: show instance name | On |
| New blocks: show port names | On |
| New blocks: show display text | On |
| Default text format | Markdown |

**Other candidates (names only):** HDL block diagram, signal processing, presentation graphics.

**Later:** User-defined application presets (save/load).

**Scope:** Affects **new** diagram/session defaults and **newly placed** blocks only — not retroactive mutation of existing instances (see §4).

---

## 3. Block presets (discussion draft)

**Principle:** Presets are **initialisation templates** for instances of **existing** catalogue symbols. They **do not** create new symbol definitions or presentation-only library variants. [P5d](diagram-lab-pilot-a2-p5d-generic-circle.md) instance-owned ports remain the port model.

| Preset name | Intent (illustrative) |
| --- | --- |
| Processing block | 1 in, 1 out; Markdown display text; instance name hidden |
| Signal source | No input; 1 out; blue fill |
| Signal sink | 1 in; no out; blue fill |
| Multiplier | Generic circle; 2 in, 1 out; LaTeX display |
| Summation | Generic circle; individual port layout pre-seeded |
| Subsystem frame | Background, decorative, dashed, partial transparency |
| Scientific annotation | Text box; transparent background; LaTeX; no border |

Presets may seed: port count/placement/direction, display text, typography mode, visibility flags, arrangement (layer, decorative), and colours — all as **instance fields** at place time.

---

## 4. Proposed resolution order (policy)

| Priority (low → high) | Layer |
| --- | --- |
| 1 | Canonical editor defaults |
| 2 | Application preset |
| 3 | Block preset (at placement) |
| 4 | Block instance (user edits; highest) |

**Normative simplification:**

- Resolve block-preset + application defaults **once at placement**; write concrete values onto the instance.
- **No** persistent dynamic link from instance → preset. Changing a preset later must **not** silently alter existing diagrams.
- **Save/Load**, copy/duplicate, **Undo/Redo** stay instance-local (no preset indirection in history).
- **P5e** remains the supported path for intentional multi-instance updates after placement.

Align with [canonical architecture policy](diagram-lab-canonical-architecture-policy.md): reuse existing mutators and `EditSession` / transaction history; no parallel document model.

---

## 5. Non-goals (this finding)

- No preset implementation in BPSK 2 freeze window.
- No new symbol definitions for “pretty variants”.
- No measured A/B benchmark vs Visio or PowerPoint (user speed claims stay **qualitative** in demonstrator docs).
- No replacement for Library Manager or Symbol Designer.

---

## 6. Open design questions (for a future spec)

- Inspector UX: preset picker on place vs palette sub-menu vs “insert special”.
- How application preset interacts with per-document `presentation` already on `DiagramDocument`.
- Block preset storage: built-in catalogue vs user library vs project file.
- Migration: opening old sheets without preset metadata.

---

## 7. Acceptance criteria (future package — placeholder)

TBD when gated. Minimum bar: placement produces same JSON as manual setup today; preset change does not rewrite loaded documents; selfcheck covers resolution helpers if added.