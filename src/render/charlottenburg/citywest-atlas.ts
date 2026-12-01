// City West tints and sign atlas (Charlottenburg step 4): the 1920 colours, the painted atlas, its material and UV cells.
import { MeshStandardMaterial, type Texture } from 'three';
import { Rng } from '../../sim/math';
import type { MapMats } from '../map-world';
import type { LitMaterial } from '../materials';
import { canvas, toTexture } from '../paint';
import { POSTERS, type RGB, onPosterArt, paintPosters } from '../charlottenburg-world';

// ---------------------------------------------------------------- colours (on the shared base materials)

/** Stucco is a tan base, enamel a light grey metal, slate blue-grey, iron near black: these tints give 1920. */
export const T = {
  sand: [1.0, 0.94, 0.8], sandDark: [0.82, 0.76, 0.64], stone: [0.92, 0.9, 0.86], grey: [0.78, 0.78, 0.8], cream: [1.12, 1.06, 0.92],
  tuff: [1.04, 1.06, 1.12], tuffDark: [0.76, 0.77, 0.81], tuffLight: [1.16, 1.18, 1.22], slate: [0.62, 0.66, 0.74], copper: [0.5, 0.86, 0.74],
  iron: [0.55, 0.57, 0.6], ironDark: [0.32, 0.33, 0.35], brick: [1.0, 0.68, 0.56], brickDark: [0.74, 0.5, 0.42], gold: [1.15, 0.92, 0.5],
  red: [0.8, 0.24, 0.18], teal: [0.55, 0.95, 0.88], violet: [0.5, 0.36, 0.62], berry: [0.68, 0.2, 0.32], pearl: [1.25, 1.22, 1.18],
  rubble: [0.8, 0.76, 0.7], white: [1.3, 1.27, 1.2], bronze: [0.62, 0.5, 0.34], wood: [0.7, 0.55, 0.42],
} satisfies Record<string, RGB>;

// ---------------------------------------------------------------- sign atlas

/** Rows of the 1024 × 1536 atlas (12 rows of 128 px); `cell` splits a row; rows 10 and 11 hold the period posters (`posterUV`). */
export const ROW = { kadewe: 0, ufa: 1, station: 2, cafe: 3, pair: 4, ubahn: 5, posters: 6, shops: 7, reliefs: 8, emblems: 9, bills: 10 } as const;
const ROWS = 12;
const CITYWEST_ART_URL = new URL('../../../assets/textures/charlottenburg/citywest.webp', import.meta.url).href;

function fit(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, font: string): void {
  let s = size;
  g.font = font.replace('%', String(s));
  while (g.measureText(text).width > maxW && s > 12) g.font = font.replace('%', String(--s));
  g.fillText(text, x, y);
}

const SERIF = 'bold %px Georgia, "Times New Roman", serif';
const SANS = 'bold %px "Arial Narrow", Arial, sans-serif';

