// M20 camp stations: chain-link mesh and the camp station atlas.

import type { Texture } from 'three';
import { Rng } from '../../sim/math';
import { canvas, type Ctx, mottle, strokes, toTexture } from './base';
import type { EmissiveSurface } from './windows';
import { registerBoards, registerScreens, registerSigns, registerStores } from './camp-cells';

// ---------------------------------------------------------------- M20 camp stations

/** Chain-link mesh on a transparent sheet: one diamond per tile, tiles seamlessly (alpha-tested). */
export function paintChainLink(): Texture {
  const S = 64;
  const [c, ctx] = canvas(S, S);
  ctx.lineCap = 'round';
  for (const [col, w] of [['rgba(30,26,22,0.9)', 5], ['#a8aaa4', 2.5]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    for (const o of [-S, 0, S]) {
      ctx.beginPath(); ctx.moveTo(o, 0); ctx.lineTo(o + S, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(o + S, 0); ctx.lineTo(o, S); ctx.stroke();
    }
  }
  return toTexture(c, true);
}

/** A cell of an atlas in UV space: [u0, v0, u1, v1] (v up, the canvas is flipped on upload). */
export type AtlasCell = readonly [number, number, number, number];

/** One painted atlas cell at (x, y), size w x h in canvas pixels. */
export type Painter = (x: number, y: number, w: number, h: number) => void;

/** What the camp atlas cell painters share: both canvases, the seeded rng, `add` and the drawing helpers. */
export interface CampKit {
  ctx: Ctx;
  ectx: Ctx;
  rng: Rng;
  add: (name: string, w: number, h: number, p: Painter) => void;
  text: (k: Ctx, s: string, x: number, y: number, maxW: number, size: number, color: string, font?: string, weight?: string) => void;
  grime: (x: number, y: number, w: number, h: number, amount?: number) => void;
  screws: (x: number, y: number, w: number, h: number) => void;
  both: (draw: (k: Ctx, emissive: boolean) => void) => void;
}

/**
 * Camp station atlas (`camp-stations.ts`): name boards, the build site sign, neon letters, the bear
 * banner, screens, the map table, notes, the tool wall, cabinets, lockers and shelf goods. One lit
 * material with an emissive map, so all decals of a station are one draw call.
 * `names`: station id → German name for the boards.
 */
export function paintCampAtlas(names: Readonly<Record<string, string>>): EmissiveSurface & { cells: Record<string, AtlasCell> } {
  const W = 2048, H = 1024;
  const [c, ctx] = canvas(W, H);
  const [e, ectx] = canvas(W, H);
  ctx.fillStyle = '#2a2420';
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000';
  ectx.fillRect(0, 0, W, H);
  const rng = new Rng(2020);
  const cells: Record<string, AtlasCell> = {};
  const list: Array<[string, number, number, Painter]> = [];
  const add = (name: string, w: number, h: number, p: Painter): void => { list.push([name, w, h, p]); };

  /** Text squeezed to fit a width. */
  const text = (k: Ctx, s: string, x: number, y: number, maxW: number, size: number, color: string, font = 'Arial', weight = 'bold'): void => {
    k.font = `${weight} ${size}px ${font}, sans-serif`;
    const f = Math.min(1, maxW / k.measureText(s).width);
    k.save();
    k.translate(x, y);
    k.scale(f, 1);
    k.fillStyle = color;
    k.textAlign = 'center';
    k.textBaseline = 'middle';
    k.fillText(s, 0, 0);
    k.restore();
  };
  const grime = (x: number, y: number, w: number, h: number, amount = 1): void => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x, y);
    mottle(ctx, rng, w, h, Math.round(6 + (w * h) / 6000), ['#2a2018', '#4a3a28', '#6a4a30'], [8, 40], 0.18 * amount);
    strokes(ctx, rng, w, h, { count: Math.round((w * h) / 300), colors: ['#1a1410', '#e8dcc0'], len: [3, 16], width: [1, 2], alpha: [0.04, 0.14 * amount] });
    ctx.restore();
  };
  const screws = (x: number, y: number, w: number, h: number): void => {
    ctx.fillStyle = '#8a8478';
    for (const [sx, sy] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]] as const) { ctx.beginPath(); ctx.arc(sx, sy, 3.5, 0, Math.PI * 2); ctx.fill(); }
  };
  const both = (draw: (k: Ctx, emissive: boolean) => void): void => { draw(ctx, false); draw(ectx, true); };

  // Cells register in this order (it sets their place in the atlas and the order of rng calls).
  const kit: CampKit = { ctx, ectx, rng, add, text, grime, screws, both };
  registerSigns(kit, names);
  registerBoards(kit);
  registerScreens(kit);
  registerStores(kit);

  // Shelf packing, left to right, a new row when full; cells keep 2 px off their painted edge.
  let px = 0, py = 0, row = 0;
  for (const [name, w, h, paint] of list) {
    if (px + w > W) { px = 0; py += row; row = 0; }
    paint(px + 4, py + 4, w - 8, h - 8);
    cells[name] = [(px + 6) / W, 1 - (py + h - 6) / H, (px + w - 6) / W, 1 - (py + 6) / H];
    px += w;
    row = Math.max(row, h);
  }
  if (py + row > H) throw new Error('camp atlas overflow');
  return { map: toTexture(c, false), emissiveMap: toTexture(e, false), cells };
}