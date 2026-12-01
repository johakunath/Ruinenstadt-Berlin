// Map buildings: block facades, caps, Altbau lots, loggias, balconies, roofs, walls and houses.

import { BufferAttribute, BufferGeometry, type Material, Matrix4, ShapeUtils, SphereGeometry, Vector2, Vector3 } from 'three';
import type { Facade, FacadeFeature, PlasterTone } from '../../data/courtyard';
import { inPoly, type Lot, lotBoxesLocal, type LotFrame, lotOutlineLocal, lotToWorld, type MapDef, polyEdgeDist, type Pt, streetDist } from '../../data/map';
import { Rng } from '../../sim/math';
import type { LitMaterial } from '../materials';
import { balconyLife, buildAltbau, FLOOR_H, GROUND_H, PARAPET, partOf, Run, windowAt } from '../world';
import { type ChunkBuilder, type RGB, shopShare } from '../map-world';

// ---------------------------------------------------------------- buildings

export const TONES: PlasterTone[] = ['cream', 'ochre', 'oxblood', 'cream', 'ochre'];

/** One outward facade of a block. `face`: 0 street front, 1 right, 2 back, 3 left, 4 chamfer; `back`: how far it stands behind the lot front. */
export interface Side { a: Pt; b: Pt; len: number; face: number; back: number }

/**
 * The outward facades of a block: the front piece(s) from left to right, then right side, back and
 * left side (see map.ts for the frame). A plain rectangle gives exactly front, right, back, left.
 */
export function blockFacades(l: LotFrame): Side[] {
  const loc = lotOutlineLocal(l), hd = l.d / 2;
  return loc.map((p, i) => {
    const q = loc[(i + 1) % loc.length] as Pt, da = q[0] - p[0], db = q[1] - p[1], len = Math.hypot(da, db);
    const na = -db / len, nb = da / len;
    const face = nb > 0.9 ? 0 : na > 0.9 ? 1 : nb < -0.9 ? 2 : na < -0.9 ? 3 : 4;
    return { a: lotToWorld(l, p[0], p[1]), b: lotToWorld(l, q[0], q[1]), len, face, back: hd - Math.max(p[1], q[1]) };
  });
}

