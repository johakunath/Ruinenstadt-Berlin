// Flat felt roof of a block: strips of roofing felt in changing greys with patches, chimney stacks with clay pots,
// a hatch, vent pipes and old TV aerials. Only low houses are seen from above, so tall ones keep the plain slab.
import { BoxGeometry, CylinderGeometry, Matrix4 } from 'three';
import { inPoly, lotBoxesLocal, lotOutlineLocal, polyEdgeDist, type LotFrame } from '../../data/map';
import type { Rng } from '../../sim/math';
import type { ChunkBuilder } from '../map-world';
import { cardGeo, plantMats } from '../vegetation';

/** Up to this many upper floors the camera (about 13 m up) looks onto the roof. */
export const SEEN_FLOORS = 2;

const T = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);

/** Strips of roofing felt across the shorter side of a rectangle (half sizes), each a little lighter or darker. */
export function feltStrips(b: ChunkBuilder, m4: Matrix4, ha: number, hb: number, rng: Rng): void {
  const along = ha > hb, run = 2 * (along ? ha : hb) - 0.2, wide = 2 * (along ? hb : ha) - 0.2, n = Math.max(1, Math.round(run / 1.1)), w = run / n;
  for (let i = 0; i < n; i++) {
    const o = -run / 2 + (i + 0.5) * w, g = rng.range(3.2, 7.5), moss = rng.next() < 0.15 ? 0.75 : 1;
    b.box(b.mm.tar, m4.clone().multiply(T(along ? o : 0, 0.006 + (i % 2) * 0.008, along ? 0 : o)), along ? w + 0.06 : wide, 0.012, along ? wide : w + 0.06, [g * moss, g, g * 1.04 * moss]);
  }
}

/**
 * Roof of the Späti, `m4` at its centre on the slab: parapet, felt and what people who stay here carry up: raised beds,
 * a deck chair, a solar panel, a rain barrel. The hero comes back to it on every map and sees it from above.
 */
