# PLD0.4a — Existing Ginko Quiz Architecture (investigation only)

**Status:** Superseded for dependency inventory by **[PLD0.4a.1 closure doc](./pld0.4a1-quiz-dependency-closure.md)** (2025-12-03). This file remains as the initial sketch.  
**Primary source:** `_PLD/components/quiz/` (15 files) + `_PLD/components/ginko-quiz.vue` (thin wrapper). Full vendored closure: `_PLD/vendor/fh_neu/` + [`source-provenance-manifest.json`](../vendor/fh_neu/source-provenance-manifest.json).

## 1. Ginko Markdown data (user-supplied `05.quiz.md`)

**Update (PLD0.4a.1):** Canonical catalog is in read-only `fh_neu` at  
`content/de/lectures/KT2025/01.Informationstheorie und Codierung/05.quiz.md`  
(five `:ginko-quiz` blocks, 133 questions). HDL-Maker still does not embed that file.

Earlier note (pre–fh_neu path): the user had parsed locally:

| Quiz ID | Topic (reported) | Questions |
| --- | --- | --- |
| `cb143e93` | Historical development | 30 |
| `b03cf1b1` | Historical development (special) | 16 |
| `e406cbbe` | Information theory | 29 |
| `b567e66a` | Coding | 19 |
| `a9ca9b01` | Data compression | 39 |
| **Total** | | **133** |

**Directive syntax (preserve for future adapter):**

```md
:ginko-quiz{id="cb143e93" :questions='[...]'}
```

**Question types (from `questionRegistry.ts`, matches user counts conceptually):**

| Type | Renderer | Notes |
| --- | --- | --- |
| `select` | `QuizSelect.vue` | Multiple choice |
| `choose` | `QuizChoose.vue` | Gap fill with options |
| `match` | `QuizMatch.vue` | Pairing / SVG lines |
| `sort` | `QuizSort.vue` | `vue-draggable-plus` |
| `blank` | `QuizBlank.vue` | Free-text gaps (`++...++` / `:quiz-input`) |

JSON fields include difficulty, Markdown/LaTeX question text, answers, feedback, hints (per user analysis). `ginko-quiz.vue` applies backslash doubling before `JSON.parse` for LaTeX in JSON strings.

## 2. Component inventory (`_PLD/components/quiz/`)

| File | Role |
| --- | --- |
| `Quiz.vue` | Main shell: identity gate, navigation, scoring, Basin submit, `ClientOnly` |
| `QuizQuestionRenderer.vue` | Dispatches by type via `questionRegistry` |
| `QuizSelect.vue`, `QuizChoose.vue`, `QuizMatch.vue`, `QuizSort.vue`, `QuizBlank.vue` | Type UIs |
| `QuizFeedback.vue`, `QuizResults.vue`, `QuizProgress.vue`, `QuizNavigation.vue` | Chrome |
| `QuizCorrectButton.vue`, `QuizUserFeedback.vue`, `QuizHotspot.vue` | Supporting |
| `questionRegistry.ts` | Type → component map |

**Entry for PLD/Ginko:** `ginko-quiz.vue` → parses `questions` prop → `Quiz.vue`.

## 3. Dependency graph (missing from `_PLD/`)

```
ginko-quiz.vue
  └── Quiz.vue
        ├── @/components/ui/button          [MISSING]
        ├── ~/components/quiz/*             [PARTIAL — only quiz/ copied]
        ├── ~/composables/useQuiz           [MISSING]
        ├── ~/composables/useShowCorrect    [MISSING]
        ├── ~/composables/quiz/useQuizIdentity [MISSING]
        ├── ~/types/quiz                    [MISSING]
        ├── ~/utils/stripMarkdownForTracking [MISSING]
        ├── useRoute() / useRuntimeConfig() [Nuxt — MISSING]
        ├── ClientOnly                      [Nuxt — MISSING]
        └── fetch(basinFormEndpoint)        [Nuxt runtime config — MISSING]

QuizSelect / QuizChoose / QuizBlank
  └── <MDC :value="..." />                 [Nuxt Content — MISSING]

QuizSelect / Match / Navigation
  └── <Icon name="material-symbols:..." />  [Nuxt Icon — MISSING]

QuizSort
  └── vue-draggable-plus                    [npm — not in PLD widget-build]

QuizMatch
  └── Custom SVG connection UI (self-contained in SFC)

Quiz*.vue
  └── Tailwind utility classes (prose, bg-card, ring-border, …) [MISSING global Tailwind theme]
```

