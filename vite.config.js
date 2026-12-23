import { defineConfig } from 'vite';

// Rudolph and Frosty the Snowman are other companies' trademarks, so the Google
// Play build (`vite build --mode android`) gives both characters original names.
const STORE_NAMES = { Rudolph: 'Ruby', Frosty: 'Flurry' };
// These two answers retell the famous Rudolph and Frosty stories, so the store build says something else.
const STORE_LINES = [
  ['and it helps Santa see in fog and snow.', 'and it makes a very cozy <b>night-light</b> in the stable.'],
  ['The moment they put it on, I came to <b>life</b>!', 'It keeps the <b>snowflakes</b> out of my eyes!']
];
// No AI chat in the Google Play build, even if VITE_CHAT_URL is set. The privacy policy and
// Play's data safety answers say nothing leaves the device, and the players are children.
const NO_CHAT = [
  ['(!!sample || !!CHAT_URL)', 'false'],
  ['if (c === ASK) {', 'if (false) {'],
  ["if (window.claude?.use) ", 'if (false) ']
];
const storeLines = (code, id) => {
  if (!id.endsWith('/src/chat.js')) return code;
  for (const [from, to] of [...STORE_LINES, ...NO_CHAT]) {
    if (!code.includes(from)) throw new Error(`store-names: line changed in chat.js, update vite.config.js: ${from}`);
    code = code.replace(from, to);
  }
  return code;
};
const rename = (s) => s.replace(/\b(Rudolph|Frosty)\b/g, (n) => STORE_NAMES[n]);
const storeNames = {
  name: 'store-names',
  enforce: 'pre',
  transform: (code, id) => (/\/src\/[^/]+\.js$/.test(id) ? { code: rename(storeLines(code, id)), map: null } : null),
  transformIndexHtml: rename
};

// Relative base so the build works from any folder, a web host or an app wrapper.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'android' ? [storeNames] : [],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, outDir: mode === 'android' ? 'dist-android' : 'dist' }
}));
