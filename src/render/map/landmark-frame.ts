// Landmark frame helpers (`lm`, `lp`, stepped gables) and the Späti.

import { spatiRoof } from './flat-roof';
import { Matrix4, PlaneGeometry, Vector3 } from 'three';
import type { Landmark } from '../../data/map';
import { Rng } from '../../sim/math';
import { SPATI, spatiParts } from '../../data/spati';
import { weddingSpatiSign } from '../wedding-world';
import type { ChunkBuilder } from '../map-world';

// ---------------------------------------------------------------- landmarks

export function lm(l: Landmark, x = 0, y = 0, z = 0, ry = 0): Matrix4 {
  return new Matrix4().makeRotationY(l.rot + ry).setPosition(l.x, 0, l.z).multiply(new Matrix4().setPosition(x, y, z));
}

/** Local point of a landmark frame (x right of the front, z toward the front). */
export function lp(l: Landmark, x: number, y: number, z: number): Vector3 {
  return new Vector3(x, y, z).applyMatrix4(new Matrix4().makeRotationY(l.rot).setPosition(l.x, 0, l.z));
}

export function steppedGable(b: ChunkBuilder, l: Landmark, x: number, y: number, z: number, w: number, ry = 0): void {
  for (let i = 0; i < 4; i++) {
    const sw = w * (1 - i * 0.24);
    b.box(b.mm.brick, lm(l, x, y + i * 1.1 + 0.55, z, ry), sw, 1.1, 0.7, [0.95, 0.75, 0.68]);
  }
}

/**
 * Späti rest stop (M11b part 2): brick shop with a rolled-up shutter, sign and lit shop windows; inside
 * shelves full of goods, glowing fridges, counter with till, mattress and a workbench with a radio.
 * `b` gets everything up to knee height plus the interior; `up` gets the upper walls and the roof.
 */
