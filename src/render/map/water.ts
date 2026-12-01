// Water side of a map: quay walls, moored boats, the ferry boat and fixed bridges.

import { Group, Matrix4, Vector3 } from 'three';
import { FERRY, type FerryLane } from '../../sim/ferry';
import { BED_Y, isQuay, isWater, isWaterPlain, type MapDef, onBridge, type Pt, WATER_Y } from '../../data/map';
import { Rng } from '../../sim/math';
import { buildProp } from '../world';
import { ChunkBuilder, type RGB } from '../map-world';
import type { MapMats } from './mats';

/**
 * Stone quays where a bank runs through cobbles or asphalt areas (natural banks wobble, `isWater`).
 * The wall reaches 1.5 m into the land so it covers the ground mesh's slope down to the riverbed.
 */
export function buildQuays(m: MapDef, mats: MapMats, chunkOf: (x: number, z: number) => ChunkBuilder): void {
  const edges: Array<{ pts: readonly Pt[]; off: number }> = [];
  for (const r of m.rivers) for (const side of [-1, 1]) edges.push({ pts: r.pts, off: (side * r.width) / 2 });
  for (const lake of m.lakes) edges.push({ pts: [...lake, lake[0] as Pt], off: 0 });
  const STEP = 2;
  for (const e of edges) {
    for (let i = 1; i < e.pts.length; i++) {
      const [ax, az] = e.pts[i - 1] as Pt;
      const [bx, bz] = e.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.1) continue;
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      const n = Math.ceil(len / STEP);
      for (let k = 0; k < n; k++) {
        const t = ((k + 0.5) / n) * len;
        const x = ax + dx * t - dz * e.off;
        const z = az + dz * t + dx * e.off;
        // Water side: the normal whose short step lands in (authored) water.
        let wx = -dz;
        let wz = dx;
        if (!isWaterPlain(m, x + wx, z + wz)) {
          wx = dz;
          wz = -dx;
          if (!isWaterPlain(m, x + wx, z + wz)) continue;
        }
        if (isWaterPlain(m, x - wx * 1.2, z - wz * 1.2)) continue; // a junction, water on both sides
        if (!isQuay(m, x - wx, z - wz) || onBridge(m, x, z, 1)) continue;
        const piece = len / n + 0.05;
        const yaw = Math.atan2(dx, dz);
        const at = (o: number, y: number): Matrix4 => new Matrix4().makeRotationY(yaw).setPosition(x - wx * o, y, z - wz * o);
        const b = chunkOf(x, z);
        // M11d: the wall runs from the bed to the coping, 1.7 m above the water; a dark wet band at the waterline.
        b.box(mats.cobbles, at(0.6, (BED_Y + 0.06) / 2), 1.8, 0.06 - BED_Y, piece, [0.5, 0.48, 0.45]);
        b.box(mats.cobbles, at(-0.31, WATER_Y + 0.25), 0.04, 0.5, piece, [0.22, 0.25, 0.22]);
        b.box(mats.cobbles, at(-0.05, 0.08), 0.5, 0.12, piece, [0.85, 0.82, 0.76]);
      }
    }
  }
}

/**
 * M11d: wrecked and moored boats along the banks (rowing boats, small motor boats, a half-sunk one,
 * a capsized hull). Seeded; never near bridges, the ferry lane or the map edge. Render only: the
 * water already blocks.
 */
