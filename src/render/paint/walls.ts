// Painted walls (brick, plaster, stucco) and cobbles.

import { Rng } from '../../sim/math';
import { canvas, crack, type Ctx, flatten, mottle, normalFromHeight, type PaintOptions, shade, strokes, type Surface, toTexture, wrapped } from './base';

// ---------------------------------------------------------------- walls

function drawBricks(ctx: Ctx, rng: Rng, w: number, h: number, bw: number, bh: number, height?: Ctx): void {
  const tones = ['#8b4a35', '#7a3d2c', '#9a5a3c', '#6d3327', '#a0663f', '#5f2c24', '#8a5a48'];
  ctx.fillStyle = '#3d332c';
  ctx.fillRect(0, 0, w, h);
  if (height) {
    height.fillStyle = '#404040';
    height.fillRect(0, 0, w, h);
  }
  const rows = Math.round(h / bh);
  const cols = Math.round(w / bw);
  for (let r = 0; r < rows; r++) {
    for (let c = -1; c < cols; c++) {
      const x = (c + (r % 2 ? 0.5 : 0)) * bw + 1.5;
      const y = r * bh + 1.5;
      const missing = rng.next() < 0.03;
      ctx.fillStyle = missing ? '#221a17' : shade(rng.pick(tones), rng.range(-0.22, 0.12));
      for (const ox of x + bw > w ? [0, -w] : [0]) {
        ctx.fillRect(x + ox, y, bw - 3, bh - 3);
        if (!missing) {
          // Light top edge, dark bottom edge: painted relief.
          ctx.fillStyle = 'rgba(255,220,180,0.13)';
          ctx.fillRect(x + ox, y, bw - 3, 2);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(x + ox, y + bh - 5, bw - 3, 2);
          ctx.fillStyle = shade(rng.pick(tones), rng.range(-0.22, 0.12));
        }
        if (height) {
          height.fillStyle = missing ? '#202020' : '#c0c0c0';
          height.fillRect(x + ox, y, bw - 3, bh - 3);
        }
      }
    }
  }
}

export function paintBrick(o: PaintOptions, seed = 5): Surface {
  const S = 512;
  const rng = new Rng(seed);
  const [c, ctx] = canvas(S, S);
  const [, hctx] = canvas(S, S);
  drawBricks(ctx, rng, S, S, 64, 21.33, hctx);
  strokes(ctx, rng, S, S, { count: 900, colors: ['#2a1c18', '#b06a45', '#51403a', '#70503a'], len: [8, 30], width: [2, 6], alpha: [0.05, 0.2], spread: 0.5 });
  mottle(ctx, rng, S, S, 14, ['#1a1513', '#33403a'], [40, 120], 0.35);
  flatten(ctx, S, S, o.flatten);
  return { map: toTexture(c, true, o.anisotropy), normalMap: o.normalMaps ? normalFromHeight(hctx, S, S, 2.2) : undefined };
}

const PLASTER: Record<string, { base: string; light: string; dark: string }> = {
  cream: { base: '#cfa77c', light: '#f0c898', dark: '#9c7a58' },
  ochre: { base: '#c58a3c', light: '#e2aa55', dark: '#8f5f2a' },
  oxblood: { base: '#8a4336', light: '#a85a48', dark: '#5c2a24' },
};

/** Altbau plaster: mottled paint, water stains, cracks and patches where the brick shows. */
export function paintPlaster(tone: string, o: PaintOptions, seed = 9): Surface {
  const S = 1024;
  const rng = new Rng(seed);
  const p = PLASTER[tone] ?? (PLASTER.cream as { base: string; light: string; dark: string });
  const [c, ctx] = canvas(S, S);
  const [, hctx] = canvas(S, S);
  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#b0b0b0';
  hctx.fillRect(0, 0, S, S);
  mottle(ctx, rng, S, S, 40, [p.light, p.dark, p.dark, '#5f6a5a'], [60, 220], 0.3);
  strokes(ctx, rng, S, S, { count: 2600, colors: [p.light, p.base, p.dark, shade(p.base, -0.3)], len: [18, 70], width: [5, 16], alpha: [0.08, 0.3], angle: Math.PI / 2, spread: 0.9 });
  // Water stains run down.
  for (let i = 0; i < 26; i++) {
    const x = rng.range(0, S);
    const y = rng.range(0, S);
    const len = rng.range(80, 320);
    const wd = rng.range(8, 34);
    wrapped(S, S, x, y + len / 2, len, (px, py) => {
      const g = ctx.createLinearGradient(0, py - len / 2, 0, py + len / 2);
      g.addColorStop(0, 'rgba(40,52,44,0.42)');
      g.addColorStop(1, 'rgba(40,52,44,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - wd / 2, py - len / 2, wd, len);
    });
  }
  // Fallen plaster: brick shows through an irregular hole.
  const [bc, bctx] = canvas(S, S);
  drawBricks(bctx, rng, S, S, 46, 15);
  const brick = ctx.createPattern(bc, 'repeat');
  for (let i = 0; i < 9; i++) {
    const x = rng.range(0, S);
    const y = rng.range(0, S);
    const r = rng.range(28, 95);
    const pts: Array<[number, number]> = [];
    const n = 14;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = r * rng.range(0.55, 1.15);
      pts.push([Math.cos(a) * rr * 1.3, Math.sin(a) * rr]);
    }
    wrapped(S, S, x, y, r * 1.6, (px, py) => {
      const path = (target: Ctx, ox: number, oy: number): void => {
        target.beginPath();
        pts.forEach(([qx, qy], k) => (k ? target.lineTo(px + qx + ox, py + qy + oy) : target.moveTo(px + qx + ox, py + qy + oy)));
        target.closePath();
      };
      // Shadow under the upper plaster edge, then the brick, then an ink rim.
      path(ctx, 0, 0);
      ctx.fillStyle = brick ?? '#7a3d2c';
      ctx.fill();
      ctx.save();
      path(ctx, 0, 0);
      ctx.clip();
      path(ctx, 0, 7);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.restore();
      path(ctx, 0, 0);
      ctx.strokeStyle = shade(p.dark, -0.55, 0.9);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      path(hctx, 0, 0);
      hctx.fillStyle = '#606060';
      hctx.fill();
    });
  }
  for (let i = 0; i < 16; i++) crack(ctx, rng, rng.range(0, S), rng.range(0, S), rng.int(9) + 5, 26, rng.range(0, Math.PI * 2));
  strokes(ctx, rng, S, S, { count: 500, colors: ['#1c1a16', '#f5e2c0'], len: [2, 6], width: [1, 3], alpha: [0.1, 0.3] });
  flatten(ctx, S, S, o.flatten);
  return { map: toTexture(c, true, o.anisotropy), normalMap: o.normalMaps ? normalFromHeight(hctx, S, S, 1.4) : undefined };
}

