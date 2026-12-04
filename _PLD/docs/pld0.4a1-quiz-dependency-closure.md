# PLD0.4a.1 — Original Nuxt/Ginko quiz dependency closure

**Status:** Investigation and vendoring complete — **no portable quiz runtime** (PLD0.4b not authorized).  
**Baseline:** PLD commit `324b553` (PLD0.3 accepted 9/9).  
**Prior investigation:** [pld0.4a-quiz-architecture-investigation.md](./pld0.4a-quiz-architecture-investigation.md) (superseded for inventory by this document).

## 1. Nuxt application structure (`fh_neu`)

| Item | Value |
| --- | --- |
| Application root | `C:\_Git\fh_neu` (single Nuxt 4 app, no separate layer for quiz) |
| Package name | `lupinum-v4` |
| Nuxt | `^4.2.1` |
| Vue | `^3.5.25` |
| Package manager | `pnpm@9.15.0` (`package.json` + `pnpm-lock.yaml`) |
| Source directory | Nuxt 4 default `app/` (`app/components`, `app/composables`, `app/types`, …) |
| SSR | `ssr: false` (client-only SPA) |
| Import aliases | Nuxt defaults: `~` and `@` → `app/` (e.g. `~/types/quiz`, `@/components/ui/button`) |
| Auto-imports | Nuxt auto-imports Vue APIs, composables under `app/composables/`, components under `app/components/` |
| Key modules (quiz-relevant) | `@nuxtjs/mdc`, `@nuxt/content`, `@nuxt/ui`, `@nuxtjs/tailwindcss`, `shadcn-nuxt`, `@vueuse/nuxt`, `@nuxt/fonts` |
| Markdown/math (content build) | `remark-math` + `rehype-mathjax` in `nuxt.config.ts` → `content.build.markdown` |
| Dynamic quiz rendering | `<MDC :value="..." />` from `@nuxtjs/mdc` + Nuxt Icon + Tailwind design tokens |
| Math in dynamic MDC | MathJax custom elements; plugin `app/plugins/mathjax-components.ts` registers `mjx-*` passthrough components |
| Icons | `@nuxt/ui` / Icon module — `material-symbols:*`, `lucide:*` |
| Public runtime config | `runtimeConfig.public.basinFormEndpoint` (Basin form URL — **not copied** as secret surface; see §Basin) |

### Source Git revision

| Field | Value |
| --- | --- |
| **HEAD** | `032abe0007fee7f1acb45b7d4615896707dd0215` |
| **Date** | 2026-05-07 17:40:49 +0200 |
| **Remote** | `https://github.com/lupinum-dev/fh_neu` |
| **Working tree** | **Dirty** at inspection time (modified quiz markdown, Obsidian workspace, untracked `ginko-content/lectures/RTC/`). Vendored file hashes match **committed** bytes at HEAD for copied paths. |

## 2. Canonical quiz implementation

| Role | Path in `fh_neu` |
| --- | --- |
| Entry | `app/components/content/ginko/ginko-quiz.vue` |
| Shell | `app/components/quiz/Quiz.vue` |
| Dispatcher | `app/components/quiz/QuizQuestionRenderer.vue` + `questionRegistry.ts` |
| Types UI | `QuizSelect`, `QuizChoose`, `QuizMatch`, `QuizSort`, `QuizBlank` |
| MDC inputs | `app/components/mdc/QuizInput.vue`, `QuizInputChoose.vue` |
| Engine | `app/composables/useQuiz.ts` + `app/composables/quiz/handlers.ts` |
| Identity / storage | `useQuizIdentity.ts`, `useQuizStorage.ts` |
| Per-type helpers | `useQuizChoose`, `useQuizFill`, `useQuizMatch`, `useQuizSort`, `useShowCorrect` |
| Types | `app/types/quiz.ts` |
| Analytics helper | `app/utils/stripMarkdownForTracking.ts` |

### Comparison with existing `_PLD/components/`

All **16** quiz-related SFCs/registry files + `ginko-quiz.vue` in `_PLD/components/` are **byte-identical** (SHA-256) to `fh_neu` at HEAD. No overwrites were required.

