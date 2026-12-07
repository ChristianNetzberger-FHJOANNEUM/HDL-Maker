# Diagram Lab — Multilingual Semantic Content and Presentation Architecture

**Status:** Architecture vision only (Dec 2026). **Not** an implementation authorization. **Does not** require multilingual product code before **UA1d** or block current appearance work.

**Related:** [semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md), [programmable drawing and Command API](diagram-lab-programmable-drawing-and-command-api-vision.md), [programmable educational authoring](diagram-lab-programmable-educational-authoring-vision.md), [parametric graphics and presentation](diagram-lab-parametric-graphics-and-presentation-vision.md), [parametric visibility and multi-level abstraction](diagram-lab-parametric-visibility-and-multi-level-abstraction-vision.md), [unified authoring](diagram-lab-unified-authoring-and-workspace-architecture.md), [extensible objects and multimedia](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) §A6.

---

## 1. Separation principle

| Layer | Language-independent | Language-dependent |
| --- | --- | --- |
| Identity | Object IDs, port IDs, net connectivity, functional hierarchy | — |
| Geometry | Path points, stroke samples, block footprints (as authored) | — |
| HDL / math semantics | Identifiers, equations, types | — |
| Presentation | Stable resource keys | Translated strings, audio, captions |

**One technical diagram** can expose **multiple language resources** without duplicating geometry or connectivity per locale.

---

## 2. Translatable content (examples)

- Block display labels and descriptions  
- Free text objects (UA1d)  
- Diagram/sheet titles  
- Tables, axis labels, legends  
- Tooltips and inspector help  
- Presentation step captions and narration scripts  
- Audio explanations (per language)  
- Learning questions and feedback text  

**Must not change on language switch:** functional HDL identifiers, port identities, object IDs, nets, hierarchy, mathematical meaning of expressions.

---

## 3. Conceptual text resources

Each logical string is addressed by a **stable resource ID** (not by current cell text):

- Source language (authoring locale)  
- Zero or more target locales  
- Defined **fallback** chain (e.g. `de` → `en` → resource default)  
- Optional glossary term links for consistent engineering vocabulary  

A future **Text Resolver** would resolve `(resourceId, locale, context)` → display string at render time (inspector, stage, export, player). **No binding schema** is fixed in this vision document.

---

## 4. Layout and typography

Language switch must cope with:

- Shorter/longer strings (German labels vs English)  
- Wrapping, text boxes, alignment  
- Optional auto-shrink within max bounds (policy per object class)  
- Full **Unicode**  
- Future **bidirectional** scripts (RTL) in viewer/export pipelines  

**Functional blocks:** changing display language **must not** implicitly recompute port positions or wire routes. Layout anchors remain geometry-driven; text fits within declared regions.

---

## 5. Audio, transcription, and synthetic speech (optional pipeline)

```
Original microphone capture (immutable)
  → Speech-to-text (reviewable draft)
  → Editorial correction
  → Translation (human or assisted)
  → Text-to-speech (neutral voice per locale)
  → Alternate audio resources linked to presentation timeline
```

| Policy | Detail |
| --- | --- |
| Original audio | Preserved as source asset |
| Voices | Neutral synthetic speakers; no requirement to clone presenter voice |
| Independent selection | Diagram language ≠ audio language ≠ subtitle language |
| Glossary | Shared technical term map across STT/MT/TTS |
| Quality | Auto transcripts/translations always **editable** |
| Deployment | Local processing **possible**; external services **optional only** |

**Evaluation candidates (no decision):** `MediaRecorder`, faster-whisper, local MT models, Piper, Kokoro, WebVTT captions.

---

## 6. Presentation timing per language

Semantic **structure** (ordered steps, object highlights) is **locale-independent**. **Physical playback duration** differs per language:

- German narration may run longer than English for the same step  
- Timeline events should bind to **explanation anchors** (step id, sentence id, explicit sync marker), not assume equal audio length  
- Player adjusts pause lengths or allows overlap policies per export profile  

See [semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md).

---

## 7. Consequences for later decisions

| Area | Implication |
| --- | --- |
| **UA1d text preflight** | Plan text objects and labels as **resource-backed** where appropriate; avoid hard-coding “the string is the identity” |
| **Command API** | Mutations address resource IDs + locale patches, not only literal strings |
| **Export** | SVG/PDF may embed one locale per export job; metadata carries `xml:lang` where relevant |
| **Presentation package** | Transcript and caption tracks are first-class alongside audio |
| **Appearance roadmap** | No new mandatory i18n layer for UA1c.3b.x |

Multilingual support is **not** a prerequisite gate for UA1d implementation start; UA1d should **not** paint authors into a corner that requires duplicate diagrams per language.

---

## 8. Non-goals

- Choosing TM/TTS vendors or adding npm dependencies now  
- Automatic translation without human review for graded content  
- Locale-specific functional renames (identifiers) via language toggle  