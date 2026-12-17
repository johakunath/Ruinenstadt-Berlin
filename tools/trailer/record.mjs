// Trailer for the start screen: staged shots filmed picture by picture (tools/trailer/stage.js), so a slow
// software renderer is fine. Nothing in the game folder is changed: the patches below happen in the browser only.
// Run: node tools/trailer/record.mjs [shot ...] [--test]   (no names: every shot; --test: first, middle and last picture)
// Pictures go to $TRAILER_OUT (default tools/trailer/out, git-ignored) as <shot>-NNN.jpg; cut.mjs makes the video.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const OUT = process.env.TRAILER_OUT ?? path.join(HERE, 'out');
const W = 1280, H = 720;

// q: start options. free: [x, z, radius] where props are left out (null: keep all). run: the shot (in the page).
// The camera helpers are in stage.js: ST.above(x, z, distance, pitch, y, turn, fov). Poses: { pos, look, fov }.
const rise = (x, z, turn, d0, d1, y0, y1, ly0, ly1, fov = 40) => `t => { const k = ST.ease(t, 0, 2), a = ${turn} * Math.PI / 180, d = ST.lerp(${d0}, ${d1}, k);
  return { pos: [${x} + Math.sin(a) * d, ST.lerp(${y0}, ${y1}, k), ${z} + Math.cos(a) * d], look: [${x}, ST.lerp(${ly0}, ${ly1}, k), ${z}], fov: ${fov} }; }`;
const landmark = (name, x, z, hero, cam, light = '1, 1, 1, 0.3') => `() => { ST.light(${light}); return ST.shot('${name}', { n: 60, hero: [${hero}], gear: ['zit'], cam: ${cam} }); }`;
// crane: the camera turns from t0 to t1 degrees, comes closer (d0 → d1) and rises (pitch p0 → p1) round (x, z), looking at height y
const orbit = (x, z, t0, t1, d0, d1, p0, p1, y) => `t => { const k = ST.ease(t, 0, 2); return ST.above(${x}, ${z}, ST.lerp(${d0}, ${d1}, k), ST.lerp(${p0}, ${p1}, k), ${y}, ST.lerp(${t0}, ${t1}, k), 40); }`;
// walking: the hero follows a heading (degrees, 0 = -z, 90 = +x) that turns by `bend` over the shot; the camera trails
const walk = (name, gear, hero, heading, bend, n, d = 10, pitch = 50) => `() => { ST.light(1.9, 1.9, 1.35, 0.4); return ST.shot('${name}', { n: ${n}, skip: 20, hero: [${hero}], gear: ${JSON.stringify(gear)},
  act: i => { const a = (${heading} + ${bend} * Math.max(0, i) / ${n * 2}) * Math.PI / 180; return { moveX: Math.sin(a), moveZ: -Math.cos(a) }; },
  cam: (t, p) => ST.above(p.x, p.z, ${d}, ${pitch}, 1, 20) }); }`;

