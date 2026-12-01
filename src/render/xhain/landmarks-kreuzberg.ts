// Xhain (M15) landmarks: Bethanien, Rauch-Haus, NKZ, watchtower BT-11, Görlitzer Bahnhof ruin and its yard.
import { type BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, Matrix4, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { type Landmark, type Lot, areaAt } from '../../data/map';
import { Rng } from '../../sim/math';
import { FLOOR_H, GROUND_H, PARAPET, Run, buildProp } from '../world';
import { type ChunkBuilder, blockFacades, buildAltbauLot, gableEnds, gableRoof, lm, lp, walls } from '../map-world';
import { type Ctx, type RGB, archGeo, archOpening, banner, cached, ringGeo, sign, sub, tag } from './helpers';
import { BANNER, SIGN } from './mats';

/** Bethanien: long yellow-brick hospital, slate roof, two slim towers flanking the entrance on the visible (south) side. */
export function buildBethanien(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  const M = c.mm, X = c.X, W = l.hx * 2, D = l.hz * 2, H = 11.5, SLATE: RGB = [0.48, 0.52, 0.6], SAND: RGB = [1.15, 1.02, 0.82];
  walls(b, { x: l.x, z: l.z, rot: l.rot, w: W, d: D }, X.yellow, H, [1.3, 4.8, 8.3], 1847, 0.08, 3);
  for (const y of [4.1, 7.6]) b.box(M.stucco, lm(l, 0, y, 0), W + 0.2, 0.25, D + 0.2, SAND);
  b.box(M.stucco, lm(l, 0, H + 0.2, 0), W + 0.5, 0.4, D + 0.5, SAND);
  b.geo(M.roof, gableRoof(D, W, 4), lm(l, 0, H + 0.4, 0, Math.PI / 2), SLATE);
  b.geo(X.yellow, gableEnds(D, W, 4), lm(l, 0, H + 0.4, 0, Math.PI / 2));
  // Entrance side: local -x (south in the data). Towers stay inside the footprint.
  const fx = -W / 2;
  for (const z of [-2.6, 2.6]) {
    b.box(X.yellow, lm(l, fx + 1.3, 10.5, z), 2.6, 21, 2.6);
    b.box(M.stucco, lm(l, fx + 1.3, 21.1, z), 3, 0.3, 3, SAND);
    for (const ry of [-Math.PI / 2, 0, Math.PI]) {
      const o = ry === 0 ? [0, 1.32] : ry === Math.PI ? [0, -1.32] : [-1.32, 0];
      archOpening(b, lm(l, fx + 1.3 + o[0]!, 16.5, z + o[1]!, ry), 0.9, 2.8, M.brick, [0.12, 0.09, 0.08], null);
    }
    b.geo(M.roof, cached('bt-cap', () => new ConeGeometry(2, 5.5, 4)), lm(l, fx + 1.3, 21.25 + 2.75, z, Math.PI / 4), SLATE);
    b.box(M.stucco, lm(l, fx + 1.3, 27.2, z), 0.1, 0.8, 0.1, [1.6, 1.25, 0.45]);
    b.shadowBox(lm(l, fx + 1.3, 10.5, z), 2.6, 21, 2.6);
  }
  // Portal between the towers.
  archOpening(b, lm(l, fx - 0.03, 0, 0, -Math.PI / 2), 2.4, 3.8, M.door, [0.6, 0.5, 0.45], M.stucco, SAND);
  b.box(M.stucco, lm(l, fx - 0.2, 4.8, 0), 0.4, 0.5, 4, SAND);
  b.light(lp(l, fx - 1.5, 3, 0), 0xffb060, 12, 10, 0.1, 3.5);
  b.shadowBox(lm(l, 0, H / 2, 0), W, H, D);
}

/** Georg-von-Rauch-Haus: a squatted Altbau (Köpenick lot builder), banners from the windows. */
export function buildRauchhaus(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  const X = c.X, rng = new Rng(1971);
  const lot: Lot = { kind: 'altbau', x: l.x, z: l.z, rot: l.rot, w: l.hx * 2, d: l.hz * 2, floors: 3, seed: 1971 };
  buildAltbauLot(b, lot, c.m);
  const H = GROUND_H + 3 * FLOOR_H;
  b.solid.excludeOccluder(() => {
    // Front (east) and the long side the camera sees (south, facade 3 of the lot frame).
    const sides = blockFacades(lot);
    const rows: Array<[number, number, number]> = [[3, BANNER.rauchhaus, H - 1.2], [3, BANNER.besetzt, GROUND_H + 1.0], [0, BANNER.bleiben, GROUND_H + FLOOR_H + 1.2], [2, BANNER.abriss, GROUND_H + 0.9]];
    for (const [i, row, y] of rows) {
      const s = sides[i]!, run = new Run({ id: 'rh', style: 'altbau', ax: s.a[0], az: s.a[1], bx: s.b[0], bz: s.b[1], depth: 1, floors: 0, tone: 'cream', features: [], seed: 1 });
      banner(b, X, row, run.mat(s.len / 2 + rng.range(-1, 1), y, 0.05), Math.min(s.len - 2, 7.5), rng);
      for (let k = 0; k < 3; k++) tag(b, run.mat(rng.range(1, s.len - 1), rng.range(0.6, 2.2), 0.06), rng.range(1, 2), rng);
    }
  });
  // A fire barrel glow at the door, the house is alive.
  b.light(lp(l, 0, 1.6, l.hz + 1.5), 0xff8a3c, 18, 11, 1, 5, { halo: 0.5 });
}

/** Neues Kreuzberger Zentrum: a 10-storey concrete slab in two angled wings (Plattenbau lot builder), sign on the roof. */
export function buildNkz(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  const X = c.X, M = c.mm, floors = 9, tilt = 0.14;
  const d = 11, w = l.hx - 0.2;
  for (const side of [-1, 1]) {
    const p = lp(l, side * (w / 2 + 0.1), 0, 0);
    buildAltbauLot(b, { kind: 'platte', x: p.x, z: p.z, rot: l.rot - side * tilt, w, d, floors, seed: 1974 + side }, c.m);
  }
  const H = GROUND_H + floors * FLOOR_H + PARAPET;
  // Ground-floor arcade of shops along the front, and the ZENTRUM KREUZBERG letters on the roof edge.
  const front = lm(l, 0, 0, d / 2 + 1.4);
  b.box(M.concrete, sub(front, 0, 3.6, 0), l.hx * 2 - 2, 0.35, 2.6, [1.0, 0.98, 0.95]);
  for (let x = -l.hx + 2; x <= l.hx - 2; x += 4.5) b.box(M.concrete, sub(front, x, 1.8, 1.0), 0.4, 3.6, 0.4, [0.95, 0.93, 0.9]);
  b.box(M.iron, lm(l, 0, H + 1.4, 0.4), 15, 0.12, 0.12, [0.6, 0.6, 0.6]);
  for (const x of [-6.5, 0, 6.5]) b.box(M.iron, lm(l, x, H + 0.7, 0.4), 0.12, 1.4, 0.12, [0.6, 0.6, 0.6]);
  sign(b, X, SIGN.nkz, lm(l, 0, H + 1.3, 0.5), 14, 1.75);
  b.light(lp(l, 0, 3.2, d / 2 + 3), 0xffc890, 12, 10, 0.05, 4.5);
}

/** GDR watchtower BT-11: square shaft, octagonal glazed cab, searchlight (halo, beam card, cold ground decal; no light). */
export function buildWachturm(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  const M = c.mm, X = c.X, S = Math.min(2.4, l.hx * 1.5), HS = 9.6, G: RGB = [1.25, 1.24, 1.2];
  b.box(M.concrete, lm(l, 0, HS / 2, 0), S, HS, S, G);
  for (let y = 1.2; y < HS; y += 1.2) b.box(M.concrete, lm(l, 0, y, 0), S + 0.04, 0.03, S + 0.04, [0.8, 0.8, 0.78]);
  b.box(M.door, lm(l, 0, 1, S / 2 + 0.01), 0.8, 2, 0.04);
  const oct = (r: number, hgt: number): BufferGeometry => cached(`bt-oct-${r}-${hgt}`, () => new CylinderGeometry(r, r, hgt, 8));
  b.geo(M.concrete, oct(2.0, 0.9), lm(l, 0, HS + 0.45, 0, Math.PI / 8), G);
  b.geo(M.glass, oct(1.95, 1.1), lm(l, 0, HS + 1.45, 0, Math.PI / 8), [1.2, 1.5, 1.5]);
  b.geo(M.concrete, oct(2.3, 0.3), lm(l, 0, HS + 2.15, 0, Math.PI / 8), G);
  // Searchlight on the roof, aimed over the death strip (north-west of the tower, towards the Spree).
  const aim = new Vector3(-7, 0, -9);
  const yaw = Math.atan2(aim.x, aim.z);
  const head = lp(l, 0, HS + 2.75, 0);
  b.geo(M.iron, cached('bt-lamp', () => new CylinderGeometry(0.32, 0.38, 0.6, 10).rotateX(Math.PI / 2)), lm(l, 0, HS + 2.75, 0, yaw).multiply(new Matrix4().makeRotationX(0.45)), [0.7, 0.7, 0.7]);
  b.geo(M.lampGlass, cached('bt-lens', () => new CircleGeometry(0.3, 12)), lm(l, 0, HS + 2.75, 0, yaw).multiply(new Matrix4().makeRotationX(0.45)).multiply(new Matrix4().setPosition(0, 0, 0.31)), [1.3, 1.6, 2.0]);
  const glows = b.glows.of(X.cold);
  for (const [rx, ry] of [[0, 0], [0, Math.PI / 2], [-Math.PI / 2, 0]] as const) {
    glows.add(cached('bt-halo', () => new PlaneGeometry(2.2, 2.2)), new Matrix4().makeRotationY(ry).multiply(new Matrix4().makeRotationX(rx)).setPosition(head.x, head.y, head.z));
  }
  const target = lp(l, aim.x, 0, aim.z);
  const dir = target.clone().sub(head), len = dir.length();
  // Beam: two crossed cards from the lamp to the target, wide at the ground.
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), dir.clone().normalize());
  for (const r of [0, Math.PI / 2]) {
    const card = cached(`bt-beam-${len.toFixed(1)}`, () => {
      const g = new PlaneGeometry(1, 1, 1, 1);
      const pos = g.getAttribute('position');
      // Narrow at the top (lamp), wide at the bottom: a cone section; y from 0 (lamp) down to -len.
      for (let i = 0; i < pos.count; i++) {
        const top = pos.getY(i) > 0;
        pos.setXYZ(i, pos.getX(i) * (top ? 0.5 : 4.2), top ? 0 : -len, 0);
      }
      return g;
    });
    b.glows.of(X.beam).add(card, new Matrix4().compose(head, q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r)), new Vector3(1, 1, 1)));
  }
  glows.add(cached('bt-pool', () => new PlaneGeometry(5, 8).rotateX(-Math.PI / 2)), new Matrix4().makeRotationY(yaw + l.rot).setPosition(target.x, 0.05, target.z));
  b.shadowBox(lm(l, 0, HS / 2, 0), S, HS, S);
}

