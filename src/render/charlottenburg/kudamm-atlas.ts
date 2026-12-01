// Ku'damm sign atlas (Charlottenburg step 4): regions, the painted atlas, its material and the plates that use it.
import { BufferGeometry, CylinderGeometry, Matrix4, MeshStandardMaterial, PlaneGeometry } from 'three';
import { Rng } from '../../sim/math';
import { type Ctx, POSTERS, POSTER_CELL, cached, onPosterArt, paintPosters } from '../charlottenburg-world';
import { sub } from '../landmarks';
import type { MapMats } from '../map-world';
import type { LitMaterial } from '../materials';
import { canvas, toTexture } from '../paint';

// ---------------------------------------------------------------- sign atlas (the one new material)

type Region = readonly [number, number, number, number];
export const R = {
  revue: [0, 0, 512, 176], gloria: [512, 0, 512, 88], marmor: [512, 88, 512, 88],
  westens: [0, 176, 512, 80], tdw: [512, 176, 512, 80], oper: [0, 256, 512, 80], schiller: [512, 256, 512, 80],
  variete: [0, 336, 512, 96], cafe: [512, 336, 512, 48], kino: [512, 384, 512, 48],
  bulbW: [0, 432, 256, 32], bulbP: [256, 432, 256, 32], bulbOff: [512, 432, 256, 32], frieze: [768, 432, 256, 32],
  foyer: [0, 464, 256, 256], flapper: [256, 464, 128, 256], poster: [384, 464, 128, 256], curtain: [512, 464, 256, 256], hall: [768, 464, 256, 256],
  fan: [0, 720, 256, 128], caligari: [0, 848, 128, 128], pane: [256, 720, 256, 128], paneDark: [256, 848, 256, 128], marble: [512, 720, 256, 128], cafeLit: [768, 720, 256, 128],
  vault: [512, 848, 256, 128], posterB: [768, 848, 128, 128], vcafe: [896, 848, 128, 128],
  billard: [0, 976, 256, 48], spiel: [256, 976, 256, 48], lGloria: [512, 976, 256, 48], lPalast: [768, 976, 256, 48],
} as const satisfies Record<string, Region>;
/** Atlas height: the 1024² sign atlas plus the 256 px poster strip under it (`POSTER_CELL.h`; a literal, as that module is not ready at load). */
const AH = 1024 + 256;
/** Region of period poster `p` (`POSTERS`), or of a torn scrap of it (`part` in 0 … 1 of the poster, y down). */
export function bill(p: (typeof POSTERS)[number], part: readonly [number, number, number, number] = [0, 0, 1, 1]): Region {
  const x = POSTERS.indexOf(p) * POSTER_CELL.w, { w, h } = POSTER_CELL;
  return [x + part[0] * w + 1, 1024 + part[1] * h + 1, (part[2] - part[0]) * w - 2, (part[3] - part[1]) * h - 2];
}

const SERIF = 'bold %px Georgia, "Times New Roman", serif';
const DECO = 'bold %px "Futura", "Century Gothic", "Trebuchet MS", "DejaVu Sans", sans-serif';
const SCRIPT = 'italic bold %px "Brush Script MT", "Segoe Script", Georgia, serif';

function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, font: string): void {
  let s = size;
  g.font = font.replace('%', String(s));
  while (g.measureText(text).width > maxW && s > 10) g.font = font.replace('%', String(--s));
  g.fillText(text, x, y);
}

function bulb(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, glow: boolean): void {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, glow ? '#ffffff' : '#fffaf0');
  gr.addColorStop(0.45, col);
  gr.addColorStop(1, glow ? 'rgba(0,0,0,0)' : 'rgba(60,40,40,0)');
  g.fillStyle = gr;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