## 3. Dependency graph

```mermaid
flowchart TB
  subgraph entry [Entry]
    GQ[ginko-quiz.vue]
  end
  subgraph shell [Quiz shell]
    Q[Quiz.vue]
    QNR[QuizQuestionRenderer]
    REG[questionRegistry.ts]
  end
  subgraph engine [Engine A]
    UQ[useQuiz]
    HDL[handlers.ts]
    ST[useQuizStorage]
    USC[useShowCorrect]
    ID[useQuizIdentity]
  end
  subgraph types_ui [Type UIs A]
    QS[QuizSelect]
    QC[QuizChoose]
    QM[QuizMatch]
    QSo[QuizSort]
    QB[QuizBlank]
    QF[QuizFeedback etc.]
  end
  subgraph mdc [MDC D]
    MDCcomp[MDC component]
    QI[QuizInput / QuizInputChoose]
  end
  subgraph host [Nuxt host C]
    RT[useRoute]
    RC[useRuntimeConfig]
    CO[ClientOnly]
    BASIN[fetch Basin]
  end
  subgraph ui [UI B]
    BTN[Button shadcn]
    IC[Icon]
    TW[Tailwind tokens]
  end
  GQ --> Q
  Q --> QNR --> REG
  Q --> UQ --> HDL
  Q --> ST
  Q --> USC --> REG
  Q --> ID
  Q --> RT
  Q --> RC --> BASIN
  Q --> BTN
  Q --> CO
  QNR --> types_ui
  types_ui --> MDCcomp
  QC --> QI
  QB --> QI
  types_ui --> IC
  types_ui --> TW
  BTN --> reka-ui[reka-ui / cva / clsx]
```

## 4. Dependency classification

| ID | Dependency | Cat | Notes |
| --- | --- | --- | --- |
| `types/quiz.ts` | Question/answer model | **A** | Pure TypeScript |
| `handlers.ts` | Scoring, shuffle, parsers | **A** | No Nuxt |
| `useQuiz.ts`, `useQuizStorage.ts` | State machine | **A** | Vue only |
| `useQuizChoose/Fill/Match/Sort.ts` | Provide/inject helpers | **A** | Uses Nuxt auto-import for `ref`/`watch` in upstream — explicit imports in PLD build |
| `useShowCorrect.ts` | Show-correct UX | **A** | Imports registry |
| `useQuizIdentity.ts` | localStorage identity | **A/C** | Uses `import.meta.client` (Nuxt/Vite); works on `file://` with adapter |
| `stripMarkdownForTracking.ts` | Basin summary text | **A** | Optional offline |
| Quiz `*.vue` (15) + registry | UI + wiring | **A/B** | Tailwind class names need theme (**B**) |
| `ginko-quiz.vue` | JSON prop parse | **A** | |
| `QuizInput*.vue` | Blank/choose slots | **A** | Used via MDC |
| `vue-draggable-plus` | Sort UI | **B** | npm; explicit import in `QuizSort.vue` |
| `Button` + `lib/utils` (`cn`) | shadcn | **B** | Needs `reka-ui`, `cva`, `clsx`, `tailwind-merge` |
| `tailwind.css` + `@nuxt/ui` theme | Design tokens | **B/D** | Large; subset needed for quiz chrome |
| `<MDC>` | Dynamic markdown | **D** | Must support `:quiz-input{index=N}` and `:quiz-input-choose{index=N}` |
| Math in MDC strings | `$…$`, `$$…$$`, `\operatorname` | **D** | Nuxt: MathJax via content pipeline + `mjx-*` CE registration |
| `<Icon>` | Material / Lucide | **C** | PLD adapter: Iconify subset or inline SVG |
| `<ClientOnly>` | Quiz template wrapper | **C** | Trivial pass-through in PLD |
| `useRoute`, `useRuntimeConfig` | Basin metadata / endpoint | **C** | PLD adapter: static quiz URL, disable submit |
| Basin `fetch` | Online submission | **C/E** | **Offline default off**; local export later |
| `@nuxt/content`, Convex, PG DB | CMS / backend | **E** | Not copied |
| `motion-v`, `chart.js`, `fabric`, … | Other features | **E** | Not quiz closure |