/** Light sandstone/stucco for frames, sills and cornices. */
export function paintStucco(o: PaintOptions): Surface {
  const S = 256;
  const rng = new Rng(21);
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#b9a88c';
  ctx.fillRect(0, 0, S, S);
  mottle(ctx, rng, S, S, 12, ['#d8c8a8', '#8a7c66', '#5f6a5a'], [30, 90], 0.35);
  strokes(ctx, rng, S, S, { count: 500, colors: ['#d9caa9', '#8d7d64', '#6f6552'], len: [10, 40], width: [3, 9], alpha: [0.1, 0.3], angle: 0, spread: 0.6 });
  for (let i = 0; i < 4; i++) crack(ctx, rng, rng.range(0, S), rng.range(0, S), 5, 18, rng.range(0, 6), 1.2);
  flatten(ctx, S, S, o.flatten);
  return { map: toTexture(c, true, o.anisotropy) };
}

// ---------------------------------------------------------------- ground

/** Cracked cobblestones with moss in the joints. One tile covers 5 m. */
export function paintCobbles(o: PaintOptions): Surface {
  const S = 1024;
  const rng = new Rng(3);
  const [c, ctx] = canvas(S, S);
  const [, hctx] = canvas(S, S);
  ctx.fillStyle = '#27221f';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#181818';
  hctx.fillRect(0, 0, S, S);
  // Moss and dirt in the joints.
  mottle(ctx, rng, S, S, 60, ['#4d5326', '#5d5a2a', '#3a3320', '#2f3a2c'], [30, 110], 0.75);
  const tones = ['#6f646c', '#7b6c64', '#5f6a68', '#84766a', '#665a62', '#75675a', '#8a7a70', '#59545c'];
  const rows = 44;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rng.range(0, 20);
    const y = r * rh;
    while (x < S) {
      const sw = rng.range(17, 30);
      const gap = rng.range(2.5, 4.5);
      const missing = rng.next() < 0.018;
      if (!missing) {
        const col = shade(rng.pick(tones), rng.range(-0.25, 0.15));
        const jx = rng.range(-0.8, 0.8);
        const jy = rng.range(-0.8, 0.8);
        for (const ox of x + sw > S ? [0, -S] : x < 0 ? [0, S] : [0]) {
          const px = x + ox + jx;
          const py = y + jy + gap / 2;
          const ph = rh - gap;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(px, py, sw, ph, 4.5);
          ctx.fill();
          // Painted relief: warm top-left light, dark bottom-right.
          ctx.fillStyle = 'rgba(255,225,190,0.16)';
          ctx.beginPath();
          ctx.roundRect(px + 1, py + 1, sw - 5, ph * 0.38, 3);
          ctx.fill();
          ctx.fillStyle = 'rgba(10,8,12,0.28)';
          ctx.beginPath();
          ctx.roundRect(px + 3, py + ph * 0.68, sw - 3, ph * 0.32, 3);
          ctx.fill();
          const g = hctx.createRadialGradient(px + sw / 2, py + ph / 2, 1, px + sw / 2, py + ph / 2, Math.max(sw, ph) * 0.62);
          g.addColorStop(0, '#f0f0f0');
          g.addColorStop(1, '#808080');
          hctx.fillStyle = g;
          hctx.beginPath();
          hctx.roundRect(px, py, sw, ph, 4.5);
          hctx.fill();
        }
      }
      x += sw + gap;
    }
  }
  strokes(ctx, rng, S, S, { count: 2200, colors: ['#9a8a7c', '#3a3336', '#6a5a4c', '#4a5650'], len: [6, 22], width: [2, 6], alpha: [0.06, 0.2] });
  // Dirt, soot and moss creeping over stones.
  mottle(ctx, rng, S, S, 26, ['#1c1814', '#4d5326', '#3d3020'], [40, 150], 0.4);
  for (let i = 0; i < 12; i++) crack(ctx, rng, rng.range(0, S), rng.range(0, S), rng.int(10) + 6, 30, rng.range(0, Math.PI * 2), 2.2);
  for (let i = 0; i < 12; i++) crack(hctx, rng, rng.range(0, S), rng.range(0, S), 8, 30, rng.range(0, 6), 3);
  flatten(ctx, S, S, o.flatten * 0.7);
  return { map: toTexture(c, true, o.anisotropy), normalMap: o.normalMaps ? normalFromHeight(hctx, S, S, 3.2) : undefined };
}
