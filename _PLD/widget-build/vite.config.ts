import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'

export default defineConfig({
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  plugins: [
    vue(),
    AutoImport({
      imports: ['vue'],
      vueTemplate: true,
      dts: false,
    }),
  ],
  resolve: {
    alias: {
      '@components': fileURLToPath(new URL('../components', import.meta.url)),
    },
  },
  build: {
    outDir: fileURLToPath(new URL('../RTC-Pilot/assets', import.meta.url)),
    emptyOutDir: false,
    lib: {
      entry: fileURLToPath(new URL('./src/main.ts', import.meta.url)),
      name: 'PldScientificWidgets',
      formats: ['iife'],
      fileName: () => 'scientific-widgets.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        assetFileNames: 'scientific-widgets.[ext]',
      },
    },
    cssCodeSplit: false,
    sourcemap: false,
    minify: true,
  },
})