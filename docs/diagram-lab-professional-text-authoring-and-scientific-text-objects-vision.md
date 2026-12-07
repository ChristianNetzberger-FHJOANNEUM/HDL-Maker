# Diagram Lab — Professional Text Authoring and Scientific Text Objects

**Status:** **Accepted architecture vision** (Dec 2026, stakeholder review). **Not** an implementation authorization. **Does not** change the product roadmap or the binding **UA1e.1 before UA1d** order.

**Scope:** Direction for **UA1d** preflight and long-term scientific/didactic text. **No** npm dependencies, **no** editor product code in this document.

**Extended stack:** Professional text as a future **object kind** candidate in [extensible object architecture](diagram-lab-extensible-object-architecture-and-multimedia-content-vision.md) §A3.

---

## Confirmed architecture decisions (2026-12-07)

The following are **binding for UA1d planning** until a dedicated preflight revises them. **No** final editor npm choice or document schema until **UA1d preflight**.

| # | Decision |
| ---: | --- |
| 1 | **Variant T4:** retain **object-attached** presentational fields (`displayText` on blocks/wires) **and** introduce **first-class text objects** on the sheet for body copy, legends, and exercises. |
| 2 | **One shared professional text editing host** (mode C) — not one heavy editor instance per text object on the canvas. |
| 3 | **Reuse** `formattedTextParse`, `formattedTextRender`, and **MathJax SVG** (`mathRender`) for read pipelines and suitable authoring previews; extend layout (e.g. wrapping) rather than parallel render stacks. |
| 4 | **Strict separation:** functional HDL identifiers (`Block.name`, `Net.name`, port identity) vs freely formatted **visual** text (captions, labels, text objects). Language switch must not rename nets or ports. |
| 5 | **`sym_textbox` + decorative block** is a **transitional** authoring path; UA1d preflight must define migration toward first-class text objects (data model TBD). |
| 6 | First-class text objects integrate via **UA1e universal selection** (typed object refs) — **no** new general-purpose `selectedTextIds` domain. |
| 7 | **No** definitive rich-text editor or canonical JSON schema in this vision; choices deferred to **UA1d preflight** after editor/spike evaluation. |
| 8 | **UA1d preflight** shall include a **focused editor + rendering + export prototype** (§7.1) before implementation freigabe. |
| 9 | Object-attached captions and standalone text objects may expose **different layout/geometry capabilities** (e.g. anchor to block centre vs free box with wrap/resize) under UA1e **capability intersection**, not one forced UI. |

---

## Related documents

| Topic | Document |
| --- | --- |
| Roadmap slot **UA1d** | [UA1b.3 acceptance §12](diagram-lab-ua1b.3-acceptance.md), [UA0 clipboard strategy §5](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md) |
| **Universal selection** (prerequisite) | [UA1e universal selection review](diagram-lab-ua1e-universal-selection-architecture-review.md) |
| **Appearance** reuse | [Appearance attribute sets vision](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md), [UA1c.3b architecture](diagram-lab-ua1c.3b-architecture-preflight.md) |
| Parametric vs presentation | [Parametric graphics and presentation](diagram-lab-parametric-graphics-and-presentation-vision.md) |
| Programmatic / batch authoring | [Programmable educational authoring](diagram-lab-programmable-educational-authoring-vision.md), [Programmable drawing and Command API](diagram-lab-programmable-drawing-and-command-api-vision.md) |
| **Multilingual** text resources | [Multilingual content and presentation](diagram-lab-multilingual-content-and-presentation-vision.md) |
| **Lecture replay** / presentation text | [Semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md) |
| Scientific stack / **Quarto** | [Scientific content authoring](scientific-content-authoring-architecture.md), [D5e native SVG export](diagram-lab-d5e-native-svg-export-architecture.md), [DLP1 pilot (not accepted)](diagram-lab-pld-publishing-pilot-1.md) |
| Pilot implementations (A2) | [A2-P3 LaTeX labels](diagram-lab-pilot-a2-p3-latex-labels.md), [A2-P3a block LaTeX](diagram-lab-pilot-a2-p3a-block-latex.md), [A2-P4 Markdown + math](diagram-lab-pilot-a2-p4-markdown-math.md), [A2-P5a typography](diagram-lab-pilot-a2-p5a-text-typography.md) |

---