export function buildSpati(b: ChunkBuilder, up: ChunkBuilder, l: Landmark): void {
  const M = b.mm;
  const { w, d, door, height: H } = SPATI;
  const LOW = 1.1;
  const rng = new Rng(Math.round(l.x * 31 + l.z * 17));
  b.box(M.cobbles, lm(l, 0, 0.04, 0), w - 0.4, 0.08, d - 0.4, [0.42, 0.38, 0.34]);
  for (const p of spatiParts()) {
    if (p.kind === 'wall') {
      b.box(M.brick, lm(l, p.x, LOW / 2, p.z), p.hx * 2, LOW, p.hz * 2);
      up.box(M.brick, lm(l, p.x, LOW + (H - LOW) / 2, p.z), p.hx * 2, H - LOW, p.hz * 2);
    } else if (p.kind === 'shelf') {
      b.box(M.darkWood, lm(l, p.x, 0.9, p.z), p.hx * 2, 1.8, p.hz * 2, [1.1, 1, 0.95]);
      // Goods on three boards, on both faces of the free-standing shelf.
      const faces = p.z > -1 ? [-1, 1] : [1];
      for (const f of faces) {
        for (const y of [0.5, 1.0, 1.5]) {
          for (let x = -p.hx + 0.15; x < p.hx - 0.1; x += rng.range(0.16, 0.26)) {
            if (rng.next() < 0.18) continue; // looted gaps
            const tint: [number, number, number] = rng.pick([[1.4, 0.4, 0.3], [0.4, 0.6, 1.4], [1.5, 1.3, 0.4], [0.5, 1.2, 0.5], [1.4, 1.3, 1.2], [1.3, 0.7, 0.3]] as Array<[number, number, number]>);
            const h = rng.range(0.15, 0.3);
            b.box(M.stucco, lm(l, p.x + x, y + h / 2, p.z + f * (p.hz + 0.06)), rng.range(0.1, 0.16), h, 0.12, tint);
          }
        }
      }
    } else if (p.kind === 'fridge') {
      b.box(M.iron, lm(l, p.x, 1.05, p.z), p.hx * 2, 2.1, p.hz * 2, [1.2, 1.25, 1.3]);
      b.box(M.glass, lm(l, p.x - p.hx - 0.02, 1.1, p.z), 0.04, 1.7, p.hz * 2 - 0.2, [1.4, 2.2, 2.4]);
      b.light(lp(l, p.x - 1, 1.3, p.z), 0x8fe0ff, 3, 4, 0, 2);
    } else if (p.kind === 'counter') {
      // Theke: a wooden body with a lighter top, the till, a jar, a stack of papers and a small price board.
      b.box(M.darkWood, lm(l, p.x, 0.48, p.z), p.hx * 2, 0.96, p.hz * 2, [1.3, 1.05, 0.9]);
      b.box(M.wood, lm(l, p.x, 1.0, p.z), p.hx * 2 + 0.12, 0.07, p.hz * 2 + 0.14, [1.25, 1.1, 0.95]);
      b.box(M.rust, lm(l, p.x + 0.9, 1.17, p.z), 0.42, 0.26, 0.36, [0.7, 0.7, 0.75]);
      b.box(M.sign, lm(l, p.x + 0.9, 1.34, p.z + 0.12), 0.3, 0.12, 0.03);
      b.box(M.glass, lm(l, p.x - 0.2, 1.17, p.z - 0.05), 0.2, 0.28, 0.2, [1.6, 1.3, 0.6]);
      b.box(M.stucco, lm(l, p.x - 0.9, 1.07, p.z + 0.05), 0.34, 0.07, 0.26, [1.3, 1.25, 1.1]);
      b.box(M.stucco, lm(l, p.x - 1.35, 1.14, p.z), 0.14, 0.2, 0.14, [1.4, 0.4, 0.3]);
      b.box(M.sign, lm(l, p.x, 0.62, p.z + p.hz + 0.02), 1.5, 0.42, 0.03);
    } else if (p.kind === 'bench') {
      b.box(M.wood, lm(l, p.x, 0.45, p.z), p.hx * 2, 0.9, p.hz * 2);
      b.box(M.rust, lm(l, p.x - 0.35, 1.03, p.z), 0.46, 0.26, 0.26, [0.5, 0.6, 0.7]);
      b.box(M.iron, lm(l, p.x - 0.2, 1.3, p.z), 0.03, 0.35, 0.03);
    }
  }
  // Mattress and blanket between the shelves at the back (the counter front stays free for customers).
  b.box(M.burlap, lm(l, 2.0, 0.12, -1.9), 2.0, 0.24, 1.0, [1.15, 1.05, 0.95]);
  b.box(M.burlap, lm(l, 1.7, 0.26, -1.9), 1.2, 0.06, 1.02, [0.6, 0.35, 0.3]);
  // Warm light inside (a bulb over the middle shelf, one over the counter) and a lamp under the awning
  // outside that lights the sandbag lane: the Späti reads as a safe, lit place from down the street.
  b.light(lp(l, 0.5, 2.7, -0.5), 0xffb070, 14, 10, 0.05, 4);
  b.light(lp(l, -3.1, 2.5, 1.2), 0xffc890, 7, 6, 0.03, 3);
  b.light(lp(l, 0, 2.4, d / 2 + 1.6), 0xffc070, 12, 10, 0.08, 5);
  // Upper part: lintel, rolled-up shutter, sign, awning, barred shop windows, flat roof.
  up.box(M.brick, lm(l, 0, (2.4 + H) / 2, d / 2 - 0.15), door, H - 2.4, 0.3);
  up.box(M.iron, lm(l, 0, 2.28, d / 2 + 0.08), door + 0.2, 0.26, 0.3, [0.9, 0.9, 0.85]);
  // Sign standing on the front edge of the awning, so the camera above sees it.
  const tilt = new Matrix4().makeRotationX(-0.6);
  // M18 Wedding: each rest stop shows its own name from the sign atlas.
  if (!weddingSpatiSign(up, lm(l, 0, 3.0, d / 2 + 1.3).multiply(tilt), l.name)) up.geo(M.spatiSign, new PlaneGeometry(4.4, 0.95), lm(l, 0, 3.0, d / 2 + 1.3).multiply(tilt));
  up.box(M.rust, lm(l, 0, 3.0, d / 2 + 1.24).multiply(tilt), 4.6, 1.1, 0.08, [0.35, 0.35, 0.38]);
  up.box(M.awning, lm(l, 0, 2.55, d / 2 + 0.7), w - 0.4, 0.08, 1.2);
  for (const side of [-1, 1]) {
    up.box(M.shop, lm(l, side * 3.4, 1.7, d / 2 + 0.02), 2.6, 1.0, 0.05);
    for (let x = -1.2; x <= 1.2; x += 0.3) up.box(M.iron, lm(l, side * 3.4 + x, 1.7, d / 2 + 0.07), 0.04, 1.0, 0.04);
  }
  up.box(M.tar, lm(l, 0, H + 0.12, 0), w + 0.4, 0.24, d + 0.4, [0.6, 0.6, 0.6]);
  spatiRoof(up, lm(l, 0, H + 0.24, 0), w + 0.4, d + 0.4, rng);
}