export function spatiRoof(b: ChunkBuilder, m4: Matrix4, w: number, d: number, rng: Rng): void {
  const m = b.mm, at = (x: number, y: number, z: number, ry = 0, rx = 0): Matrix4 => m4.clone().multiply(T(x, y, z)).multiply(new Matrix4().makeRotationY(ry)).multiply(new Matrix4().makeRotationX(rx));
  const hw = w / 2, hd = d / 2;
  feltStrips(b, m4.clone(), hw, hd, rng);
  for (const s of [-1, 1]) {
    b.box(m.brick, at(0, 0.14, s * (hd - 0.12)), w, 0.28, 0.24, [0.95, 0.9, 0.85]);
    b.box(m.brick, at(s * (hw - 0.12), 0.14, 0), 0.24, 0.28, d - 0.48, [0.95, 0.9, 0.85]);
    b.box(m.rust, at(0, 0.3, s * (hd - 0.12)), w + 0.06, 0.04, 0.32, [0.9, 0.9, 0.95]);
    b.box(m.rust, at(s * (hw - 0.12), 0.3, 0), 0.32, 0.04, d - 0.5, [0.9, 0.9, 0.95]);
  }
  // Raised beds from pallet wood: earth, leaves, a few tomatoes and flowers.
  const leaf = plantMats(m).leaf;
  for (const [x, z, len] of [[-hw + 1.75, -hd + 0.95, 2.4], [-hw + 1.75, -hd + 2.15, 2.4]] as const) {
    b.box(m.wood, at(x, 0.2, z), len, 0.4, 0.8, [0.95, 0.78, 0.6]);
    b.box(m.wood, at(x, 0.405, z), len - 0.12, 0.012, 0.68, [0.3, 0.22, 0.16]);
    for (let i = 0; i < 9; i++) {
      const g = rng.range(0.8, 1.1), s = rng.range(0.4, 0.65);
      b.solid.of(leaf).add(cardGeo(i % 4 === 3 ? 'poppy' : 'leaves'), at(x - len / 2 + 0.25 + (i / 8) * (len - 0.5), 0.38, z + rng.range(-0.2, 0.2), rng.range(0, 3), -0.35).multiply(new Matrix4().makeScale(s, s, s)), [0.8 * g, g, 0.6 * g]);
    }
  }
  // Solar panel leaning on its frame, a fan in its box, the hatch, the barrel with a gutter pipe.
  b.box(m.iron, at(hw - 1.5, 0.45, -hd + 1.1, 0, 0.5), 1.7, 0.05, 1.05, [1.6, 1.6, 1.65]);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) b.box(m.iron, at(hw - 1.5, 0.45, -hd + 1.1, 0, 0.5).multiply(T(-0.6 + i * 0.4, 0.03, -0.24 + k * 0.48)), 0.37, 0.012, 0.44, [0.5, 0.9, 2.2]);
  b.box(m.iron, at(hw - 1.5, 0.35, -hd + 0.62), 1.4, 0.7, 0.05, [1, 1, 1]);
  b.box(m.rust, at(hw - 1.2, 0.4, 0.5), 1.0, 0.75, 0.9, [1.0, 1.0, 1.05]);
  b.geo(m.iron, new CylinderGeometry(0.34, 0.34, 0.05, 12), at(hw - 1.2, 0.8, 0.5), [0.7, 0.7, 0.7]);
  for (let i = 0; i < 4; i++) b.box(m.iron, at(hw - 1.2, 0.835, 0.5, i * Math.PI / 4), 0.6, 0.015, 0.08, [1.8, 1.8, 1.8]);
  b.geo(m.rust, new CylinderGeometry(0.32, 0.32, 0.85, 12), at(-hw + 0.75, 0.43, hd - 0.85), [0.7, 0.85, 1.1]);
  b.geo(m.iron, new CylinderGeometry(0.29, 0.29, 0.02, 12), at(-hw + 0.75, 0.84, hd - 0.85), [0.5, 0.8, 1.2]);
  // Deck chair with a striped cloth and a crate as its table.
  const chair = at(0.5, 0, 0.55, -0.5);
  for (const s of [-1, 1]) b.box(m.wood, chair.clone().multiply(T(s * 0.3, 0.32, 0)).multiply(new Matrix4().makeRotationX(0.45)), 0.05, 0.05, 1.35, [1.2, 1, 0.75]);
  for (let i = 0; i < 6; i++) b.box(m.stucco, chair.clone().multiply(T(0, 0.33, 0)).multiply(new Matrix4().makeRotationX(0.45)).multiply(T(-0.23 + i * 0.092, 0.02, 0)), 0.09, 0.02, 1.2, i % 2 ? [1.05, 1.0, 0.9] : [0.95, 0.28, 0.2]);
  b.box(m.wood, at(-0.45, 0.2, 0.5, 0.3), 0.45, 0.4, 0.45, [0.9, 0.72, 0.52]);
  b.geo(m.stucco, new CylinderGeometry(0.05, 0.05, 0.2, 7), at(-0.4, 0.5, 0.45), [0.3, 0.7, 0.35]);
}