/** `glow` paints the emissive version: lit letters and bulbs bright, stone and enamel black or faint. */
export function paintSigns(glow: boolean): Texture {
  // `br` only picks dead bulbs, so both maps get the same pattern (`rng` is only used for grime, colour map only).
  const S = 1024, H = 128, rng = new Rng(1920), br = new Rng(1925);
  const [c, g] = canvas(S, H * ROWS);
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, H * ROWS);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const band = (x: number, y: number, w: number, col: string, lit = '#000'): void => { g.fillStyle = glow ? lit : col; g.fillRect(x, y, w, H); };
  const text = (t: string, x: number, y: number, w: number, size: number, font: string, col: string, lit: string): void => {
    g.fillStyle = glow ? lit : col;
    fit(g, t, x + w / 2, y + H / 2 + 4, w - 40, size, font);
  };
  /** Bulb letters: the text sampled on a 7 px grid, a bulb per lit cell, about one in twelve dead. */
  const bulbs = (t: string, x: number, y: number, w: number, size: number, col: string): void => {
    const [, tg] = canvas(w, H);
    tg.fillStyle = '#fff';
    tg.textAlign = 'center';
    tg.textBaseline = 'middle';
    fit(tg, t, w / 2, H / 2 + 4, w - 40, size, SANS);
    const d = tg.getImageData(0, 0, w, H).data, step = 7;
    for (let yy = 4; yy < H; yy += step) for (let xx = 4; xx < w; xx += step) {
      if (d[(yy * w + xx) * 4 + 3]! < 128) continue;
      const dead = br.next() < 0.08;
      g.fillStyle = glow ? (dead ? '#000' : col) : dead ? '#3a3530' : '#f6ecd0';
      g.beginPath(); g.arc(x + xx, y + yy, 2.8, 0, Math.PI * 2); g.fill();
    }
  };
  const frame = (x: number, y: number, w: number, col: string): void => {
    if (glow) return;
    g.strokeStyle = col;
    g.lineWidth = 5;
    g.strokeRect(x + 6, y + 6, w - 12, H - 12);
  };
  const grime = (x: number, y: number, w: number, n: number): void => {
    if (glow) return;
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${rng.next() < 0.5 ? '40,34,28' : '90,80,64'},${rng.range(0.05, 0.18)})`;
      g.fillRect(x + rng.range(0, w), y + rng.range(0, H), rng.range(4, 26), rng.range(2, 10));
    }
  };
  // KaDeWe: gilded capitals on a dark bronze band (lit from behind at night).
  let y = ROW.kadewe * H;
  band(0, y, S, '#2b2620');
  frame(0, y, S, '#8a7a58');
  text('KAUFHAUS DES WESTENS', 0, y, S, 86, SERIF, '#e2cf98', '#d8c896');
  grime(0, y, S, 120);
  // Ufa-Palast: a bulb sign on a black band with a silver rim.
  y = ROW.ufa * H;
  band(0, y, S, '#15121a');
  frame(0, y, S, '#b8bcc4');
  bulbs('UFA-PALAST AM ZOO', 0, y, S, 104, '#fff2d0');
  // Station name board: white enamel, black letters, dark rim; faint at night.
  y = ROW.station * H;
  band(0, y, S, '#ebe6da', '#1e1d1a');
  frame(0, y, S, '#1c2230');
  text('ZOOLOGISCHER GARTEN', 0, y, S, 82, SANS, '#16181c', '#000');
  grime(0, y, S, 80);
  // Romanisches Café: pearl letters on violet (lit).
  y = ROW.cafe * H;
  band(0, y, S, '#2e1a36');
  frame(0, y, S, '#c9c2d6');
  text('ROMANISCHES CAFÉ', 0, y, S, 84, 'italic bold %px Georgia, serif', '#efe7da', '#e4d6ff');
  // Pair: Capitol bulbs | Aquarium carved in stone.
  y = ROW.pair * H;
  band(0, y, S / 2, '#141018');
  frame(0, y, S / 2, '#b8bcc4');
  bulbs('CAPITOL', 0, y, S / 2, 112, '#f4f6ff');
  band(S / 2, y, S / 2, '#c2b69c');
  text('AQUARIUM', S / 2, y, S / 2, 84, SERIF, '#3b3226', '#000');
  grime(S / 2, y, S / 2, 70);
  // U-Bahn: Untergrundbahn in bronze on stone | the Zoo's gate lettering, gilt on dark iron.
  y = ROW.ubahn * H;
  band(0, y, S / 2, '#cfc4aa');
  text('UNTERGRUNDBAHN', 0, y, S / 2, 70, SERIF, '#3a2e20', '#000');
  grime(0, y, S / 2, 60);
  band(S / 2, y, S / 2, '#1b1e1d', '#000');
  text('ZOOLOGISCHER GARTEN', S / 2, y, S / 2, 56, SERIF, '#d4be84', '#6a5c3c');
  // Four film billboards (landscape, as hung over cinema canopies): a figure and a title each.
  y = ROW.posters * H;
  const posters: Array<[string, string, string]> = [['PREMIERE', '#4a2a5e', '#e8d6ff'], ['DIE DIVA', '#1f4a4c', '#d8f4ee'], ['REVUE', '#6a1e34', '#ffe2ea'], ['HEUTE 8 UHR', '#2a2e3a', '#e6e8f0']];
  posters.forEach(([t, bg, fg], i) => {
    const x = i * 256;
    const grd = g.createLinearGradient(x, y, x + 256, y + H);
    grd.addColorStop(0, glow ? '#000' : bg);
    grd.addColorStop(1, glow ? '#111' : '#0c0a10');
    g.fillStyle = grd;
    g.fillRect(x, y, 256, H);
    g.globalAlpha = glow ? 0.55 : 1;
    // A dancer or a face in silhouette.
    g.fillStyle = fg;
    g.beginPath(); g.arc(x + 54, y + 38, 15, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(x + 30, y + 118); g.lineTo(x + 50, y + 54); g.lineTo(x + 60, y + 54); g.lineTo(x + 82, y + 118); g.fill();
    if (i % 2) { g.beginPath(); g.moveTo(x + 58, y + 62); g.lineTo(x + 100, y + 30); g.lineTo(x + 104, y + 36); g.lineTo(x + 62, y + 70); g.fill(); }
    g.textAlign = 'center';
    fit(g, t, x + 166, y + 64, 160, 40, SANS);
    g.fillRect(x + 100, y + 92, 132, 3);
    g.globalAlpha = 1;
    if (!glow) { g.strokeStyle = '#c8c8d0'; g.lineWidth = 3; g.strokeRect(x + 3, y + 3, 250, H - 6); }
    grime(x, y, 256, 18);
  });
  // Shop fascias: gilt letters on black glass.
  y = ROW.shops * H;
  /** Six cells: four shop fascias, the station entrance, the U-Bahn door panel. */
  const SH = S / 6;
  ['MODEN', 'HÜTE', 'TABAK', 'KONDITOREI', 'EINGANG', 'WITTENBERGPLATZ'].forEach((t, i) => {
    band(i * SH, y, SH, '#101214');
    frame(i * SH, y, SH, '#9a8a62');
    text(t, i * SH, y, SH, 56, SERIF, '#d9c48c', '#6e6040');
  });
  // Aquarium relief panels (terracotta, 1913): a saurian, fish, a crocodile, a turtle on a dark red ground.
  y = ROW.reliefs * H;
  for (let i = 0; i < 4; i++) {
    const x = i * 256;
    g.fillStyle = glow ? '#000' : '#8a3a2a';
    g.fillRect(x, y, 256, H);
    if (glow) continue;
    g.strokeStyle = '#c9a77a';
    g.lineWidth = 6;
    g.strokeRect(x + 5, y + 5, 246, H - 10);
    const lt = '#d98a5a', dk = '#5a2218';
    for (const [col, o] of [[dk, 3], [lt, 0]] as const) {
      g.fillStyle = col;
      if (i === 0) {
        // Iguanodon upright: tail, body, neck, head, legs.
        g.beginPath(); g.ellipse(x + 120 + o, y + 70 + o, 34, 24, -0.6, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(x + 96 + o, y + 84 + o); g.lineTo(x + 30 + o, y + 112 + o); g.lineTo(x + 100 + o, y + 96 + o); g.fill();
        g.beginPath(); g.ellipse(x + 156 + o, y + 32 + o, 16, 10, 0.3, 0, Math.PI * 2); g.fill();
        g.fillRect(x + 140 + o, y + 38 + o, 12, 26);
        g.fillRect(x + 112 + o, y + 88 + o, 12, 28); g.fillRect(x + 132 + o, y + 86 + o, 12, 30);
      } else if (i === 1) {
        for (const [fx, fy, r] of [[70, 50, 22], [150, 76, 26], [200, 40, 16], [110, 98, 14]] as const) {
          g.beginPath(); g.ellipse(x + fx + o, y + fy + o, r * 1.6, r * 0.7, 0, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.moveTo(x + fx - r * 1.4 + o, y + fy + o); g.lineTo(x + fx - r * 2.3 + o, y + fy - r * 0.7 + o); g.lineTo(x + fx - r * 2.3 + o, y + fy + r * 0.7 + o); g.fill();
        }
      } else if (i === 2) {
        g.beginPath(); g.ellipse(x + 128 + o, y + 70 + o, 70, 14, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(x + 60 + o, y + 66 + o); g.lineTo(x + 14 + o, y + 76 + o); g.lineTo(x + 60 + o, y + 78 + o); g.fill();
        g.beginPath(); g.moveTo(x + 196 + o, y + 64 + o); g.lineTo(x + 246 + o, y + 70 + o); g.lineTo(x + 196 + o, y + 78 + o); g.fill();
        for (const lx of [90, 110, 150, 170]) g.fillRect(x + lx + o, y + 78 + o, 8, 18);
      } else {
        g.beginPath(); g.ellipse(x + 128 + o, y + 66 + o, 54, 34, 0, Math.PI, Math.PI * 2); g.fill();
        g.fillRect(x + 74 + o, y + 64 + o, 108, 10);
        g.beginPath(); g.arc(x + 194 + o, y + 58 + o, 12, 0, Math.PI * 2); g.fill();
        for (const lx of [84, 160]) g.fillRect(x + lx + o, y + 72 + o, 14, 20);
      }
    }
    grime(x, y, 256, 30);
  }
  // Emblems: the Ufa rhombus (lit) | a round film portrait for the arch | the Zoo's gilt cartouche | spare.
  y = ROW.emblems * H;
  g.fillStyle = '#000';
  g.fillRect(0, y, 256, H);
  g.fillStyle = glow ? '#fff4d8' : '#f2ead8';
  g.beginPath(); g.moveTo(128, y + 6); g.lineTo(250, y + 64); g.lineTo(128, y + 122); g.lineTo(6, y + 64); g.closePath(); g.fill();
  g.fillStyle = glow ? '#000' : '#1a1820';
  g.beginPath(); g.moveTo(128, y + 18); g.lineTo(226, y + 64); g.lineTo(128, y + 110); g.lineTo(30, y + 64); g.closePath(); g.fill();
  g.fillStyle = glow ? '#fff4d8' : '#f2ead8';
  fit(g, 'ufa', 128, y + 68, 150, 64, 'italic bold %px Georgia, serif');
  // The portrait: two faces in a round frame, silver on violet, as the premiere hoardings of the twenties.
  {
    const x = 256, cx = x + 128, cyy = y + 64;
    const grd = g.createRadialGradient(cx, cyy, 10, cx, cyy, 64);
    grd.addColorStop(0, glow ? '#3a3448' : '#9a8cb8');
    grd.addColorStop(1, glow ? '#0a0810' : '#2a1e3a');
    g.fillStyle = grd;
    g.fillRect(x, y, 256, H);
    g.globalAlpha = glow ? 0.6 : 1;
    for (const [fx, tone] of [[-28, '#e8e0d8'], [30, '#d4c8c0']] as const) {
      g.fillStyle = tone;
      g.beginPath(); g.ellipse(cx + fx, cyy - 8, 22, 28, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1c1620';
      g.beginPath(); g.ellipse(cx + fx, cyy - 30, 24, 12, 0, Math.PI, Math.PI * 2); g.fill();
      g.fillStyle = tone;
      g.fillRect(cx + fx - 30, cyy + 22, 60, 40);
    }
    g.globalAlpha = 1;
  }
  paintPosters(g, 0, ROW.bills * H, glow);
  const tex = toTexture(c, true, 4);
  // T9g: the painted poster pictures replace the code ones once loaded (one re-upload).
  if (!glow) onPosterArt((art) => { paintPosters(g, 0, ROW.bills * H, false, art); tex.needsUpdate = true; });
  // T9f: the text-free regions painted locally (FLUX.2 klein from the code ones) at the same coordinates in
  // `citywest.webp`: the four Aquarium terracotta reliefs and the premiere portrait. The glow map takes the painted
  // region darkened to the code glow's share (measured: reliefs unlit, the portrait 0.51).
  const art = new Image();
  art.onload = () => {
    for (const [x, y, w, h, share] of [[0, ROW.reliefs * H, S, H, 0], [256, ROW.emblems * H, 256, H, 0.51]] as const) {
      g.drawImage(art, x, y, w, h, x, y, w, h);
      if (glow) { g.fillStyle = `rgba(0,0,0,${1 - share})`; g.fillRect(x, y, w, h); }
    }
    tex.needsUpdate = true;
  };
  art.src = CITYWEST_ART_URL;
  return tex;
}

const signMats = new WeakMap<MapMats, LitMaterial>();
/** The sign atlas material, made once per map materials (the factory's `surface` settings, lettering glows). */
export function signMat(M: MapMats): LitMaterial {
  let m = signMats.get(M);
  if (!m) {
    m = new MeshStandardMaterial({ map: paintSigns(false), emissiveMap: paintSigns(true), emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.6, vertexColors: true });
    signMats.set(M, m);
  }
  return m;
}

/**
 * UV rect of period poster `p` (`POSTERS`), or of a torn scrap of it: `part` [x0, y0, x1, y1] in 0 … 1 of the
 * poster (y down from its top).
 */
export function posterUV(p: (typeof POSTERS)[number], part: readonly [number, number, number, number] = [0, 0, 1, 1]): [number, number, number, number] {
  const i = POSTERS.indexOf(p), top = 1 - ROW.bills / ROWS, span = 2 / ROWS;
  return [(i + part[0]) / 8 + 0.001, top - span * part[3] + 0.002, (i + part[2]) / 8 - 0.001, top - span * part[1] - 0.002];
}

/** UV rect of cell `i` of `n` in atlas row `r`. */
export function cell(r: number, i = 0, n = 1): [number, number, number, number] {
  return [i / n + 0.002, 1 - (r + 1) / ROWS + 0.003, (i + 1) / n - 0.002, 1 - r / ROWS - 0.003];
}
