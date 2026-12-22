import { defineConfig } from 'vite';

// Rudolph and Frosty the Snowman are other companies' trademarks, so the Google
// Play build (`vite build --mode android`) gives both characters original names.
const STORE_NAMES = { Rudolph: 'Ruby', Frosty: 'Flurry' };
const rename = (s) => s.replace(/\b(Rudolph|Frosty)\b/g, (n) => STORE_NAMES[n]);
const storeNames = {
  name: 'store-names',
  enforce: 'pre',
  transform: (code, id) => (/\/src\/[^/]+\.js$/.test(id) ? { code: rename(code), map: null } : null),
  transformIndexHtml: rename
};

// Relative base so the build works from any folder, a web host or an app wrapper.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'android' ? [storeNames] : [],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, outDir: mode === 'android' ? 'dist-android' : 'dist' }
}));