**Summary counts (closure items):** A ≈ 28 source files, B ≈ 7 (+ npm tree), C ≈ 6 adapter surfaces, D ≈ 2 (MDC + math), E = remainder of Nuxt app.

## 5. Vendored inventory (37 files)

**Manifest:** [`_PLD/vendor/fh_neu/source-provenance-manifest.json`](../vendor/fh_neu/source-provenance-manifest.json)

| Area | Files vendored |
| --- | --- |
| `app/components/quiz/` | 15 (all) |
| `app/components/content/ginko/` | `ginko-quiz.vue` |
| `app/components/mdc/` | `QuizInput.vue`, `QuizInputChoose.vue` |
| `app/composables/` | 6 top-level + 3 under `quiz/` |
| `app/types/` | `quiz.ts` |
| `app/utils/` | `stripMarkdownForTracking.ts` |
| `app/components/ui/button/` | 5 files |
| `app/lib/` | `utils.ts` |
| Reference (integration) | `app/plugins/mathjax-components.ts`, `app/assets/css/tailwind.css` |

**Not vendored (documented only):** Nuxt config, `node_modules`, tests (`test/quizHandlers.test.ts` — recommend copying before PLD0.4b unit port), full lecture `*.quiz.md` blobs, `.env`, Basin credentials.

**Duplicates policy:** Quiz SFCs remain in `_PLD/components/quiz/` (integration path for future bundle); vendor tree is canonical provenance.

## 6. Remaining missing dependencies (for PLD0.4b)

1. **PLD host adapter module** — replace `useRoute`, `useRuntimeConfig`, `ClientOnly`, optional Basin.
2. **MDC-compatible renderer** — markdown-it pipeline with custom inline handlers for `quiz-input` / `quiz-input-choose` mapping to Vue components (or thin wrapper around `@nuxtjs/mdc` if feasible outside Nuxt — **needs spike**).
3. **Math pipeline for dynamic strings** — KaTeX or MathJax chunk inside widget bundle; must match delimiter semantics used in catalogs.
4. **Icon shim** — map `material-symbols:*` / `lucide:*` names used in quiz SFCs.
5. **Tailwind build** — compile subset of design tokens (`bg-card`, `ring-border`, `prose`, emerald/destructive feedback) into PLD quiz CSS without breaking Quarto (`shadowRoot: false` → global CSS caution).
6. **Vite aliases + auto-import** — `~/…`, `@/…` resolution in `widget-build`.
7. **Wire custom element** — e.g. `pld-ginko-quiz` (not added in this package).

## 7. Required npm packages (PLD0.4b initial set)

Already in PLD widget-build: `vue`, `vite`, `@vitejs/plugin-vue`.

**Add (minimum):**

| Package | Version (fh_neu) | Purpose |
| --- | --- | --- |
| `vue-draggable-plus` | `^0.6.0` | Sort questions |
| `class-variance-authority` | `^0.7.1` | Button variants |
| `clsx` | `^2.1.1` | `cn()` |
| `tailwind-merge` | `^3.4.0` | `cn()` |
| `reka-ui` | `^2.6.0` | Button primitive |

**MDC / math (pick one strategy in spike):**

| Option | Packages |
| --- | --- |
| Lightweight adapter | `markdown-it`, `@mdit/plugin-*`, `katex` (+ fonts CSS) |
| Parity-first | Evaluate standalone `@nuxtjs/mdc` / unhead bundle size |

**Optional:** `@iconify/vue` or curated SVG map; `dompurify` if HTML sanitization required to match Nuxt.

## 8. Host adapter interfaces (proposed)

```ts
// pld-quiz-host.ts (PLD0.4b — not implemented yet)
export interface PldQuizHost {
  submissionEnabled: boolean
  basinEndpoint: string | null
  quizPath: string          // replaces useRoute().fullPath
  quizUrl: string           // file:// or static label
  clientOnly: <T>(inner: () => T) => T  // identity render
  icon: (name: string) => VNode | string
  mdc: (value: string, tag?: string) => VNode
}
```

