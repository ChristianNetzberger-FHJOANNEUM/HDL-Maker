# PLD0.4b — First portable offline Ginko quiz (pilot)

**Status:** Implementation complete — **awaiting manual user acceptance** (browser automation unavailable in agent environment).  
**Baseline:** PLD `324b553`, PLD0.4a.1 vendor manifest `032abe00`.

## Reused original implementation

| Layer | Source |
| --- | --- |
| Quiz shell & type UIs | `_PLD/components/quiz/*`, `ginko-quiz.vue` (byte-identical to `fh_neu`) |
| Engine | `_PLD/vendor/fh_neu/app/composables/*`, `types/quiz.ts`, `handlers.ts` |
| MDC inputs | `_PLD/vendor/fh_neu/app/components/mdc/QuizInput*.vue` |
| Button | `_PLD/vendor/fh_neu/app/components/ui/button/*` + `lib/utils.ts` |

No second quiz engine. Original `.vue` files were **not** edited.

## Host adapter (`widget-build/src/shims/` + `pld/`)

| Nuxt surface | PLD replacement |
| --- | --- |
| `useRoute()` | `nuxt-runtime.ts` — static `quizPath` from `window.__PLD_QUIZ_HOST__` |
| `useRuntimeConfig()` | Empty `basinFormEndpoint` when `submissionEnabled: false` |
| `ClientOnly` | Pass-through wrapper component |
| `useTracking()` | No-op `plausibleTrack` |
| `<MDC>` | `PldMdc.vue` — markdown-it + **KaTeX 0.16 HTML** (`pld-markdown-katex.ts`) |
| `<Icon>` | `PldIcon.vue` — SVG subset for quiz icons |
| Identity | Auto `PLD` / `OfflinePilot` on mount in `PldGinkoQuizHost.vue` |
| Basin | Submission UI hidden via CSS; `fetch` to `usebasin.com` rejected |

## Bundle split (optional per document)

| Artifact | Role | Size (build) |
| --- | --- | --- |
| `scientific-widgets.js` + `.css` | PLD0.3 widgets | ~86 KB JS, ~3.5 KB CSS |
| `quiz-widgets.js` + `.css` | Ginko quiz only | ~588 KB JS (~198 KB gzip), ~155 KB CSS (~67 KB gzip) after Fix3 |

- `lab01.qmd` / `widget-demo.qmd`: **only** `widget-include.html` (no quiz deps).
- `quiz-demo.qmd`: both includes via document-level header override.

Vue runtime is bundled **once per included IIFE** (known limitation; shared chunk deferred).

## MDC compatibility (pilot subset)

| Feature | Support |
| --- | --- |
| Bold / italic / breaks | Yes (markdown-it) |
| Inline `$…$` / `$$…$$` math | Yes → KaTeX HTML (MathML hidden in quiz scope) |
| `:quiz-input{index=N}` | Yes (blank; component registered, not in pilot fixture) |
| `:quiz-input-choose{index=N}` | Yes (choose questions) |
| Arbitrary Vue in MDC | **No** |
| Full Nuxt MDC / Content | **No** |

Unsupported syntax should surface as raw text or partial render — not silently dropped (inline directives parsed explicitly).

## Supported question types (tested scope)

| Type | Pilot |
| --- | --- |
| **select** | Yes — with `*italic*` and `$G=\operatorname{ld}(V)$` |
| **choose** | Yes — `++gap++` → choose inputs |
| **sort** | Yes — `vue-draggable-plus` |
| **match** | Not verified this package |
| **blank** | Not verified this package |

## Authoring

```html
<script type="application/json" id="my-quiz-data">[...]</script>
<pld-ginko-quiz quiz-id="my-id" questions-ref="my-quiz-data"></pld-ginko-quiz>
```

Demo: `_PLD/RTC-Pilot/quiz-demo.qmd` → `dist/quiz-demo.html`

## Offline behaviour

- Local scoring via original `handlers.ts`.
- No Basin POST (`submissionEnabled: false`).
- No successful “results sent” path in offline mode (submit block hidden).

## npm dependencies added (quiz build)

`vue-draggable-plus`, `markdown-it`, `katex`, `tailwindcss`, `@tailwindcss/vite`, `@tailwindcss/typography`, `reka-ui`, `class-variance-authority`, `clsx`, `tailwind-merge`, `unplugin-vue-components`

## Build commands

```powershell
..\\widget-build\\build-quiz.ps1    # quiz only
..\\widget-build\\build-widgets.ps1 # scientific only
$env:PLD_FORCE_QUIZ_BUILD='1'; .\\render.ps1
```

