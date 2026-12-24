// What a cut-off building shows (V1 B cutaway): the broken top of its outer walls and, one metre deep, the rooms
// behind them with floors, old wallpaper, partition walls and a few pieces of furniture. Real depth instead of a dark
// lid, so the cut reads as a house without its upper floors. Drawn only while the building is cut (`BatchSet.cut`).
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry } from 'three';
import type { Pt } from '../data/map';
import { Rng } from '../sim/math';
import type { RGB } from './batch';
import { rubbleHeap } from './rubble';

/** Look test `?lid=`: `rooms` (built), `flat` (wall section round a dark floor), `black` (the lid of before). */
export type LidStyle = 'rooms' | 'flat' | 'black';
export type LidMat = 'brick' | 'stucco' | 'wood' | 'tar' | 'lampGlass';
/** Outer wall, partition wall and room depth (below the cut) in metres. */
export const ROOM = { wall: 0.42, inner: 0.16, deep: 1.05, size: 4.4, hall: 9 } as const;

type V3 = readonly [number, number, number];
const WALLPAPER: readonly RGB[] = [[0.62, 0.68, 0.5], [0.78, 0.6, 0.42], [0.5, 0.62, 0.66], [0.74, 0.52, 0.46], [0.74, 0.7, 0.58]];
const SECTION: RGB = [1.15, 0.92, 0.8];

class Sheet {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly uv: number[] = []; readonly col: number[] = []; readonly idx: number[] = [];
  /** Four corners, counter-clockwise from the front; `bottom` darkens the first two (the foot of a wall). */
  quad(p: readonly [V3, V3, V3, V3], n: V3, c: RGB, uv: readonly [number, number, number, number], bottom = 1): void {
    const k = this.pos.length / 3;
    p.forEach((q, i) => {
      const s = i < 2 ? bottom : 1;
      this.pos.push(...q); this.nor.push(...n); this.col.push(c[0] * s, c[1] * s, c[2] * s);
      this.uv.push(i === 0 || i === 3 ? uv[0] : uv[2], i < 2 ? uv[1] : uv[3]);
    });
    this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  geo(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setIndex(this.idx);
    return g;
  }
}

/** Splits `len` into rooms of about `size` with uneven walls; returns the borders from 0 to `len`. */
export function split(len: number, size: number, rng: Rng): number[] {
  const n = Math.max(1, Math.round(len / size)), out = [0];
  for (let i = 1; i < n; i++) out.push(((i + rng.range(-0.18, 0.18)) / n) * len);
  out.push(len);
  return out;
}

/**
 * `home`: rooms of a dwelling with furniture. `hall`: a landmark, large halls with column stumps and rubble. `plain`:
 * a landmark with its own ceiling right below the cut (Schloss, Müggelturm, Bethanien): only the stone floor on it.
 * `vault`: the inside of an S-Bahn arch, brick walls, trodden earth, crates and fallen bricks (K7).
 */
export type RoomKind = 'home' | 'hall' | 'plain' | 'vault';

/** Convex polygon (positive area) moved inward by `d`. */
function inset(poly: readonly Pt[], d: number): Pt[] {
  const n = poly.length, line = poly.map((p, i) => {
    const q = poly[(i + 1) % n]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l;
    return { x: p[0] - dz * d, z: p[1] + dx * d, dx, dz };
  });
  return poly.map((p, i): Pt => {
    const a = line[(i + n - 1) % n]!, b = line[i]!, k = a.dx * b.dz - a.dz * b.dx;
    if (Math.abs(k) < 1e-6) return [p[0] - b.dz * d, p[1] + b.dx * d];
    const t = ((b.x - a.x) * b.dz - (b.z - a.z) * b.dx) / k;
    return [a.x + a.dx * t, a.z + a.dz * t];
  });
}

/** Any other convex cap (a round choir): wall ring, plastered inner faces, stone floor. */
function shell(poly: readonly Pt[], y: number, deep: number): Map<LidMat, BufferGeometry> {
  const brick = new Sheet(), stone = new Sheet(), n = poly.length, q = inset(poly, ROOM.wall), h0 = y - deep, up: V3 = [0, 1, 0];
  const P = (p: Pt, h: number): V3 => [p[0], h, p[1]];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, l = Math.hypot(q[j]![0] - q[i]![0], q[j]![1] - q[i]![1]) || 1;
    brick.quad([P(q[i]!, y), P(q[j]!, y), P(poly[j]!, y), P(poly[i]!, y)], up, SECTION, [0, 0, l * 0.5, 0.21]);
    stone.quad([P(q[i]!, h0), P(q[j]!, h0), P(q[j]!, y), P(q[i]!, y)], [-(q[j]![1] - q[i]![1]) / l, 0, (q[j]![0] - q[i]![0]) / l], [0.66, 0.62, 0.55], [0, 0, l * 0.5, deep * 0.5], 0.45);
    // Floor as a fan of quads (two corners fall together at the first point).
    if (i > 0 && j > 0) stone.quad([P(q[0]!, h0), P(q[j]!, h0), P(q[i]!, h0), P(q[0]!, h0)], up, [0.4, 0.4, 0.38], [0, 0, l * 0.5, l * 0.5]);
  }
  return new Map<LidMat, BufferGeometry>([['brick', brick.geo()], ['stucco', stone.geo()]]);
}

