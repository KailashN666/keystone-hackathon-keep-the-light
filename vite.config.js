import { defineConfig } from 'vite';

// Relative base so the built site works wherever it is served from (Netlify root, a subfolder, file://).
export default defineConfig({
  base: './',
});