## PLD0.4b-Fix3 (presentation, Tailwind, math)

**Symptoms (user screenshot):** tall “parentheses”, LaTeX letters stacked vertically, TeX source visible beside math, oversized icons/buttons, loose vertical rhythm, broken “Question *n* of *m*” header.

**Confirmed root causes**

| Area | Cause |
| --- | --- |
| **Math layout** | Earlier pipeline used `markdown-it-katex` with `output: 'mathml'`. Native MathML renders without KaTeX web fonts → extreme glyph boxes and vertical stacking under Quarto/Bootstrap. |
| **Duplicate math** | KaTeX emits hidden `.katex-html` **and** `.katex-mathml` + `annotation` (TeX source). Without CSS + HTML output, both layers could appear. |
| **`\\operatorname{ld}`** | `markdown-it-katex@2` depends on **KaTeX 0.6**, which does not render `\\operatorname` correctly (red per-letter fallback). Fixture JSON → host passes `Question[]` unchanged (`G=\operatorname{ld}(V)`). Backslash doubling in `ginko-quiz.vue` applies only to **string** props, not PLD’s JSON-script path. |
| **CSS / layout** | Manual `pld-quiz-theme.css` shim covered a small utility subset; quiz SFCs use full Tailwind + shadcn tokens from `fh_neu`. |
| **Icons** | `PldIcon` SVGs lacked `1em` sizing / shrink → flex items stretched SVGs to container width. |

**Corrections (PLD integration only)**

- **Tailwind v4 build:** `pld-quiz-tailwind.css` + `pld-quiz.tailwind.ts` with `important: '#pld-quiz-root, .pld-quiz-root'`, `@source` scan of quiz SFCs / MDC / shims; scoped Ginko CSS variables. No global Nuxt UI / preflight on Quarto body.
- **KaTeX:** `pld-markdown-katex.ts` (dollar rules, **KaTeX 0.16**); `pld-katex-minimal.css` (layout + 4 WOFF2 fonts, generated by `scripts/gen-katex-minimal.py`); `pld-quiz-integration.css` hides `.katex-mathml` / `annotation` under `.pld-quiz-root`.
- **Icons:** `PldIcon.vue` — `pld-icon`, `width/height="1em"`, max 1.5rem.
- **Legacy shim:** `pld-quiz-theme.css` no longer imported (kept for reference).

**Fix3 — differences from Nuxt / further Ginko ports**

| Topic | Nuxt (`fh_neu`) | PLD |
| --- | --- | --- |
| Tailwind | Full `@nuxt/ui`, animations, global theme | v4 **scoped** build (`pld-quiz-tailwind.css`), Ginko colour tokens only |
| MDC / math | Nuxt Content + runtime MDC | `PldMdc.vue` + `pld-markdown-katex.ts` (markdown-it, `$…$`) |
| Icons | Iconify / full set | `PldIcon.vue` path subset |
| Layout width | App chrome (~700px content habit) | Quarto column (see **Fix4** + [`pld-document-layout.md`](pld-document-layout.md)) |
| Basin / tracking | Live endpoints | No-op shims; offline CSS hides submit |

Additional components should reuse the same pattern: scoped Tailwind `@source`, PLD shims for Nuxt APIs, no edits to vendored `.vue` unless explicitly approved.

**Bundle impact (Fix2 → Fix3)**

| Artifact | Fix2 | Fix3 |
| --- | ---: | ---: |
| `quiz-widgets.js` | 436 KB | **588 KB** (+ KaTeX 0.16 in bundle) |
| `quiz-widgets.css` | ~5 KB shim | **155 KB** (Tailwind utilities + KaTeX layout/fonts) |
| `dist/quiz-demo.html` (embedded) | 2 606 342 B | **2 758 835 B** |
| `dist/lab01.html` | 2 045 034 B | 2 045 034 B (unchanged) |

**Functional / visual verification**

| ID | Agent | Result |
| --- | --- | --- |
| F3-01 … F3-14 | Automated where possible | **Partial** — see below |
| Pipeline | `render.ps1` + validators | **PASS** (2025-12-03) |
| Math smoke | `scripts/test-mdc-math.mjs` — `operatorname`, no `#cc0000` | **PASS** |
| Browser UI | MCP `file://` blocked; local `http.server` exited early | **Not completed** — manual |

**Manual acceptance (Fix3)** — same as F3-01–F3-14 in assignment:

