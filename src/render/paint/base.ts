// Shared canvas helpers for painted textures: palette, canvas, strokes, mottle, cracks, flattening, normal maps.

import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { Rng } from '../../sim/math';

export type Ctx = CanvasRenderingContext2D;

export const PALETTE = {
  cream: '#f0b27a',
  ochre: '#db8c2b',
  olive: '#7b6a32',
  teal: '#516a62',
  rust: '#8b4a35',
  oxblood: '#591e1e',
  bvg: '#e89a1a',
  ink: '#16110f',
  scarf: '#b8261c',
} as const;

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas not available');
  return [c, ctx];
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Shifts a hex color in brightness (-1..1) and returns a CSS color. */
export function shade(hex: string, amount: number, alpha = 1): string {
  const [r, g, b] = rgb(hex);
  const f = (v: number): number => Math.round(Math.max(0, Math.min(255, amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
  return `rgba(${f(r)},${f(g)},${f(b)},${alpha})`;
}

/** Runs `draw` at (x, y) and at the wrapped positions so the texture tiles. */
export function wrapped(w: number, h: number, x: number, y: number, r: number, draw: (x: number, y: number) => void): void {
  for (const ox of x < r ? [0, w] : x > w - r ? [0, -w] : [0]) {
    for (const oy of y < r ? [0, h] : y > h - r ? [0, -h] : [0]) draw(x + ox, y + oy);
  }
}

interface StrokeOpts {
  count: number;
  colors: string[];
  len: [number, number];
  width: [number, number];
  alpha: [number, number];
  angle?: number;
  spread?: number;
}

/** Visible brush strokes: the main painterly ingredient. */
export function strokes(ctx: Ctx, rng: Rng, w: number, h: number, o: StrokeOpts): void {
  ctx.lineCap = 'round';
  for (let i = 0; i < o.count; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const len = rng.range(o.len[0], o.len[1]);
    const a = (o.angle ?? 0) + rng.range(-1, 1) * (o.spread ?? Math.PI);
    const dx = (Math.cos(a) * len) / 2;
    const dy = (Math.sin(a) * len) / 2;
    ctx.strokeStyle = rng.pick(o.colors);
    ctx.globalAlpha = rng.range(o.alpha[0], o.alpha[1]);
    ctx.lineWidth = rng.range(o.width[0], o.width[1]);
    wrapped(w, h, x, y, len, (px, py) => {
      ctx.beginPath();
      ctx.moveTo(px - dx, py - dy);
      ctx.lineTo(px + dx, py + dy);
      ctx.stroke();
    });
  }
  ctx.globalAlpha = 1;
}

/** Soft blotches for large-scale tone variation. */
export function mottle(ctx: Ctx, rng: Rng, w: number, h: number, count: number, colors: string[], radius: [number, number], alpha: number): void {
  for (let i = 0; i < count; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const r = rng.range(radius[0], radius[1]);
    const col = rng.pick(colors);
    wrapped(w, h, x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, shade(col, 0, alpha));
      g.addColorStop(1, shade(col, 0, 0));
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
}

/** Random-walk crack with a light edge, as ink line. */
export function crack(ctx: Ctx, rng: Rng, x: number, y: number, steps: number, step: number, dir: number, width = 1.6): void {
  const pts: Array<[number, number]> = [[x, y]];
  for (let i = 0; i < steps; i++) {
    dir += rng.range(-0.7, 0.7);
    x += Math.cos(dir) * step * rng.range(0.5, 1.4);
    y += Math.sin(dir) * step * rng.range(0.5, 1.4);
    pts.push([x, y]);
  }
  const path = (ox: number, oy: number): void => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px + ox, py + oy) : ctx.moveTo(px + ox, py + oy)));
    ctx.stroke();
  };
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,240,210,0.18)';
  ctx.lineWidth = width;
  path(1.2, 1.2);
  ctx.strokeStyle = 'rgba(18,12,10,0.8)';
  ctx.lineWidth = width;
  path(0, 0);
}

export function toTexture(c: HTMLCanvasElement, repeat = true, anisotropy = 4): CanvasTexture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = anisotropy;
  return t;
}

/** Pulls every pixel toward the mean color (calmer surfaces). */
export function flatten(ctx: Ctx, w: number, h: number, amount: number): void {
  if (amount <= 0) return;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < d.length; i += 4) {
    r += d[i] as number;
    g += d[i + 1] as number;
    b += d[i + 2] as number;
  }
  const n = d.length / 4;
  r /= n;
  g /= n;
  b /= n;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = (d[i] as number) + (r - (d[i] as number)) * amount;
    d[i + 1] = (d[i + 1] as number) + (g - (d[i + 1] as number)) * amount;
    d[i + 2] = (d[i + 2] as number) + (b - (d[i + 2] as number)) * amount;
  }
  ctx.putImageData(img, 0, 0);
}

/** Tangent-space normal map from a grayscale height canvas (tiles). */
export function normalFromHeight(height: Ctx, w: number, h: number, strength: number): CanvasTexture {
  const src = height.getImageData(0, 0, w, h).data;
  const [c, ctx] = canvas(w, h);
  const out = ctx.createImageData(w, h);
  const at = (x: number, y: number): number => src[(((y + h) % h) * w + ((x + w) % w)) * 4] as number;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = ((at(x + 1, y) - at(x - 1, y)) / 255) * strength;
      const dy = ((at(x, y + 1) - at(x, y - 1)) / 255) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = (-dx / len) * 127 + 128;
      out.data[i + 1] = (dy / len) * 127 + 128;
      out.data[i + 2] = (1 / len) * 127 + 128;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

export interface Surface {
  map: Texture;
  normalMap?: Texture;
}

export interface PaintOptions {
  /** 0..1 blend toward flat color (look dependent). */
  flatten: number;
  normalMaps: boolean;
  anisotropy: number;
}
