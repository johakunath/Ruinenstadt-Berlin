// U-Bahn floor: ballast under the two tracks, and station platforms laid with green tiles and a yellow tiled edge
// (`docs/style/ubahn.png`). Flat on the walk plane; geometry in the map's shared materials, merged per chunk.
import { Matrix4, OctahedronGeometry, Vector3 } from 'three';
import type { Pt } from '../../data/map';
import { TUNNEL_TRACK } from '../../data/tunnel';
import type { Rng } from '../../sim/math';
import type { RGB } from '../batch';
import type { ChunkBuilder } from '../map-world';
import { valueNoise } from './patch-noise';

/** Half width of one ballast strip and its height; the sleepers (top at 0.06) stick out of it. */
export const BED = { half: 1.62, y: 0.035 } as const;
const STEP = 1.4, ROW = [-1, -0.8, 0.8, 1] as const;
const STONE = new OctahedronGeometry(1, 0);

/** Ballast along one straight piece of the track tube, with a loose uneven edge and single stones beside it. */
export function layBallast(chunkOf: (x: number, z: number) => ChunkBuilder, a: Pt, b: Pt, rng: Rng): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, n = Math.max(1, Math.round(len / STEP));
  // Pieces overlap a little at the bends, so no gap opens there.
  for (const off of TUNNEL_TRACK.tracks) {
    // World point `d` along and `o` across (towards +x of the tube frame), as the rails are laid.
    const at = (d: number, o: number, y: number): Vector3 => new Vector3(a[0] + ux * d + uz * (off + o), y, a[1] + uz * d - ux * (off + o));
    const row = (k: number): Array<{ p: Vector3; c: RGB }> => ROW.map((w) => {
      const d = -0.12 + (k / n) * (len + 0.24), edge = Math.abs(w) === 1, q = at(d, w * BED.half, 0);
      const wide = edge ? 1 + (valueNoise(q.x * 0.9, q.z * 0.9 + (w > 0 ? 40 : 0)) - 0.35) * 0.45 : 1, g = 0.72 + 0.4 * valueNoise(q.x * 0.35 + 7, q.z * 0.35), rust = edge ? 0 : 0.08;
      const p = at(d, w * BED.half * wide, edge ? 0.012 : BED.y);
      return { p, c: edge ? [0.34 * g, 0.31 * g, 0.28 * g] : [(0.92 + rust) * g, 0.82 * g, 0.72 * g] };
    });
    for (let k = 0; k < n; k++) {
      const r0 = row(k), r1 = row(k + 1), mid = at(((k + 0.5) / n) * len, 0, 0), batch = chunkOf(mid.x, mid.z), bed = batch.solid.of(batch.mm.cobbles);
      for (let i = 0; i < 3; i++) {
        const u0 = ROW[i]! * BED.half * 0.85, u1 = ROW[i + 1]! * BED.half * 0.85, v0 = (k / n) * len * 0.85, v1 = ((k + 1) / n) * len * 0.85;
        bed.quad([r1[i]!.p, r1[i + 1]!.p, r0[i + 1]!.p, r0[i]!.p], [u0, v1, u1, v0], [r1[i]!.c, r1[i + 1]!.c, r0[i + 1]!.c, r0[i]!.c]);
      }
      for (let s = 0; s < 2; s++) {
        const o = (rng.next() < 0.5 ? -1 : 1) * BED.half * rng.range(0.7, 1.35), r = rng.range(0.06, 0.16), g = rng.range(0.6, 1.05), p = at(((k + rng.next()) / n) * len, o, r * 0.4);
        batch.geo(batch.mm.stucco, STONE, new Matrix4().makeRotationY(rng.range(0, 6)).setPosition(p).scale(new Vector3(r * 1.3, r * 0.8, r)), [g * 0.62, g * 0.58, g * 0.54]);
      }
    }
  }
}

/** One platform strip: `m` lies in its middle (z along the track, +x away from it), `w` wide and `len` long. */
export function layPlatform(b: ChunkBuilder, m: Matrix4, w: number, len: number, rng: Rng): void {
  const M = b.mm, T = 0.55, nx = Math.max(1, Math.round(w / T)), nz = Math.max(1, Math.round(len / T)), sx = w / nx, sz = len / nz, gap = 0.015;
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyMatrix4(m);
  // The bed of mortar shows in the joints and where tiles are gone.
  const flat = b.solid.of(M.stucco), glazed = b.solid.of(M.enamel);
  flat.quad([at(-w / 2, 0.066, len / 2), at(w / 2, 0.066, len / 2), at(w / 2, 0.066, -len / 2), at(-w / 2, 0.066, -len / 2)], [0, 0, w * 0.5, len * 0.5], [[0.3, 0.29, 0.26]]);
  const seed = rng.range(0, 500);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = -w / 2 + (i + 0.5) * sx, z = -len / 2 + (k + 0.5) * sz, worn = valueNoise(x * 0.5 + seed, z * 0.5);
    if (worn > 0.74 && rng.next() < 0.75 || rng.next() < 0.015) continue;
    // Dark green and grey-green in a loose chequer, trodden pale in patches.
    const g = ((i + k) % 2 ? 0.62 : 0.47) * rng.range(0.88, 1.1) * (0.8 + 0.4 * worn), hx = sx / 2 - gap, hz = sz / 2 - gap, u = rng.next(), v = rng.next(), y = 0.082 + rng.range(-0.004, 0.004);
    glazed.quad([at(x - hx, y, z + hz), at(x + hx, y, z + hz), at(x + hx, y, z - hz), at(x - hx, y, z - hz)], [u, v, u + 0.12, v + 0.12], [[g * 0.74, g * 0.9, g * 0.8]]);
  }
}

/** The yellow tiled edge of a platform; `m` lies in the middle of the edge. */
export function layEdge(b: ChunkBuilder, m: Matrix4, len: number, rng: Rng): void {
  const M = b.mm, n = Math.max(1, Math.round(len / 0.5)), l = len / n;
  b.box(M.stucco, m.clone().multiply(new Matrix4().makeTranslation(0, 0.035, 0)), 0.42, 0.07, len, [0.42, 0.4, 0.36]);
  for (let k = 0; k < n; k++) {
    if (rng.next() < 0.07) continue;
    const g = rng.range(0.7, 1.08), rot = rng.next() < 0.1 ? rng.range(-0.08, 0.08) : 0;
    b.box(M.enamel, m.clone().multiply(new Matrix4().makeRotationY(rot).setPosition(rng.range(-0.008, 0.008), 0.055, -len / 2 + (k + 0.5) * l)), 0.35, 0.1, l - 0.025, [1.05 * g, 0.72 * g, 0.2 * g]);
  }
}