1. `dist/quiz-demo.html` via `file://` after `render.ps1`.
2. Select stem: compact inline math \(G=\operatorname{ld}(V)\), **once**, no vertical glitch.
3. Icons, answer chips, header “Question … of …”, feedback/hints readable.
4. Choose + sort on pilot A; pilot B independent.
5. Narrow viewport (~360px): no severe overflow.
6. DevTools: no uncaught errors; `lab01.html` unchanged.

**User sign-off:** Fix3 presentation accepted (readable math, icons, full run to results).

## PLD0.4b-Fix4 (document width + quiz proportions)

**Symptoms:** Quiz worked but felt vertically loose; content column narrower than Ginko’s ~700px design target.

**Root cause (width):** `styles.css` set `body { max-width: 52rem }` while Quarto `page-layout-article` also allocates TOC/margin columns — effective `main.content` width was well below 700px.

**Corrections**

| Layer | Change |
| --- | --- |
| **Quarto grid** | Default in `_quarto.yml`: `body-width: 700px` (+ sidebar/margin/gutter). Override per QMD (`quiz-demo.qmd` 700px; `lab01.qmd` **1000px** for lab/diagrams). |
| **PLD CSS** | `body { max-width: none }`; `.pld-quiz-host { width: 100% }`. |
| **Quiz spacing** | `pld-quiz-integration.css` — slightly tighter `.p-6`, `.mb-6`, select answer `py`, `.prose` (scoped under `.pld-quiz-root` only). |
| **Docs** | [`pld-document-layout.md`](pld-document-layout.md) — width policy, overrides (900/1200 px same YAML). |

**Automated checks (2025-12-03)**

| ID | Result |
| --- | --- |
| F4-01 | Embedded Quarto grid CSS contains `minmax(..., calc(700px - 3rem))` in `dist/quiz-demo.html` (**11×** `700px` tokens) |
| F4-02 | `dist/lab01.html` contains **1000px** grid tokens, **0×** `700px` |
| F4-03–F4-08 | **Pending** — user full acceptance after visual check at 700px |
| F4-09 | `render.ps1` embed-resources — PASS |
| F4-10 | `render.ps1` + lab01/widget validators — PASS |

**Note:** Quarto’s body column is `calc(body-width − 3rem)` inner padding; measure `main#quarto-document-content` in DevTools on a wide viewport (~≥1200px).

## PLD0.4b-Fix5 (interactive document width)

**User context:** Manual PLD0.4b acceptance **23/24** (see [`pld0-acceptance.md`](pld0-acceptance.md)); remaining **C02** offline isolation test.

**Objective:** Reusable layout control for all PLD HTML; default **1000px** aligned with `lab01`.

| Component | Path |
| --- | --- |
| Include hook | `RTC-Pilot/pld-layout-include.html` |
| Runtime CSS | `pld-layout-width.css` (`--pld-body-width-px` grid overrides) |
| Runtime JS | `pld-layout-control.js` (slider, presets, reset, optional `localStorage`) |
| UI chrome | `styles.css` (`.pld-layout-*`) |
| Gate | `scripts/validate_pld_layout.py` in `render.ps1` |

**Behaviour:** Reset restores the **YAML-rendered** width detected from Quarto CSS. No reload, no Vue, no zoom. Quiz state preserved.

**F5 automation**

| ID | Agent |
| --- | --- |
| F5-01 | Default grid **1000px** in rendered HTML (post-Change) |
| F5-02–F5-08 | **Manual** (slider, quiz state, widgets) |
| F5-09 | Manual — copy isolated `quiz-demo.html`, offline |
| F5-10 | `render.ps1` **PASS** |

**Widget caveat:** `pld-plot-v-of-b` uses fixed canvas pixels — does not redraw on layout change ([`pld-document-layout.md`](pld-document-layout.md)).

## PLD0.4b-Fix6 (typography + layout authoring) — superseded

Initial delivery: font slider updated numbers only. **Not accepted** — see Fix6a.

## PLD0.4b-Fix6a (typography cascade + quiz readability)

**Baseline:** PLD0.4b 24/24; Fix5 10/10 ([`pld0-acceptance.md`](pld0-acceptance.md)).

**Root cause:** Quarto/Bootstrap CSS loads after `pld-layout-include` and sets `:root { font-size: var(--bs-root-font-size) }`, overriding Fix6 `html` rules.

**Fix:** `pld-layout-typography-on` + `!important` + Bootstrap CSS variables; quiz `--pld-quiz-question-scale` in `pld-quiz-integration.css`.

