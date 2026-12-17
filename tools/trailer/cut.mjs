// Cuts the trailer from the pictures of record.mjs and ui.mjs: captions in the game's fonts, an end card, one video.
// Run: node tools/trailer/cut.mjs  →  assets/trailer/trailer.mp4 (start screen), trailer.jpg (poster) and
// $TRAILER_OUT/trailer-hq.mp4 (download version)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const OUT = process.env.TRAILER_OUT ?? path.join(HERE, 'out'), TMP = path.join(OUT, 'cut');
const DEST = path.join(ROOT, 'assets/trailer');
const FPS = 30, W = 1280, H = 720;
fs.mkdirSync(TMP, { recursive: true }); fs.mkdirSync(DEST, { recursive: true });

// [source, seconds, caption: [big, small] or null]. Source: a recorded shot (pictures from the start) or ui-<name>.png
const SEQ = [
  ['lm_turm', 2.2, ['Berlin, nach dem Stillstand', 'Die Weltzeituhr ist stehen geblieben']],
  ['lm_spreepark', 2, ['Köpenick', 'Urzeit']],
  ['lm_thomas', 2, ['Xhain', '1981']],
  ['lm_schloss', 2, ['Charlottenburg', '1920']],
  ['lm_tor', 2, ['Mitte', '2089']],
  ['lm_wedding', 2, ['Wedding', 'kommt bald']],
  ['walk_koepenick', 2.3, null],
  ['rex', 3, ['Bosse aus jeder Epoche', null]],
  ['walk_linden', 1.6, null],
  ['robo', 3, null],
  ['loot', 2.5, ['Beute', 'Waffen, Sets, Legendäres']],
  ['ui-inv1', 1.2, ['Ausrüsten', 'Jedes Teil sieht man am Körper']],
  ['ui-inv2', 1.4, ['Ausrüsten', 'Jedes Teil sieht man am Körper']],
  ['brocken', 3.2, ['Ausweichen', 'Angriff sehen, zur Seite rollen']],
  ['tor', 2.7, null],
  ['diva', 2.7, null],
  ['raptoren', 2, ['Ausweichen', 'Angriff sehen, zur Seite rollen']],
  ['ratten', 2.5, ['Kräfte', 'Hammer, Klinge, Schleuder, Speer']],
  ['ui-trade', 2.2, ['Händler', 'Späti, Schwarzmarkt, Tunnelhändler']],
  ['lager', 2, ['Das Lager', 'Bauen und ausbauen']],
  ['ui-camp-markt', 2, ['Das Lager', 'Bauen und ausbauen']],
  ['ui-kodex', 2, ['Kodex', 'Jeder Gegner, jeder Fund']],
  ['sultan', 2.7, null],
  ['uhr', 3, null],
  ['end', 3.8, null],
];

// captions and the end card as transparent pictures, drawn by the browser in the game's fonts
const font = f => 'file://' + path.join(ROOT, 'node_modules/@fontsource', f);
const css = `@font-face { font-family: P; src: url(${font('pirata-one/files/pirata-one-latin-400-normal.woff2')}); }
@font-face { font-family: B; src: url(${font('barlow-condensed/files/barlow-condensed-latin-600-normal.woff2')}); }
html, body { margin: 0; width: ${W}px; height: ${H}px; background: transparent; overflow: hidden; }
.shade { position: absolute; left: 0; right: 0; bottom: 0; height: 260px; background: linear-gradient(to top, rgba(10, 7, 5, .82), rgba(10, 7, 5, 0)); }
.cap { position: absolute; left: 56px; bottom: 54px; color: #f3e6cf; text-shadow: 0 2px 14px #000, 0 0 3px #000; }
.cap b { display: block; font: 400 58px/1 P; color: #f0a030; }
.cap i { display: block; font: 600 26px/1.2 B; letter-spacing: .12em; text-transform: uppercase; font-style: normal; margin-top: 6px; }
.end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: radial-gradient(ellipse at 50% 45%, #2a1c12 0%, #17110d 60%, #0e0a07 100%); }
.end b { font: 400 132px/1 P; color: #f0a030; } .end span { font: 600 40px/1 B; letter-spacing: .6em; color: #f3e6cf; margin: 6px 0 40px .6em; }
.end i { font: 600 30px/1 B; letter-spacing: .14em; text-transform: uppercase; font-style: normal; color: #f3e6cf; border: 2px solid #f0a030; padding: 14px 34px; background: #9a3a1c; }`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
// from a file page, or the browser refuses the local font files
const card = async (file, html) => {
  const doc = path.join(TMP, 'card.html'); fs.writeFileSync(doc, `<!doctype html><meta charset="utf-8"><style>${css}</style>${html}`);
  await page.goto('file://' + doc); await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load())));
  if (!(await page.evaluate(() => document.fonts.check('40px P') && document.fonts.check('600 20px B') && [...document.fonts].every(f => f.status === 'loaded')))) throw new Error('fonts missing');
  await page.screenshot({ path: file, omitBackground: true });
};
const caps = new Map();
for (const [, , c] of SEQ) if (c) { const k = c.join('|'); if (!caps.has(k)) { const f = path.join(TMP, `cap${caps.size}.png`); await card(f, `<div class="shade"></div><div class="cap"><b>${c[0]}</b>${c[1] ? `<i>${c[1]}</i>` : ''}</div>`); caps.set(k, f); } }
await card(path.join(TMP, 'end.png'), '<div class="end"><b>Ruinenstadt</b><span>BERLIN</span><i>Jetzt spielen · im Browser</i></div>');
await browser.close();