/** Görlitzer Bahnhof ruin: broken yellow-brick hall, empty arched windows, collapsed truss, rubble; buffer stops at its east side. */
export function buildGoerlitzer(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  const M = c.mm, X = c.X, rng = new Rng(1866), W = l.hx * 2, D = l.hz * 2, Y = X.yellow, SAND: RGB = [1.1, 1.0, 0.82];
  const DARK: RGB = [0.1, 0.08, 0.07];
  // Front (south, camera side) and back walls: piers with ragged heights, arches where both piers stand.
  for (const [z, ry, n] of [[D / 2 - 0.35, 0, 1], [-D / 2 + 0.35, Math.PI, 0.7]] as Array<[number, number, number]>) {
    const bays = 6, bw = W / bays;
    const hts = Array.from({ length: bays + 1 }, () => rng.range(4, 11) * n);
    for (let i = 0; i <= bays; i++) {
      const x = -W / 2 + i * bw, hgt = hts[i]!;
      b.box(Y, lm(l, x + (i === 0 ? 0.6 : i === bays ? -0.6 : 0), hgt / 2, z), 1.2, hgt, 0.7);
      if (i < bays) {
        const lo = Math.min(hts[i]!, hts[i + 1]!), xc = x + bw / 2;
        b.box(Y, lm(l, xc, 0.6, z), bw - 1.2, 1.2, 0.7);
        if (lo > 7.2) {
          b.geo(M.stucco, ringGeo((bw - 1.2) / 2, 0.45), lm(l, xc, 5.6, z + (ry ? -0.36 : 0.36), ry), SAND);
          const cap = rng.range(0.5, lo - 7.2 + 0.6);
          b.box(Y, lm(l, xc, 5.6 + (bw - 1.2) / 2 + cap / 2 + 0.3, z), bw - 1.2, cap, 0.7);
        } else if (rng.next() < 0.5) {
          b.geo(M.brick, archGeo(bw - 1.4, 5.8), lm(l, xc, 1.2, z + (ry ? 0.2 : -0.2), ry), DARK);
        }
      }
    }
    b.box(M.stucco, lm(l, 0, 1.25, z), W, 0.15, 0.85, SAND);
  }
  // Gable ends, broken.
  for (const side of [-1, 1]) {
    const x = side * (W / 2 - 0.35);
    for (let z = -D / 2 + 1; z < D / 2 - 0.5; z += 2) {
      const hgt = rng.range(2.5, 8);
      b.box(Y, lm(l, x, hgt / 2, z + 1), 0.7, hgt, 2);
    }
  }
  // Collapsed iron truss, charred beams, rubble heaps (Köpenick rubble prop).
  for (let i = 0; i < 4; i++) {
    b.box(M.rust, sub(lm(l, rng.range(-W / 3, W / 3), rng.range(1, 3), rng.range(-1.5, 1.5)), 0, 0, 0, rng.range(-0.4, 0.4), rng.range(-0.5, 0.5), rng.range(-0.3, 0.3)), rng.range(6, 10), 0.3, 0.3, [0.6, 0.55, 0.5]);
  }
  for (let i = 0; i < 4; i++) {
    const p = lp(l, -W / 2 + 3 + i * (W - 6) / 3, 0, rng.range(-1.5, 1.5));
    buildProp(b, { kind: 'rubble', x: p.x, z: p.z, rot: rng.range(0, 6), size: rng.range(1.4, 2.2) }, rng);
  }
  b.shadowBox(lm(l, 0, 4, 0), W, 8, D);
}

