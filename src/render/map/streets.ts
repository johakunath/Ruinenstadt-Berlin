// Street ribbons with round joints, street profiles and world-space UV helpers.

import { BufferGeometry, CircleGeometry, Matrix4, Vector3 } from 'three';
import { isWater, type MapDef, onBridge, type Pt, type Street, streetDist } from '../../data/map';
import { BatchSet } from '../batch';
import { TRAM_RAILS, TRAM_SECTION, tramOffsetPoint } from '../tram-rails';
import { TRAM_BRIDGE_DECK } from '../../data/tram';
import type { ChunkBuilder, RGB } from '../map-world';
import type { MapMats } from './mats';
import { surfaceAt } from './ground';
import { DECK_TOP } from './water';

/** Street ribbons with round joints; world-space UVs keep the texture seamless. */
export function buildStreets(m: MapDef, mats: MapMats, chunkOf: (x: number, z: number) => ChunkBuilder): void {
  const tramStreets = { ...m, streets: m.streets.filter(s => s.tram) };
  for (const s of m.streets) {
    const mat = s.kind === 'main' ? mats.asphalt : s.kind === 'path' ? mats.path : mats.cobbles;
    const y = s.kind === 'main' ? 0.025 : s.kind === 'path' ? 0.015 : 0.02;
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt;
      const [bx, bz] = s.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      // Pieces of at most 3 m, so they land in the right chunk and follow banks and hills.
      const pieces = Math.ceil(len / 3);
      for (let p = 0; p < pieces; p++) {
        const t0 = (p / pieces) * len;
        const t1 = ((p + 1) / pieces) * len;
        const x0 = ax + dx * t0;
        const z0 = az + dz * t0;
        const x1 = ax + dx * t1;
        const z1 = az + dz * t1;
        if (isWater(m, (x0 + x1) / 2, (z0 + z1) / 2) && !onBridge(m, (x0 + x1) / 2, (z0 + z1) / 2)) continue;
        const nx = -dz * (s.width / 2);
        const nz = dx * (s.width / 2);
        // On a bridge the ribbon lies on the deck (top at DECK_TOP), never at the deck's own height.
        const v = (x: number, z: number): Vector3 => {
          const br = onBridge(m, x, z);
          return new Vector3(x, y + (br && br.kind !== 'ferry' ? Math.max(surfaceAt(m, x, z), DECK_TOP) : surfaceAt(m, x, z)), z);
        };
        const b = chunkOf((x0 + x1) / 2, (z0 + z1) / 2);
        const batch = b.solid.of(mat);
        // Point on the piece: u along (0..1), w across (-1..1).
        const at = (u: number, w: number): Vector3 => v(x0 + (x1 - x0) * u + nx * w, z0 + (z1 - z0) * u + nz * w);
        // On curved ground one flat quad cuts through the slope (playtest 2026-11-17): where its
        // middle or an edge leaves the ground by more than 1.5 cm, lay it in cells of about a meter.
        const c00 = at(0, -1), c01 = at(0, 1), c11 = at(1, 1), c10 = at(1, -1);
        const flatY = (u: number, w: number): number => { const k = (w + 1) / 2; return (c00.y * (1 - k) + c01.y * k) * (1 - u) + (c10.y * (1 - k) + c11.y * k) * u; };
        const bent = ([[0.5, 0], [0.5, -1], [0.5, 1], [0, 0], [1, 0], [0.25, -0.5], [0.75, 0.5]] as const).some(([u, w]) => Math.abs(at(u, w).y - flatY(u, w)) > 0.015);
        const nu = bent ? Math.max(1, Math.ceil((t1 - t0) / 1)) : 1;
        const nw = bent ? Math.max(1, Math.ceil(s.width / 1)) : 1;
        for (let iu = 0; iu < nu; iu++) for (let iw = 0; iw < nw; iw++) {
          const u0 = iu / nu, u1 = (iu + 1) / nu, w0 = -1 + (2 * iw) / nw, w1 = -1 + (2 * (iw + 1)) / nw;
          // quad() takes counter-clockwise corners seen from above; UVs in world meters.
          batch.quad([at(u0, w0), at(u0, w1), at(u1, w1), at(u1, w0)], [0, 0, 1, 1]);
          fixWorldUv(batch, 4, 4);
        }
        if (s.tram) {
          // Embedded grooved rails: worn steel head, inward flange groove and guard lip,
          // rust at the edges and an asphalt repair seam. No exposed railway sleepers in a street.
          for (const rail of TRAM_RAILS) for (const band of TRAM_SECTION) {
            const off = rail.offset + rail.inward * band.offset;
            const point = (offset: number, t: number): Vector3 => {
              const a = tramOffsetPoint(s.pts, i - 1, offset);
              const c = tramOffsetPoint(s.pts, i, offset);
              const x = a[0] + (c[0] - a[0]) * t;
              const z = a[1] + (c[1] - a[1]) * t;
              const surface = (onBridge(m, x, z) ? Math.max(y, TRAM_BRIDGE_DECK) : y) + (s.profile === 'allee' ? 0.07 : 0);
              return new Vector3(x, surfaceAt(m, x, z) + surface + band.height, z);
            };
            const half = band.width / 2;
            const corners: [Vector3, Vector3, Vector3, Vector3] = [
              point(off + half, t0 / len), point(off - half, t0 / len),
              point(off - half, t1 / len), point(off + half, t1 / len),
            ];
            const material = band.kind === 'seam' ? mats.asphalt : band.kind === 'rust' ? mats.rust
              : band.kind === 'groove' ? mats.rubber : mats.railSteel;
            const tint: RGB = band.kind === 'guard' ? [0.5, 0.47, 0.42] : band.kind === 'seam' ? [0.63, 0.59, 0.54]
              : band.kind === 'head' ? [0.96, 0.98, 1] : [1, 1, 1];
            const railBatch = b.solid.of(material);
            railBatch.quad(corners, [0, 0, 1, 1], [tint]);
            fixWorldUv(railBatch, 4, 4);
          }
        }
        if (s.profile && !onBridge(m, (x0 + x1) / 2, (z0 + z1) / 2, 1)) buildProfile(m, s, mats, b, x0, z0, x1, z1, dx, dz, y, p);
        // Curbs mark the walkable street edge (v2, M11b); not on paths and bridges.
        if (s.kind !== 'path' && !onBridge(m, x0, z0, 1) && !onBridge(m, x1, z1, 1)) {
          const yaw = Math.atan2(dx, dz);
          for (const side of [-1, 1]) {
            const cx = (x0 + x1) / 2 + side * nx * (1 + 0.12 / (s.width / 2));
            const cz = (z0 + z1) / 2 + side * nz * (1 + 0.12 / (s.width / 2));
            if (isWater(m, cx, cz)) continue;
            // A crossing side street must not put a raised curb across the tram rails.
            if (!s.tram && streetDist(tramStreets, cx, cz).d < (t1 - t0) / 2 + 0.12) continue;
            b.box(mats.cobbles, new Matrix4().makeRotationY(yaw).setPosition(cx, surfaceAt(m, cx, cz) + 0.06, cz), 0.24, 0.16, t1 - t0 + 0.02, [0.8, 0.8, 0.78]);
          }
        }
      }
      if (i < s.pts.length - 1 || s.kind === 'path') {
        const disc = new CircleGeometry(s.width / 2, 16);
        disc.rotateX(-Math.PI / 2);
        worldUv(disc, bx, bz, 4);
        chunkOf(bx, bz).solid.of(mat).add(disc, new Matrix4().setPosition(bx, y + 0.001 + surfaceAt(m, bx, bz), bz));
      }
    }
  }
}

