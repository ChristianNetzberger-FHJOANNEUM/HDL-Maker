import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'

const root = fileURLToPath(new URL('.', import.meta.url))
const vendorApp = fileURLToPath(new URL('../vendor/fh_neu/app', import.meta.url))
const componentsDir = fileURLToPath(new URL('../components', import.meta.url))
const componentsQuiz = fileURLToPath(new URL('../components/quiz', import.meta.url))
const vendorMdc = fileURLToPath(new URL('../vendor/fh_neu/app/components/mdc', import.meta.url))
const vendorComposables = fileURLToPath(new URL('../vendor/fh_neu/app/composables', import.meta.url))
export default defineConfig({
  root,
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    'import.meta.client': 'true',
  },
  plugins: [
    tailwindcss(),
    vue({
      template: {
        compilerOptions: {
          // Only PLD custom elements — never treat Ginko Quiz tags as native CEs.
          isCustomElement: (tag) => tag.startsWith('pld-'),
        },
      },
    }),
    AutoImport({
      imports: [
        'vue',
        {
          '#pld/shims/nuxt-runtime': ['useRoute', 'useRuntimeConfig'],
          '#pld/shims/use-tracking': ['useTracking'],
        },
      ],
      dirs: [vendorComposables],
      vueTemplate: true,
      dts: false,
    }),
    Components({
      dirs: [componentsQuiz, componentsDir, vendorMdc],
      directoryAsNamespace: false,
      deep: true,
      extensions: ['vue'],
      exclude: [/[\\/]plot-v-of-b/, /[\\/]banner-matrix/, /[\\/]banner-codetree/, /[\\/]morse-generator/],
      dts: false,
    }),
  ],
  resolve: {
    alias: [
      { find: '#pld/shims/nuxt-runtime', replacement: fileURLToPath(new URL('./src/shims/nuxt-runtime.ts', import.meta.url)) },
      { find: '#pld/shims/use-tracking', replacement: fileURLToPath(new URL('./src/shims/useTracking.ts', import.meta.url)) },
      { find: '@components', replacement: componentsDir },
      { find: /^~\/components\/quiz/, replacement: componentsQuiz },
      { find: /^~\/components\/mdc/, replacement: vendorMdc },
      { find: /^@\/components\/ui\/button$/, replacement: fileURLToPath(new URL('./src/shims/pld-button-index.ts', import.meta.url)) },
      { find: /^@\/(?!shims)/, replacement: vendorApp + '/' },
      { find: /^~\//, replacement: vendorApp + '/' },
      { find: 'vue-draggable-plus', replacement: fileURLToPath(new URL('./node_modules/vue-draggable-plus/dist/vue-draggable-plus.js', import.meta.url)) },
    ],
    dedupe: ['vue'],
  },
  server: {
    fs: { allow: [root, componentsDir, componentsQuiz, vendorApp] },
  },
  build: {
    outDir: fileURLToPath(new URL('../RTC-Pilot/assets', import.meta.url)),
    emptyOutDir: false,
    lib: {
      entry: fileURLToPath(new URL('./src/main-quiz.ts', import.meta.url)),
      name: 'PldQuizWidgets',
      formats: ['iife'],
      fileName: () => 'quiz-widgets.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        assetFileNames: 'quiz-widgets.[ext]',
      },
    },
    cssCodeSplit: false,
    sourcemap: false,
    minify: true,
  },
})