## 0. Legend — what exists today

| Class | Meaning |
| --- | --- |
| **Implemented** | In `diagram-lab` product path, with selfcheck and/or acceptance |
| **Decided requirement** | Documented milestone or acceptance criterion, not fully built |
| **Vision only** | Architecture / future slice — no freigabe |

**Binding roadmap order (unchanged):** UA1c appearance chapter → **UA1e.1** universal selection → **UA1d** text objects → UA1e.2 groups (see [UA1e review §0](diagram-lab-ua1e-universal-selection-architecture-review.md)).

---

## 1. Existing text concept inventory

### 1.1 Implemented today

| Surface | Model | Format | Authoring UI | Render | Export (D5e) |
| --- | --- | --- | --- | --- | --- |
| **Block instance name** | `Block.name` | Plain string | Inspector (P1) | SVG `<text>` | Y |
| **Block display caption** | `Block.displayText`, `textFormat`, `fontSize`, `textAlign`, offsets | `plain` \| `latex` \| `markdown` | Properties on block / `sym_textbox` | Overlay SVG via `formattedTextRender` + lazy **MathJax** (`mathRender`) | Y — same layout pipeline |
| **Wire / net labels** | `Label` on segment anchor; `role` name/note | Same `textFormat` trio | Wire inspector | Overlay + math | Y |
| **Net logical name** | `Net.name` | Plain (HDL identity) | Wire inspector rename | Derived for name-role labels | N/A (logical) |
| **Symbol definition labels** | `SymbolLabel.text` | **Plain only** | Symbol editor (sidebar) | Symbol face | Y via symbol |
| **Text box via paste** | Decorative block + `sym_textbox` | **Always plain** on import | OS paste → `importPlainTextToSheet` | As block caption | Y |
| **Math engine** | **Not persisted** | LaTeX source in doc | — | `mathjax-full` dynamic chunk | SVG paths in export |

**Code anchors:** `document.ts` (fields above); `formattedTextParse.ts` / `formattedTextRender.ts`; `mathRender.ts`; `DiagramStage.vue` (wire + block inspectors, clipboard paste); `importArtwork.ts` (`importPlainTextToSheet`); `sheetSvgExport.ts` (caption emission).

### 1.2 Functional HDL vs visual text

| Kind | Changes connectivity / VHDL? | Examples |
| --- | --- | --- |
| **Functional** | **Yes** | `Block.name`, `Net.name`, port identities |
| **Presentational** | **No** | `displayText`, custom label `displayText`, `showName`, `showDisplayText` |

Renaming a **net** merges/splits logical connectivity; custom **display** strings (A2-P2) do not. UA1d must preserve this boundary for labels attached to engineering objects and for free text objects that are purely decorative.

### 1.3 UA1d requirements (decided, not implemented)

From planning docs — **minimum UA1d target** ([UA0 §5](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md)):

- Place **independent** textbox on canvas (today: `sym_textbox` block workaround).
- Edit multiline **plain / md / latex** with professional UX (today: textarea in inspector).
- **Resize** box; optional border/background (partially via `BlockStyle` on textbox blocks).
- **Width-constrained wrapping** (today: **no** `maxWidth` reflow — newlines in source only).
- **Export parity** with editor (D5e gate for text-heavy fixture — proposed in UA0).

**Explicitly deferred from A2-P4** ([pilot doc §12](diagram-lab-pilot-a2-p4-markdown-math.md)): rich mixed font sizes in one field, full alignment/spacing suite — still open for UA1d preflight.

**Not UA1d:** full LaTeX **document** engine; arbitrary HTML; PowerPoint text import.

### 1.4 Typography fields (implemented subset)

| Field | Where | Notes |
| --- | --- | --- |
| `fontSize` | `Block` caption | Default 12px layout em |
| `textAlign` | `Block` caption | left / center / right |
| `displayTextOffset` | `Block` | Caption shift from centre |
| Symbol label positions | `SymbolLabel` x/y | Plain text only |

No paragraph styles, character styles, or font family picker in product model today. Export uses theme font constants (`PRESENTATION_THEME.fontFamily`) for many primitives.

### 1.5 Stage rendering vs SVG export