## 4. Basin / online submission (read-only code review)

In `Quiz.vue` (`submitResults`):

- Builds `FormData` with identity, scores, full question/answer JSON.
- `POST` to `useRuntimeConfig().public.basinFormEndpoint`.
- Uses `useRoute().fullPath` for quiz path metadata.

**PLD0.4a:** No live calls. Expect **CORS** and **missing endpoint config** under `file://`. Offline pilot should **disable or mock** submission (future PLD0.4b adapter).

## 5. Portable integration feasibility

| Area | Assessment |
| --- | --- |
| Data model | **Reusable as-is** — JSON array → `Quiz` type |
| Single quiz engine | **Yes** — do not fork question logic |
| Web Components path | Same as PLD0.3 — **D until** Nuxt surface is stubbed |
| Markdown/LaTeX in questions | **Hard** — `MDC` renderer required; Quarto MathML does **not** auto-apply to dynamic Vue HTML |
| Shadow DOM | PLD0.3 uses `shadowRoot: false` for style parity |
| Match/Sort interactions | Need `vue-draggable-plus` + layout CSS |
| Icons | Replace or bundle Iconify / static SVG shim |
| Identity / localStorage | `useQuizIdentity` likely uses `localStorage` — works under `file://` with per-origin isolation |
| Answer leakage | Correct answers ship in HTML JSON — acceptable for formative use only |

**Classification:** **D** for full offline quiz today; **B/C** after vendoring composables, types, UI button, MDC/markdown shim, and Tailwind/design tokens into `_PLD/` (without second engine).

## 6. Ginko → PLD conversion (future, not implemented)

Recommended **build-time** path:

1. Parse `:ginko-quiz{...}` from Markdown (Lua filter or Python preprocessor).
2. Normalize JSON (backslashes, HTML entities, UTF-8).
3. Emit PLD HTML custom element, e.g. `<pld-ginko-quiz data-quiz-id="..." data-questions="base64...">` or inline JSON in a non-executed script tag consumed by the bundle (avoid manual QMD rewriting).

Preserve `id` for Basin correlation when submission is enabled.

## 7. Recommended PLD0.4b minimal plan (authorization pending)

1. Copy **minimal closure**: `types/quiz`, composables (`useQuiz`, per-type helpers, identity, show-correct), `utils/stripMarkdownForTracking`.
2. **Adapter layer** in `widget-build` (not Nuxt): `MDC` → lightweight markdown-it + KaTeX or pre-rendered HTML from Quarto (split strategy).
3. **Stub** `Button`, `Icon`, `ClientOnly` for PLD bundle.
4. Single custom element `pld-ginko-quiz` wrapping existing `Quiz.vue` / `ginko-quiz.vue` logic.
5. Basin: **feature flag** `submissionEnabled: false` in PLD builds; optional local JSON export later.
6. Pilot with **one** quiz ID + 3–5 questions before full 133-question catalogs.

## 8. Risks

- Large bundle if Tailwind + MDC + KaTeX + all question types ship together.
- Dynamic LaTeX may require second math pipeline inside Vue.
- Sort/Match a11y and touch on mobile.
- Maintaining parity with live Nuxt Webskriptum when upstream changes.

**No secrets printed. No production Basin traffic in this package.**