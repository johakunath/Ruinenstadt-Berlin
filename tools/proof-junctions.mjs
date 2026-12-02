// Street junction close-ups for clipping checks: the hero teleported to each point, camera snapped and lowered.
// usage: [PORT=5173] node tools/proof-junctions.mjs "<query>" outdir "x,z;x,z;..." [cam]
import { chromium } from 'playwright';
const [query = '', out = '.', list = '0,0', cam = '7,40'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  await page.goto(`http://localhost:${process.env.PORT ?? 5173}/?autostart&seed=7&cam=${cam}&${query}`, { waitUntil: 'load', timeout: 240000 });
  // Hold the sim; `teleport` snaps camera and sky to each spot. Re-checked before each shot, because the
  // dev server may reload the page (dependency re-optimisation).
  const ready = async () => {
    await page.waitForFunction(() => window.__game && window.__game.phase() !== 'title' && document.getElementById('loading')?.hidden === true, null, { timeout: 240000 });
    return page.evaluate(() => { if (window.__held) return false; window.__game.hold(true); window.__held = true; return true; });
  };
  await ready();
  await page.waitForTimeout(4000);
  for (const pt of list.split(';')) {
    const [x, z] = pt.split(',').map(Number);
    if (await ready()) await page.waitForTimeout(3000);
    await page.evaluate(([x, z]) => window.__game.teleport(x, z), [x, z]);
    await page.waitForTimeout(+(process.env.SETTLE ?? 2500));
    const file = `${out}/${process.env.PREFIX ?? "j"}_${x}_${z}.png`;
    await page.screenshot({ path: file, timeout: 180000 });
    console.log(file, JSON.stringify(await page.evaluate(() => { const p = window.__game.sim().player; return [+p.x.toFixed(1), +p.z.toFixed(1)]; })));
  }
} finally { await browser.close(); }