/** The sheets of one cap polygon (convex, world x/z) cut at world height `y`; null: the plain dark lid. */
export function cutRooms(poly: readonly Pt[], y: number, seed: number, style: LidStyle = 'rooms', kind: RoomKind = 'home'): Map<LidMat, BufferGeometry> | null {
  if (poly.length < 3 || style === 'black') return null;
  let area = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += poly[j]![0] * poly[i]![1] - poly[i]![0] * poly[j]![1];
  const ring = area > 0 ? poly : [...poly].reverse(), deep = kind === 'plain' ? 0.02 : ROOM.deep;
  if (poly.length !== 4) return area ? shell(ring, y, deep) : null;
  const [p0, p1, , p3] = ring;
  const ux = p1![0] - p0![0], uz = p1![1] - p0![1], vx = p3![0] - p0![0], vz = p3![1] - p0![1];
  const A = Math.hypot(ux, uz), B = Math.hypot(vx, vz);
  if (A < 0.05 || B < 0.05) return null;
  if (Math.abs(ux * vx + uz * vz) > 0.02 * A * B) return Math.min(A, B) > 2.4 ? shell(ring, y, deep) : null;
  const eu = [ux / A, uz / A] as const, ev = [vx / B, vz / B] as const;
  const at = (a: number, h: number, b: number): V3 => [p0![0] + eu[0] * a + ev[0] * b, h, p0![1] + eu[1] * a + ev[1] * b];
  const sheets = new Map<LidMat, Sheet>();
  const of = (m: LidMat): Sheet => { let s = sheets.get(m); if (!s) sheets.set(m, (s = new Sheet())); return s; };
  /** Upward facing rectangle a0..a1, b0..b1 at height h. */
  const flat = (m: LidMat, a0: number, a1: number, b0: number, b1: number, h: number, c: RGB, k = 0.5): void =>
    of(m).quad([at(a0, h, b1), at(a1, h, b1), at(a1, h, b0), at(a0, h, b0)], [0, 1, 0], c, [a0 * k, b1 * k, a1 * k, b0 * k]);
  const rng = new Rng(seed), t = ROOM.wall;
  const done = (): Map<LidMat, BufferGeometry> => new Map([...sheets].map(([m, s]) => [m, s.geo()]));
  // Wall stubs and slim parts are solid masonry.
  if (Math.min(A, B) < 2.4) { flat('brick', 0, A, 0, B, y, SECTION); return done(); }
  flat('brick', 0, A, 0, t, y, SECTION); flat('brick', 0, A, B - t, B, y, SECTION);
  flat('brick', 0, t, t, B - t, y, SECTION); flat('brick', A - t, A, t, B - t, y, SECTION);
  if (style === 'flat') { flat('tar', t, A - t, t, B - t, y, [0.55, 0.56, 0.58]); return done(); }

  const size = kind === 'home' ? ROOM.size : ROOM.hall, as = split(A - 2 * t, size, rng), bs = split(B - 2 * t, size, rng), h0 = y - deep;
  /** An upright wall face from (a, b) to (a2, b2), seen from its left. */
  const face = (a: number, b: number, a2: number, b2: number, c: RGB, top = y): void => {
    const l = Math.hypot(a2 - a, b2 - b), da = (a2 - a) / l, db = (b2 - b) / l;
    of(kind === 'vault' ? 'brick' : 'stucco').quad([at(a, h0, b), at(a2, h0, b2), at(a2, top, b2), at(a, top, b)], [eu[0] * -db + ev[0] * da, 0, eu[1] * -db + ev[1] * da], c, [0, 0, l * 0.5, (top - h0) * 0.5], 0.45);
  };
  /** Any geometry standing on the floor at (a, b). */
  const solid = (m: LidMat, g: BufferGeometry, a: number, b: number, c: RGB): void => {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv'), col = g.getAttribute('color'), s = of(m), k = s.pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      s.pos.push(...at(a + p.getX(i), h0 + p.getY(i), b + p.getZ(i)));
      s.nor.push(eu[0] * n.getX(i) + ev[0] * n.getZ(i), n.getY(i), eu[1] * n.getX(i) + ev[1] * n.getZ(i));
      s.uv.push(uv.getX(i), uv.getY(i));
      s.col.push(c[0] * (col ? col.getX(i) : 1), c[1] * (col ? col.getY(i) : 1), c[2] * (col ? col.getZ(i) : 1));
    }
    const ix = g.index, count = ix ? ix.count : p.count;
    for (let i = 0; i < count; i++) s.idx.push(k + (ix ? ix.getX(i) : i));
  };
  const box = (m: LidMat, a: number, b: number, sa: number, sb: number, h: number, c: RGB, lift = 0): void => {
    const g = new BoxGeometry(sa, h, sb), p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv'), s = of(m), k = s.pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      const w = at(a + p.getX(i), h0 + lift + h / 2 + p.getY(i), b + p.getZ(i)), dark = p.getY(i) < 0 ? 0.5 : 1;
      s.pos.push(...w); s.nor.push(eu[0] * n.getX(i) + ev[0] * n.getZ(i), n.getY(i), eu[1] * n.getX(i) + ev[1] * n.getZ(i));
      s.uv.push(uv.getX(i) * 0.5, uv.getY(i) * 0.5); s.col.push(c[0] * dark, c[1] * dark, c[2] * dark);
    }
    const ix = g.index!;
    for (let i = 0; i < ix.count; i++) s.idx.push(k + ix.getX(i));
  };
  const w = ROOM.inner / 2;
  for (let i = 1; i < as.length; i++) for (let j = 1; j < bs.length; j++) {
    // Room between the partition walls; the outer ones end at the outer wall.
    const a0 = t + as[i - 1]! + (i > 1 ? w : 0), a1 = t + as[i]! - (i < as.length - 1 ? w : 0), b0 = t + bs[j - 1]! + (j > 1 ? w : 0), b1 = t + bs[j]! - (j < bs.length - 1 ? w : 0);
    const ra = a1 - a0, rb = b1 - b0, lit = kind === 'home' && rng.next() < 0.16, paper = rng.pick(WALLPAPER), g = rng.range(0.75, 1) * (lit ? 1.5 : 1);
    const c: RGB = kind === 'vault' ? [0.8 * g, 0.62 * g, 0.55 * g] : lit ? [paper[0] * g * 1.3, paper[1] * g, paper[2] * g * 0.65] : [paper[0] * g, paper[1] * g, paper[2] * g];
    const tiles = kind !== 'home' || rng.next() < 0.25, f = rng.range(0.5, 0.72) * (lit ? 1.6 : 1);
    flat(tiles ? 'stucco' : 'wood', a0, a1, b0, b1, h0, kind === 'vault' ? [f * 0.5, f * 0.44, f * 0.37] : tiles ? [f * 0.55, f * 0.6, f * 0.58] : lit ? [f * 1.2, f * 0.9, f * 0.6] : [f, f * 0.88, f * 0.76]);
    if (kind !== 'plain') { face(a0, b0, a1, b0, c); face(a1, b0, a1, b1, c); face(a1, b1, a0, b1, c); face(a0, b1, a0, b0, c); }
    if (Math.min(ra, rb) < 1.6) continue;
    if (kind === 'vault') {
      // Crates along a wall, a heap of bricks from the vault.
      for (let k = 0, x = a0 + 0.6; k < 4 && x < a1 - 0.6; k++, x += rng.range(0.9, 2.2)) {
        const q = rng.range(0.55, 0.85), v = rng.range(0.55, 0.85);
        box('wood', x, b0 + 0.5, q, q * 0.8, q * 0.7, [v, v * 0.82, v * 0.62]);
        if (rng.next() < 0.35) box('wood', x + 0.05, b0 + 0.5, q * 0.7, q * 0.6, q * 0.5, [v * 0.9, v * 0.72, v * 0.55], q * 0.7);
      }
      const ha = a0 + ra * rng.range(0.35, 0.65), hb = b0 + rb * rng.range(0.45, 0.7);
      for (const part of rubbleHeap(Math.min(1.3, Math.min(ra, rb) * 0.17), Math.floor(rng.next() * 1e6))) if (part.mat !== 'iron') solid(part.mat, part.geo.clone().applyMatrix4(part.m), ha, hb, part.tint);
      continue;
    }
    if (kind !== 'home') {
      // Stone flags, light and dark; some are gone.
      const na = Math.round(ra / 1.15), nb = Math.round(rb / 1.15);
      for (let k = 0; k < na; k++) for (let n = 0; n < nb; n++) {
        const v = rng.range(0.85, 1.12) * ((k + n) % 2 ? 0.6 : 0.36);
        if (rng.next() > 0.07) flat('stucco', a0 + (ra * k) / na, a0 + (ra * (k + 1)) / na, b0 + (rb * n) / nb, b0 + (rb * (n + 1)) / nb, h0 + 0.012, [v, v * 0.97, v * 0.9]);
      }
      if (kind === 'plain') continue;
      // Column stumps along both long sides and a heap of what fell from the vault.
      const along = ra > rb, run = along ? ra : rb, across = along ? rb : ra;
      if (across > 5) for (let k = 1; k * 3 < run; k++) for (const e of [1.5, across - 1.5]) {
        const h = deep - (rng.next() < 0.4 ? rng.range(0.2, 0.7) : 0.01), ca = a0 + (along ? k * 3 : e), cb = b0 + (along ? e : k * 3);
        solid('stucco', new BoxGeometry(0.86, 0.16, 0.86).translate(0, 0.08, 0), ca, cb, [0.72, 0.69, 0.62]);
        solid('stucco', new CylinderGeometry(0.3, 0.32, h, 8).translate(0, h / 2, 0), ca, cb, [0.92, 0.88, 0.8]);
      }
      const heap = Math.min(1.5, across * 0.16), ha = a0 + ra * rng.range(0.3, 0.7), hb = b0 + rb * rng.range(0.3, 0.7);
      if ((i + j) % 2) continue;
      for (const part of rubbleHeap(heap, Math.floor(rng.next() * 1e6), 0.6)) if (part.mat !== 'iron') solid(part.mat, part.geo.clone().applyMatrix4(part.m), ha, hb, part.tint);
      continue;
    }
    // Along the far wall (small b or large b does not matter from above): bed and cupboard, table, tiled stove, rug, rubble.
    const roll = rng.next(), cloth: RGB = rng.pick<RGB>([[0.8, 0.35, 0.28], [0.4, 0.5, 0.62], [0.72, 0.68, 0.58]]);
    if (roll < 0.35) {
      box('wood', a0 + 1.05, b0 + 0.55, 1.95, 0.95, 0.32, [0.6, 0.48, 0.38]);
      box('stucco', a0 + 1.15, b0 + 0.55, 1.6, 0.86, 0.14, cloth, 0.32);
      box('stucco', a0 + 0.32, b0 + 0.55, 0.36, 0.7, 0.16, [0.95, 0.92, 0.85], 0.32);
    } else if (roll < 0.65) {
      const ta = a0 + ra * rng.range(0.4, 0.6), tb = b0 + rb * rng.range(0.4, 0.6);
      flat('stucco', ta - 1.1, ta + 1.1, tb - 0.8, tb + 0.8, h0 + 0.015, [cloth[0] * 0.6, cloth[1] * 0.6, cloth[2] * 0.6]);
      box('wood', ta, tb, 1.3, 0.8, 0.06, [0.85, 0.68, 0.5], 0.7);
      box('wood', ta, tb, 0.2, 0.5, 0.7, [0.5, 0.4, 0.32]);
      for (const s of [-1, 1]) box('wood', ta + s * 0.95, tb + rng.range(-0.15, 0.15), 0.42, 0.42, 0.45, [0.62, 0.5, 0.4]);
      if (lit) box('lampGlass', ta + 0.2, tb, 0.08, 0.08, 0.16, [1.4, 1.1, 0.7], 0.76);
    } else if (roll < 0.85) {
      for (let k = 0; k < 7; k++) box('brick', a0 + ra * rng.range(0.2, 0.8), b0 + rb * rng.range(0.2, 0.8), rng.range(0.2, 0.6), rng.range(0.2, 0.5), rng.range(0.1, 0.3), [0.85, 0.75, 0.68]);
    }
    if (rng.next() < 0.5) box('wood', a1 - 0.32, b0 + rb * 0.5, 0.55, Math.min(1.5, rb * 0.5), deep - 0.1, [0.55, 0.44, 0.36]);
    else if (rng.next() < 0.5) box('stucco', a1 - 0.36, b1 - 0.36, 0.64, 0.64, deep - 0.02, [0.5, 0.72, 0.6]);
  }
  // Tops of the partition walls, open where a door leads through.
  const top: RGB = [0.85, 0.78, 0.68];
  for (let i = 1; i < as.length - 1; i++) flat('stucco', t + as[i]! - w, t + as[i]! + w, t, B - t, y - 0.004, top);
  for (let j = 1; j < bs.length - 1; j++) flat('stucco', t, A - t, t + bs[j]! - w, t + bs[j]! + w, y - 0.006, top);
  return done();
}