**Offline policy (recommended):** `submissionEnabled: false`; identity gate optional (skip or simplify for assignments); `useQuiz` + localStorage scoring unchanged; export JSON in PLD0.4e.

## 9. Markdown and LaTeX compatibility

| Topic | Nuxt/Ginko behavior | PLD implication |
| --- | --- | --- |
| Question/feedback text | Markdown via `<MDC :value="...">` | Must render same subset: `**bold**`, `*italic*`, inline code |
| Choose/blank gaps | `++placeholder++` → MDC injects `:quiz-input-choose` / `:quiz-input` | Adapter must register these inline components in the MD parser |
| LaTeX | `$…$`, `$$…$$`, `\operatorname{ld}` in JSON strings | Build-time Quarto math does **not** apply inside Vue; need in-bundle math renderer |
| Content static pages | `remark-math` / `rehype-mathjax` on **build** | Different path from **runtime** quiz strings |
| Sanitization | Nuxt Content / MDC defaults | Confirm before allowing raw HTML in questions |

**Strategies (ordered):**

1. **Reuse** — embed minimal MDC runtime + MathJax (heavier bundle, best parity).
2. **Compatible adapter** — markdown-it + KaTeX + custom inline directives (lighter; validate against KT2025 `05.quiz.md` samples).
3. **Pre-render** — transform question markdown at Quarto build to HTML snippets (harder for interactive blanks; likely hybrid).

**Do not** replace MDC with generic Markdown-only library without `quiz-input` directives.

## 10. Basin and identity

From `Quiz.vue` (`submitResults`):

- **Identity:** first/last name via `useQuizIdentity` → `localStorage` key `ginko-quiz-identity`.
- **Blocking:** UI gates quiz until identity set — works offline; does not require network.
- **Payload:** `FormData` with scores, JSON snapshots of questions/answers, `quiz-path`, `quiz-url`, etc.
- **Endpoint:** `useRuntimeConfig().public.basinFormEndpoint` (public form id in `nuxt.config.ts` — treat as configurable, not hardcoded in PLD).

**PLD0.4b:** No Basin calls; hide or disable submit; adapter returns `submissionEnabled: false`.

## 11. Representative quiz data

See [`_PLD/fixtures/quiz/README.md`](../fixtures/quiz/README.md).

- **`05.quiz.md` exists** in `fh_neu` at `content/de/lectures/KT2025/01.Informationstheorie und Codierung/05.quiz.md` (five IDs, 133 questions — matches earlier user analysis).
- Pilot JSON: [`pilot-three-types.json`](../fixtures/quiz/pilot-three-types.json).

## 12. PLD0.4b implementation sequence (proposal)

1. **Host adapters** — stub Nuxt surface; feature flag submission off.
2. **Vite config** — aliases, auto-import Vue APIs, second entry or extended bundle **without** breaking PLD0.3 CEs.
3. **MDC spike** — one `select` question with bold + `$x$` from fixture.
4. **Theme CSS** — minimal quiz card styles (from tailwind reference).
5. **`pld-ginko-quiz`** — props: `id`, `questions` (string or array); reuse `ginko-quiz` logic.
6. **Quarto** — `quiz-demo.qmd` → self-contained `quiz-demo.html` (single quiz, fixture data).
7. **Regression** — existing `render.ps1` gates unchanged.

## 13. Risks and open questions

- Bundle size (MDC + math + Tailwind + draggable).
- `import.meta.client` in identity composable — verify Vite `define` for non-Nuxt.
- Global CSS vs Quarto when mounting multiple quiz instances.
- **Blank** type untested in production content — still ship handler for PLD0.4c.
- fh_neu dirty tree — re-vendor from clean commit before production releases.

## 14. PLD0.3 regression (this package)

`PLD_FORCE_WIDGET_BUILD=1; .\render.ps1` — **PASS** (widget ~85.9 KB, no `process.env`, SVG + HTML gates). Quiz sources **not** linked in `widget-build/src/main.ts`.

---

**Next step:** user authorization for **PLD0.4b** (first offline quiz demo).