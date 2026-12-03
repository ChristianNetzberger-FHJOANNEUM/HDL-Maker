/**
 * PLD scientific widgets — custom elements for Quarto HTML (offline IIFE bundle).
 * Original .vue sources live in ../components and are not modified.
 */
import { defineCustomElement } from 'vue'

import './pld-integration.css'

import PlotVOfB from '@components/plot-v-of-b.vue'
import BannerMatrix from '@components/banner-matrix.vue'
import BannerCodetree from '@components/banner-codetree.vue'
import MorseGenerator from '@components/morse-generator.vue'

/** Light DOM so extracted component CSS (data-v-*) applies; shadow DOM hid scoped styles. */
function register(name: string, component: Parameters<typeof defineCustomElement>[0]) {
  if (customElements.get(name)) return
  customElements.define(name, defineCustomElement(component, { shadowRoot: false }))
}

register('pld-plot-v-of-b', PlotVOfB)
register('pld-banner-matrix', BannerMatrix)
register('pld-banner-codetree', BannerCodetree)
register('pld-morse-generator', MorseGenerator)

export {}