/**
 * M11d street profile on one piece (Johannes, 2026-11-17): `haupt` gets dashed lane lines beside the
 * tram and a solid parking line; `allee` a raised grass track with low curbs. Both get paved sidewalks
 * and tree pits (`TREE_PIT`, the trees themselves are lots). Merged quads and boxes, no extra draws.
 */
function buildProfile(m: MapDef, s: Street, mats: MapMats, b: ChunkBuilder, x0: number, z0: number, x1: number, z1: number, dx: number, dz: number, y: number, piece: number): void {
  const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(dx, dz), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const across = (off: number): [number, number] => [cx - dz * off, cz + dx * off];
  const paint = (off: number, w: number, l: number, along = 0): void => {
    const [x, z] = across(off);
    b.box(mats.concrete, new Matrix4().makeRotationY(yaw).setPosition(x + dx * along, surfaceAt(m, x, z) + y + 0.006, z + dz * along), w, 0.01, l, [0.92, 0.9, 0.84]);
  };
  if (s.profile === 'haupt') {
    // Dashed lines (3 m dash, 3 m gap) at the edge of the tram zone, solid lines at the parking lanes.
    if (piece % 2 === 0) for (const side of [-1, 1]) paint(side * 3.1, 0.12, Math.min(3, len));
    for (const side of [-1, 1]) paint(side * (s.width / 2 - 2.2), 0.1, len + 0.02);
  } else {
    const [mx, mz] = across(0);
    b.box(mats.mossy, new Matrix4().makeRotationY(yaw).setPosition(mx, surfaceAt(m, mx, mz) + y + 0.035, mz), 5.2, 0.07, len + 0.02, [0.3, 0.4, 0.22]);
    for (const side of [-1, 1]) {
      const [ex, ez] = across(side * 2.7);
      b.box(mats.cobbles, new Matrix4().makeRotationY(yaw).setPosition(ex, surfaceAt(m, ex, ez) + y + 0.06, ez), 0.18, 0.1, len + 0.02, [0.78, 0.78, 0.76]);
    }
  }
  const sw = s.sidewalk ?? 0;
  if (sw <= 0) return;
  for (const side of [-1, 1]) {
    const [px, pz] = across(side * (s.width / 2 + 0.12 + sw / 2));
    if (isWater(m, px, pz)) continue;
    b.box(mats.cobbles, new Matrix4().makeRotationY(yaw).setPosition(px, surfaceAt(m, px, pz) + 0.04, pz), sw, 0.04, len + 0.02, [0.74, 0.72, 0.68]);
  }
}

/** Rewrites the UVs of the last `count` vertices of a batch to world XZ / scale. */
function fixWorldUv(batch: ReturnType<BatchSet['of']>, count: number, scale: number): void {
  const b = batch as unknown as { positions: number[]; uvs: number[] };
  const n = b.positions.length / 3;
  for (let i = n - count; i < n; i++) {
    b.uvs[i * 2] = (b.positions[i * 3] as number) / scale;
    b.uvs[i * 2 + 1] = (b.positions[i * 3 + 2] as number) / scale;
  }
}

function worldUv(g: BufferGeometry, ox: number, oz: number, scale: number): void {
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + ox) / scale, (pos.getZ(i) + oz) / scale);
}
