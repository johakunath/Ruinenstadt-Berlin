// usage: node tools/pose-check.mjs <outdir> kind,kind,... ["views=front,back&zoom=1&was=walker"]   (dev server running)
// Prints what each body costs (draw calls, triangles, time to dress). One PNG per kind: ten poses across (stand, four walk phases, wind-up, blow, recover, stagger), camera sides down.
import { chromium } from 'playwright';
const [dir = '.', kinds = 'feldwebel', query = ''] = process.argv.slice(2);
const q = new URLSearchParams(query);
const cols = q.get('poses')?.split(',').length ?? 10, rows = (q.get('views') ?? 'front,back').split(',').length;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all(Array.from({ length: 3 }, async (_, w) => {
  for (const [i, kind] of kinds.split(',').entries()) {
    if (i % 3 !== w) continue;
    const page = await browser.newPage({ viewport: { width: Number(q.get('w') ?? 250) * cols, height: Number(q.get('h') ?? 330) * rows }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.text().startsWith('[cost]')) console.log(m.text().slice(7)); });
    page.on('pageerror', (e) => console.log('PAGEERROR', kind, e.message));
    await page.goto(`http://localhost:${process.env.PORT ?? 5173}/tools/pose-check.html?kind=${kind}&${query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.title.startsWith('done'), null, { timeout: 90000 });
    await page.screenshot({ path: `${dir}/${kind}.png` });
    await page.close();
  }
}));
await browser.close();
