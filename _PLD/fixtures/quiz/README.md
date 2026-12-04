# Quiz reference data (PLD0.4a.1 — read-only catalog)

Canonical Ginko quiz Markdown lives in **`fh_neu`** (not copied here in full — files are large and may contain uncommitted edits).

## Directive syntax

```md
:ginko-quiz{id="<quiz-id>" :questions='[...JSON array...]'}
```

`ginko-quiz.vue` doubles backslashes in JSON strings before `JSON.parse` so LaTeX commands survive.

## KT2025 chapter 01 — five quiz blocks (133 questions total)

Source: `content/de/lectures/KT2025/01.Informationstheorie und Codierung/05.quiz.md`

| Quiz ID   | Section (DE)                    | Types observed        |
| --------- | ------------------------------- | --------------------- |
| `cb143e93` | Geschichtliche Entwicklung      | select, choose, sort, match |
| `b03cf1b1` | Geschichtliche Entwicklung Spezial | select, choose, match, sort |
| `e406cbbe` | Informationstheorie             | select, choose, sort, match + inline/display `$…$`, `$\operatorname{ld}$` |
| `b567e66a` | Codierung                       | select, choose, match, sort + LaTeX formulas |
| `a9ca9b01` | Datenkomprimierung              | match, select, choose, sort |

**Blank (`type: "blank"`)**: supported in engine (`QuizBlank.vue`, handlers) but **no production `:ginko-quiz` catalog entry** found in `fh_neu/content` at PLD0.4a.1 scan time.

## Other quiz pages

Many additional lecture quizzes under `content/de/lectures/**/**quiz*.md` and mirrored `ginko-content/lectures/**`.

## PLD0.4b pilot fixture

`pilot-three-types.json` — three questions (select, choose, sort) derived from public schema; use for first offline widget test after adapters land.

No student answers, Basin payloads, or credentials are stored in this folder.