- **Shared pipeline:** parse → layout → SVG fragment (text runs + nested MathJax `<svg>`).
- **Editor:** captions render in diagram overlay layer (not separate HTML document per label).
- **Export:** inlines equivalent SVG; avoids `foreignObject` for Quarto `<img>` compatibility ([D5e architecture](diagram-lab-d5e-native-svg-export-architecture.md)).
- **Security:** Markdown parser is **restricted** (no arbitrary HTML execution); math via controlled TeX packages (`mathRender`).

### 1.6 Clipboard text import (implemented policy)

On main sheet paste ([UA0 §3](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md)):

1. Diagram Lab fragment MIME  
2. Image bytes  
3. **`text/plain`** → `importPlainTextToSheet` with **`textFormat: 'plain'`** always  

**Markdown/LaTeX from OS clipboard are not auto-detected** — aligned with UA1d policy below.

### 1.7 Multilingual resources (vision)

Stable **resource IDs** for translatable strings; fallback chains; presentation language independent of HDL identifiers ([multilingual vision](diagram-lab-multilingual-content-and-presentation-vision.md)). **Not implemented.** UA1d preflight should allow binding captions to resource ids without duplicating diagrams per locale.

### 1.8 Quarto / PLD publication

- **Quarto embed path** verified at PLD checkpoint; **DLP1 not accepted** until native D5e SVG paints text/math reliably in `<img>` and standalone SVG contexts.
- Publication stack treats diagrams as **figures** — text must survive **offline HTML**, optional PDF, and `embed-resources` ([scientific-content-authoring-architecture.md](scientific-content-authoring-architecture.md)).

---

## 2. Future text kinds (architecture)

| Kind | Canonical storage (investigation) | Clipboard default | Interpretation |
| --- | --- | --- | --- |
| **Plain** | Unicode string | **Yes** — plain only | Literal |
| **Restricted Markdown** | Source string + `markdown` discriminator | Plain unless user chooses “Paste as Markdown” | Existing A2-P4 subset |
| **LaTeX math** | Source string + `latex` OR math segment inside Markdown | Never implicit | Existing A2-P3/P4 |
| **Rich text** | Structured doc (JSON / ProseMirror doc) **or** lossy HTML snapshot — **TBD** | Never implicit | User selects “Rich” mode |
| **Rich + embedded math** | Rich doc with math nodes referencing LaTeX source | Never implicit | Compose editor + `mathRender` |
| **Standalone formula object** | LaTeX source + geometry box | Paste as LaTeX only | Independent of block/wire |

**Principles:**

- Clipboard **`text/plain`** → plain text object (or plain segment).
- **No** full LaTeX document class/compiler assumption — **expression-level** TeX only (current MathJax scope).
- **No** silent upgrade from plain to Markdown/LaTeX (prevents accidental mis-render from Slack/Word paste).

---

## 3. Professional editor candidates (evaluation, no install)

Qualitative assessment for **offline-capable**, **education-redistributable** Diagram Lab (Apache/MIT/GPL-friendly stacks preferred; verify license per release).

| Candidate | Vue 3 | Offline | License (typical) | Canonical model | Math | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Tiptap / ProseMirror** | Good | Y | MIT | JSON doc | Via extensions | Strong for rich + custom nodes; undo is editor-local |
| **CKEditor 5** | Good | Y | GPL/commercial dual | HTML/JSON | Plugins | Heavier; license review for offline LMS bundles |
| **Milkdown** | Good | Y | MIT | Markdown AST | Plugins | Markdown-first; rich beyond MD needs plugins |
| **CodeMirror 6** | Good | Y | MIT | Plain text | Language modes | Best for **source** editing (LaTeX/MD), not WYSIWYG body |
| **MathLive** | Usable | Y | MIT | LaTeX + MathML | Native | Strong math **field** UI; not full document editor |
| **KaTeX** | N/A | Y | MIT | — | Fast HTML/CSS | **No native SVG** — extra work for D5e parity (rejected for A2-P3) |
| **MathJax** | N/A | Y | Apache-2.0 | — | SVG output | **Already integrated** (`mathjax-full` lazy chunk) |