/** Flat cap over a footprint outline (lot frame [a, b]) at height y, facing up; place it with the lot matrix. */
export function capGeo(pts: readonly Pt[], y: number, uv = 3): BufferGeometry {
  const tris = ShapeUtils.triangulateShape(pts.map(([a, b]) => new Vector2(a, b)), []);
  const pos: number[] = [], uvs: number[] = [];
  for (const t of tris) {
    const [p0, p1, p2] = t.map((k) => pts[k] as Pt) as [Pt, Pt, Pt];
    // Counter-clockwise seen from above (normal +Y).
    const up = (p1[1] - p0[1]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[1] - p0[1]) > 0;
    for (const p of up ? [p0, p1, p2] : [p0, p2, p1]) {
      pos.push(p[0], y, p[1]);
      uvs.push(p[0] / uv, p[1] / uv);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  g.computeVertexNormals();
  return g;
}

/** Quads with free per-corner UVs and colours, merged as one geometry (flat normals). */
export class Quads {
  readonly pos: number[] = [];
  readonly uv: number[] = [];
  readonly col: number[] = [];
  /** Corners counter-clockwise seen from the front; `uv` and `c` per corner. */
  add(p: Vector3[], uv: number[], c: readonly RGB[]): void {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const v = p[i] as Vector3, k = c[i] ?? c[0] as RGB;
      this.pos.push(v.x, v.y, v.z);
      this.uv.push(uv[i * 2] as number, uv[i * 2 + 1] as number);
      this.col.push(k[0], k[1], k[2]);
    }
  }
  flush(b: ChunkBuilder, mat: Material): void {
    if (!this.pos.length) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.computeVertexNormals();
    b.geo(mat, g, new Matrix4());
  }
}

/** An Altbau, shop or Platte block; `inner` marks a back wing (no shop front, door only at the back). */
export function buildAltbauLot(b: ChunkBuilder, l: Lot & { inner?: boolean }, m: MapDef): void {
  const rng = new Rng(l.seed);
  const pick = rng.pick(TONES);
  const tone = pick;
  const sides = blockFacades(l);
  const main = streetDist(m, l.x + Math.sin(l.rot) * l.d, l.z + Math.cos(l.rot) * l.d).street?.kind === 'main';
  // M11d: the street piece that carries the shop or the main door (the longest one at the lot front);
  // door niches, the back wall of an open courtyard and some chamfers get their own door.
  const front = sides.reduce((best, s, i) => (s.face === 0 && (best < 0 || s.len - s.back * 4 > (sides[best] as Side).len - (sides[best] as Side).back * 4) ? i : best), -1);
  const niche = sides.some((s) => s.face === 0 && s.back >= 1 && s.len < 3.2);
  sides.forEach((s, i) => {
    const features: FacadeFeature[] = [];
    const centered = (): void => void features.push({ kind: 'door', from: s.len / 2 - 0.7, to: s.len / 2 + 0.7 });
    if (i === front && l.kind === 'shop') {
      // Single-storey Laden / Späti: shop window over most of the front.
      const from = Math.max(0.6, (s.len - 7) / 2);
      features.push({ kind: 'spati', from, to: Math.min(s.len - 0.6, from + 7) });
    } else if (i === front && !l.inner) {
      if (s.len > 15 && rng.next() < (main ? shopShare[0] : shopShare[1])) {
        const from = rng.range(1.5, s.len - 9.5);
        features.push({ kind: 'spati', from, to: from + 7 });
        const door = from > 5 ? 1.6 : from + 8.5;
        if (door + 1.4 < s.len - 0.5) features.push({ kind: 'door', from: door, to: door + 1.4 });
      } else if (!niche) {
        if (s.len < 5.5) centered();
        else {
          const d = rng.range(2, s.len - 3.5);
          features.push({ kind: 'door', from: d, to: d + 1.4 });
        }
      }
    } else if (!l.inner && s.face === 0 && s.back >= 1 && s.len >= 2) centered();
    else if (!l.inner && s.face === 4 && s.len > 2.4 && rng.next() < 0.6) centered();
    else if (s.face === 2 && rng.next() < 0.5) {
      const d = rng.range(1.5, s.len - 3);
      features.push({ kind: 'door', from: d, to: d + 1.4 });
    }
    const f: Facade = {
      id: `lot${l.seed}-${i}`, style: 'altbau', ax: s.a[0], az: s.a[1], bx: s.b[0], bz: s.b[1],
      // Shaped blocks cast their shadow from the footprint boxes below.
      depth: l.shape ? 0.3 : Math.min(l.w, l.d) / 2, floors: l.floors, tone, features, seed: (l.seed + i * 13) % 997,
      // M15 Blockrand: the side walls touch the neighbours or stand bare over a Baulücke.
      ...(l.block && (s.face === 1 || s.face === 3) ? { blank: true } : {}),
    };
    buildAltbau(b, f, { balconies: l.kind !== 'platte' && s.len > 3 });
    if (l.kind === 'platte' && (s.face === 0 || s.face === 2)) b.solid.excludeOccluder(() => loggias(b, f, l.seed * 3 + i));
    // Organic light at height (Johannes 2026-11-16): some street doors get front steps and a wall
    // lamp that throws a pool onto the sidewalk; warm, cold LED or (rarely) teal.
    const door = (s.face === 0 || s.face === 4) && !l.inner ? features.find((g) => g.kind === 'door') : undefined;
    if (door) {
      const run = new Run(f);
      const mid = (door.from + door.to) / 2;
      if (rng.next() < 0.5) {
        b.box(b.mm.cobbles, run.mat(mid, 0.1, 0.45), Math.min(2.0, s.len), 0.2, 0.9, [0.85, 0.82, 0.78]);
        b.box(b.mm.cobbles, run.mat(mid, 0.27, 0.25), Math.min(1.7, s.len), 0.16, 0.5, [0.9, 0.87, 0.83]);
      }
      if (rng.next() < 0.45) {
        const roll = rng.next();
        const color = roll < 0.6 ? 0xffb060 : roll < 0.85 ? 0xd8ecff : 0x5fd8c8;
        b.solid.excludeOccluder(() => {
          b.box(b.mm.iron, run.mat(mid, 3.0, 0.2), 0.05, 0.05, 0.4, [0.6, 0.6, 0.6]);
          b.geo(b.mm.lampGlass, new SphereGeometry(0.13, 8, 6), run.mat(mid, 2.88, 0.42), color === 0xffb060 ? [1.6, 1.25, 0.6] : color === 0xd8ecff ? [1.3, 1.5, 1.8] : [0.7, 1.7, 1.6]);
        });
        b.light(run.pt(mid, 2.85, 0.45), color, rng.range(10, 22), 9, 0.03, rng.range(3, 4.2), { yaw: run.yaw, stretch: 1.5, reach: 1.8, halo: 0.45 });
      }
    }
  });
  // Flat tar roof with chimneys.
  const H = GROUND_H + l.floors * FLOOR_H + PARAPET;
  const m4 = new Matrix4().makeRotationY(l.rot).setPosition(l.x, H - 0.05, l.z);
  const loc = lotOutlineLocal(l);
  if (!l.shape) b.box(b.mm.tar, m4, l.w - 0.1, 0.1, l.d - 0.1, [0.6, 0.6, 0.6]);
  else {
    b.geo(b.mm.tar, capGeo(loc, 0.03), m4, [0.6, 0.6, 0.6]);
    for (const q of lotBoxesLocal(l)) b.shadowBox(new Matrix4().makeRotationY(l.rot + q.turn).setPosition(...lotXZ(l, q.a, H / 2, q.b)), q.ha * 2, H, q.hb * 2);
  }
  for (let i = 0; i < 2 + rng.int(3); i++) {
    const ca = rng.range(-l.w / 2 + 1, l.w / 2 - 1), cb = rng.range(-l.d / 2 + 1, l.d / 2 - 1);
    if (l.shape && !(inPoly(loc, ca, cb) && polyEdgeDist(loc, ca, cb) > 0.6)) continue;
    b.box(b.mm.brick, m4.clone().multiply(new Matrix4().setPosition(ca, 0.7, cb)), 0.8, 1.4, 0.6, [0.8, 0.75, 0.7]);
  }
}

/** World position [x, y, z] of a point in the lot frame. */
function lotXZ(l: LotFrame, a: number, y: number, b: number): [number, number, number] {
  const [x, z] = lotToWorld(l, a, b);
  return [x, y, z];
}

/**
 * Plattenbau loggias: stacks on every second (or third, two axes wide) window axis, one per upper
 * floor, with side walls or open; washed-out parapet panels, some replaced by sheet metal, boards or
 * a bare rail, a few slabs gone with the rebar showing. At most 1.2 m deep.
 */
export function loggias(b: ChunkBuilder, f: Facade, seed: number): void {
  const run = new Run(f), rng = new Rng(seed);
  const bays = Math.floor(run.len / 2.7);
  if (f.floors < 1 || bays < 3) return;
  const spacing = run.len / bays, pair = rng.next() < 0.45, walls = rng.next() < 0.6, dep = rng.range(1.05, 1.2);
  const off = rng.int(pair ? 3 : 2);
  const hue = rng.pick<RGB>([[1.25, 0.8, 0.5], [0.75, 1.05, 0.9], [1.1, 1.0, 0.8], [0.75, 0.85, 1.1]]);
  const con = b.mm.concrete;
  for (let i = off; i < bays - (pair ? 1 : 0); i += pair ? 3 : 2) {
    const s = pair ? (i + 1) * spacing : (i + 0.5) * spacing, w = (pair ? 2 : 1) * spacing - 0.35;
    for (let k = 0; k < f.floors; k++) {
      const y = GROUND_H + k * FLOOR_H + 0.85;
      const fr = partOf(run.mat(s, y, 0));
      if (walls) for (const x of [-w / 2 - 0.08, w / 2 + 0.08]) b.box(con, fr(x, FLOOR_H / 2 - 0.1, dep / 2), 0.14, FLOOR_H - 0.2, dep, [0.62, 0.6, 0.57]);
      if (rng.next() < 0.08) {
        // Slab gone: a ragged stub and bent rebar.
        b.box(con, fr(0, -0.1, 0.12), w, 0.2, 0.24, [0.5, 0.48, 0.46]);
        for (let x = -w / 2 + 0.2; x < w / 2; x += 0.3) b.box(b.mm.rust, fr(x, -0.1, 0.4, rng.range(0.2, 1.1), rng.range(-0.3, 0.3)), 0.03, 0.03, rng.range(0.3, 0.6));
        continue;
      }
      b.box(con, fr(0, -0.1, dep / 2), w + (walls ? 0.3 : 0.1), 0.2, dep, [0.66, 0.64, 0.6]);
      const roll = rng.next(), g = rng.range(0.85, 1.05);
      if (roll < 0.62) b.box(con, fr(0, 0.55, dep - 0.05, 0, 0, rng.range(-0.01, 0.01)), w, 1.0, 0.1, [hue[0] * g * 0.7, hue[1] * g * 0.7, hue[2] * g * 0.7]);
      else if (roll < 0.76) b.box(b.mm.rust, fr(0, 0.5, dep - 0.04, rng.range(-0.05, 0.05)), w * rng.range(0.75, 1), 0.95, 0.04);
      else if (roll < 0.86) for (let x = -w / 2 + 0.12; x < w / 2; x += rng.range(0.2, 0.32)) b.box(b.mm.wood, fr(x, 0.5, dep - 0.04, 0, 0, rng.range(-0.06, 0.06)), 0.18, rng.range(0.8, 1.05), 0.03, [0.75, 0.65, 0.55]);
      else {
        b.box(b.mm.iron, fr(0, 1.0, dep - 0.05), w, 0.05, 0.05);
        for (let x = -w / 2; x <= w / 2; x += 0.5) b.box(b.mm.iron, fr(x, 0.5, dep - 0.05), 0.04, 1.0, 0.04);
      }
      if (rng.next() < 0.5) balconyLife(b, fr, rng, w, dep - 0.1, 1.0);
    }
  }
}

/** Small wooden balcony on knee braces under an upper-floor window, sometimes sagging. */
function woodBalcony(b: ChunkBuilder, run: Run, rng: Rng, s: number, y: number): void {
  const w = rng.range(1.8, 2.6), dep = rng.range(0.8, 1.1), dw = b.mm.darkWood, g = rng.range(0.7, 1);
  const f = partOf(run.mat(s, y, 0, rng.next() < 0.25 ? rng.range(0.06, 0.18) : 0, rng.range(-0.04, 0.04)));
  const tone: RGB = [g, g * 0.92, g * 0.85];
  b.box(dw, f(0, -0.05, dep / 2), w, 0.1, dep, tone);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) {
    b.box(dw, f(x, -0.17, dep / 2), 0.12, 0.15, dep, tone);
    b.box(dw, f(x, -0.48, 0.36, -0.75), 0.1, 0.1, 0.95, tone);
    b.box(dw, f(x, 0.5, dep - 0.05), 0.09, 1.0, 0.09, tone);
  }
  b.box(dw, f(0, 0.95, dep - 0.05), w, 0.08, 0.1, tone);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) b.box(dw, f(x, 0.95, dep / 2), 0.08, 0.08, dep, tone);
  for (let x = -w / 2 + 0.2; x < w / 2 - 0.1; x += 0.15) if (rng.next() > 0.12) b.box(b.mm.wood, f(x, 0.48, dep - 0.06, 0, 0, rng.range(-0.04, 0.04)), 0.08, 0.82, 0.025, [0.8 * g, 0.7 * g, 0.6 * g]);
  if (rng.next() < 0.5) balconyLife(b, f, rng, w, dep, 0.95);
}

