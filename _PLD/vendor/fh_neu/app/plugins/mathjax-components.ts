import { h } from 'vue'

export default defineNuxtPlugin((nuxtApp) => {
  const mathJaxComponents = [
    'MjxContainer',
    'mjx-container',
    'mjx-math',
    'mjx-assistive-mml',
    'mjx-mi',
    'mjx-mo',
    'mjx-mn',
    'mjx-msup',
    'mjx-mtext',
    'mjx-annotation',
    'mjx-semantics',
    'mjx-mspace',
    'mjx-mfrac',
    'mjx-mtable',
    'mjx-mlabeledtr',
    'mjx-mtd',
    'mjx-mstyle',
    'mjx-msub',
    'mjx-msubsup',
    'mjx-mover',
    'mjx-munder',
    'mjx-munderover',
    'VideoPlayer'

  ]
  mathJaxComponents.forEach(component => {
    nuxtApp.vueApp.component(component, {
      name: component,
      inheritAttrs: false,
      setup(props, { slots }) {
        return () => h(component, {}, slots.default?.())
      }
    })
  })
})
