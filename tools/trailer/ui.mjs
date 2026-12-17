// Trailer stills of the menus: inventory (item picked, then worn), Kodex, a camp station. Real game screens, staged
// state (debug gear, items in the bag, a filled Kodex). Run: node tools/trailer/ui.mjs  →  $TRAILER_OUT/ui-*.png
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const OUT = process.env.TRAILER_OUT ?? path.join(HERE, 'out');
const port = 5194, sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });
const srv = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', port, '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });

async function open(q) {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'de-DE' })).newPage();
  page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 200)));
  for (let i = 0; ; i++) { try { await page.goto(`http://127.0.0.1:${port}/?autostart&god&profile=Qualität&seed=7&${q}`, { waitUntil: 'commit', timeout: 60000 }); break; } catch (e) { if (i > 20) throw e; await sleep(500); } }
  await page.waitForFunction(() => window.__game && window.__game.phase() === 'play', null, { timeout: 300000 });
  await sleep(3000);
  return { browser, page };
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `ui-${name}.png`) });

try {
  // Inventory: a legendary spear and a few pieces in the bag; pick the spear, then wear it
  {
    const { browser, page } = await open('map=koepenick&gear=kiez,mauer');
    await page.evaluate(async () => {
      const D = await import('/src/sim/debug-gear.ts'), G = window.__game;
      ['siegsp', 'turm', 'kraehe', 'ring'].forEach((id, n) => G.collectItem(D.legendaryItem(id, 20 + n)));
      for (const it of Object.values(D.debugGear(['spree']))) G.collectItem({ ...it, id: it.id + 500 });
      const k = G.sim().inventory; k.scrap = 2480;
    });
    await page.keyboard.press('KeyI'); await sleep(2500);
    await page.locator('#inventory button', { hasText: 'Verstanden' }).first().click({ timeout: 3000 }).catch(() => {}); await sleep(800);
    await shot(page, 'inv0');
    const first = page.locator('#inventory button[data-bag="0"]');
    await first.click(); await sleep(1500);
    await shot(page, 'inv1');
    await first.dblclick(); await sleep(2500);
    await shot(page, 'inv2');
    // Kodex: every enemy met, the legendaries found
    await page.evaluate(async () => {
      const k = window.__game.sim().inventory.kodex ??= { kills: {}, found: {} };
      for (const kind of ['walker', 'runner', 'brute', 'spitter', 'raptor', 'kompso', 'crow', 'rat', 'kabel', 'bass', 'drone', 'uhrwerk', 'wurzler', 'kernspeier', 'zuender', 'schild', 'heuler', 'scherbe', 'teeifrit', 'baklava', 'teppich',
        'feldwebel', 'waechter', 'rex', 'hauptmann', 'grenzer', 'brandmeister', 'rattenmutter', 'spreehexe', 'tuersteher', 'wachdrohne', 'dirigent', 'uhrwerkgross', 'volkskoloss', 'weltzeituhr', 'wurzelmutter', 'sultan']) k.kills[kind] = 3 + kind.length;
      for (const b of ['turm', 'mauer', 'ring', 'siegsp', 'zitklinge', 'pbrecher', 'kraehe']) k.found[b] = 1;
    });
    await page.locator('.menu-tabb[data-t="kodex"]').click(); await sleep(2500);
    await shot(page, 'kodex');
    await page.keyboard.press('Escape'); await sleep(1500);
    // Späti: stand by the nearest shop until it can be talked to, then F
    const ok = await page.evaluate(async () => {
      const G = window.__game, s = G.sim(), p = s.player, shop = s.level.rests.filter(r => r.desk).map(r => r.desk).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      for (const [dx, dz] of [[0, 0.9], [0, -0.9], [0.9, 0], [-0.9, 0], [0, 1.5], [0, -1.5], [1.5, 0], [-1.5, 0]]) {
        G.teleport(shop.x + dx, shop.z + dz); G.step({}, 3);
        if (s.content.talk != null) return true;
      }
      return false;
    });
    console.log('spati talk', ok);
    await sleep(1200); await page.keyboard.press('KeyF'); await sleep(3000);
    await shot(page, 'trade');
    await browser.close();
  }
  // Camp: the hero walks into the Schwarzmarkt ring, its window opens
  {
    const { browser, page } = await open('map=lager');
    await page.evaluate(() => { const G = window.__game; G.sim().inventory.scrap = 2480; G.teleport(22, 23); });
    await sleep(4000);
    await shot(page, 'camp-yard');
    // stand in the Schwarzmarkt ring and press the power key, as a player does
    await page.evaluate(async () => { const C = await import('/src/data/camp-map.ts'), r = C.stationRing(C.CAMP_LAYOUT.stations.find(s => s.id === 'imbiss')); window.__game.teleport(r.x, r.z); });
    await sleep(1500); await page.keyboard.press('KeyE'); await sleep(3000);
    await shot(page, 'camp-markt');
    await browser.close();
  }
} finally { srv.kill(); }
