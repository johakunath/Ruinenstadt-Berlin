// Xhain (M15) U1 Hochbahn: green steel viaduct decks and the Oberbaum arcade end.
import { CylinderGeometry, Matrix4, SphereGeometry } from 'three';
import { type Bridge, type Pt, type Viaduct, hochbahnPillars } from '../../data/map';
import { Rng } from '../../sim/math';
import type { RailCut } from '../alex-world';
import { lp } from '../map-world';
import { type Ctx, cached, frame, hash, scaled, sub } from './helpers';

// ---------------------------------------------------------------- Hochbahn U1 (green steel)

/** A deck stretch from a to b at height h: riveted plate girders, deck plate, two tracks, railings. */
function hochDeck(c: Ctx, a: Pt, e: Pt, v: Viaduct, rng: Rng, cutOf?: RailCut): void {
  const M = c.mm, X = c.X, W = v.width, h = v.h;
  const len = Math.hypot(e[0] - a[0], e[1] - a[1]);
  if (len < 0.5) return;
  const ux = (e[0] - a[0]) / len, uz = (e[1] - a[1]) / len, rot = Math.atan2(ux, uz);
  const n = Math.max(1, Math.ceil(len / 15)), L = len / n;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) * L, cx = a[0] + ux * t, cz = a[1] + uz * t;
    const b = c.chunkOf(cx, cz);
    const base = new Matrix4().makeRotationY(rot).setPosition(cx, 0, cz);
    const cut = cutOf?.(cx, cz), girders = (): void => {
      for (const side of [-1, 1]) {
        b.box(X.steel, sub(base, side * (W / 2 - 0.35), h - 0.6, 0), 0.28, 1.5, L + 0.3);
        b.box(X.steel, sub(base, side * (W / 2 - 0.35), h - 1.32, 0), 0.7, 0.1, L + 0.3, [0.8, 0.85, 0.8]);
      }
      b.box(X.steel, sub(base, 0, h - 0.12, 0), W - 0.5, 0.2, L + 0.3, [0.7, 0.75, 0.7]);
    };
    b.solid.captureOccluder(cut ? () => b.cut(cut.id, cut.h, girders) : girders);
    // Stiffeners (the riveted look), sleepers band, rails, railing: thin parts, no occluder.
    const dress = (): void => {
      for (const side of [-1, 1]) {
        for (let z = -L / 2 + 0.6; z < L / 2; z += 1.8) b.box(X.steel, sub(base, side * (W / 2 - 0.19), h - 0.6, z), 0.06, 1.4, 0.12, [0.85, 0.9, 0.85]);
        b.box(M.iron, sub(base, side * (W / 2 - 0.25), h + 1.1, 0), 0.06, 0.06, L + 0.1, [0.9, 1, 0.9]);
        for (let z = -L / 2 + 1; z < L / 2; z += 2.5) b.box(M.iron, sub(base, side * (W / 2 - 0.25), h + 0.55, z), 0.05, 1.1, 0.05);
      }
      for (const tx of [-1.4, 1.4]) {
        b.box(M.darkWood, sub(base, tx, h + 0.04, 0), 2.4, 0.08, L + 0.1, [0.7, 0.6, 0.55]);
        for (const r of [-0.72, 0.72]) b.box(M.railSteel, sub(base, tx + r, h + 0.14, 0), 0.07, 0.12, L + 0.1, [0.65, 0.55, 0.45]);
      }
      // Lamp posts on the deck every second span, alternating sides; a third still glows (no light).
      if (k % 2 === 0) {
        const side = rng.next() < 0.5 ? -1 : 1, lit = rng.next() < 0.35;
        b.box(M.iron, sub(base, side * (W / 2 - 0.3), h + 1.7, 0), 0.12, 3.4, 0.12, [0.8, 0.9, 0.8]);
        b.box(M.iron, sub(base, side * (W / 2 - 0.75), h + 3.35, 0), 0.9, 0.08, 0.08, [0.8, 0.9, 0.8]);
        b.geo(M.lampGlass, cached('u1-lamp', () => new SphereGeometry(0.18, 8, 6)), sub(base, side * (W / 2 - 1.15), h + 3.2, 0), lit ? [1.6, 1.3, 0.7] : [0.25, 0.22, 0.2]);
      }
    };
    if (cut) b.cut(cut.id, cut.h, dress); else dress();
  }
}