// one clip per entry, all the same format, then joined
const ff = args => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args]);
const enc = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-an'];
const parts = [];
let prev = null;
SEQ.forEach(([src, sec, c], n) => {
  const frames = Math.round(sec * FPS), part = path.join(TMP, `part${String(n).padStart(2, '0')}.mp4`);
  // a caption shared with the entry before stays on without fading in again
  const cap = c ? caps.get(c.join('|')) : null, same = prev && c && prev.join('|') === c.join('|'), next = SEQ[n + 1]?.[2], keep = c && next && next.join('|') === c.join('|');
  prev = c;
  let input;
  if (src === 'end') input = ['-loop', '1', '-t', String(sec), '-i', path.join(TMP, 'end.png')];
  else if (src.startsWith('ui-')) input = ['-loop', '1', '-t', String(sec), '-i', path.join(OUT, `${src}.png`)];
  else input = ['-framerate', String(FPS), '-i', path.join(OUT, `${src}-%03d.jpg`)];
  // stills drift in slowly; the end card fades in and out
  const base = src === 'end' ? `[0]scale=${W}:${H},format=yuv420p,fade=in:d=0.5,fade=out:st=${sec - 0.6}:d=0.6[v]`
    : src.startsWith('ui-') ? `[0]scale=${W * 2}:${H * 2},zoompan=z='1.02+0.05*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${FPS}[v]`
    : `[0]scale=${W}:${H}${n === 0 ? ',fade=in:d=0.6' : ''}[v]`;
  const capIn = cap ? ['-loop', '1', '-t', String(sec), '-i', cap] : [];
  const capF = cap ? `;[1]format=rgba${same ? '' : ',fade=in:st=0.15:d=0.35:alpha=1'}${keep ? '' : `,fade=out:st=${sec - 0.35}:d=0.3:alpha=1`}[c];[v][c]overlay=0:0[o]` : '';
  ff([...input, ...capIn, '-filter_complex', base + capF, '-map', cap ? '[o]' : '[v]', '-frames:v', String(frames), ...enc, part]);
  parts.push(part);
});
const list = path.join(TMP, 'list.txt');
fs.writeFileSync(list, parts.map(p => `file '${p}'`).join('\n'));
const hq = path.join(OUT, 'trailer-hq.mp4');
ff(['-f', 'concat', '-safe', '0', '-i', list, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', hq]);
// start screen: smaller, no sound, starts fast
ff(['-i', hq, '-vf', 'scale=960:540:flags=lanczos', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '28', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(DEST, 'trailer.mp4')]);
ff(['-ss', '0.7', '-i', hq, '-frames:v', '1', '-vf', 'scale=960:540', '-q:v', '4', path.join(DEST, 'trailer.jpg')]);
for (const f of [hq, path.join(DEST, 'trailer.mp4'), path.join(DEST, 'trailer.jpg')]) console.log(f, Math.round(fs.statSync(f).size / 1024), 'KB');
