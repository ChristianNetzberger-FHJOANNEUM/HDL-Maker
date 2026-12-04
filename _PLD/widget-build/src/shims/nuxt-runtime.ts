/**
 * PLD host adapter — minimal Nuxt surface for vendored Ginko quiz sources (unchanged).
 */
import { defineComponent, h } from 'vue'

export function useRoute() {
  const host = (typeof window !== 'undefined' && (window as PldQuizWindow).__PLD_QUIZ_HOST__) || {}
  return {
    fullPath: host.quizPath ?? (typeof document !== 'undefined' ? document.title : '/pld/quiz'),
    path: host.quizPath ?? '/pld/quiz',
    params: {},
    query: {},
  }
}

export function useRuntimeConfig() {
  const host = (typeof window !== 'undefined' && (window as PldQuizWindow).__PLD_QUIZ_HOST__) || {}
  return {
    public: {
      basinFormEndpoint: host.submissionEnabled ? host.basinFormEndpoint ?? '' : '',
    },
  }
}

export const ClientOnly = defineComponent({
  name: 'ClientOnly',
  setup(_, { slots }) {
    return () => (slots.default ? slots.default() : null)
  },
})

export interface PldQuizHostConfig {
  quizPath?: string
  submissionEnabled?: boolean
  basinFormEndpoint?: string | null
  autoIdentity?: { firstName: string; lastName: string } | null
}

export type PldQuizWindow = typeof window & {
  __PLD_QUIZ_HOST__?: PldQuizHostConfig
}

export function setDefaultPldQuizHost(config: PldQuizHostConfig) {
  if (typeof window === 'undefined') return
  const w = window as PldQuizWindow
  w.__PLD_QUIZ_HOST__ = {
    submissionEnabled: false,
    quizPath: '/pld/offline-quiz',
    ...w.__PLD_QUIZ_HOST__,
    ...config,
  }
}