// Painted prop surfaces: metal, wood, cloth, metal atlas, hero cloth grain, awnings.

import { Rng } from '../../sim/math';
import { canvas, flatten, mottle, type PaintOptions, shade, strokes, type Surface, toTexture, wrapped } from './base';

// ---------------------------------------------------------------- props

/** Chipped enamel over rust. `paint` is the enamel color. */
export function paintMetal(paint: string, o: PaintOptions, seed = 31, chips = 1): Surface {
  const S = 512;
  const rng = new Rng(seed);
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, S, S);
  mottle(ctx, rng, S, S, 20, [shade(paint, 0.25), shade(paint, -0.3)], [50, 160], 0.35);
  strokes(ctx, rng, S, S, { count: 700, colors: [shade(paint, 0.2), shade(paint, -0.2), shade(paint, -0.35)], len: [20, 80], width: [4, 12], alpha: [0.08, 0.25], angle: 0, spread: 0.3 });
  // Rust blooms with a dark core, and streaks running down from them.
  for (let i = 0; i < 46 * chips; i++) {
    const x = rng.range(0, S);
    const y = rng.range(0, S);
    const r = rng.range(5, 34);
    wrapped(S, S, x, y, r * 4, (px, py) => {
      ctx.fillStyle = 'rgba(96,48,26,0.5)';
      ctx.fillRect(px - r * 0.3, py, r * 0.6, r * rng.range(2, 4));
      ctx.fillStyle = '#7b4326';
      ctx.beginPath();
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        const rr = r * rng.range(0.6, 1.1);
        if (k) ctx.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.8);
        else ctx.moveTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(30,16,10,0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#4a2415';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  strokes(ctx, rng, S, S, { count: 300, colors: ['#2a1a12', '#c98a4a'], len: [3, 14], width: [1, 3], alpha: [0.15, 0.45] });
  flatten(ctx, S, S, o.flatten);
  return { map: toTexture(c, true, o.anisotropy) };
}

export function paintWood(o: PaintOptions, base = '#6b4a30', seed = 44): Surface {
  const S = 512;
  const rng = new Rng(seed);
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  // Planks, 8 across.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = shade(base, rng.range(-0.3, 0.2));
    ctx.fillRect(i * 64, 0, 62, S);
  }
  strokes(ctx, rng, S, S, { count: 1400, colors: [shade(base, 0.3), shade(base, -0.4), '#3a2a1c', '#8d6a44'], len: [40, 160], width: [1.5, 5], alpha: [0.1, 0.35], angle: Math.PI / 2, spread: 0.06 });
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = 'rgba(15,10,8,0.8)';
    ctx.fillRect(i * 64 + 61, 0, 3, S);
  }
  mottle(ctx, rng, S, S, 10, ['#1c1612', '#4d5326'], [40, 120], 0.3);
  flatten(ctx, S, S, o.flatten);
  return { map: toTexture(c, true, o.anisotropy) };
}

/** Burlap for sandbags, also used for the awning underside. */
export function paintCloth(base: string, o: PaintOptions, seed = 52): Surface {
  const S = 256;
  const rng = new Rng(seed);
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  strokes(ctx, rng, S, S, { count: 900, colors: [shade(base, 0.25), shade(base, -0.3)], len: [6, 22], width: [1, 3], alpha: [0.15, 0.4], angle: 0, spread: 0.08 });
  strokes(ctx, rng, S, S, { count: 900, colors: [shade(base, 0.2), shade(base, -0.35)], len: [6, 22], width: [1, 3], alpha: [0.15, 0.4], angle: Math.PI / 2, spread: 0.08 });
  mottle(ctx, rng, S, S, 8, ['#2a2018'], [30, 80], 0.35);
  flatten(ctx, S, S, o.flatten);
  return { map: toTexture(c, true, o.anisotropy) };
}

/**
 * Grey metal atlas for vertex-coloured weapon metal (WP4 look 2): left half `paintMetal` (chipped, rust
 * blooms), right half clean brushed steel of the same mean tone, for blades that must read silvery.
 */
export function paintMetalAtlas(o: PaintOptions, tone = '#a0a0a0', seed = 73): Surface {
  const S = 512;
  const rng = new Rng(seed + 1);
  const [c, ctx] = canvas(S * 2, S);
  ctx.drawImage(paintMetal(tone, o, seed, 1).map.image as HTMLCanvasElement, 0, 0);
  ctx.save();
  ctx.translate(S, 0);
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, S, S);
  strokes(ctx, rng, S, S, { count: 900, colors: [shade(tone, 0.3), shade(tone, -0.2)], len: [60, 220], width: [1, 3], alpha: [0.08, 0.22], angle: Math.PI / 2, spread: 0.03 });
  mottle(ctx, rng, S, S, 6, [shade(tone, 0.15), shade(tone, -0.12)], [60, 160], 0.2);
  ctx.restore();
  flatten(ctx, S * 2, S, o.flatten);
  return { map: toTexture(c, false, o.anisotropy) };
}

/** Mean sRGB tone of each `paintGrain` cell; weapon vertex colours are divided by it (WP4 D1). Cells 4 to 6 are measured from `grain-cloth.webp`. */
export const GRAIN_TONE = [0xb4, 0xc4, 0xcc, 0xb8, 0xba, 0xb7, 0xb4] as const;