/** The atlas; `glow` paints the emissive version (letters, bulbs, lit foyers bright; stone, velvet and marble dark). */
export function paintAtlas(g: CanvasRenderingContext2D, glow: boolean): void {
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 1024);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const rng = new Rng(1920);
  const fill = (r: Region, col: string): void => { g.fillStyle = col; g.fillRect(r[0], r[1], r[2], r[3]); };
  const word = (r: Region, text: string, col: string, size: number, font = SERIF, dy = 0, pad = 40): void => {
    g.fillStyle = col;
    fitText(g, text, r[0] + r[2] / 2, r[1] + r[3] / 2 + 3 + dy, r[2] - pad, size, font);
  };
  const border = (r: Region, n: number, col: string, inset = 12, rad = 6): void => {
    const [x0, y0, w, h] = r;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      bulb(g, x0 + inset + t * (w - 2 * inset), y0 + inset, rad, col, glow);
      bulb(g, x0 + inset + t * (w - 2 * inset), y0 + h - inset, rad, col, glow);
    }
    const m = Math.max(1, Math.round((n * (h - 2 * inset)) / (w - 2 * inset)));
    for (let i = 0; i <= m; i++) for (const x of [x0 + inset, x0 + w - inset]) bulb(g, x, y0 + inset + (i / m) * (h - 2 * inset), rad, col, glow);
  };
  // REVUE: berry panel, cream letters, a frame of white bulbs (two dead ones).
  fill(R.revue, glow ? '#3c0a1c' : '#8c1c3c');
  g.strokeStyle = glow ? '#5a2a3a' : '#d8d0d8';
  g.lineWidth = 8;
  g.strokeRect(R.revue[0] + 26, R.revue[1] + 26, R.revue[2] - 52, R.revue[3] - 52);
  word(R.revue, 'REVUE', glow ? '#fff2e4' : '#fbe6d2', 124, SERIF, 2, 90);
  border(R.revue, 22, glow ? '#ffe8c8' : '#fff4dc');
  if (glow) for (const x of [118, 342]) { g.fillStyle = '#000'; g.beginPath(); g.arc(x, 12, 8, 0, Math.PI * 2); g.fill(); }
  // Cinema and theatre names: period lettering, light on dark (lit at night), the opera in carved stone.
  const name = (r: Region, text: string, bg: string, fg: string, fgGlow: string, font = DECO, size = 60): void => {
    fill(r, glow ? '#000' : bg);
    word(r, text, glow ? fgGlow : fg, size, font);
  };
  name(R.gloria, 'GLORIA-PALAST', '#1c1a22', '#f4eee0', '#fff4e2');
  name(R.marmor, 'MARMORHAUS', '#1a1c22', '#e8ecf6', '#e2ecff');
  // Café des Westens: the oval sign (dark script on cream in a dark frame), the box sign, the hall signs.
  {
    const [x0, y0, w, h] = R.westens;
    fill(R.westens, glow ? '#000' : '#1c1a18');
    g.fillStyle = glow ? '#6a5a40' : '#f4ecd8';
    g.beginPath(); g.ellipse(x0 + w / 2, y0 + h / 2, w / 2 - 8, h / 2 - 6, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = glow ? '#000' : '#2a2018'; g.lineWidth = 4; g.stroke();
    g.fillStyle = glow ? '#000' : '#1c1612';
    fitText(g, 'Café des Westens', x0 + w / 2, y0 + h / 2 + 3, w - 90, 46, SCRIPT);
  }
  {
    const [x0, y0, w, h] = R.vcafe;
    fill(R.vcafe, glow ? '#000' : '#141210');
    g.fillStyle = glow ? '#ffe8c0' : '#f4ecdc';
    fitText(g, 'CAFÉ', x0 + w / 2, y0 + 30, w - 16, 36, SERIF);
    fitText(g, 'DES', x0 + w / 2, y0 + 64, w - 40, 20, SERIF);
    fitText(g, 'WESTENS', x0 + w / 2, y0 + 98, w - 14, 28, SERIF);
    g.strokeStyle = glow ? '#3a3020' : '#d8ccb0'; g.lineWidth = 4; g.strokeRect(x0 + 5, y0 + 5, w - 10, h - 10);
  }
  name(R.billard, 'BILLARDSÄLE', '#161412', '#ece4d0', '#e8d8b8', DECO, 30);
  name(R.spiel, 'SPIELSÄLE', '#161412', '#ece4d0', '#e8d8b8', DECO, 30);
  // Gloria-Palast: one letter per arch of the first and second floor (white on the dark arch).
  for (const [r, text] of [[R.lGloria, 'GLORIA'], [R.lPalast, 'PALAST']] as const) {
    fill(r, glow ? '#000' : '#141418');
    for (let i = 0; i < 6; i++) { g.fillStyle = glow ? '#fff0dc' : '#f4f0e6'; fitText(g, text[i]!, r[0] + (i + 0.5) * (r[2] / 6), r[1] + r[3] / 2 + 3, r[2] / 6 - 4, 40, SERIF); }
  }
  name(R.tdw, 'THEATER DES WESTENS', '#c8bca4', '#4a3c30', '#000', SERIF, 52);
  name(R.oper, 'DEUTSCHES OPERNHAUS', '#c4b89e', '#3c3228', '#000', SERIF, 52);
  name(R.schiller, 'SCHILLER-THEATER', '#cfc4aa', '#3e342a', '#000', SERIF, 54);
  name(R.cafe, 'CAFÉ · CONDITOREI · DIELE', '#2a2420', '#efe2c4', '#ffd8a0', SERIF, 34);
  name(R.kino, 'HEUTE · PREMIERE', '#16141a', '#f0c8dc', '#ff9cd0', DECO, 34);
  // VARIETÉ: pink script on violet glass.
  fill(R.variete, glow ? '#1c0820' : '#3c2048');
  word(R.variete, 'Varieté', glow ? '#ff9ad6' : '#ffc2e4', 84, SCRIPT, 0, 60);
  border(R.variete, 16, glow ? '#ff8cc8' : '#ffd0e8', 10, 5);
  // Bulb strips: 8 bulbs on a dark band (white, pink, dead), and a pink frieze band with a thin line of bulbs.
  for (const [r, col, on] of [[R.bulbW, '#fff0d0', true], [R.bulbP, '#ff7cc0', true], [R.bulbOff, '#a09890', false]] as const) {
    fill(r, glow ? '#000' : '#2a2628');
    for (let i = 0; i < 8; i++) {
      const dead = on && (i === 5 && r === R.bulbW);
      if (glow && (!on || dead)) continue;
      bulb(g, r[0] + 16 + i * 32, r[1] + 16, 11, dead ? '#6a6460' : col, glow);
    }
  }
  fill(R.frieze, glow ? '#30081c' : '#b0306a');
  for (let i = 0; i < 16; i++) bulb(g, R.frieze[0] + 8 + i * 16, R.frieze[1] + 16, 5, '#ffe4f0', glow);
  // The lit foyer behind glass doors: warm hall, a chandelier, three door frames.
  {
    const [x0, y0, w, h] = R.foyer;
    const gr = g.createLinearGradient(0, y0, 0, y0 + h);
    gr.addColorStop(0, glow ? '#6a4020' : '#8a6038');
    gr.addColorStop(0.6, glow ? '#c8884a' : '#e0b070');
    gr.addColorStop(1, glow ? '#4a2810' : '#6a4424');
    g.fillStyle = gr;
    g.fillRect(x0, y0, w, h);
    g.fillStyle = glow ? '#fff0c8' : '#fff4d8';
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI, rr = 34; g.beginPath(); g.arc(x0 + w / 2 + Math.cos(a) * rr, y0 + 58 + Math.sin(a) * rr * 0.4, 3.5, 0, Math.PI * 2); g.fill(); }
    bulb(g, x0 + w / 2, y0 + 64, 30, '#ffd890', glow);
    g.fillStyle = glow ? '#3a1408' : '#7a1c2c';
    g.fillRect(x0, y0 + h - 40, w, 40);
    g.fillStyle = '#0c0a0a';
    for (let k = 0; k <= 3; k++) g.fillRect(x0 + k * (w / 3) - 5, y0, 10, h);
    g.fillRect(x0, y0, w, 10);
    for (let k = 0; k < 3; k++) { g.fillRect(x0 + k * (w / 3) + 18, y0 + h * 0.55, w / 3 - 36, 5); }
  }
  // Revue poster: a flapper in a pearl dress on berry, the title in cream.
  {
    const [x0, y0, w, h] = R.flapper;
    fill(R.flapper, glow ? '#14060c' : '#7a1e3c');
    g.fillStyle = glow ? '#2a1420' : '#e8d6d0';
    g.beginPath(); g.ellipse(x0 + 64, y0 + 52, 16, 19, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = glow ? '#100408' : '#1a1418';
    g.beginPath(); g.ellipse(x0 + 62, y0 + 44, 19, 14, -0.2, Math.PI, Math.PI * 2.05); g.fill();
    g.fillStyle = glow ? '#28141c' : '#d8c8cc';
    g.beginPath(); g.moveTo(x0 + 52, y0 + 72); g.lineTo(x0 + 78, y0 + 72); g.lineTo(x0 + 96, y0 + 196); g.lineTo(x0 + 34, y0 + 196); g.fill();
    g.strokeStyle = glow ? '#28141c' : '#e8dcd8'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x0 + 76, y0 + 80); g.lineTo(x0 + 104, y0 + 40); g.stroke();
    g.beginPath(); g.moveTo(x0 + 54, y0 + 82); g.lineTo(x0 + 30, y0 + 120); g.stroke();
    g.beginPath(); g.moveTo(x0 + 56, y0 + 196); g.lineTo(x0 + 50, y0 + 236); g.moveTo(x0 + 74, y0 + 196); g.lineTo(x0 + 84, y0 + 234); g.stroke();
    for (let i = 0; i < 12; i++) bulb(g, x0 + 42 + rng.range(0, 44), y0 + 100 + rng.range(0, 90), 2.5, '#ffffff', glow);
    g.fillStyle = glow ? '#3a2a24' : '#fbe6d2';
    fitText(g, 'REVUE', x0 + w / 2, y0 + 18, w - 16, 26, SERIF);
    // Torn lower corner.
    g.fillStyle = '#000';
    g.beginPath(); g.moveTo(x0 + w, y0 + h); g.lineTo(x0 + w - 40, y0 + h); g.lineTo(x0 + w, y0 + h - 70); g.fill();
  }
  // Film posters (pale silver, ink figures, a few words).
  for (const [r, title, bg, ink] of [[R.poster, 'PREMIERE', '#d8d2c4', '#2a2430'], [R.posterB, 'HEUTE', '#9a2c3c', '#f0e4d4']] as const) {
    const [x0, y0, w, h] = r;
    fill(r, glow ? '#0c0a0a' : bg);
    g.fillStyle = glow ? '#000' : ink;
    g.beginPath(); g.ellipse(x0 + w / 2, y0 + h * 0.36, w * 0.18, w * 0.22, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(x0 + w * 0.3, y0 + h * 0.48, w * 0.4, h * 0.3);
    g.fillStyle = glow ? '#141010' : ink;
    fitText(g, title, x0 + w / 2, y0 + h * 0.9, w - 14, 24, DECO);
    g.strokeStyle = glow ? '#000' : '#18161a'; g.lineWidth = 6; g.strokeRect(x0 + 3, y0 + 3, w - 6, h - 6);
  }
  // Velvet: berry folds with dark troughs, a gold-free silver fringe at the foot.
  {
    const [x0, y0, w, h] = R.curtain;
    for (let x = 0; x < w; x += 2) {
      const s = 0.55 + 0.45 * Math.sin(x * 0.19) * Math.sin(x * 0.05 + 1);
      g.fillStyle = glow ? `rgb(${Math.round(28 * s)},${Math.round(4 * s)},${Math.round(12 * s)})` : `rgb(${Math.round(120 + 70 * s)},${Math.round(18 + 22 * s)},${Math.round(48 + 30 * s)})`;
      g.fillRect(x0 + x, y0, 2, h);
    }
    g.fillStyle = glow ? '#000' : '#d8d4dc';
    for (let x = 0; x < w; x += 6) g.fillRect(x0 + x, y0 + h - 14, 3, 14);
  }
  // The Varieté hall seen through its glass: violet dusk, a lit stage with berry curtains, a chandelier, table lamps.
  {
    const [x0, y0, w, h] = R.hall;
    const gr = g.createLinearGradient(0, y0, 0, y0 + h);
    gr.addColorStop(0, glow ? '#2a1040' : '#4a2c66');
    gr.addColorStop(0.55, glow ? '#a04880' : '#c4709c');
    gr.addColorStop(1, glow ? '#3a1028' : '#5a2440');
    g.fillStyle = gr;
    g.fillRect(x0, y0, w, h);
    for (let x = 0; x < w; x += 3) { const s = 0.5 + 0.5 * Math.sin(x * 0.3); g.fillStyle = glow ? `rgba(90,10,40,${0.6 * s})` : `rgba(130,20,60,${0.7 * s})`; g.fillRect(x0 + x, y0 + 30, 3, h * 0.52); }
    g.fillStyle = glow ? '#ffd8ec' : '#ffe0f0';
    g.fillRect(x0 + w * 0.3, y0 + h * 0.58, w * 0.4, h * 0.05);
    bulb(g, x0 + w / 2, y0 + 44, 34, '#ffd8b0', glow);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI; g.fillStyle = glow ? '#fff2d8' : '#fff8e8'; g.beginPath(); g.arc(x0 + w / 2 + Math.cos(a) * 40, y0 + 44 + Math.sin(a) * 14, 3, 0, Math.PI * 2); g.fill(); }
    for (const x of [0.18, 0.42, 0.66, 0.86]) bulb(g, x0 + w * x, y0 + h * 0.82, 10, '#ffb070', glow);
  }
  // The Caligari poster (the film opened at the Marmorhaus on 26 February 1920): black spiral lettering on white.
  {
    const [x0, y0, w, h] = R.caligari;
    fill(R.caligari, glow ? '#141414' : '#ece8dc');
    g.strokeStyle = glow ? '#000' : '#141210'; g.lineWidth = 3;
    g.beginPath(); for (let a = 0; a < Math.PI * 6; a += 0.1) { const r = 6 + a * 2.2; g.lineTo(x0 + w / 2 + Math.cos(a) * r, y0 + 46 + Math.sin(a) * r * 0.9); } g.stroke();
    g.fillStyle = glow ? '#000' : '#141210';
    fitText(g, 'CALIGARI', x0 + w / 2, y0 + 50, w - 14, 24, DECO);
    fitText(g, 'Du musst', x0 + w / 2, y0 + 14, w - 40, 14, SERIF);
    fitText(g, 'im Marmorhaus', x0 + w / 2, y0 + h - 16, w - 12, 18, SCRIPT);
  }
  // Fan glass: pale silver-lavender facets with bright edges.
  {
    const [x0, y0, w, h] = R.fan;
    fill(R.fan, glow ? '#26203a' : '#c8c8dc');
    for (let i = 0; i < 40; i++) {
      g.fillStyle = glow ? `rgba(200,190,255,${rng.range(0.05, 0.25)})` : rng.pick(['#e8e8f4', '#b4b0cc', '#d4d0e8', '#f4f2fc', '#a8a4c4']);
      const x = x0 + rng.range(0, w), y = y0 + rng.range(0, h), s = rng.range(18, 60);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y + s * 0.3); g.lineTo(x + s * 0.4, y + s); g.fill();
    }
  }
  // Window glass: an iron-framed lavender pane with a crack (lit faintly), and a dark one.
  for (const [r, lit] of [[R.pane, true], [R.paneDark, false]] as const) {
    const [x0, y0, w, h] = r;
    const gr = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
    gr.addColorStop(0, glow ? (lit ? '#3a2848' : '#06060a') : lit ? '#b8b4d4' : '#3a3c48');
    gr.addColorStop(1, glow ? (lit ? '#5a3050' : '#0a080c') : lit ? '#7a7498' : '#24242c');
    g.fillStyle = gr;
    g.fillRect(x0, y0, w, h);
    g.strokeStyle = glow ? '#000' : '#e8e6f0'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x0 + w * 0.6, y0 + h * 0.3); g.lineTo(x0 + w * 0.4, y0 + h * 0.7); g.moveTo(x0 + w * 0.6, y0 + h * 0.3); g.lineTo(x0 + w * 0.85, y0 + h * 0.55); g.stroke();
    g.fillStyle = '#121214';
    for (let k = 0; k <= 4; k++) g.fillRect(x0 + Math.min(w - 4, k * (w / 4)), y0, 4, h);
    for (const y of [0, h / 2 - 2, h - 4]) g.fillRect(x0, y0 + y, w, 4);
  }
  // Vault glass: like the pane, smaller lights.
  {
    const [x0, y0, w, h] = R.vault;
    fill(R.vault, glow ? '#2a1c3a' : '#a8a8c8');
    for (let i = 0; i < 20; i++) { g.fillStyle = glow ? 'rgba(255,180,230,0.12)' : 'rgba(240,240,255,0.35)'; g.fillRect(x0 + rng.range(0, w), y0 + rng.range(0, h), rng.range(10, 40), 3); }
    g.fillStyle = '#18181c';
    for (let k = 0; k <= 8; k++) g.fillRect(x0 + Math.min(w - 3, k * (w / 8)), y0, 3, h);
    for (let k = 0; k <= 4; k++) g.fillRect(x0, y0 + Math.min(h - 3, k * (h / 4)), w, 3);
  }
  // White Silesian marble with grey veins (Marmorhaus), unlit.
  {
    const [x0, y0, w, h] = R.marble;
    fill(R.marble, glow ? '#000' : '#eeece8');
    if (!glow) {
      for (let i = 0; i < 14; i++) {
        g.strokeStyle = `rgba(110,110,120,${rng.range(0.15, 0.45)})`; g.lineWidth = rng.range(0.8, 2.2);
        g.beginPath(); let x = x0 + rng.range(0, w), y = y0; g.moveTo(x, y);
        while (y < y0 + h) { x += rng.range(-14, 14); y += rng.range(6, 18); g.lineTo(x, y); }
        g.stroke();
      }
      g.fillStyle = 'rgba(80,80,90,0.5)';
      for (const f of [0.25, 0.5, 0.75]) g.fillRect(x0 + w * f, y0, 2, h);
      g.fillRect(x0, y0 + h / 2, w, 2);
    }
  }
  // Café windows: warm interior, small tables and the shapes of chairs.
  {
    const [x0, y0, w, h] = R.cafeLit;
    fill(R.cafeLit, glow ? '#7a4a20' : '#d8a868');
    g.fillStyle = glow ? '#2a1408' : '#5a3418';
    for (let i = 0; i < 5; i++) { const x = x0 + 20 + i * 50; g.fillRect(x, y0 + 80, 30, 6); g.fillRect(x + 13, y0 + 86, 4, 30); }
    for (let i = 0; i < 4; i++) bulb(g, x0 + 40 + i * 60, y0 + 24, 12, '#fff0c0', glow);
    g.fillStyle = '#100c0a';
    for (let k = 0; k <= 4; k++) g.fillRect(x0 + Math.min(w - 4, k * (w / 4)), y0, 4, h);
  }
}

