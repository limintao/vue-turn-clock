import { defineConfig } from 'vite';
import { resolve } from 'path';
import vue from '@vitejs/plugin-vue';
import dts from 'vite-plugin-dts';
import libCss from 'vite-plugin-libcss';
import vueJsx from '@vitejs/plugin-vue-jsx';

export default defineConfig({
  plugins: [
    vue(),
    vueJsx(),
    dts({ insertTypesEntry: true, copyDtsFiles: false }),
    libCss()
  ],
  resolve: { dedupe: ['vue'] },
  build: {
    outDir: 'lib',
    target: 'es6',
    lib: {
      name: 'index',
      entry: resolve(import.meta.dirname, 'packages/index.ts'),
      formats: ['es', 'cjs', 'umd'],
      fileName: format => format === 'cjs' ? 'index.cjs' : `index.${format}.js`,
    },
    cssCodeSplit: true,
    rolldownOptions: {
      external: ['vue'],
      output: {
        globals: { vue: 'Vue' },
      },
    },
  },
});