/** Gable roof prism along X (local), ridge at height h. */
export function gableRoof(w: number, d: number, h: number): BufferGeometry {
  const hw = w / 2 + 0.4;
  const hd = d / 2 + 0.4;
  const p = [
    -hw, 0, hd, hw, 0, hd, hw, h, 0, -hw, h, 0, // front slope
    hw, 0, -hd, -hw, 0, -hd, -hw, h, 0, hw, h, 0, // back slope
  ];
  const uv = [0, 0, w / 3, 0, w / 3, d / 4, 0, d / 4, 0, 0, w / 3, 0, w / 3, d / 4, 0, d / 4];
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  g.computeVertexNormals();
  return g;
}

export function gableEnds(w: number, d: number, h: number): BufferGeometry {
  const hw = w / 2;
  const hd = d / 2;
  const p = [hw, 0, hd, hw, 0, -hd, hw, h, 0, -hw, 0, -hd, -hw, 0, hd, -hw, h, 0];
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, d / 6, 0, d / 12, h / 6, 0, 0, d / 6, 0, d / 12, h / 6]), 2));
  g.computeVertexNormals();
  return g;
}

/** Plaster walls with windows on all four sides (Run frames), for houses and landmarks. */
export function walls(b: ChunkBuilder, l: { x: number; z: number; rot: number; w: number; d: number }, mat: Material, h: number, rows: number[], seed: number, lit = 0.25, bay = 3): void {
  const rng = new Rng(seed);
  blockFacades(l).forEach((s, i) => {
    const run = new Run({ id: 'w', style: 'altbau', ax: s.a[0], az: s.a[1], bx: s.b[0], bz: s.b[1], depth: 1, floors: 0, tone: 'cream', features: [], seed: seed + i });
    b.solid.of(mat).quad([run.pt(0, 0, 0), run.pt(s.len, 0, 0), run.pt(s.len, h, 0), run.pt(0, h, 0)], [0, 0, s.len / 6, h / 6], [[0.75, 0.75, 0.72], [0.75, 0.75, 0.72], [1, 1, 1], [1, 1, 1]]);
    const bays = Math.max(1, Math.floor(s.len / bay));
    for (let k = 0; k < bays; k++) {
      const sx = (k + 0.5) * (s.len / bays);
      for (const y of rows) windowAt(b, run, rng, sx, y, 1.1, 1.6, lit, false);
    }
  });
}