/**
 * T9f/T9h: the text-free regions painted locally with FLUX.2 klein from the code ones (velvet, marble,
 * conservatory panes, the glass vault), at the same atlas coordinates in `kudamm.webp`. The glow map takes the
 * painted region darkened to the code glow's share (measured), so lit glass keeps its facets.
 */
const KUDAMM_ART_URL = new URL('../../../assets/textures/charlottenburg/kudamm.webp', import.meta.url).href;
const KUDAMM_ART: ReadonlyArray<readonly [Region, number]> = [[R.curtain, 0.09], [R.marble, 0], [R.pane, 0.41], [R.paneDark, 0.22], [R.vault, 0.27]];

const atlases = new WeakMap<MapMats, LitMaterial>();
export function atlas(c: Ctx): LitMaterial {
  let a = atlases.get(c.M);
  if (!a) {
    const [c1, g1] = canvas(1024, AH), [c2, g2] = canvas(1024, AH);
    paintAtlas(g1, false);
    paintAtlas(g2, true);
    paintPosters(g1, 0, 1024, false);
    paintPosters(g2, 0, 1024, true);
    const map = toTexture(c1, false, c.M.profile.anisotropy);
    a = new MeshStandardMaterial({ map, emissiveMap: toTexture(c2, false, 4), emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.6 });
    // T9g: the painted poster pictures replace the code ones once loaded (one re-upload).
    onPosterArt((art) => { paintPosters(g1, 0, 1024, false, art); map.needsUpdate = true; });
    const emissiveMap = a.emissiveMap!, img = new Image();
    img.onload = () => {
      for (const [[x, y, w, h], glow] of KUDAMM_ART) {
        g1.drawImage(img, x, y, w, h, x, y, w, h);
        g2.drawImage(img, x, y, w, h, x, y, w, h);
        g2.fillStyle = `rgba(0,0,0,${1 - glow})`;
        g2.fillRect(x, y, w, h);
      }
      map.needsUpdate = true;
      emissiveMap.needsUpdate = true;
    };
    img.src = KUDAMM_ART_URL;
    atlases.set(c.M, a);
  }
  return a;
}

