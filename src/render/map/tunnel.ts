// M19 tunnel map: tunnel shell, platforms and track bed.

import { Box3, Matrix4, Vector3 } from 'three';
import { lineDist, type MapDef } from '../../data/map';
import { Rng } from '../../sim/math';
import { lineTint } from '../tunnel-view';
import { trackRails, TUNNEL_TRACK, tunnelWalls, type TunnelWall } from '../../data/tunnel';
import { tunnelBoxGeo } from '../tunnel-textures';
import { buildProp } from '../world';
import type { ChunkBuilder, RGB } from '../map-world';
import type { MapMats } from './mats';
import { layBallast, layEdge, layPlatform } from './track-bed';

// ---------------------------------------------------------------- M19 tunnel

/** A wall between the camera (south) and the floor: it stays low, so nobody walks unseen behind it. */
export const facesCamera = (w: Pick<TunnelWall, 'nz'>): boolean => w.nz > 0.7;
const H = 4.6;
// M20: a thin divider between two tubes (the bypass beside the collapse) stays low, so the camera sees over it.
const LOW = 1.4;
export const wallHeight = (w: Pick<TunnelWall, 'nz' | 'low'>): number => (w.low || facesCamera(w) ? LOW : H);
const lampAt = (run: number, side: number): boolean => (run + (side > 0 ? 6 : 0)) % 12 === 0;
const coldLamp = (run: number): boolean => ((run / 12) | 0) % 3 === 1;

/**
 * Tunnel walls along both edges of every tube (open where another tube joins), thick enough that the
 * camera sees rock beyond, with a tiled band on station walls; two tracks with sleepers on the track
 * bed and tiled platforms beside it in stations. Cost: merged boxes per chunk, no extra lights.
 */