const SHOTS = {
  // Landmarks, 2 s each, the camera rises
  lm_turm: { q: 'map=alex&sky=a&cut=off', run: landmark('lm_turm', -25, -28, '-16, -2', rise(-25, -28, 35, 110, 100, 28, 46, 30, 74, 48), '1, 1, 1, 0.15') },
  lm_oberbaum: { q: 'map=xhain&cut=off', run: landmark('lm_oberbaum', 0, 0, '-40, -60', orbit(0, 0, 100, 125, 72, 70, 26, 32, 4), '2.6, 2.6, 1.6, 0.3') },
  lm_wachturm: { q: 'map=xhain&cut=off', run: landmark('lm_wachturm', -226, -96, '-200, -60', orbit(-226, -96, 150, 170, 62, 52, 22, 42, 5), '2.6, 2.6, 1.6, 0.3') },
  lm_thomas: { q: 'map=xhain&cut=off', run: landmark('lm_thomas', -114, -34, '-90, -10', orbit(-114, -34, 20, 40, 66, 54, 22, 42, 8), '2.6, 2.6, 1.6, 0.3') },
  lm_bethanien: { q: 'map=xhain&cut=off', run: landmark('lm_bethanien', -238, -2, '-210, 20', orbit(-238, -2, 60, 80, 66, 54, 22, 42, 8), '2.6, 2.6, 1.6, 0.3') },
  lm_tor: { q: 'map=mitte&cut=off', run: landmark('lm_tor', 3, -62, '30, -62', orbit(3, -62, 80, 100, 62, 50, 18, 38, 7), '2.6, 2.6, 1.6, 0.3') },
  lm_spreepark: { q: 'map=koepenick&cut=off', run: landmark('lm_spreepark', -125, -30, '-110, -20', orbit(-125, -30, 50, 70, 64, 52, 24, 46, 8), '2.6, 2.6, 1.6, 0.3') },
  lm_schloss: { q: 'map=charlottenburg&cut=off', run: landmark('lm_schloss', -75, -60, '-75, -10', orbit(-75, -60, -12, 10, 80, 66, 22, 42, 6)) },
  lm_wedding: { q: 'map=wedding&cut=off', run: landmark('lm_wedding', 2, -30, '4, -8', orbit(2, -30, -20, 0, 64, 52, 22, 44, 8), '2.6, 2.6, 1.6, 0.3') },
  // Walks with different weapons and outfits
  walk_linden: { q: 'map=mitte', run: walk('walk_linden', ['zit', 'siegsp'], '24, -62', -90, 0, 75, 12, 46) },
  walk_koepenick: { q: 'map=koepenick', run: walk('walk_koepenick', ['kiez', 'mauer'], '-90, -12', -80, 0, 75, 11, 46) },
  walk_ku: { q: 'map=charlottenburg', run: walk('walk_ku', ['spree', 'zitklinge'], '72, 147', 100, 0, 75) },
  // Charlottenburg: the Diva with her stage enemies
  diva: { q: 'map=charlottenburg&spawn=diva,loge,souffleur', free: [-75, -42, 10], run: () => { ST.light(1.4, 1.4, 1.15, 0.4, { saturation: 1.2 }); return ST.shot('diva', { n: 80, wait: 46, hold: 60, gear: ['zit', 'telespargel'], hero: [-75, -38], boss: true,
      foes: [['diva', -75, -42.5], ...ST.ring('loge', -75, -40, 5, 200, 340, 4, 0.6), ...ST.ring('souffleur', -75, -40, 5, 20, 160, 4, 0.6)],
      act: i => ({ power: i >= 20 && i < 24, attack: i >= 70 && i < 74 }),
      cam: t => ST.above(-75, -40, 14 - t * 0.8, 46, 1.3, -10 + t * 8) }); } },
  // Camp at Warschauer Straße, from above
  lager: { q: 'map=lager&cut=off', run: landmark('lager', 25, 18, '22, 24', orbit(25, 18, 20, 40, 40, 32, 38, 50, 3), '2, 2, 1.45, 0.4') },
  // Bosses with powers (positions and cameras from the portfolio capture)
  rex: { q: 'map=koepenick&spawn=rex,raptor', free: [-104, -31, 10], run: () => { ST.light(2.4, 2.8, 1.4, 0.35, { saturation: 1.3 });
    return ST.shot('rex', { n: 90, wait: 46, hold: 60, gear: ['turm'], hero: [-102.6, -29], boss: true, foes: [['rex', -105.6, -33, 1, [9, 0.6, 9]], ...ST.ring('raptor', -104, -31, 5, -60, 110, 5, 0.6), ...ST.ring('raptor', -104, -31, 6, 150, 200, 2, 0.6)],
      act: i => ({ power: i >= 20 && i < 24, attack: i >= 84 && i < 88 }),
      cam: t => ST.above(-104, -31.2, 14.6 - t * 0.8, 46, 1.4, -22 - t * 8) }); } },
  robo: { q: 'map=alex&sky=a&spawn=uhrwerkgross,uhrwerk,wurzler', free: [72, -50, 13], run: () => { ST.light(0.95, 1.2, 1.08, 0.45, { saturation: 1.5, contrast: 1.14 });
    return ST.shot('robo', { n: 90, wait: 46, hold: 120, gear: ['spree', 'pbrecher'], hero: [71.2, -48.2], boss: true, foes: [['uhrwerkgross', 72.6, -52.4], ...ST.ring('uhrwerk', 72, -51, 5.6, 185, 355, 5), ...ST.ring('wurzler', 72, -51, 4.6, 20, 165, 5)],
      act: i => ({ power: i >= 20 && i < 24, attack: (i >= 90 && i < 94) || (i >= 104 && i < 108) }),
      cam: t => ST.above(71.6, -50, 12 + (1.3 - t) * 0.8, 50, 1, -14 + (1.3 - t) * 5) }); } },
  tor: { q: 'map=mitte&spawn=tuersteher,wachdrohne,kabel', free: [31, -62, 11], run: () => { ST.light(1.3, 1.5, 1, 0.35, { saturation: 1.45 });
    return ST.shot('tor', { n: 80, wait: 46, hold: 70, gear: ['tunnel', 'ring'], hero: [31.4, -62], boss: true, foes: [['tuersteher', 27.6, -62.6], ...ST.ring('kabel', 31, -62, 4.2, -120, 120, 7, 0.6), ...ST.ring('wachdrohne', 31, -62, 6, 150, 210, 2)],
      act: i => ({ power: i >= 20 && i < 24, attack: i >= 80 && i < 84 }),
      cam: t => ST.above(30, -62, 14.6 - t * 0.6, 46, 1.3, 70 + t * 7) }); } },
  uhr: { q: 'map=alex&sky=a&spawn=weltzeituhr,uhrwerk,wurzler', free: [72, -53, 14], run: () => { ST.light(0.95, 1.2, 1, 0.4, { saturation: 1.45, contrast: 1.14 });
    return ST.shot('uhr', { n: 80, wait: 46, hold: 120, gear: ['zit', 'siegsp'], hero: [71.6, -50], boss: true, foes: [['weltzeituhr', 72.2, -56.6, 1, [0, 9, 9]], ...ST.ring('uhrwerk', 72, -50.5, 4.6, -20, 30, 2), ...ST.ring('uhrwerk', 72, -50.5, 4.6, 150, 200, 2), ...ST.ring('wurzler', 72, -50.5, 2.7, 0, 180, 6)],
      act: i => ({ ultimate: i >= 20 && i < 24, attack: i >= 80 && i < 84 }),
      cam: t => ST.above(72, -52.6, 17 - t, 46, 2, -8 - t * 6) }); } },
  // Dodging: a Brocken marks a circle under the hero, the hero rolls out to the side, the slam hits nothing
  brocken: { q: 'map=alex&sky=a&spawn=brute,walker', free: [72, -50, 13], run: () => { ST.light(0.95, 1.2, 1.08, 0.45, { saturation: 1.4, contrast: 1.1 });
    return ST.shot('brocken', { n: 100, wait: 30, gear: ['zit', 'zitklinge'], hero: [72, -49],
      foes: [['brute', 74.2, -50.2, 1, [0.2, 9, 9]], ['brute', 69.6, -48.4, 1, [1.6, 9, 9]], ...ST.ring('walker', 72, -49, 3.4, 200, 340, 4, 0.5)],
      evade: { delay: 26, reach: 6, gap: 50 }, act: i => ({ attack: i % 18 < 3 }),
      cam: (t, p) => ST.above(ST.lerp(72, p.x, 0.6), ST.lerp(-49, p.z, 0.6), 11.5, 54, 1, 12) }); } },
  // Dodging: raptors mark a line, then leap; the hero rolls aside
  raptoren: { q: 'map=koepenick&spawn=raptor', free: [-104, -31, 10], run: () => { ST.light(2.4, 2.8, 1.4, 0.35, { saturation: 1.3 });
    return ST.shot('raptoren', { n: 90, wait: 30, gear: ['spree', 'kraehe'], hero: [-103, -30],
      foes: [['raptor', -107.5, -31, 0.8, [0.3, 0.3, 9]], ['raptor', -99, -33.5, 0.8, [1.4, 1.4, 9]], ['raptor', -102, -25.5, 0.8, [2.4, 2.4, 9]]],
      evade: { delay: 14, reach: 9, gap: 40 }, act: i => ({ attack: i % 16 < 3 }),
      cam: (t, p) => ST.above(ST.lerp(-103, p.x, 0.6), ST.lerp(-30, p.z, 0.6), 12, 52, 1, -15) }); } },
  // Xhain: rats round the hero, the ultimate
  ratten: { q: 'map=xhain&spawn=rattenmutter,rat', free: [8, 30, 10], run: () => { ST.light(1.8, 1.8, 1.25, 0.4); return ST.shot('ratten', { n: 75, wait: 30, hold: 30, gear: ['kiez', 'mauer'], hero: [8, 30], boss: true,
      foes: [['rattenmutter', 11, 26], ...ST.ring('rat', 8, 30, 3.2, 0, 330, 10, 0.4), ...ST.ring('rat', 8, 30, 5, 20, 340, 8, 0.4)],
      act: i => ({ ultimate: i >= 12 && i < 16, attack: i >= 70 && i < 74 }),
      cam: t => ST.above(8, 29, 13 - t * 1.2, 48, 1.2, -20 + t * 8) }); } },
  // Wedding: the Sultan with tea spirits, pastry golems and carpets
  sultan: { q: 'map=wedding&spawn=sultan,teeifrit,baklava,teppich', free: [0, 0, 10], run: () => { ST.light(2, 2, 1.35, 0.4, { saturation: 1.25 }); return ST.shot('sultan', { n: 80, wait: 46, hold: 60, gear: ['gast', 'bestellung'], hero: [0, 2], boss: true,
      foes: [['sultan', 0, -3.5], ...ST.ring('teeifrit', 0, 0, 5, 200, 340, 4, 0.6), ...ST.ring('baklava', 0, 0, 5, 20, 160, 3, 0.6), ...ST.ring('teppich', 0, 0, 6.5, 100, 260, 3, 0.6)],
      act: i => ({ power: i >= 20 && i < 24, attack: i >= 70 && i < 74 }),
      cam: t => ST.above(0, -0.5, 14 - t * 0.8, 46, 1.3, 20 + t * 8) }); } },
  // Loot: drops lie round the hero, who walks through them and picks them up
  loot: { q: 'map=koepenick', run: () => ST.shot('loot', { n: 75, skip: 0, hero: [10, -112], gear: ['spree', 'kraehe'], drops: 14,
      act: i => { if (i < 16) return {}; if (i < 46) return { moveX: 0, moveZ: 1 }; const th = (i - 46) * 0.028; return { moveX: Math.cos(th), moveZ: -Math.sin(th) }; },
      cam: t => ST.above(10, -112.7, 11.5 - t * 1.2, 52, 1, 15 + t * 6) }) },
};