export function remap(g: BufferGeometry, r: Region): BufferGeometry {
  const uv = g.getAttribute('uv'), u0 = r[0] / 1024, u1 = (r[0] + r[2]) / 1024, v1 = 1 - r[1] / AH, v0 = 1 - (r[1] + r[3]) / AH;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return g;
}
export const regionGeo = (r: Region): BufferGeometry => cached(`kd-r${r.join(',')}`, () => remap(new PlaneGeometry(1, 1), r));

/** A w × h plate of atlas region `r` centred on `m` (facing +z). */
export function plate(c: Ctx, r: Region, m: Matrix4, w: number, h: number): void {
  c.b.geo(atlas(c), regionGeo(r), m.clone().multiply(new Matrix4().makeScale(w, h, 1)));
}

/** A curved sign: region `r` on a cylinder sector of radius `rad` (centre at `m`, facing +z), `ang` wide, h high. */
export function arcPlate(c: Ctx, r: Region, m: Matrix4, rad: number, ang: number, h: number): void {
  c.b.geo(atlas(c), cached(`kd-arc${r.join(',')},${rad},${ang},${h}`, () => remap(new CylinderGeometry(rad, rad, h, 12, 1, true, -ang / 2, ang), r)), m);
}

/** A row of marquee bulbs along local x of `m`, `len` long (plates of 8 bulbs per 1.6 m). */
export function bulbs(c: Ctx, m: Matrix4, len: number, r: Region = R.bulbW, h = 0.2): void {
  const n = Math.max(1, Math.round(len / 1.6)), w = len / n;
  for (let i = 0; i < n; i++) plate(c, r, sub(m, -len / 2 + (i + 0.5) * w, 0, 0), w, h);
}

/** Bulbs round an arc of radius `rad` about the y axis of `m` (from angle a0 to a1, 0 = +z). */
export function bulbArc(c: Ctx, m: Matrix4, rad: number, a0: number, a1: number, r: Region = R.bulbW, h = 0.2): void {
  const len = rad * Math.abs(a1 - a0), n = Math.max(1, Math.round(len / 1.4));
  for (let i = 0; i < n; i++) {
    const a = a0 + ((i + 0.5) / n) * (a1 - a0);
    plate(c, r, sub(m, Math.sin(a) * (rad + 0.02), 0, Math.cos(a) * (rad + 0.02), a), (len / n) * 1.02, h);
  }
}
