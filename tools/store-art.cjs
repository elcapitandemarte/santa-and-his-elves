// node tools/store-art.cjs  (needs `npm run dev -- --port 4191` running, plus Playwright)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [kind, w, h, file] of [['icon', 512, 512, 'store/icon-512.png'], ['foreground', 432, 432, 'tools/icon-foreground.png'], ['feature', 1024, 500, 'store/feature-1024x500.png']]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', (e) => console.log(e.message));
    await p.goto(`http://localhost:4191/tools/store-art.html?kind=${kind}`);
    await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
    await p.screenshot({ path: file, omitBackground: kind === 'foreground' });
    await p.close();
  }
  await b.close();
})();