export function buildBoats(m: MapDef, mats: MapMats, chunkOf: (x: number, z: number) => ChunkBuilder): void {
  const rng = new Rng(m.seed * 13 + 5);
  const edges: Array<{ pts: readonly Pt[]; off: number }> = [];
  for (const r of m.rivers) for (const side of [-1, 1]) edges.push({ pts: r.pts, off: (side * r.width) / 2 });
  for (const lake of m.lakes) edges.push({ pts: [...lake, lake[0] as Pt], off: 0 });
  const placed: Array<[number, number]> = [];
  const B = m.bounds;
  const COLORS: RGB[] = [[1.2, 1.18, 1.1], [0.45, 0.6, 1.0], [1.1, 0.45, 0.35], [0.5, 0.85, 0.6], [1.15, 0.95, 0.4]];
  for (const e of edges) {
    for (let i = 1; i < e.pts.length; i++) {
      const [ax, az] = e.pts[i - 1] as Pt, [bx, bz] = e.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.1) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let t = 2; t < len - 2; t += 2) {
        if (rng.next() > 0.07) continue;
        const ex = ax + dx * t - dz * e.off, ez = az + dz * t + dx * e.off;
        // Into the water by 2.2 m on whichever side is wet.
        let wx = -dz, wz = dx;
        if (!isWater(m, ex + wx * 2.2, ez + wz * 2.2)) { wx = dz; wz = -dx; }
        const x = ex + wx * 2.2, z = ez + wz * 2.2;
        if (!isWater(m, x, z) || !isWater(m, x + dx * 2.6, z + dz * 2.6) || !isWater(m, x - dx * 2.6, z - dz * 2.6)) continue;
        if (x < B.minX + 4 || x > B.maxX - 4 || z < B.minZ + 4 || z > B.maxZ - 4) continue;
        if (m.bridges.some((br) => Math.hypot(x - br.x, z - br.z) < br.len / 2 + 5)) continue;
        if (placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < 16)) continue;
        placed.push([x, z]);
        const kind = rng.int(4), c = COLORS[rng.int(COLORS.length)]!;
        const yaw = Math.atan2(dx, dz) + rng.range(-0.25, 0.25);
        const sunk = kind === 2, capsized = kind === 3;
        const roll = capsized ? Math.PI : sunk ? rng.range(0.2, 0.35) : rng.range(-0.06, 0.06);
        const y = WATER_Y + (capsized ? 0.15 : sunk ? -0.35 : 0.05);
        const base = new Matrix4().makeRotationY(yaw).multiply(new Matrix4().makeRotationX(sunk ? 0.18 : 0)).multiply(new Matrix4().makeRotationZ(roll)).setPosition(x, y, z);
        const f = (px: number, py: number, pz: number, ry = 0): Matrix4 => base.clone().multiply(new Matrix4().makeRotationY(ry).setPosition(px, py, pz));
        const L = kind === 1 ? 5.2 : 3.8, W = kind === 1 ? 1.9 : 1.4;
        const b = chunkOf(x, z);
        // Hull: sides and stern as boxes, a pointed bow, plank seats; motor boats get a small cabin.
        b.box(mats.carPaint, f(0, 0.05, -0.3), W, 0.6, L - 1.2, c);
        b.box(mats.carPaint, f(0, 0.05, L / 2 - 0.9, Math.PI / 4), W / Math.SQRT2, 0.6, W / Math.SQRT2, c);
        b.box(mats.darkWood, f(0, 0.32, -0.3), W - 0.2, 0.05, L - 1.4, [0.7, 0.6, 0.5]);
        b.box(mats.carPaint, f(0, -0.2, -0.2), W - 0.2, 0.2, L - 1.0, [0.35, 0.3, 0.28]);
        if (kind === 1) {
          b.box(mats.carPaint, f(0, 0.75, 0.2), W - 0.4, 0.8, 1.6, [1.2, 1.18, 1.1]);
          b.box(mats.carGlass, f(0, 0.9, 1.02), W - 0.5, 0.35, 0.04);
          b.box(mats.iron, f(0, 0.3, -L / 2 + 0.55), 0.35, 0.7, 0.35);
        } else if (!capsized) {
          for (const sz of [-0.9, 0.5]) b.box(mats.wood, f(0, 0.4, sz), W - 0.15, 0.06, 0.28);
          b.box(mats.wood, f(0.5, 0.45, -0.2, 0.3), 0.06, 0.04, 2.4, [0.8, 0.7, 0.55]);
        }
      }
    }
  }
}