### Fix6a acceptance (2026-12-04)

| ID | Criterion | Status |
| --- | --- | --- |
| F6a-01 | Font slider changes visible body/heading text | **User confirmed** |
| F6a-02 | Presets (14/16/18/20 px) apply visually | User waived — not re-tested |
| F6a-03 | Reset font restores default | User waived |
| F6a-04 | Width slider independent of font | **Regression** — fixed padding (`--pld-grid-body-padding-px`) |
| F6a-05 | Quiz state preserved across font changes | User waived |
| F6a-06 | Quiz question prominence readable | Implemented (`--pld-quiz-question-scale`) — not manually re-tested |
| F6a-07 | Copy YAML reflects font + width | User waived |
| F6a-08 | `localStorage` persistence | User waived |
| F6a-09 | Widgets still render (lab01 / widget-demo) | **`render.ps1` PASS** |
| F6a-10 | Offline `file://` quiz-demo | **Prior C02** accepted; not re-run |
| F6a-11 | Console clean on quiz flow | User waived |
| F6a-12 | `render.ps1` full pipeline | **PASS** |

**Architecture:** [scientific-content-authoring-architecture.md](../../docs/scientific-content-authoring-architecture.md).

**Closeout:** PLD0.4b checkpoint authorized after Fix6a; DLP1 follows in a separate change set.

## PLD0.4b-Fix2 (Nuxt component resolution)

**Root cause:** `ginko-quiz.vue` uses `<Quiz>` without an import (Nuxt auto-register). The quiz CE `configureApp` only registered `MDC`, `Icon`, and `ClientOnly`. Vue treated `<Quiz>` as a native custom element → DOM `<quiz quiz="[object Object]">`. **`Quiz.vue` was not linked in the bundle** (grep: no `Save And Start Quiz`).

**Fix:** `register-quiz-components.ts` registers `Quiz` (and `GinkoQuiz`) in each CE app via `configureApp`. Build gate: `validate_quiz_bundle.py` requires Quiz shell text. Host shims: `#pld/shims/*` auto-imports (no Windows absolute paths), `@/components/ui/button` → `pld-button` shim; `vue-draggable-plus` explicit resolve alias; `isCustomElement` only `pld-*`.

**Diagnostic build:** `npm run build:quiz:debug` (no minify).

## PLD0.4b-Fix1 (Quarto fences)

**Root cause:** The authoring example used a triple-backtick `markdown` fence containing an inner ` ```{=html}` fence. Pandoc closed the outer fence at the inner opener, so **Pilot quiz A** and its raw HTML block were swallowed into one continued code block (B worked only because it followed the accidental fence close).

**Fix:** Outer example fence uses **four backticks** (````markdown` … ````). Structural gate: `scripts/validate_quiz_demo_html.py`.

## Functional verification

| ID | Check | Agent |
| --- | --- | --- |
| Q01 | `pld-ginko-quiz` in bundle | Structural (grep) |
| Q02–Q16 | Interactive quiz | **Manual / user** |
| Q17 | Scientific widgets | Regression `render.ps1` PASS |
| Q18 | lab01 without quiz | grep: no `quiz-widgets` in `lab01.html` |

Automated render + bundle validation: **PASS** after Fix6a (2025-12-04).

## Manual acceptance procedure

1. Open `dist/quiz-demo.html` via `file://` (double-click after `render.ps1`).
2. Complete select → choose → sort on pilot A; confirm score/feedback.
3. Confirm LaTeX readable on select stem.
4. Open pilot B — answer only select; confirm **independent** localStorage / score from A.
5. DevTools: no uncaught errors; no requests to `usebasin.com`.
6. Open `dist/lab01.html` — widgets still work; no quiz UI.

## Known limitations

- KaTeX **font subset** (4 fonts) — exotic commands may need more `KaTeX_*` faces in `gen-katex-minimal.py`.
- Tailwind build is quiz-scoped, not full `@nuxt/ui` / `tw-animate-css` from `fh_neu`.
- Icon coverage: SVG paths in `PldIcon.vue` only (not Iconify runtime).
- `quiz-widgets.js` duplicates Vue runtime vs scientific bundle when both loaded.
- Content width is Quarto-configured, not an interactive reader control (deferred).
- Inner body column ≈ `body-width − 3rem` Quarto padding (see `pld-document-layout.md`).
- Match/blank/133-question catalogs: **PLD0.4c+**.

## Recommended next package

**PLD0.4c** — match + blank; expand KaTeX font subset if catalogs require; optional shared Vue chunk.