/** T9 (local FLUX.2 klein): tweed, knit and straw, 256 px each side by side, neutral grey. */
const GRAIN_CLOTH = new URL('../../../assets/textures/hero/grain-cloth.webp', import.meta.url).href;
const grainLoads: Promise<void>[] = [];
/** Resolves once every grain atlas made so far has its painted cells (or failed to load them): render tools wait for it. */
export const grainReady = (): Promise<void> => Promise.all(grainLoads).then(() => undefined);

/**
 * Neutral grey grain atlas for vertex-coloured matte parts (WP4 D1), 4 × 2 cells of 256 px:
 * row 0: 0 wood (grain along v, 8 planks across u), 1 cloth weave, 2 plain (faint mottle), 3 concrete;
 * row 1: 4 tweed, 5 knit, 6 straw (T9 painted cells, the weave until the image is in), 7 spare.
 * Row 0 sits at the top of the canvas, i.e. at v 0.5..1 once flipped.
 */
export function paintGrain(o: PaintOptions, seed = 57): Surface {
  const S = 256;
  const rng = new Rng(seed);
  const [c, ctx] = canvas(S * 4, S * 2);
  const hex = (t: number): string => `#${t.toString(16).repeat(3)}`;
  const cell = (i: number, draw: () => void): void => {
    ctx.save();
    ctx.translate((i % 4) * S, (i >> 2) * S);
    ctx.beginPath();
    ctx.rect(0, 0, S, S);
    ctx.clip();
    ctx.fillStyle = hex(GRAIN_TONE[Math.min(i, GRAIN_TONE.length - 1)]!);
    ctx.fillRect(0, 0, S, S);
    draw();
    ctx.restore();
  };
  cell(0, () => {
    const t = hex(GRAIN_TONE[0]);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = shade(t, rng.range(-0.18, 0.12));
      ctx.fillRect(i * 32, 0, 31, S);
    }
    strokes(ctx, rng, S, S, { count: 700, colors: [shade(t, 0.3), shade(t, -0.35), '#5a5a5a'], len: [20, 90], width: [1, 3], alpha: [0.1, 0.35], angle: Math.PI / 2, spread: 0.06 });
    ctx.fillStyle = 'rgba(20,20,20,0.6)';
    for (let i = 0; i < 8; i++) ctx.fillRect(i * 32 + 30, 0, 2, S);
  });
  const weave = (t: string): void => {
    strokes(ctx, rng, S, S, { count: 500, colors: [shade(t, 0.25), shade(t, -0.3)], len: [6, 20], width: [1, 3], alpha: [0.15, 0.4], angle: 0, spread: 0.08 });
    strokes(ctx, rng, S, S, { count: 500, colors: [shade(t, 0.2), shade(t, -0.3)], len: [6, 20], width: [1, 3], alpha: [0.15, 0.4], angle: Math.PI / 2, spread: 0.08 });
  };
  cell(1, () => weave(hex(GRAIN_TONE[1])));
  cell(2, () => mottle(ctx, rng, S, S, 6, [shade(hex(GRAIN_TONE[2]), -0.15), shade(hex(GRAIN_TONE[2]), 0.1)], [30, 80], 0.25));
  cell(3, () => {
    const t = hex(GRAIN_TONE[3]);
    mottle(ctx, rng, S, S, 14, [shade(t, -0.25), shade(t, 0.15)], [20, 70], 0.35);
    strokes(ctx, rng, S, S, { count: 900, colors: ['#404040', '#e0e0e0'], len: [1, 4], width: [1, 3], alpha: [0.2, 0.5] });
  });
  for (const i of [4, 5, 6]) cell(i, () => weave(hex(GRAIN_TONE[i]!)));
  cell(7, () => {});
  flatten(ctx, S * 4, S, o.flatten);
  const map = toTexture(c, false, o.anisotropy);
  // The painted cells replace the weave once loaded (not flattened: they are calm already).
  const img = new Image();
  grainLoads.push(new Promise((done) => {
    img.onload = (): void => { ctx.drawImage(img, 0, S, S * 3, S); map.needsUpdate = true; done(); };
    img.onerror = (): void => done();
  }));
  img.src = GRAIN_CLOTH;
  return { map };
}

/** Awning stripes, red and cream, sun-bleached and dirty. */
export function paintAwning(o: PaintOptions): Surface {
  const W = 512;
  const H = 256;
  const rng = new Rng(61);
  const [c, ctx] = canvas(W, H);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#e3cba0' : '#9e3226';
    ctx.fillRect(i * 64, 0, 64, H);
  }
  strokes(ctx, rng, W, H, { count: 700, colors: ['#f2dfb8', '#6e2019', '#3a2a22'], len: [20, 90], width: [2, 8], alpha: [0.06, 0.22], angle: Math.PI / 2, spread: 0.15 });
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(30,22,18,0.1)');
  g.addColorStop(1, 'rgba(30,22,18,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  mottle(ctx, rng, W, H, 10, ['#2a2018', '#4d5326'], [20, 70], 0.4);
  flatten(ctx, W, H, o.flatten);
  return { map: toTexture(c, true, o.anisotropy) };
}
