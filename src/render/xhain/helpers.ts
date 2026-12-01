// Xhain (M15) shared helpers: the build context, geometry cache, frames, arches, signs, banners, tags.
import { type BufferGeometry, type Material, Matrix4, PlaneGeometry, RingGeometry, Shape, ShapeGeometry } from 'three';
import type { Landmark, MapDef, Pt } from '../../data/map';
import { Rng } from '../../sim/math';
import type { ChunkBuilder, MapMats } from '../map-world';
import { SIGN, type XMats } from './mats';

export type RGB = readonly [number, number, number];
export const k3 = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

// ---------------------------------------------------------------- shared helpers

export interface Ctx {
  mm: MapMats;
  X: XMats;
  m: MapDef;
  chunkOf: (x: number, z: number) => ChunkBuilder;
  ground: (x: number, z: number) => number;
  /** Ground below bridge decks (the track field under the Warschauer Brücke). */
  low: (x: number, z: number) => number;
}

const geoCache = new Map<string, BufferGeometry>();
export function cached(key: string, make: () => BufferGeometry): BufferGeometry {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
}

/** A landmark-style frame for `lm`/`lp` (only x, z, rot are read). */
export const frame = (x: number, z: number, rot: number): Landmark => ({ kind: 'oberbaum', x, z, rot, hx: 0, hz: 0, clear: 0 });

/** Local part of a world matrix. */
export function sub(m: Matrix4, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): Matrix4 {
  const l = new Matrix4().makeRotationY(ry);
  if (rx) l.multiply(new Matrix4().makeRotationX(rx));
  if (rz) l.multiply(new Matrix4().makeRotationZ(rz));
  return m.clone().multiply(l.setPosition(x, y, z));
}

export const scaled = (m: Matrix4, sx: number, sy: number, sz = 1): Matrix4 => m.clone().multiply(new Matrix4().makeScale(sx, sy, sz));

/** Filled round arch, `w` wide and `h` tall overall, base at y 0, facing +z. */
export function archGeo(w: number, h: number): BufferGeometry {
  return cached(`arch-${w.toFixed(2)}-${h.toFixed(2)}`, () => {
    const r = w / 2, s = new Shape();
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.lineTo(r, Math.max(0.01, h - r));
    s.absarc(0, Math.max(0.01, h - r), r, 0, Math.PI, false);
    s.lineTo(-r, 0);
    return new ShapeGeometry(s, 8);
  });
}

/** Arch ring (voussoirs) of inner radius r, thickness t, centred on the spring line, facing +z. */
export function ringGeo(r: number, t: number): BufferGeometry {
  return cached(`ring-${r.toFixed(2)}-${t.toFixed(2)}`, () => new RingGeometry(r, r + t, 10, 1, 0, Math.PI));
}

/** An arched opening on a face: dark (or glazed) fill and a lighter ring. `m` sits at the opening's base centre, facing out. */
export function archOpening(b: ChunkBuilder, m: Matrix4, w: number, h: number, fill: Material, fillColor: RGB, ring: Material | null, ringColor: RGB = [1, 1, 1]): void {
  const glassBroken = fill === b.mm.glass && b.wearWindow(sub(m, 0, (h - w / 2) / 2, 0), w, h - w / 2);
  if (!glassBroken) b.geo(fill, archGeo(w, h), m, fillColor);
  else b.geo(b.mm.dark, archGeo(w, h), m);
  if (ring) b.geo(ring, ringGeo(w / 2, Math.min(0.45, w * 0.18)), sub(m, 0, h - w / 2, 0.02), ringColor);
}

/** A plane sign from the atlas: `row` of the sign atlas, u range [u0, u1]. */
function signGeo(row: number, u0 = 0, u1 = 1): BufferGeometry {
  return cached(`sign-${row}-${u0}-${u1}`, () => {
    const g = new PlaneGeometry(1, 1);
    const uv = g.getAttribute('uv');
    const v0 = 1 - (row + 1) / 8;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) / 8);
    return g;
  });
}

export function sign(b: ChunkBuilder, X: XMats, row: number, m: Matrix4, w: number, h: number): void {
  b.geo(X.signs, signGeo(row), scaled(m, w, h));
}

/** S (green circle) or U (blue square) emblem, `size` meters. */
export function emblem(b: ChunkBuilder, X: XMats, kind: 'S' | 'U', m: Matrix4, size: number): void {
  b.geo(X.signs, signGeo(SIGN.emblems, kind === 'S' ? 0 : 0.125, kind === 'S' ? 0.125 : 0.25), scaled(m, size, size));
}

function bannerGeo(row: number): BufferGeometry {
  return cached(`banner-${row}`, () => {
    const g = new PlaneGeometry(1, 1);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 1 - (row + 1) / 4 + uv.getY(i) / 4);
    return g;
  });
}

/** A banner hanging flat on a facade: `m` at its centre, facing out; a slight sag and tilt. */
export function banner(b: ChunkBuilder, X: XMats, row: number, m: Matrix4, w: number, rng: Rng): void {
  const g = rng.range(0.8, 1);
  b.cards.of(X.banners).add(bannerGeo(row), scaled(sub(m, 0, 0, 0.06, 0, rng.range(-0.08, 0.02), rng.range(-0.05, 0.05)), w, w / 7.2), [g, g, g * 0.95]);
}

function graffitiGeo(cell: number): BufferGeometry {
  return cached(`xh-graffiti-${cell}`, () => {
    const g = new PlaneGeometry(1, 1);
    const uv = g.getAttribute('uv');
    const u0 = (cell % 2) / 2, v0 = 0.5 - Math.floor(cell / 2) / 2;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.5);
    return g;
  });
}

/** A graffiti tag (shared M11c atlas) on a face: `m` at its centre, facing out. */
export function tag(b: ChunkBuilder, m: Matrix4, w: number, rng: Rng): void {
  const g = rng.range(0.7, 1);
  b.cards.of(b.mm.graffiti).add(graffitiGeo(rng.int(4)), scaled(m, w, w * 0.5), [g, g, g]);
}

/** Nearest point on a polyline with its unit tangent. */
export function nearestOn(pts: readonly Pt[], x: number, z: number): { x: number; z: number; ux: number; uz: number; d: number } {
  let best = { x: 0, z: 0, ux: 1, uz: 0, d: Infinity };
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { x: px, z: pz, ux: dx / Math.sqrt(l2), uz: dz / Math.sqrt(l2), d };
  }
  return best;
}

/** Facing angle whose local +X runs along (ux, uz). */
export const alongRot = (ux: number, uz: number): number => Math.atan2(-uz, ux);

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