export function buildTunnel(m: MapDef, mats: MapMats, chunkOf: (x: number, z: number) => ChunkBuilder): void {
  const stripe = lineTint(m.tunnel!.color);
  const T = m.tunnel!;
  const wallBoxes = new Map<string, { b: ChunkBuilder; box: Box3 }>();
  // Playtest 2026-11-20: walls from `tunnelWalls`, the same flat-ended tubes the walk grid uses, so no
  // floor runs on without a wall (station ends, the room off the last passage) and no wall stands on floor.
  const flood = T.flood;
  for (const w of tunnelWalls(T.tubes)) {
    const t = T.tubes[w.tube]!, yaw = Math.atan2(w.ux, w.uz), { nx, nz, thick } = w;
    // 2026-12-02: an end wall on the camera side (a side passage running south) stays low too; at full
    // height it hid the last metres of the passage and the cache in it behind a dark block.
    // K10: the same for the side walls: 4.6 m of rock hid a strip of floor as wide, often with the hero in it.
    const front = facesCamera(w), h = wallHeight(w);
    const b = chunkOf(w.x, w.z);
    const rot = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    // The top cap overhangs the (swollen) face; a shared divider's cap stops at its half of the rock.
    const cap = (tint: RGB): void => {
      const lip = -w.bump / 2 - 0.2, back = thick + (w.shared ? 0 : 0.2), co = (lip + back) / 2;
      b.box(mats.concrete, rot(w.x + nx * co, h + 0.05, w.z + nz * co), back - lip, 0.1, w.len + 0.04, tint);
      // Wide rock kept low: only a light coping along the floor, the rest stays dark.
      if (front && !w.low) b.box(mats.concrete, rot(w.x + nx * (lip + 0.22), h + 0.1, w.z + nz * (lip + 0.22)), 0.5, 0.14, w.len + 0.02, [0.4, 0.38, 0.35]);
    };
    if (w.side === 0 || w.fill) {
      // End walls (playtest 2026-11-18: a tube end that joins no other tube) and bend wedges: plain rock faces.
      const mx = w.x + nx * thick / 2, mz = w.z + nz * thick / 2;
      b.solid.captureOccluder(() => b.box(mats.concrete, rot(mx, h / 2, mz), thick, h, w.len + 0.04, w.fill ? [0.4, 0.38, 0.36] : [0.38, 0.36, 0.34]));
      cap(w.low ? [0.3, 0.29, 0.27] : [0.08, 0.08, 0.09]);
      b.shadowBox(rot(mx, h / 2, mz), thick, h, w.len);
      if (w.side !== 0 || w.len < 2) continue;
      // Rubble along the foot, and on a closed side passage or bypass end fallen planks (render only, so no crate that looks breakable).
      const rng = new Rng(Math.round(w.x * 31 + w.z * 17));
      const n = Math.max(2, Math.round(w.len / 2.5));
      for (let i = 0; i < n; i++) {
        const across = ((i + 0.5) / n - 0.5) * w.len * 0.9, back = rng.range(0, 0.6);
        buildProp(b, { kind: 'rubble', x: w.x + w.ux * across - nx * back, z: w.z + w.uz * across - nz * back, rot: rng.range(0, 6.28), size: rng.range(1.3, 2.2) }, rng);
      }
      if (w.whole && (t.kind === 'branch' || t.kind === 'bypass')) {
        const x = w.x - nx * 0.8 + w.ux * w.len * 0.25, z = w.z - nz * 0.8 + w.uz * w.len * 0.25;
        buildProp(b, { kind: 'planks', x, z, rot: rng.range(0, 6.28), size: 1.2 }, rng);
      }
      continue;
    }
    const side = w.side, run = w.run, bump = w.bump;
    // Playtest 2026-11-18: uneven walls. The face swells by up to 0.3 m (two slow waves along the
    // tube), the tint drifts, damp darkens the foot; ribs, refuge niches, a cable tray and wall lamps
    // break the run. Cost: boxes in the existing tunnel materials, merged per chunk; lamps feed the fixed pool.
    const u = run + side * 37 + t.width * 3;
    const tone = 0.86 + 0.14 * Math.sin(u * 0.21) + 0.06 * Math.sin(u * 1.37);
    const mx = w.x + nx * (thick - bump) / 2, mz = w.z + nz * (thick - bump) / 2;
    const fx = w.x - nx * bump, fz = w.z - nz * bump;
    const onFace = (o: number, y: number): Matrix4 => rot(fx - nx * o, y, fz - nz * o);
    const segment = (run - 1) % 4;
    const variant = (Math.floor((run - 1) / 4) + (side > 0 ? 1 : 0)) % 3;
    const L = w.len + 0.04;
    // Playtest 2026-11-18: characters behind a tunnel wall get their contour. One mask box per 8 m of wall and chunk.
    const occKey = `${w.tube}:${side}:${(run / 8) | 0}`, occ = wallBoxes.get(occKey);
    const occBox = b.solid.captureOccluder(() => b.geo(mats.concrete, tunnelBoxGeo(thick + bump, h, L, variant, segment, true), rot(mx, h / 2, mz), [0.42 * tone, 0.4 * tone, 0.38 * tone]), occ?.b === b ? occ.box : undefined);
    if (occBox) wallBoxes.set(occKey, { b, box: occBox });
    if (h === H && t.kind !== 'station') {
      const niche = run % 8 !== 0 && run % 29 === 14;
      // Damp foot; darker and higher where the flooded stretch laps at the wall (it was a loose strip that
      // stood free at the station cap). Playtest 2026-11-20: not on a niche, whose dark recess shared its
      // front plane (0.025 m off the face) and flickered black.
      const axis = flood ? lineDist(flood.pts, w.x - nx * t.width / 2, w.z - nz * t.width / 2) : Infinity;
      if (!niche) {
        if (axis < 0.6) b.box(mats.concrete, onFace(0.01, 0.45), 0.03, 0.9, L, [0.14, 0.17, 0.17]);
        else b.box(mats.concrete, onFace(0.01, 0.35), 0.03, 0.7, L, [0.2, 0.21, 0.19]);
      }
      if (run % 8 === 0) b.box(mats.concrete, onFace(0.15, H / 2), 0.3, H, Math.min(0.55, L), [0.5 * tone, 0.48 * tone, 0.45 * tone]);
      else if (niche) {
        // Refuge niche: a dark recess with a light frame.
        b.box(mats.dark, onFace(0.015, 1.05), 0.02, 2.1, Math.min(1.0, L));
        b.box(mats.concrete, onFace(0.03, 2.18), 0.05, 0.12, Math.min(1.2, L + 0.16), [0.6, 0.58, 0.54]);
      }
      // Cable tray on brackets along the wall.
      b.box(mats.iron, onFace(0.1, 2.05), 0.16, 0.05, L, [0.24, 0.24, 0.22]);
      b.box(mats.rubber, onFace(0.1, 2.12), 0.12, 0.09, L, [0.12, 0.12, 0.12]);
      if (run % 2 === 0) b.box(mats.iron, onFace(0.08, 2.0), 0.16, 0.12, 0.05, [0.3, 0.3, 0.28]);
      // U-Bahn tunnel lamp: a caged bulkhead light on the wall, every 12 m, alternating sides and shades.
      if ((t.kind === 'track' || t.kind === 'bypass') && lampAt(run, side)) {
        const cold = coldLamp(run);
        b.box(mats.iron, onFace(0.08, 2.75), 0.16, 0.3, 0.42, [0.2, 0.2, 0.2]);
        b.box(mats.lampGlass, onFace(0.17, 2.75), 0.04, 0.2, 0.32, cold ? [1.2, 1.5, 1.8] : [1.7, 1.25, 0.55]);
        b.light(new Vector3(fx - nx * 0.5, 2.6, fz - nz * 0.5), cold ? 0xd8ecff : 0xffb060, 18, 10, 0.02, 4.5, { yaw: Math.atan2(-nx, -nz), stretch: 1.3, reach: 1.6, halo: 0.3 });
      }
    }
    cap(w.low ? [0.3, 0.29, 0.27] : [0.08, 0.08, 0.09]);
    b.shadowBox(rot(mx, h / 2, mz), thick, h, L);
    if (front && !w.low && (t.kind === 'track' || t.kind === 'bypass') && lampAt(run, side)) {
      // The wall lamp of the high walls, here on the coping (same place, colour and light).
      const cold = coldLamp(run);
      b.box(mats.iron, onFace(-0.16, h + 0.3), 0.18, 0.28, 0.42, [0.2, 0.2, 0.2]);
      b.box(mats.lampGlass, onFace(-0.16, h + 0.33), 0.2, 0.18, 0.32, cold ? [1.2, 1.5, 1.8] : [1.7, 1.25, 0.55]);
      b.light(new Vector3(fx - nx * 0.5, 2.2, fz - nz * 0.5), cold ? 0xd8ecff : 0xffb060, 18, 10, 0.02, 4.5, { yaw: Math.atan2(-nx, -nz), stretch: 1.3, reach: 1.6, halo: 0.3 });
    }
    if (t.kind === 'station' && !front) {
      // Tiled band at eye height (cream tiles), as on the old S-Bahn halls; M20: a stripe in the line color.
      const band = (width: number, height: number, offset: number, y: number, tint: RGB): void => {
        b.geo(mats.concrete, tunnelBoxGeo(width, height, L, 3, segment, true), onFace(offset, y), tint);
      };
      band(0.08, 1.8, 0.01, 1.6, [0.86, 0.82, 0.7]);
      band(0.1, 0.24, 0.02, 2.25, stripe);
    }
  }
  for (const t of T.tubes) {
    for (let i = 1; i < t.pts.length; i++) {
      const [ax, az] = t.pts[i - 1]!, [bx, bz] = t.pts[i]!, len = Math.hypot(bx - ax, bz - az);
      if (len < 0.01) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len, yaw = Math.atan2(ux, uz);
      if (t.kind === 'track') {
        layBallast(chunkOf, t.pts[i - 1]!, t.pts[i]!, new Rng(Math.round(ax * 7 + az * 3) >>> 0));
        // Two tracks (`TUNNEL_TRACK`, shared with the stopped train): 1.435 m gauge, sleepers every 0.7 m.
        const R = TUNNEL_TRACK;
        for (const r of trackRails([t.pts[i - 1]!, t.pts[i]!])) {
          chunkOf(r.x, r.z).box(mats.railSteel, new Matrix4().makeRotationY(r.yaw).setPosition(r.x, R.railTop - R.railHeight / 2, r.z), R.headWidth, R.railHeight, r.len + 0.05, [0.7, 0.68, 0.64]);
        }
        for (const off of R.tracks) {
          for (let d = 0.35; d < len; d += 0.7) {
            const x = ax + ux * d + uz * off, z = az + uz * d - ux * off;
            chunkOf(x, z).box(mats.trunk, new Matrix4().makeRotationY(yaw).setPosition(x, 0.03, z), 2.4, 0.06, 0.22, [0.5, 0.42, 0.36]);
          }
        }
      }
      if (t.kind === 'station') {
        // Platforms: tiled strips between the track bed and the station wall.
        for (const side of [-1, 1]) {
          const inner = 6.5, outer = t.width / 2 - 0.1, w = outer - inner, mid = (inner + outer) / 2;
          const x = (ax + bx) / 2 + uz * mid * side, z = (az + bz) / 2 - ux * mid * side;
          layPlatform(chunkOf(x, z), new Matrix4().makeRotationY(yaw).setPosition(x, 0, z), w, len, new Rng(Math.round(x * 5 + z) >>> 0));
          const ex = (ax + bx) / 2 + uz * (inner + 0.2) * side, ez = (az + bz) / 2 - ux * (inner + 0.2) * side;
          layEdge(chunkOf(ex, ez), new Matrix4().makeRotationY(yaw).setPosition(ex, 0, ez), len, new Rng(Math.round(ex * 5 + ez) >>> 0));
        }
      }
    }
  }
}
