# PLD0.3 — Vue component reuse in portable Quarto HTML

**Status:** **Accepted** 2026-12-03 — user manual **9/9 PASS** (see [pld0-acceptance.md](pld0-acceptance.md)).  
**Baseline:** Diagram Lab `6e04a88`; PLD0.1 accepted.

## User acceptance summary

All F2-01…F2-09 passed, including offline HTML, Web Audio, RTC `lab01.html`, and Quarto Live Preview.

## Component inventory (`_PLD/components/`)

| File | Purpose | Deps | Class |
| --- | --- | --- | --- |
| `plot-v-of-b.vue` | Canvas plot \(V=B^{R/B}\), sliders | `vue` only | **A** — integrated |
| `banner-matrix.vue` | Matrix-style canvas banner | `vue` only | **A** — integrated |
| `banner-codetree.vue` | Huffman/code-tree animated banner | `vue` only | **A** — integrated |
| `morse-generator.vue` | Web Audio noise + Morse | `vue`; `watch` via build auto-import | **B** — integrated |
| `ginko-quiz.vue` | Quiz shell | Nuxt `Quiz`, types | **D** — PLD0.4a only |
| `quiz/*` | Full Ginko quiz UI | Nuxt stack | **D** — investigation |

**Original `.vue` files in `components/` were not modified for PLD0.3.**

## Integration approach (accepted)

**Vue `defineCustomElement()` with `shadowRoot: false` (light DOM)**

| Criterion | Decision |
| --- | --- |
| Authoring | ````{=html} <pld-plot-v-of-b></pld-plot-v-of-b> ```` |
| Bundle | Single IIFE `scientific-widgets.js` + CSS |
| Offline | Inlined into each HTML via Quarto `embed-resources` |
| Nuxt | Not required at runtime |

**Shadow DOM (initial pilot):** rejected — scoped SFC CSS in global bundle did not apply inside shadow roots (Fix2).

**`createApp()` per mount:** not needed for this pilot.

## Build layout

```
_PLD/
  components/           # unchanged Vue sources (+ quiz/ reference)
  widget-build/         # package.json, package-lock.json, Vite
  RTC-Pilot/
    widget-include.html
    widget-demo.qmd
    lab01.qmd           # RTC + optional widget demo section
  docs/
```

Generated (gitignored): `RTC-Pilot/dist/`, `RTC-Pilot/assets/scientific-widgets.*`, `widget-build/node_modules/`.

## Runtime fixes (documented)

### Fix1 — `process is not defined`

- **Cause:** Unresolved `process.env.NODE_ENV` in Vue runtime inside Vite lib IIFE.
- **Fix:** `vite.config.ts` → `define: { 'process.env.NODE_ENV': JSON.stringify('production') }`.
- **Gate:** `scripts/validate_widget_bundle.py`.

### Fix2 — presentation

- **Cause:** Default shadow DOM + global `data-v-*` CSS; host `overflow: hidden` clipped canvas.
- **Fix:** `shadowRoot: false`, `pld-integration.css`, host classes in `styles.css`.

## Automated verification (closeout)

| Gate | Tool |
| --- | --- |
| Widget build | `widget-build/build-widgets.ps1` |
| No `process.env` in bundle | `validate_widget_bundle.py` |
| SVG XML | `validate_svgs.py` |
| External script URLs | `validate_html_self_contained.py` |
| Embedded SVG in `lab01.html` | `validate_embedded_svgs.py` |
| Full publish | `render.ps1` |

Manual acceptance **9/9** — not re-run by automation in closeout.

## Architectural considerations

- **Light DOM:** Quarto theme CSS may affect widget markup; use host wrappers and integration CSS for isolation where needed.
- **Bundle size:** ~2 MB self-contained HTML with Vue runtime.
- **Web Audio:** browser user-gesture policy applies.
- **Quiz / Basin:** out of scope until PLD0.4b+ ([pld0.4a-quiz-architecture-investigation.md](pld0.4a-quiz-architecture-investigation.md)).

## Commands

```powershell
cd C:\_Git\HDL-Maker\_PLD\widget-build
.\build-widgets.ps1

cd C:\_Git\HDL-Maker\_PLD\RTC-Pilot
.\render.ps1
.\preview.ps1
```

Force widget rebuild: `$env:PLD_FORCE_WIDGET_BUILD = "1"; .\render.ps1`