import { defineConfig } from 'vite';

// Relative base so the build works from any folder, a web host or a desktop wrapper.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 }
});
