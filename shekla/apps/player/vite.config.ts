import { defineConfig } from 'vite';

// Episodes, characters and audio live in /content at the repo root and are
// served as static files, so writers and artists never touch player code.
export default defineConfig({
  base: './',
  publicDir: '../../content',
  build: { outDir: 'dist', assetsInlineLimit: 0 },
  // self-contained: ignore any PostCSS config in parent folders
  css: { postcss: {} },
});
