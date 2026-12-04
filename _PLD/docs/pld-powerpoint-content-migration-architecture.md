# PowerPoint Content Migration — Architecture (PLD)

**Status:** Strategic / documentation only (2026-12-04). **No importer implementation** until **PLD0.6a** investigation is authorized on a real user-supplied RTC PPTX.

**Parent:** [scientific-content-authoring-architecture.md](../../docs/scientific-content-authoring-architecture.md)

## Objective

Recover existing RTC lecture decks as **structured, improvable** teaching content — not slide-for-slide HTML clones.

## Two stages (must stay separate)

| Stage | Purpose |
| --- | --- |
| **1. Content recovery** | Titles, lists, tables, math (where recoverable), images, shapes, notes, order — minimal semantic change |
| **2. Didactic redesign** | Explanations, diagrams, interactives, quizzes, labs, Python — educator-controlled |

Do **not** conflate automatic extraction with AI didactic rewriting. Preserve original PPTX (and optional PDF) for comparison.

## PPTX vs PDF

| Format | Role |
| --- | --- |
| **PPTX** | **Primary** — structure, hierarchy, embedded media, tables, grouping, notes |
| **PDF** | Reference, archive, visual compare, fallback extraction, hard graphics |

## Importer concept (future)

**Candidate stack (investigate in PLD0.6a):** Python, `python-pptx`, Open XML, ZIP/XML, optional render/export tools.

**Outputs (target):**

- Markdown text
- Extracted media
- Structured metadata + **provenance manifest** (slide/object traceability)
- Slide previews where practical
- Diagnostics for unsupported objects (no silent drop)

**Safety:** Never auto-modify source PPTX; re-import must not overwrite manually improved Markdown without explicit merge policy.

## Graphics recovery levels

| Level | Approach |
| --- | --- |
| A | Extract embedded images (original format) |
| B | Export drawings as SVG/PNG (tool-dependent) |
| C | Suitable shapes → Diagram Lab JSON (**future**; no electrical inference from connectors alone) |
| D | Visual fallback (slide crop) + keep original |

**Note:** `python-pptx` is not a full PowerPoint renderer.

## Conceptual project layout

```
course-migration/
  source/           # original PPTX (+ optional PDF)
  import/           # generated Markdown, manifest, previews
  assets/           # extracted media
  diagrams/         # Diagram Lab sources
  quizzes/
  publication/      # Quarto / PLD config
  dist/             # generated HTML (not canonical)
```

Filesystem + Git + Obsidian compatible; not a mandatory new storage product.

## Migration workspace (vision)

Slide navigator, source preview, extracted editor, improved doc preview, diagnostics, review status — **not required** for first pilot (CLI + existing editors suffice).

## AI-assisted import (future)

Clipboard / Markdown / HTML / LaTeX / code / images → semantic preservation; educator review required; interactive AI widgets **not** assumed portable as executable PLD widgets.

## PLD0.6a investigation requirements (when authorized)

On **one real RTC PPTX** supplied by the user:

- Slide count; text objects; list depth; images; tables; math; drawings; groups; connectors; notes; unsupported types.
- Reading order quality; representative slides for PLD0.6b pilot.

**Do not fabricate statistics** before the file is provided.

## Efficiency metrics (future evaluation)

Content recovery rate, graphics reuse, manual minutes per slide, didactic gains, interactivity added, reuse across web/HTML/deck, maintainability, portability — potential research axis; not measured in this document.