/** The ferry boat at its own origin, deck top at y 0, length along local Z. */
function buildFerryBoat(mats: MapMats, width: number): Group {
  const b = new ChunkBuilder(mats);
  const L = FERRY.boat;
  // Hull down past the waterline (M11d: the water lies 1.7 m below the deck).
  b.box(mats.rust, new Matrix4().setPosition(0, -1.2, 0), width + 0.4, 2.2, L - 0.6, [0.75, 0.6, 0.5]);
  b.box(mats.rust, new Matrix4().setPosition(0, -0.35, 0), width + 0.6, 0.25, L, [0.9, 0.85, 0.8]);
  b.box(mats.wood, new Matrix4().setPosition(0, -0.06, 0), width, 0.12, L, [1.25, 1.12, 0.95]);
  for (const side of [-1, 1]) {
    // Rails along both long sides, open at the bow and the stern.
    b.box(mats.iron, new Matrix4().setPosition(side * (width / 2 + 0.1), 0.95, 0), 0.07, 0.07, L - 0.4, [1.3, 1.25, 1.1]);
    for (let z = -L / 2 + 0.3; z <= L / 2 - 0.3; z += 1.2) b.box(mats.iron, new Matrix4().setPosition(side * (width / 2 + 0.1), 0.48, z), 0.06, 0.95, 0.06, [1.3, 1.25, 1.1]);
    // Ramps hinged at both ends.
    b.box(mats.iron, new Matrix4().makeRotationX(side * 0.12).setPosition(0, -0.02, side * (L / 2 + 0.3)), width - 0.4, 0.08, 0.7, [0.8, 0.8, 0.75]);
  }
  // Small wheelhouse hanging over the side, out of the walkway.
  b.box(mats.stucco, new Matrix4().setPosition(width / 2 + 1.1, 1.0, 1.2), 1.8, 2.0, 2.4, [1.05, 1.0, 0.95]);
  b.box(mats.rust, new Matrix4().setPosition(width / 2 + 1.1, 2.08, 1.2), 2.2, 0.16, 2.8, [0.6, 0.45, 0.35]);
  b.box(mats.rust, new Matrix4().setPosition(width / 2 + 1.1, -1.1, 1.2), 2.0, 2.1, 2.8, [0.75, 0.6, 0.5]);
  const g = new Group();
  for (const mesh of b.solid.meshes()) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

/** Top of a fixed bridge deck over the ground plane. */
export const DECK_TOP = 0.05;

export function buildBridges(m: MapDef, chunkOf: (x: number, z: number) => ChunkBuilder, boats: Array<{ lane: FerryLane; group: Group }>): void {
  for (const br of m.bridges) {
    const b = chunkOf(br.x, br.z);
    const mats = b.mm;
    const base = new Matrix4().makeRotationY(br.rot).setPosition(br.x, 0, br.z);
    const local = (x: number, y: number, z: number): Matrix4 => base.clone().multiply(new Matrix4().setPosition(x, y, z));
    if (br.kind === 'ferry') {
      // Two wooden piers on posts; the boat itself moves (`buildFerryBoat`, `World.sync`).
      const pl = FERRY.pier + 0.5;
      for (const end of [-1, 1]) {
        const c = end * (br.len / 2 - pl / 2);
        // Top 4 cm over the ground: flush with it, the planks z-fought the bank grass (Grünau, playtest 2026-11-18).
        b.box(mats.wood, local(0, -0.06, c), br.width, 0.2, pl, [1.15, 1.05, 0.9]);
        for (const side of [-1, 1]) {
          for (const z of [c - pl / 2 + 0.3, c + pl / 2 - 0.3]) b.box(mats.wood, local(side * (br.width / 2 - 0.2), (BED_Y - 0.1) / 2, z), 0.3, -BED_Y - 0.1, 0.3, [0.55, 0.5, 0.45]);
          b.box(mats.iron, local(side * (br.width / 2 + 0.05), 0.5, c), 0.06, 0.06, pl);
          b.box(mats.iron, local(side * (br.width / 2 + 0.05), 0.25, c - pl / 2 + 0.2), 0.06, 0.5, 0.06);
        }
      }
      boats.push({ lane: br, group: buildFerryBoat(mats, br.width) });
      continue;
    }
    // Deck (top flush with the ground) on a stone body, piers down to the bed, abutments closing both
    // banks under the bridge heads (M11d: no ground sheet or gap beside the deck), railing, lamps.
    b.box(mats.cobbles, local(0, DECK_TOP - 0.25, 0), br.width, 0.5, br.len, [0.75, 0.72, 0.7]);
    b.box(mats.stucco, local(0, -0.85, 0), br.width + 0.8, 0.8, br.len, [0.5, 0.5, 0.47]);
    for (const end of [-1, 1]) b.box(mats.stucco, local(0, (BED_Y + 0.05) / 2, end * (br.len / 2 - 1.2)), br.width + 1.4, 0.05 - BED_Y, 2.4, [0.48, 0.47, 0.44]);
    for (const side of [-1, 1]) {
      b.box(mats.stucco, local(side * (br.width / 2 + 0.2), 0.05, 0), 0.4, 0.6, br.len, [0.55, 0.55, 0.52]);
      b.box(mats.iron, local(side * (br.width / 2 + 0.2), 1.05, 0), 0.08, 0.08, br.len);
      for (let z = -br.len / 2 + 0.6; z < br.len / 2; z += 1.2) b.box(mats.iron, local(side * (br.width / 2 + 0.2), 0.7, z), 0.05, 0.7, 0.05);
      // Arch piers in the water.
      for (const z of [-br.len / 4, br.len / 4]) b.box(mats.stucco, local(side * (br.width / 2 - 0.6), (BED_Y - 1.25) / 2, z), 1.2, -1.25 - BED_Y, 1.6, [0.45, 0.45, 0.42]);
    }
    if (br.len > 15) {
      for (const [side, z] of [[-1, -br.len / 4], [1, br.len / 4]] as Array<[number, number]>) {
        const p = new Vector3(side * (br.width / 2 + 0.2), 0, z).applyMatrix4(base);
        buildProp(b, { kind: 'lantern', x: p.x, z: p.z, rot: 0, size: 1 }, new Rng(3));
      }
    }
  }
}