const args = process.argv.slice(2), test = args.includes('--test');
const names = args.filter(a => !a.startsWith('--')).length ? args.filter(a => !a.startsWith('--')) : Object.keys(SHOTS);
fs.mkdirSync(OUT, { recursive: true });
const port = Number(process.env.TRAILER_PORT ?? 5193);
const srv = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', port, '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  for (const name of names) {
    const shot = SHOTS[name]; if (!shot) { console.log('unknown shot', name); continue; }
    const t0 = Date.now();
    const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
    const context = await browser.newContext({ viewport: { width: W, height: H }, locale: 'de-DE' });
    const page = await context.newPage();
    page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 200)));
    page.on('console', m => { if (m.text().startsWith('roll')) console.log(m.text()); });
    const patch = (file, from, to) => page.route(`**/src/${file}*`, async r => {
      const res = await r.fetch(), a = await res.text(), b = a.replace(from, to);
      if (a === b) console.log('patch failed:', file);
      await r.fulfill({ response: res, body: b });
    });
    await patch('main.ts', 'renderer = r;', 'renderer = r; window.__r = r;');
    await patch('render/enemies.ts', /multiplyScalar\(k \* 0?\.85\)/, 'multiplyScalar(k * 0.15)'); // softer white hit flash
    if (shot.free) { const [x, z, radius] = shot.free; await patch('game/session.ts', 'generateProps(def, lots)', `generateProps(def, lots).filter(p => p.kind !== 'flagpole' && Math.hypot(p.x - ${x}, p.z - ${z}) >= ${radius})`); }
    for (let i = 0; ; i++) { try { await page.goto(`http://127.0.0.1:${port}/?autostart&god&profile=Qualität&seed=7&${shot.q}`, { waitUntil: 'commit', timeout: 60000 }); break; } catch (e) { if (i > 20) throw e; await sleep(500); } }
    await page.waitForFunction(() => window.__game && window.__r, null, { timeout: 300000 });
    await sleep(2500);
    await page.evaluate(() => { // the game's camera, unless a pose is set
      const cam = window.__r.cam, update = cam.update.bind(cam); window.__pose = null;
      cam.update = (...a) => { update(...a); const p = window.__pose, c = cam.camera; if (!p) return; c.position.set(...p.pos); c.lookAt(...p.look); if (c.fov !== p.fov || c.far !== 900) { c.fov = p.fov; c.far = 900; c.updateProjectionMatrix(); } };
    });
    await page.exposeFunction('saveFrame', (s, n, data) => fs.writeFileSync(path.join(OUT, `${s}-${String(n).padStart(3, '0')}.jpg`), Buffer.from(data, 'base64')));
    await page.evaluate(fs.readFileSync(path.join(HERE, 'stage.js'), 'utf8'));
    await page.evaluate(() => ST.ready());
    if (test) await page.evaluate(() => { const shot = ST.shot; ST.shot = (name, o) => shot(name, { ...o, only: [0, Math.floor(o.n / 2), o.n - 1] }); });
    await page.evaluate(`(${shot.run})()`);
    console.log(name, 'done', Math.round((Date.now() - t0) / 1000), 's');
    await browser.close();
  }
} finally { srv.kill(); }