/**
 * U1 on its green steel viaduct: cast pillars exactly at `hochbahnPillars` (the colliders), cross
 * beams on each pair, deck girders between. The deck is an occluder (the hero walks under it); the
 * pillars are not. Where she walks behind or under it the deck and the cross beams open (`railCut`), the pillars stay. Where the line ends at a bridge head it swings onto the Oberbaum arcade.
 */
export function buildHochbahn(c: Ctx, v: Viaduct, cutOf?: RailCut): void {
  const M = c.mm, X = c.X, rng = new Rng(hash(v.name));
  const pillars = hochbahnPillars(v);
  const capital = cached('u1-capital', () => new CylinderGeometry(0.62, 0.3, 0.7, 10));
  const shaft = cached('u1-shaft', () => new CylinderGeometry(0.29, 0.35, 1, 10));
  const plinth = cached('u1-plinth', () => new CylinderGeometry(0.42, 0.46, 0.7, 10));
  for (let i = 0; i + 1 < pillars.length; i += 2) {
    const [ax, az] = pillars[i]!, [bx, bz] = pillars[i + 1]!;
    for (const [x, z] of [[ax, az], [bx, bz]] as Array<[number, number]>) {
      const y0 = c.ground(x, z), b = c.chunkOf(x, z), top = v.h - 1.4;
      const base = new Matrix4().setPosition(x, y0, z);
      b.geo(X.steel, plinth, sub(base, 0, 0.35, 0), [0.75, 0.8, 0.75]);
      b.geo(X.steel, shaft, scaled(sub(base, 0, (top - y0) / 2, 0), 1, top - y0 - 0.6));
      b.geo(X.steel, capital, sub(base, 0, top - 0.35, 0), [0.9, 0.95, 0.9]);
      // Base rings and a band of rivets half way up.
      b.geo(M.iron, cached('u1-band', () => new CylinderGeometry(0.33, 0.33, 0.12, 10)), sub(base, 0, 1.6, 0), [0.8, 0.9, 0.8]);
    }
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, b = c.chunkOf(mx, mz);
    const across = Math.atan2(bx - ax, bz - az);
    const cut = cutOf?.(mx, mz), beam = (): void => { b.box(X.steel, new Matrix4().makeRotationY(across).setPosition(mx, v.h - 1.75, mz), 0.6, 0.7, v.width + 0.3, [0.8, 0.85, 0.8]); };
    b.solid.captureOccluder(cut ? () => b.cut(cut.id, cut.h, beam) : beam);
  }
  // Deck, segment by segment; the last stretch to a bridge head turns onto the Oberbaum arcade.
  const last = v.pts[v.pts.length - 1]!;
  const bridge = c.m.bridges.find((br) => Math.hypot(br.x + Math.sin(br.rot) * br.len / 2 - last[0], br.z + Math.cos(br.rot) * br.len / 2 - last[1]) < 2);
  for (let i = 1; i < v.pts.length; i++) {
    const a = v.pts[i - 1]!, e = v.pts[i]!;
    if (i === v.pts.length - 1 && bridge) {
      // Straight on past the last pillar pair, then across the bridge head onto the arcade.
      const len = Math.hypot(e[0] - a[0], e[1] - a[1]), ux = (e[0] - a[0]) / len, uz = (e[1] - a[1]) / len;
      let tLast = 0;
      for (const [x, z] of pillars) {
        const t = (x - a[0]) * ux + (z - a[1]) * uz, off = Math.abs(-(x - a[0]) * uz + (z - a[1]) * ux);
        if (t > 0 && t < len && off < 2) tLast = Math.max(tLast, t);
      }
      const mid: Pt = [a[0] + ux * (tLast + 2), a[1] + uz * (tLast + 2)];
      hochDeck(c, a, mid, v, rng, cutOf);
      const arc = arcadeEnd(bridge);
      hochDeck(c, mid, arc, v, rng, cutOf);
      continue;
    }
    hochDeck(c, a, e, v, rng, cutOf);
  }
}

/** Oberbaum arcade: centre offset (local x, upstream side away from the camera) and width. */
export const ARCADE = { x: -10, w: 5.2 } as const;
function arcadeEnd(br: Bridge): Pt {
  const p = lp(frame(br.x, br.z, br.rot), ARCADE.x, 0, br.len / 2);
  return [p.x, p.z];
}