| Criterion | Tiptap | CKEditor | Milkdown | CM6 | MathLive | KaTeX | MathJax (in repo) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Vue 3 integration | ●●● | ●●● | ●●● | ●●● | ●● | — | — (service) |
| Rich + paragraph styles | ●●● | ●●● | ● | — | — | — | — |
| MD compatibility | ●● | ● | ●●● | ●●● source | — | — | — |
| Math fidelity (scientific) | ●● + bridge | ●● + bridge | ●● | ●● source | ●●● | ●●● speed | ●●● **SVG** |
| Performance (many objects) | ●● | ● | ●●● | ●●● | ●● | ●●● | ●● (on demand) |
| Clipboard | ●●● | ●●● | ●● | ●● | ●● | — | — |
| Editor-internal undo | ●●● | ●●● | ●●● | ●●● | ●● | — | — |
| SVG export path | Via render bridge | Harder | Via MD→layout | N/A | LaTeX out | HTML | **Existing** |
| Quarto / static HTML | FO risk if HTML | FO risk | MD-friendly | source in doc | LaTeX | CSS | **SVG paths** |

**Investigation conclusion:** No single npm package covers **rich text + scientific math + D5e SVG export**. A **hybrid** is likely:

- **MathJax** (keep) for render + export geometry.  
- **CodeMirror 6** or **MathLive** for LaTeX-dedicated and formula objects.  
- **Tiptap** (or Milkdown for MD-centric authors) for long rich bodies — with **canonical JSON** stored in the document, not live HTML DOM.  
- Final choice belongs in **UA1d preflight** with a spike, not this vision.

---

## 4. Editor architecture (separation of concerns)

```mermaid
flowchart LR
  subgraph persist [Persistent document]
    TO[Text object record]
  end
  subgraph session [Editing session - transient]
    ED[Professional editor instance]
    DR[Draft buffer]
  end
  subgraph render [Read pipelines]
    ST[Stage layout]
    EX[SVG export]
    VW[Viewer / Quarto]
  end
  TO --> ST
  TO --> EX
  TO --> VW
  ED <--> DR
  DR -->|Apply transact| TO
  DR -->|Cancel| TO
```

| Mode | Use | Instance policy |
| --- | --- | --- |
| **A — Inspector** | Object geometry, appearance, format selector, resource id | No heavy editor |
| **B — Inline** | Short plain renames, single-line fields | Native `<input>` |
| **C — Professional** | Long MD/rich/LaTeX bodies | **One shared** modal/side editor host; **not** one ProseMirror per text object |
| **D — Read-only render** | Stage, export, presentation player | `formattedTextRender` + `mathRender` (existing) |

**History:**

- **Editor session:** internal undo stack while C is open — **does not** push document `past` until **Apply**.
- **Apply:** single `transact` (or appearance-style gesture commit) → one canonical history step.
- **Cancel:** discard draft; document unchanged.
- **No** second persistent document history ([UA1c gesture pattern](diagram-lab-ua1c.3-architecture-preflight.md) extended to text).

**Focus routing:** align with future unified clipboard service ([UA0 §3](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md)) so C does not fight global Ctrl+Z.

---

## 5. Canonical text model (investigation topics)

**No schema lock-in here** — questions for UA1d preflight:

| Topic | Design questions |
| --- | --- |
| **Identity** | Stable `TextObject.id` distinct from decorative block id if migrating off `sym_textbox` |
| **Geometry** | Position, rotation, z-order; link to UA1e typed refs |
| **Box layout** | Padding, `maxWidth`, auto-height vs fixed height, overflow (clip vs scroll in editor only) |
| **Wrapping** | Reflow on resize — absent today; required for UA1d |
| **Authoritative representation** | Plain/MD/LaTeX: **source string**; Rich: structured JSON; formula object: LaTeX source |
| **Conversion** | Rich → plain export loss; MD ↔ rich round-trip policy |
| **Unicode / locale** | Full UTF-8; `xml:lang` on export; resource resolver for non-source locales |
| **Fonts** | Object-level default vs character styles; fallback stack in export |

**Migration path:** existing `displayText` on textbox blocks could map to first-class text objects **or** remain block-attached captions — preflight must pick one primary pattern to avoid duplicate overlay systems ([UA0 §5.3](diagram-lab-ua0-essential-static-artwork-and-clipboard-strategy.md)).

---

## 6. Appearance integration

| Layer | Examples | Infrastructure |
| --- | --- | --- |
| **Object appearance** | Frame fill/stroke, opacity, layer, lock | Reuse UA1c **appearanceGestureHost**, panels, batch `apply*` when text is a selectable graphic object |
| **Character / paragraph** | Bold, italic, heading level, list | Inside rich/markdown model — **not** `BlockStyle` |

