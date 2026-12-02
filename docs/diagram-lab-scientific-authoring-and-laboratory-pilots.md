# Scientific Authoring and Laboratory Pilots — Planning

**Status:** Planning targets only (2026-12-02). **Not** implementation authorization.  
**Related:** [diagram-lab-application-pilots.md](diagram-lab-application-pilots.md), pilots A1/A2/BPSK.

---

## 1. Proposed roadmap dependency graph

```mermaid
flowchart TD
  S[Phase S Stabilization INT-1 manual]
  L0[L0 Architecture contracts]
  L1[L1 Reusable symbols slice]
  L2[L2 Static artwork]
  L3[L3 Symbol Editor V1]
  V1[V1 Static publication]
  M1[M1 Capture pilot]
  M2[M2 Multimedia playback]
  P1[P1 Laboratory packages]
  S --> L0 --> L1 --> L2
  L2 --> V1
  L1 --> L3
  L2 --> M1 --> P1
  M2 --> P1
  V1 --> P1
```

**Wire maturity (Phase S continuation):** see [diagram-lab-stability-and-safe-extensibility-roadmap.md](diagram-lab-stability-and-safe-extensibility-roadmap.md) — not duplicated here.

---

## 2. Pilot catalogue

### Pilot A3 — Scientific Content Authoring

| Item | Acceptance objective | Prerequisites |
| --- | --- | --- |
| Reusable oscillator symbol | Save/import round-trip | L1 |
| Python-generated SVG | Stage A import | L2 **Verified** capability |
| Hardware photograph | D3d import | L2 |
| Logical ports on photo symbol | Guided/side ports | A2-P1 guides |
| Scientific block diagram | BPSK-class labels | Verified |
| Reopen portable doc | Embedded defs | **Verified** pattern |
| Standalone viewer | V1 | D5f slice |
| Obsidian/Ginko embed | Stage 1–2 | Viewer + export |

**Scope boundary:** No webcam, no audio.

---

### Pilot A4 — Multimedia Communication Systems

| Item | Acceptance objective |
| --- | --- |
| Spectrum analyzer looping video | M2 |
| Audio on signal blocks | Click-to-play, no model mutation |
| Static export fallback | Poster frame |

**Deferred until M2 authorised.**

---

### Pilot A5 — Classroom Experiment Capture

| Step | Verify |
| --- | --- |
| Live webcam preview | Explicit user consent |
| Snapshot → `ImageAsset` | Transactional |
| Export + open elsewhere | No camera required |

**Deferred until M1 authorised.**

---

### Pilot A6 — Student Laboratory Submission (RTC TDOA)

**Concrete future content (proposed):**

- Photo of acoustic setup
- Zybo + microphone block diagram
- Sampling parameters (block properties / text)
- WAV or plots as assets (Stage A import initially)
- Written conclusions (labels / companion markdown)

**Workflow (strategic):**

1. Teacher provides template diagram/package.
2. Student edits in browser or HDL-Maker.
3. Student exports ZIP or directory.
4. Teacher reviews offline — no student IndexedDB dependency.

**AI resilience:** Timestamps and media support assessment; **do not** claim they prove authorship alone.

**Privacy:** Consent for photos/audio; minimize retained biometric data in templates.

---

## 3. Earlier vertical-slice pilots (user table)

| Pilot | Insight |
| --- | --- |
| BPSK Demonstrator | Scientific diagrams + math — **Verified** suitable stack |
| RTC I²C | HDL professional sheets |
| Hierarchical counter | VHDL + hierarchy |
| Register insert | Composite ops (future pattern cmd) |
| Ginko integration | Blocked on external spec |
| Executable Python diagram | [adr-executable-python-block-diagrams.md](adr-executable-python-block-diagrams.md) — separate track |

---

## 4. Capability matrix (condensed)

| Capability | State | Pilot |
| --- | --- | --- |
| Symbol embed + library save | Verified | A3 |
| SVG/bitmap import | Verified | A3 |
| LaTeX/Markdown display | Verified | A3 |
| Save block as symbol productised | Partial | A3 |
| Library search/categories UI | Partial | A3/L1 |
| SVG export | Planned D5e | A3 |
| Embedded viewer | Planned D5f | A3 |
| Video/audio | Missing | A4 |
| Webcam | Missing | A5 |
| ZIP submission | Proposed | A6 |
| RTC template | Not authored | A6 |

---

## 5. Conflicts with existing decisions

| Topic | Resolution |
| --- | --- |
| CL stream vs L1 library | **Align** L1 with CL0 scope; avoid duplicate manager specs |
| D5d large diagram campaign | **Suspended** for C50 target — scientific track independent |
| INT-1 | **Do not** block doc work; **do not** change INT-1 code in planning phase |
| Package B | Archived; not baseline |