export function buildHouse(b: ChunkBuilder, l: Lot): void {
  const rng = new Rng(l.seed);
  const tone = rng.pick(TONES);
  const h = 3.4 + l.floors * 2.9;
  const plaster = b.mm.plaster[tone] as LitMaterial;
  walls(b, l, plaster, h, l.floors ? [1.1, 4.0] : [1.1], l.seed, 0.08);
  // Now and then a small wooden balcony under an upper window (same axes as `walls`).
  const brng = new Rng(l.seed * 7 + 5);
  if (l.floors && brng.next() < 0.35) {
    const i = brng.pick([0, 0, 1, 2, 3]), side = blockFacades(l)[i] as { a: Pt; b: Pt; len: number };
    const bays = Math.max(1, Math.floor(side.len / 3));
    const run = new Run({ id: 'wb', style: 'altbau', ax: side.a[0], az: side.a[1], bx: side.b[0], bz: side.b[1], depth: 1, floors: 0, tone, features: [], seed: l.seed });
    b.solid.excludeOccluder(() => woodBalcony(b, run, brng, (brng.int(bays) + 0.5) * (side.len / bays), 3.9));
  }
  const m4 = new Matrix4().makeRotationY(l.rot).setPosition(l.x, h, l.z);
  const ridge = Math.min(l.w, l.d) * 0.42;
  b.geo(b.mm.roof, gableRoof(l.w, l.d, ridge), m4, [rng.range(0.75, 1), 0.85, 0.8]);
  b.geo(plaster, gableEnds(l.w, l.d, ridge), m4);
  b.shadowBox(new Matrix4().makeRotationY(l.rot).setPosition(l.x, h / 2, l.z), l.w, h, l.d);
}
