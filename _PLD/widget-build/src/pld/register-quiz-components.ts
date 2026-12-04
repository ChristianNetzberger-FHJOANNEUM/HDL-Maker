/**
 * PLD quiz component registry — replaces Nuxt auto-import for templates that reference
 * components without explicit script imports (notably ginko-quiz.vue → Quiz).
 * Original .vue sources remain unchanged.
 */
import type { App, Component } from 'vue'

import Quiz from '@components/quiz/Quiz.vue'
import GinkoQuiz from '@components/ginko-quiz.vue'

/** PascalCase names used in original Ginko templates without explicit imports. */
const QUIZ_GLOBAL_COMPONENTS: Record<string, Component> = {
  Quiz,
  GinkoQuiz,
}

export function registerPldQuizComponents(app: App) {
  for (const [name, component] of Object.entries(QUIZ_GLOBAL_COMPONENTS)) {
    app.component(name, component)
  }
}

export const PLD_QUIZ_GLOBAL_COMPONENT_NAMES = Object.keys(QUIZ_GLOBAL_COMPONENTS)