**UA1e:** Text objects select through **universal selection** — **no** fourth parallel `selectedTextIds` domain ([UA1e US-01](diagram-lab-ua1e-universal-selection-architecture-review.md)).

**Future:** [Appearance attribute sets](diagram-lab-appearance-attribute-sets-style-resources-and-presentation-states-vision.md) may define **paragraph/character styles** as resources; Format Painter applies **object** appearance separately from inner text styles.

---

## 7. Rendering and export variants

| Approach | Strengths | Risks / limits |
| --- | --- | --- |
| **SVG `<text>` / `tspan`** | D5e-safe, small, PDF-friendly | Poor complex rich layout; font metrics |
| **SVG paths (outlined text)** | Perfect WYSIWYG for one font | Heavy; editable loss |
| **Nested MathJax SVG** | **Proven** in product | Math only |
| **`foreignObject` + HTML** | Rich layout easy | **Broken in Quarto `<img>`** ([D5e](diagram-lab-d5e-native-svg-export-architecture.md)) |
| **Hybrid** | MD plain lines as `<text>`; math as SVG; rich blocks as bounded layout → SVG | **Recommended investigation track** |

**Security:** no unchecked HTML in export; sanitize or never emit script-bearing SVG; no automatic remote font fetch in offline mode.

**Stage / export / viewer:** one **layout service** feeding both (today’s `formattedTextRender` pattern).

### 7.1 Suggested UA1d preflight export prototype (not implemented)

Build a **text-heavy reference sheet** (plain + markdown + latex + mixed math + wrapped box + rotation case) and extend D5e visual regression:

1. Editor screenshot vs exported standalone SVG vs base64 `<img>` (Quarto path).  
2. Assert **no** `foreignObject` dependency for accepted profile.  
3. Optional Quarto smoke in `_PLD` after D5e.3 — **out of scope** for first UA1d spike.

---

## 8. Scientific and didactic use cases

| Domain | Text needs |
| --- | --- |
| **Communication systems** | Equations (SNR, modulation), figure captions, notation in labels |
| **Digital logic** | Signal names on wires (logical), explanatory notes (presentational) |
| **Signal processing** | Frequency-domain formulas, plot annotations |
| **Labeled diagrams** | Multi-language captions, legend text objects |
| **Programmatic authoring** | Generator fills text slots via Command API ([programmable educational authoring](diagram-lab-programmable-educational-authoring-vision.md)) |
| **Presentation / replay** | Step titles, callouts — **transient** or resource-backed, not duplicate geometry ([semantic presentation recording](diagram-lab-semantic-presentation-recording-vision.md)) |
| **Quarto publications** | Figure captions, math in exports, embed-resources offline |

Presentation-state **highlights** remain in the presentation layer ([parametric vision §0](diagram-lab-parametric-graphics-and-presentation-vision.md)); UA1d focuses on **persistent** sheet text objects and **source** strings for labels.

---

## 9. Architecture variants (reference)

| Variant | Summary | Status |
| --- | --- | --- |
| **T1 — Block-attached only** | `sym_textbox` + `displayText` evolution | **Rejected** as sole long-term model |
| **T2 — First-class text objects only** | New collection; drop captions | **Rejected** — engineering labels stay object-attached |
| **T3 — Graphic path text regions** | Text inside paths | **Rejected** for HDL-adjacent semantics |
| **T4 — Dual model** | Captions on blocks/wires + first-class text objects | **Accepted** — see table above |

**Implementation sequencing (unchanged):** **UA1e.1** → **UA1d preflight** (editor evaluation + §7.1 prototype) → UA1d slices. Editor candidates in §3 remain **evaluation only** until preflight.

**Non-goals:** UA1d implementation in product; new dependencies from this vision; roadmap reordering.

---

## 10. Open questions for UA1d preflight

1. Single rich canonical JSON vs dual store (JSON + cached plain for search/export)?  
2. How do text objects bind to **multilingual resource ids** without breaking undo?  
3. Minimum rich-text feature set (lists, links, code spans) vs A2-P4 Markdown only?  
4. Rotation and shear — export via transformed SVG group vs restricted authoring?  
5. Formula object: inline vs display default; attachment to wires vs free-floating?

---

*Document prepared for local review. No Git push required.*