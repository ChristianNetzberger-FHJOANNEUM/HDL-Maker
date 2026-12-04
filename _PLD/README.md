# Portable Learning Documents (PLD)

**PLD** is the authoring area for **standalone HTML laboratory and lecture material** inside the HDL-Maker repository. It is separate from Diagram Lab application code.

Current pilot: **`RTC-Pilot/`** — Real-Time Computing laboratory documents.

## Directory layout

```
_PLD/
  README.md          ← you are here
  .gitignore
  components/        ← existing Vue lecture widgets (sources unchanged)
  widget-build/      ← isolated Vite build → scientific-widgets IIFE
  docs/              ← PLD architecture / acceptance notes
  RTC-Pilot/
    _quarto.yml      ← project-wide Quarto defaults
    lab01.qmd        ← RTC laboratory document
    widget-demo.qmd  ← Vue widget technical demo
    styles.css
    render.ps1
    preview.ps1
    diagrams/        ← SVG (e.g. Diagram Lab exports)
    images/          ← photos or misc raster assets
    plots/           ← plot sources + generated PNG
    examples/        ← runnable Python for students
    dist/            ← generated HTML (gitignored)
```

**Source** lives in `RTC-Pilot/`; **published** artifacts go to `RTC-Pilot/dist/`.

## Prerequisites

- **Quarto** 1.x (tested with 1.11.9). User install: `%LOCALAPPDATA%\Programs\Quarto\`
- **Python 3** (for running examples — not required to *view* HTML)
- Jupyter, R, and TinyTeX are **not** required for this pilot

If `quarto` is not on `PATH`, use the full path or set:

```powershell
$env:QUARTO_BIN = "$env:LOCALAPPDATA\Programs\Quarto\bin\quarto.cmd"
```

## One-time plot asset (if missing)

```powershell
python plots/generate_synthetic_deviation.py
```

(Matplotlib is **not** required; the script uses the Python stdlib only.)

## Render (publication HTML)

```powershell
cd C:\_Git\HDL-Maker\_PLD\RTC-Pilot
.\render.ps1
```

`render.ps1` runs `scripts/validate_svgs.py` (stdlib XML parse on `diagrams/*.svg` and QMD references) **before** Quarto, and `scripts/validate_embedded_svgs.py` on embedded SVG data in `dist/lab01.html` **after** render. Invalid SVG blocks publication with a file-specific error.

Equivalent:

```powershell
quarto render
```

Outputs: `RTC-Pilot/dist/lab01.html`, `dist/widget-demo.html` (Vue bundle inlined via `embed-resources`).

## Vue scientific widgets (PLD0.3)

```powershell
cd C:\_Git\HDL-Maker\_PLD\widget-build
.\build-widgets.ps1          # only when .vue files change

cd C:\_Git\HDL-Maker\_PLD\RTC-Pilot
.\render.ps1                 # builds widgets automatically if missing/outdated
```

Authoring:

````markdown
```{=html}
<pld-plot-v-of-b></pld-plot-v-of-b>
```
````

Custom elements: `pld-plot-v-of-b`, `pld-banner-matrix`, `pld-banner-codetree`, `pld-morse-generator`.

Details: [docs/pld0.3-vue-widgets-pilot.md](docs/pld0.3-vue-widgets-pilot.md). Quiz pilot: [docs/pld0.4b-offline-quiz-pilot.md](docs/pld0.4b-offline-quiz-pilot.md). Strategic authoring: [../docs/scientific-content-authoring-architecture.md](../docs/scientific-content-authoring-architecture.md).

## Live preview while editing

```powershell
cd C:\_Git\HDL-Maker\_PLD\RTC-Pilot
.\preview.ps1
```

Or:

```powershell
quarto preview lab01.qmd
```

Edit `lab01.qmd`; Quarto reloads the preview when you save.

## Adding a Diagram Lab SVG

1. Export SVG from Diagram Lab.
2. Save under `RTC-Pilot/diagrams/`.
3. Reference in the `.qmd`:

   `![Caption](diagrams/your-diagram.svg){#fig-id}`

4. Re-render.

## Adding scientific plots

- Prefer committed PNG/SVG under `plots/` or `images/`.
- Regenerate with a script if needed (see `plots/generate_synthetic_deviation.py`).
- Reference with a figure id for cross-references: `{#fig-name}`.

## Mathematics

Use standard Quarto / Pandoc math:

- Inline: `$T_i = t_i - t_{i-1}$`
- Display: `$$...$$` on its own lines

This pilot uses `html-math-method: mathml` in `_quarto.yml` for offline-friendly formulas without a separate math font CDN.

## Python examples in the document

Keep runnable code in `examples/`. Include in the QMD without duplicating:

````markdown
```{.python}
{{< include examples/timing_measurement.py >}}
```
````

(The `include` attribute on fenced blocks did not populate content under Quarto 1.11.9 in this project; the shortcode inside a `.python` block does.)

Rendering has `execute: enabled: false` — Python is not run during `quarto render`.

## Offline verification

1. Run `.\render.ps1`.
2. Copy **only** `dist/lab01.html` to another folder.
3. Open with `file://` in a browser (disconnect network optional).
4. Check TOC, figures, math, and code-copy buttons.

## Generated vs tracked files

| Track in git | Ignore (see `.gitignore`) |
| --- | --- |
| `*.qmd`, `styles.css`, `_quarto.yml`, scripts | `dist/`, `.quarto/`, `*_files/`, `_freeze/` |
| `diagrams/`, `examples/`, `plots/*.py` | `__pycache__/` |
| Committed plot outputs you need for render | — |

## Future Diagram Lab integration

PLD0.1 uses a **manual SVG export** workflow. No Diagram Lab code changes are required. After PLD0.1 acceptance, replace the fixture SVG with a real Diagram Lab export and evolve `lab01.qmd` into the teaching-week assignment.