/** `m4` stands on the roof slab at the lot centre (its top at y = 0.05). */
export function flatRoof(b: ChunkBuilder, l: LotFrame & { floors: number }, m4: Matrix4, rng: Rng): void {
  const m = b.mm, at = (x: number, y: number, z: number): Matrix4 => m4.clone().multiply(T(x, y, z)), top = 0.05;
  const loc = lotOutlineLocal(l), seen = l.floors <= SEEN_FLOORS;
  const free = (x: number, z: number, r: number): boolean => inPoly(loc, x, z) && polyEdgeDist(loc, x, z) > r;
  if (seen) {
    for (const q of lotBoxesLocal(l)) if (!q.turn) feltStrips(b, m4.clone().multiply(T(q.a, top, q.b)), q.ha, q.hb, rng);
    // Newer patches, tarred over.
    for (let i = 0; i < 3; i++) {
      const x = rng.range(-l.w / 2, l.w / 2), z = rng.range(-l.d / 2, l.d / 2), g = rng.range(1.6, 2.4);
      if (free(x, z, 1.1)) b.box(m.tar, at(x, top + 0.026, z).multiply(new Matrix4().makeRotationY(rng.range(-0.3, 0.3))), rng.range(0.8, 1.8), 0.012, rng.range(0.6, 1.3), [g, g, g]);
    }
  }
  for (let i = 0, n = 2 + rng.int(3); i < n; i++) {
    const x = rng.range(-l.w / 2 + 1, l.w / 2 - 1), z = rng.range(-l.d / 2 + 1, l.d / 2 - 1), h = rng.range(1, 1.5), len = rng.pick([0.8, 1.2, 1.6]), g = rng.range(0.8, 1.05);
    if (!free(x, z, 0.8)) continue;
    b.box(m.brick, at(x, h / 2, z), len, h, 0.56, [g, g * 0.94, g * 0.88]);
    if (!seen) continue;
    b.box(m.stucco, at(x, h + 0.04, z), len + 0.14, 0.09, 0.7, [0.7, 0.68, 0.64]);
    for (let k = 0; k < Math.round(len / 0.4); k++) {
      const pot = rng.range(0.22, 0.38);
      if (rng.next() < 0.85) b.geo(m.stucco, new CylinderGeometry(0.1, 0.13, pot, 7), at(x - len / 2 + 0.2 + k * 0.4, h + 0.08 + pot / 2, z), [0.85, 0.45, 0.32]);
    }
  }
  if (!seen) return;
  // One thing of each kind, where there is room.
  const place = (r: number, build: (x: number, z: number) => void): void => {
    for (let k = 0; k < 4; k++) {
      const x = rng.range(-l.w / 2 + r, l.w / 2 - r), z = rng.range(-l.d / 2 + r, l.d / 2 - r);
      if (free(x, z, r)) return build(x, z);
    }
  };
  place(1, (x, z) => {
    b.box(m.rust, at(x, 0.22, z), 1.0, 0.36, 0.9, [0.9, 0.9, 0.9]);
    // The lid stands open.
    b.box(m.rust, at(x, 0.72, z - 0.52).multiply(new Matrix4().makeRotationX(rng.range(0.15, 0.5))), 1.0, 0.8, 0.05, [1.1, 1.05, 1]);
  });
  for (let i = 0; i < 2; i++) place(0.6, (x, z) => {
    b.geo(m.iron, new CylinderGeometry(0.07, 0.07, 0.5, 6), at(x, 0.3, z), [1.5, 1.45, 1.4]);
    b.geo(m.iron, new CylinderGeometry(0.03, 0.15, 0.1, 6), at(x, 0.6, z), [1.5, 1.45, 1.4]);
  });
  // A crooked TV aerial. Not an occluder: it is far too thin to hide the hero.
  if (rng.next() < 0.75) place(1, (x, z) => b.solid.excludeOccluder(() => {
    const mast = at(x, 0, z).multiply(new Matrix4().makeRotationY(rng.range(0, 6.28))).multiply(new Matrix4().makeRotationZ(rng.range(-0.18, 0.18))), h = rng.range(1.7, 2.4);
    const bar = (y: number, off: number, sx: number, sz: number): void => b.geo(m.iron, new BoxGeometry(sx, 0.025, sz), mast.clone().multiply(T(off, y, 0)), [1.3, 1.3, 1.3]);
    b.geo(m.iron, new CylinderGeometry(0.022, 0.028, h, 5), mast.clone().multiply(T(0, h / 2, 0)), [1.3, 1.3, 1.3]);
    bar(h - 0.08, 0.35, 1.3, 0.025);
    for (let k = 0; k < 5; k++) bar(h - 0.06, -0.2 + k * 0.28, 0.02, 0.7 - k * 0.08);
  }));
}
