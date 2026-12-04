# PLD document layout (content width)

Portable PLD HTML uses **Quarto’s native grid** for the main content column. Do not use `transform: scale()` or browser zoom to emulate width.

## Project default (`RTC-Pilot/_quarto.yml`)

| Token | Default | Role |
| --- | ---: | --- |
| `grid.body-width` | **1000px** | Rendered body column (PLD default) |
| `grid.sidebar-width` | 220px | TOC / sidebar column |
| `grid.margin-width` | 180px | Outer margin columns |
| `grid.gutter-width` | 1.5rem | Column gap |

`RTC-Pilot/styles.css` does not set `body { max-width: … }` (that conflicted with the Quarto grid in Fix4).

## Per-document override (QMD YAML)

```yaml
format:
  html:
    grid:
      body-width: 1000px
      sidebar-width: 220px
      margin-width: 180px
      gutter-width: 1.5rem
```

| Document | `body-width` | Notes |
| --- | ---: | --- |
| Default / `widget-demo` | 1000px | `_quarto.yml` |
| `quiz-demo.qmd` | 1000px | Explicit (same as default) |
| `lab01.qmd` | 1000px | Lab / diagrams |

Authoring may use 700px, 900px, 1200px, etc.; re-run `render.ps1`.

## Effective content width

Quarto’s body **track** uses `calc(body-width − 3rem)` inner padding. On load, `pld-layout-control.js` **detects** the configured `Npx` from embedded Quarto CSS and treats that as **Reset**.

At runtime, `--pld-body-width-px` (see `pld-layout-width.css`) overrides the grid body-content track without re-render.

## Interactive width control (Fix5)

| Control | Behaviour |
| --- | --- |
| **Toggle** | Layout icon below title block |
| **Slider** | 500–1400 px, step 50 |
| **Presets** | 700, 1000, 1200 px |
| **Reset** | Restores YAML/rendered default for this file |
| **Narrow viewports** | Width clamped to available space (no horizontal page overflow) |
| **Storage** | Optional `localStorage` (`pld-document-body-width`); fails silently on `file://` |

Files (inlined via Quarto `embed-resources`):

- `pld-layout-include.html` → `pld-layout-width.css`, `pld-layout-control.js`
- Included from `_quarto.yml` and `quiz-demo.qmd`

Events: `pld-layout-width` custom event (detail includes `bodyWidthPx` and `fontSizePx`) + `window` `resize`. Quiz/Vue state is **not** remounted.

## Interactive typography (Fix6)

| Control | Behaviour |
| --- | --- |
| **Font slider** | 12–24 px (step 1) on `html` via `--pld-font-size-px` |
| **Presets** | Small 14, Normal 16, Large 18, XL 20 px |
| **Reset font / Reset all** | Restores detected document default root size |
| **Independence** | Body column uses `--pld-grid-body-padding-px` (48px fixed), not `3rem`, so width track does not shift when font size changes |

Document text uses `body { font-size: 1.05rem }` in `styles.css` when typography control is off. With **Fix6a**, `html.pld-layout-typography-on` sets body and content font sizes from `--pld-font-size-px` with `!important` (Bootstrap loads after include-in-header and previously overrode root `html` font-size).

### Fix6a root cause (typography slider inactive)

| Observation | Cause |
| --- | --- |
| Slider label updates | JS sets `--pld-font-size-px` on `documentElement` |
| No visible change | Quarto/Bootstrap CSS **after** `pld-layout-typography.css` sets `:root { font-size: var(--bs-root-font-size) }`, winning the cascade over `html { font-size: calc(var(--pld-font-size-px) * 1px) }` without `!important` |
| Fix | Class `pld-layout-typography-on` + `!important` on `html`/`body` + sync `--bs-root-font-size` / `--bs-body-font-size` |

Quiz question prominence: `pld-quiz-integration.css` tokens `--pld-quiz-question-scale` / `--pld-quiz-answer-scale` (PLD bundle, not Vue sources).

### Copy layout settings

Copies Quarto YAML for current slider values:

```yaml
format:
  html:
    fontsize: 17px
    grid:
      body-width: 1100px
```

Paste into QMD front matter and re-run `render.ps1`. Clipboard API may be unavailable under `file://`; a read-only textarea fallback is shown.

Persistence: `localStorage` key `pld-document-layout-settings` JSON `{ width, fontSize }` (optional).

### Widget resize notes

| Widget | Dynamic resize |
| --- | --- |
| Quiz (Vue CE) | Layout-only; state preserved |
| Banner / codetree / morse | CSS-width responsive |
| **Plot (`pld-plot-v-of-b`)** | Fixed 600×450 canvas in source — bitmap does not redraw on width change (known limitation; integration-layer redraw deferred) |

## Offline verification (C02 + F5-09)

1. Render: `render.ps1`.
2. Copy **only** `dist/quiz-demo.html` to an empty folder.
3. Disable network; open via `file://`.
4. Confirm quiz + layout control work.

## Future

Interactive width is implemented; richer presets or per-course policies can extend the same `--pld-body-width-px` mechanism.