/**
 * PLD Ginko quiz bundle — separate IIFE from scientific widgets (optional per document).
 */
import { defineCustomElement } from 'vue'
import { setDefaultPldQuizHost } from './shims/nuxt-runtime'
import { ClientOnly } from './shims/nuxt-runtime'
import PldMdc from './pld/PldMdc.vue'
import PldIcon from './pld/PldIcon.vue'
import PldGinkoQuizHost from './pld/PldGinkoQuizHost.vue'
import { registerPldQuizComponents } from './pld/register-quiz-components'
import './pld-quiz-tailwind.css'
import './pld-quiz-integration.css'

setDefaultPldQuizHost({
  submissionEnabled: false,
  autoIdentity: { firstName: 'PLD', lastName: 'OfflinePilot' },
})

if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
  const nativeFetch = window.fetch.bind(window)
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.includes('usebasin.com')) {
      return Promise.reject(new Error('PLD offline: quiz submission disabled'))
    }
    return nativeFetch(input, init)
  }) as typeof fetch
}

function configureApp(app: import('vue').App) {
  registerPldQuizComponents(app)
  app.component('MDC', PldMdc)
  app.component('Icon', PldIcon)
  app.component('ClientOnly', ClientOnly)
}

function register(name: string, component: Parameters<typeof defineCustomElement>[0]) {
  if (customElements.get(name)) return
  customElements.define(
    name,
    defineCustomElement(component, { shadowRoot: false, configureApp })
  )
}

register('pld-ginko-quiz', PldGinkoQuizHost)

export {}