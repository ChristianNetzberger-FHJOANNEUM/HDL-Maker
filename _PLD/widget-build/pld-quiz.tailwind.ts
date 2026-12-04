import type { Config } from 'tailwindcss'

/** Scoped utilities — no global Tailwind preflight outside quiz host. */
export default {
  important: '#pld-quiz-root, .pld-quiz-root',
} satisfies Config