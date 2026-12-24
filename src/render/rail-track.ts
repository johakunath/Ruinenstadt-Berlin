// One railway track on a deck or an embankment: ballast with sloped shoulders, sleepers (some rotten away), rails with a
// foot and a worn head, the S-Bahn's covered conductor rail and weeds between the sleepers. Geometry only, in the map's
// shared materials. The frame's +z runs along the track, y = 0 is the surface it lies on.
import { Euler, Matrix4, PlaneGeometry, Vector3 } from 'three';
import type { Rng } from '../sim/math';
import type { RGB } from './batch';
import type { ChunkBuilder } from './map-world';

/** Rail distance from the track's middle, and the top of the rails above the surface. */
export const RAIL_HALF = 0.75, RAIL_TOP = 0.36;
const SPACING = 0.68, BED = 0.16;
const T = (x: number, y: number, z: number, ry = 0, rz = 0): Matrix4 => new Matrix4().makeRotationFromEuler(new Euler(0, ry, rz)).setPosition(x, y, z);
const WEED = new PlaneGeometry(1.1, 0.7).translate(0, 0.33, 0);
const STONE: RGB = [0.85, 0.78, 0.72], EDGE: RGB = [0.5, 0.47, 0.44];

export function layTrack(b: ChunkBuilder, base: Matrix4, len: number, rng: Rng, half = 1.65): void {
  const m = b.mm, at = (x: number, y: number, z: number, ry = 0, rz = 0): Matrix4 => base.clone().multiply(T(x, y, z, ry, rz));
  const p = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyMatrix4(base);
  // Ballast: the flat bed and its two shoulders; the small setts of the cobble texture read as stones at this scale.
  const bed = b.solid.of(m.cobbles), a = -len / 2, c = len / 2, in0 = half - 0.35;
  bed.quad([p(-in0, BED, c), p(in0, BED, c), p(in0, BED, a), p(-in0, BED, a)], [0, 0, in0 * 1.6, len * 0.8], [STONE]);
  for (const s of [-1, 1]) {
    const q: [Vector3, Vector3, Vector3, Vector3] = s > 0 ? [p(half, 0, c), p(half, 0, a), p(in0, BED, a), p(in0, BED, c)] : [p(-half, 0, a), p(-half, 0, c), p(-in0, BED, c), p(-in0, BED, a)];
    bed.quad(q, [0, 0, len * 0.8, 0.35], [EDGE, EDGE, STONE, STONE]);
  }
  const n = Math.max(1, Math.round(len / SPACING));
  for (let i = 0; i < n; i++) {
    if (rng.next() < 0.05) continue;
    const g = rng.range(0.55, 0.95), z = a + ((i + 0.5) * len) / n;
    b.box(m.wood, at(rng.range(-0.04, 0.04), BED + 0.04, z, rng.range(-0.03, 0.03)), 2.3, 0.12, 0.25, [0.62 * g, 0.52 * g, 0.44 * g]);
  }
  for (const s of [-1, 1]) {
    b.box(m.rust, at(s * RAIL_HALF, BED + 0.115, 0), 0.15, 0.03, len, [0.6, 0.48, 0.42]);
    b.box(m.railSteel, at(s * RAIL_HALF, BED + 0.165, 0), 0.07, 0.07, len, [0.78, 0.7, 0.64]);
  }
  // Conductor rail under its board on the outer side.
  b.box(m.wood, at(half - 0.3, BED + 0.25, 0), 0.2, 0.04, len, [0.5, 0.42, 0.34]);
  for (let z = a + 1; z < c; z += 3.4) b.box(m.iron, at(half - 0.3, BED + 0.12, z), 0.06, 0.24, 0.1, [0.5, 0.48, 0.46]);
  for (let z = a + rng.range(0.4, 2); z < c; z += rng.range(1.2, 4.2)) {
    const x = rng.range(-half + 0.2, half - 0.5), k = rng.range(0.45, 1), warm = rng.next();
    for (let i = 0; i < 2; i++) b.cards.of(m.frond).add(WEED, at(x, BED, z, warm * 6 + (i * Math.PI) / 2).multiply(new Matrix4().makeScale(k, k, k)), [0.75 + 0.45 * warm, 0.95, 0.5]);
  }
}