/**
 * Görli: the old freight yard. Three tracks run from the ruin into the park, rails and half-sunk
 * sleepers in the grass, broken platform edges, buffer stops against the ruin. Flat and low, no
 * colliders (the buffer stops stand inside the ruin's footprint).
 */
export function buildGoerliYard(c: Ctx, l: Landmark): void {
  const M = c.mm, rng = new Rng(1868);
  // Local frame of the ruin: +z is the park axis (front), x across.
  const at = (x: number, z: number): { x: number; z: number; y: number } => { const p = lp(l, x, 0, z); return { x: p.x, z: p.z, y: c.ground(p.x, p.z) }; };
  const piece = (x: number, z: number, y: number, ry: number): Matrix4 => new Matrix4().makeRotationY(l.rot + ry).setPosition(x, y, z);
  for (const [ti, tx] of [-3.5, 0, 3.5].entries()) {
    const end = l.hz + 56 - ti * 10 - rng.range(0, 8);
    for (let z = l.hz; z < end; z += 4) {
      if (rng.next() < 0.08) continue;
      const p = at(tx, z + 2), b = c.chunkOf(p.x, p.z);
      // The old tracks stay in the park: they end where the grass ends (no rails across a street).
      if (areaAt(c.m, p.x, p.z)?.id !== 'goerli') continue;
      for (const r of [-0.72, 0.72]) {
        const q = at(tx + r, z + 2);
        b.box(M.railSteel, piece(q.x, q.z, q.y + 0.05, rng.range(-0.01, 0.01)), 0.07, 0.08, 4, [0.55, 0.42, 0.34]);
      }
      for (let s = 0.3; s < 4; s += 1.2) {
        if (rng.next() < 0.25) continue;
        const q = at(tx, z + s);
        b.box(M.darkWood, piece(q.x, q.z, q.y + 0.01, rng.range(-0.1, 0.1)), 2.4, 0.1, 0.25, [0.6, 0.5, 0.45]);
      }
    }
    // Buffer stop against the front wall: bent rails and a red and white beam.
    const p = at(tx, l.hz + 0.7), b = c.chunkOf(p.x, p.z);
    for (const r of [-0.72, 0.72]) {
      const q = at(tx + r, l.hz + 0.7);
      b.box(M.rust, piece(q.x, q.z, q.y + 0.5, 0).multiply(new Matrix4().makeRotationX(-0.7)), 0.12, 0.12, 1.4, [0.7, 0.6, 0.55]);
    }
    b.box(M.enamel, piece(p.x, p.z, p.y + 0.9, 0), 2.2, 0.35, 0.3, [1.3, 0.3, 0.25]);
  }
  // Broken platform edges beside the outer tracks.
  for (const px of [-6.2, 6.2]) {
    for (let z = l.hz + 2; z < l.hz + 32; z += 3) {
      if (rng.next() < 0.3) continue;
      const p = at(px, z + 1.5), b = c.chunkOf(p.x, p.z);
      if (areaAt(c.m, p.x, p.z)?.id !== 'goerli') continue;
      b.box(M.concrete, piece(p.x, p.z, p.y + 0.12 - rng.range(0, 0.1), rng.range(-0.04, 0.04)), 1.1, 0.32, rng.range(2.2, 2.9), [1.05, 1.03, 0.98]);
    }
  }
}
