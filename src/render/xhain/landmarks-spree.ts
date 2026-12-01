// Xhain (M15) landmarks at the Spree: Oberbaumbrücke, S Warschauer Straße and Ostbahnhof.
import { ConeGeometry, CylinderGeometry, Matrix4, Shape, ShapeGeometry, SphereGeometry, TorusGeometry } from 'three';
import type { Landmark, Pt } from '../../data/map';
import { type ChunkBuilder, lm, lp } from '../map-world';
import { type Ctx, type RGB, alongRot, archGeo, cached, emblem, frame, k3, nearestOn, ringGeo, sign, sub } from './helpers';
import { ARCADE } from './hochbahn';
import { SIGN } from './mats';

// ---------------------------------------------------------------- landmarks

export function buildOberbaum(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  const M = c.mm, X = c.X;
  const br = c.m.bridges.reduce((p, q) => (Math.hypot(q.x - l.x, q.z - l.z) < Math.hypot(p.x - l.x, p.z - l.z) ? q : p));
  const f = frame(br.x, br.z, br.rot), L = br.len, H = c.m.viaducts?.find((v) => v.kind === 'hochbahn')?.h ?? 6.5;
  const AX = ARCADE.x, AW = ARCADE.w, OUT = AX - AW / 2, IN = AX + AW / 2;
  const RED: RGB = [0.92, 0.55, 0.45], DARKRED: RGB = [0.7, 0.4, 0.32];
  // Arcade (Kreuzgang): open arches toward the road, closed outer wall with small arched windows.
  b.box(M.brick, lm(f, OUT + 0.35, H / 2, 0), 0.7, H, L, RED);
  b.box(M.brick, lm(f, AX, H - 0.9, 0), AW, 1.8, L, RED);
  const bay = 3.5, nb = Math.floor(L / bay);
  for (let i = 0; i <= nb; i++) {
    const z = -L / 2 + (i * L) / nb;
    b.box(M.brick, lm(f, IN - 0.4, (H - 1.8) / 2, z), 0.8, H - 1.8, 0.9, k3(RED, 0.95));
    if (i < nb) {
      const zc = z + L / nb / 2, ow = L / nb - 0.9;
      b.geo(M.brick, archGeo(ow, H - 1.8), lm(f, IN - 0.82, 0, zc, -Math.PI / 2), [0.16, 0.1, 0.08]);
      b.geo(M.brick, ringGeo(ow / 2, 0.35), lm(f, IN + 0.01, H - 1.8 - ow / 2, zc, Math.PI / 2), k3(RED, 1.1));
      b.geo(M.brick, archGeo(0.9, 1.8), lm(f, OUT - 0.01, 2.2, zc, -Math.PI / 2), [0.15, 0.1, 0.08]);
    }
  }
  // Crenellated parapet on the arcade, the abandoned U1 track ending at a buffer short of the Wall.
  for (let z = -L / 2 + 0.4; z < L / 2; z += 1.1) for (const x of [OUT + 0.2, IN - 0.2]) b.box(M.brick, lm(f, x, H + 0.45, z), 0.4, 0.9, 0.55, DARKRED);
  const wallZ = -L / 2 + 6;
  for (const r of [-0.72, 0.72]) b.box(M.railSteel, lm(f, AX + r, H + 0.08, (L / 2 + wallZ + 1.5) / 2), 0.07, 0.12, L / 2 - wallZ - 1.5, [0.6, 0.5, 0.42]);
  b.box(M.rust, lm(f, AX, H + 0.5, wallZ + 1.2), 2.2, 0.8, 0.5, [1.3, 0.4, 0.3]);
  // Brick fascia on the camera side of the road deck (the seven vaults sit below the water line here).
  b.box(M.brick, lm(f, br.width / 2 + 0.45, -0.55, 0), 0.5, 1.8, L - 2, DARKRED);
  // The two towers flanking the middle vault, gallery with merlons, copper spires with gilded balls.
  const TW = 5.8, TH = 22;
  for (const z of [-5.2, 5.2]) {
    b.box(M.brick, lm(f, AX, TH / 2, z), TW, TH, TW, RED);
    b.shadowBox(lm(f, AX, TH / 2, z), TW, TH, TW);
    for (const y of [H + 1.8, H + 7.5]) {
      for (const [x, zz, ry] of [[AX + TW / 2 + 0.01, z, Math.PI / 2], [AX - TW / 2 - 0.01, z, -Math.PI / 2], [AX, z + TW / 2 + 0.01, 0], [AX, z - TW / 2 - 0.01, Math.PI]] as Array<[number, number, number]>) {
        b.geo(M.brick, archGeo(1.1, 3.2), lm(f, x, y, zz, ry), [0.14, 0.09, 0.07]);
      }
    }
    b.box(M.brick, lm(f, AX, TH + 0.5, z), TW + 1.2, 1, TW + 1.2, DARKRED);
    for (let i = 0; i < 5; i++) {
      const o = -TW / 2 - 0.3 + (i * (TW + 0.6)) / 4;
      for (const [x, zz] of [[AX + o, z - TW / 2 - 0.3], [AX + o, z + TW / 2 + 0.3], [AX - TW / 2 - 0.3, z + o], [AX + TW / 2 + 0.3, z + o]] as Array<[number, number]>) {
        b.box(M.brick, lm(f, x, TH + 1.4, zz), 0.7, 0.8, 0.7, DARKRED);
      }
    }
    b.box(M.brick, lm(f, AX, TH + 2.6, z), TW - 1.6, 3.2, TW - 1.6, RED);
    b.geo(X.steel, cached('ob-spire', () => new ConeGeometry(3.0, 7.5, 4)), lm(f, AX, TH + 4.2 + 3.75, z, Math.PI / 4), [0.75, 1.25, 1.0]);
    b.geo(M.stucco, cached('ob-ball', () => new SphereGeometry(0.35, 8, 6)), lm(f, AX, TH + 12.1, z), [1.6, 1.25, 0.45]);
  }
  // Small crenellated turrets over the end piers.
  for (const z of [-L / 2 + 1.6, L / 2 - 1.6]) {
    b.box(M.brick, lm(f, AX, (H + 3) / 2, z), 3.2, H + 3, 3.2, RED);
    for (const [x, zz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3], [0, -1.3], [0, 1.3]] as Array<[number, number]>) b.box(M.brick, lm(f, AX + x, H + 3.4, z + zz), 0.6, 0.8, 0.6, DARKRED);
  }
  // Checkpoint decoration on the Friedrichshain side, beyond the Wall line, off the West deck: a raised
  // barrier pole, a booth, a border post in black, red and gold. No colliders.
  b.solid.excludeOccluder(() => {
    const pole = lm(f, 6.4, 0, -L / 2 + 3.2);
    b.box(M.concrete, sub(pole, 0, 0.6, 0), 0.4, 1.2, 0.4, [1.2, 1.2, 1.15]);
    for (let i = 0; i < 6; i++) b.box(M.enamel, sub(pole, -0.2 - i * 0.55 * Math.cos(1.35), 1.25 + i * 0.55 * Math.sin(1.35), 0, 0, 0, 1.35), 0.55, 0.1, 0.1, i % 2 ? [1.2, 0.25, 0.2] : [1.3, 1.3, 1.25]);
    const booth = lm(f, br.width / 2 + 3, 0, -L / 2 - 2.5);
    b.box(M.plaster.cream ?? M.stucco, sub(booth, 0, 1.3, 0), 2.2, 2.6, 2.6, [1.15, 1.15, 1.12]);
    b.box(M.glass, sub(booth, 0, 1.75, 0), 2.25, 0.9, 2.65, [1.2, 1.3, 1.2]);
    b.box(M.tar, sub(booth, 0, 2.7, 0), 2.8, 0.18, 3.2, [0.8, 0.8, 0.8]);
    const post = lm(f, br.width / 2 + 1.2, 0, -L / 2 - 0.6);
    for (const [y, col] of [[0.4, [0.15, 0.15, 0.15]], [1.0, [1.1, 0.2, 0.15]], [1.6, [1.5, 1.15, 0.2]]] as Array<[number, RGB]>) b.box(M.enamel, sub(post, 0, y, 0), 0.26, 0.6, 0.26, col);
  });
  // West sign on the south railing, facing the Kreuzberg bank.
  sign(b, X, SIGN.west, lm(f, br.width / 2 + 0.3, 1.6, wallZ + 3, Math.PI / 2), 4.4, 0.55);
  b.box(M.iron, lm(f, br.width / 2 + 0.25, 0.9, wallZ + 3), 0.06, 1.8, 0.06);
}

/**
 * S-Bahnhof Warschauer Straße (walk under): a 1980s GDR glass pavilion at deck height beside the
 * Warschauer Brücke, on columns over the track field, a footbridge to the deck, stairs down to two
 * island platforms with canopies, S emblems and the name board.
 */
export function buildWarschauer(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  const M = c.mm, X = c.X, W = l.hx * 2, D = l.hz * 2;
  const deck = c.m.terraces.find((t) => t.bridge), H = deck?.h ?? 6;
  const GREY: RGB = [1.15, 1.14, 1.1];
  // Pavilion on columns.
  for (const x of [-W / 2 + 0.8, W / 2 - 0.8]) for (const z of [-D / 2 + 0.8, D / 2 - 0.8]) b.box(M.concrete, lm(l, x, (H - 0.5) / 2, z), 0.8, H - 0.5, 0.8, [0.9, 0.88, 0.85]);
  b.box(M.concrete, lm(l, 0, H - 0.3, 0), W, 0.6, D, GREY);
  b.box(M.glass, lm(l, 0, H + 1.5, 0), W - 0.6, 3, D - 0.6, [1.1, 1.3, 1.25]);
  for (let x = -W / 2 + 0.3; x <= W / 2 - 0.2; x += 2) for (const z of [-D / 2 + 0.28, D / 2 - 0.28]) b.box(M.iron, lm(l, x, H + 1.5, z), 0.1, 3, 0.1, [0.5, 0.5, 0.5]);
  b.box(M.concrete, lm(l, 0, H + 3.5, 0), W + 0.4, 1, D + 0.4, GREY);
  // Gravel roof with a glazed lantern and the S emblem standing on the roof edge (read from the camera).
  b.box(M.concrete, lm(l, 0, H + 4.03, 0), W - 0.2, 0.06, D - 0.2, [0.62, 0.6, 0.56]);
  b.box(M.glass, lm(l, 0, H + 4.35, 0), W * 0.5, 0.6, D * 0.35, [1.2, 1.4, 1.35]);
  b.box(M.rust, lm(l, W / 2 - 2, H + 4.4, D / 2 - 2), 1.4, 0.8, 1, [0.7, 0.7, 0.72]);
  for (const ry of [0, Math.PI]) emblem(b, X, 'S', lm(l, -W / 2 + 1.6, H + 5.4, -D / 2 + 0.6, ry), 1.8);
  b.box(M.iron, lm(l, -W / 2 + 1.6, H + 4.3, -D / 2 + 0.6), 0.1, 0.8, 0.1, [0.6, 0.6, 0.6]);
  b.box(M.shop, lm(l, 0, H + 1.2, -D / 2 + 0.25), 4, 1.4, 0.05);
  // Name boards and S emblems on both long faces of the fascia.
  for (const [z, ry] of [[-D / 2 - 0.22, Math.PI], [D / 2 + 0.22, 0]] as Array<[number, number]>) {
    sign(b, X, SIGN.warschauer, lm(l, 0.8, H + 3.5, z, ry), 8, 1.0);
    emblem(b, X, 'S', lm(l, ry ? 5.2 : -5.2, H + 3.5, z, ry), 0.95);
  }
  b.light(lp(l, 0, H + 2.2, -D / 2 - 1.5), 0x9dffb0, 12, 11, 0, 4);
  b.shadowBox(lm(l, 0, H + 1.8, 0), W, 4.2, D);
  // Footbridge from the pavilion to the deck edge.
  if (deck) {
    const [p0, p1, p2, p3] = deck.poly as [Pt, Pt, Pt, Pt];
    const N: Pt = [(p0[0] + p3[0]) / 2, (p0[1] + p3[1]) / 2], S: Pt = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    const q = nearestOn([N, S], l.x, l.z), dw = Math.hypot(p0[0] - p3[0], p0[1] - p3[1]) / 2;
    const dx = (q.x - l.x) / q.d, dz = (q.z - l.z) / q.d;
    // Half extent of the pavilion towards the deck, then the gap to the deck edge.
    const ph = Math.abs(l.hx * (dx * Math.cos(l.rot) - dz * Math.sin(l.rot))) + Math.abs(l.hz * (dx * Math.sin(l.rot) + dz * Math.cos(l.rot)));
    const gap = q.d - dw - ph;
    if (gap > 0.3) {
      const mid = ph + gap / 2;
      const fb = new Matrix4().makeRotationY(Math.atan2(dx, dz)).setPosition(l.x + dx * mid, 0, l.z + dz * mid);
      b.box(M.concrete, sub(fb, 0, H - 0.25, 0), 3.4, 0.5, gap + 0.2, GREY);
      for (const s of [-1, 1]) b.box(M.iron, sub(fb, s * 1.6, H + 0.55, 0), 0.06, 1.1, gap, [0.7, 0.7, 0.7]);
    }
  }
  // Island platforms in the track field (between tracks 2-3 and 6-7), canopies, stairs down from the pavilion.
  const yard = c.m.railYards?.[0];
  if (!yard) return;
  const y = nearestOn(yard.pts, l.x, l.z), f = frame(y.x, y.z, alongRot(y.ux, y.uz)), sp = yard.width / yard.tracks;
  const dir = deck ? Math.sign(((l.x - (deck.poly[0]![0] + deck.poly[2]![0]) / 2) * y.ux + (l.z - (deck.poly[0]![1] + deck.poly[2]![1]) / 2) * y.uz) || 1) : 1;
  for (const pz of [-sp * 2, sp * 2]) {
    const pp = lp(f, dir * 20, 0, pz), pb = c.chunkOf(pp.x, pp.z);
    pb.box(M.concrete, lm(f, dir * 20, 0.45, pz), 60, 0.9, sp - 1.6, [1.0, 0.98, 0.94]);
    for (const e of [-1, 1]) pb.box(M.enamel, lm(f, dir * 20, 0.91, pz + e * ((sp - 1.6) / 2 - 0.15)), 60, 0.02, 0.18, [1.4, 1.35, 1.2]);
    for (let x = 6; x < 34; x += 6) pb.box(X.steel, lm(f, dir * x, 2.35, pz), 0.18, 2.9, 0.18, [0.6, 0.62, 0.6]);
    pb.box(M.corrugated, lm(f, dir * 20, 3.85, pz), 30, 0.14, sp + 0.6, [0.75, 0.78, 0.8]);
    // Stair: from the platform up to the pavilion floor along the platform.
    const steps = Math.round((H - 0.9) / 0.3), slen = steps * 0.32;
    for (let k = 0; k < steps; k++) pb.box(M.concrete, lm(f, dir * (2 + slen - (k + 0.5) * 0.32), 0.9 + (H - 0.9) * (k + 1) / steps - 0.06, pz), 0.34, 0.12, sp - 2.2, [0.95, 0.93, 0.9]);
    for (const e of [-1, 1]) pb.box(M.iron, sub(lm(f, dir * (2 + slen / 2), (H + 0.9) / 2 + 0.9, pz + e * (sp / 2 - 1.1)), 0, 0, 0, 0, 0, -dir * Math.atan2(H - 0.9, slen)), Math.hypot(slen, H - 0.9), 0.05, 0.05, [0.7, 0.7, 0.7]);
  }
}

/**
 * Ostbahnhof (the 1981 name): a segmental glass-and-steel train shed over the whole track field, the
 * GDR station front with tall windows, a glazed portal and the OSTBAHNHOF block on the south side.
 */
export function buildOstbahnhof(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  const M = c.mm, X = c.X, W = l.hx * 2, HZ = l.hz, GREY = M.concrete;
  const yard = c.m.railYards?.[0];
  const ny = yard ? nearestOn(yard.pts, l.x, l.z) : null;
  const vz = ny ? (ny.x - l.x) * Math.sin(l.rot) + (ny.z - l.z) * Math.cos(l.rot) : 0;
  const SY = 10, half = HZ + 0.6, rise = 7, R = (half * half + rise * rise) / (2 * rise), ang = Math.asin(half / R), cy = SY + rise - R;
  const STEEL: RGB = [0.55, 0.6, 0.6];
  // Shed: steel posts with glass on the north side, the vault, ribs, purlins, glazed end lunettes.
  for (let x = -W / 2; x <= W / 2 + 0.01; x += 4) b.box(X.steel, lm(l, x, SY / 2, vz - HZ), 0.4, SY, 0.4, STEEL);
  b.box(M.glass, lm(l, 0, SY / 2 + 1.5, vz - HZ), W, SY - 3, 0.06, [0.9, 1.05, 1.1]);
  b.box(X.steel, lm(l, 0, SY, vz - HZ), W + 0.3, 0.5, 0.6, STEEL);
  b.geo(M.glass, cached(`ost-vault-${R.toFixed(1)}-${W}`, () => new CylinderGeometry(R, R, W, 24, 1, true, Math.PI / 2 - ang, 2 * ang).rotateZ(Math.PI / 2)), lm(l, 0, cy, vz), [1.05, 1.2, 1.3]);
  for (let x = -W / 2; x <= W / 2 + 0.01; x += 4) b.geo(X.steel, cached(`ost-rib-${R.toFixed(1)}`, () => new TorusGeometry(R + 0.08, 0.16, 4, 20, 2 * ang).rotateZ(Math.PI / 2 - ang).rotateY(Math.PI / 2)), lm(l, x, cy, vz), [0.5, 0.55, 0.55]);
  for (const a of [-0.7, -0.35, 0, 0.35, 0.7]) b.box(X.steel, lm(l, 0, cy + Math.cos(a * ang) * (R + 0.1), vz + Math.sin(a * ang) * (R + 0.1)), W, 0.14, 0.14, [0.5, 0.55, 0.55]);
  const lunette = cached(`ost-lunette-${R.toFixed(1)}`, () => {
    const s = new Shape();
    s.moveTo(-half, 0);
    s.absarc(0, -(R - rise), R, Math.PI / 2 + ang, Math.PI / 2 - ang, true);
    s.lineTo(-half, 0);
    return new ShapeGeometry(s, 16);
  });
  for (const end of [-1, 1]) {
    b.geo(M.glass, lunette, lm(l, end * W / 2, SY, vz, end * Math.PI / 2), [0.95, 1.1, 1.2]);
    b.box(X.steel, lm(l, end * W / 2, SY, vz), 0.5, 0.6, 2 * half, STEEL);
    for (const z of [-HZ, HZ]) b.box(X.steel, lm(l, end * W / 2, SY / 2, vz + z), 0.6, SY, 0.6, STEEL);
  }
  // South front: concrete wall with tall windows, a projecting glazed portal, the name block.
  const fz = vz + HZ;
  b.box(GREY, lm(l, 0, SY / 2, fz - 0.4), W, SY, 0.8, [1.15, 1.18, 1.25]);
  b.box(GREY, lm(l, 0, SY + 0.3, fz - 0.4), W + 0.4, 0.6, 1.1, [1.05, 1.08, 1.15]);
  for (let x = -W / 2 + 2.5; x < W / 2 - 1; x += 3.2) {
    if (Math.abs(x) < 7.5) continue;
    b.box(M.glass, lm(l, x, 5, fz + 0.02), 1.6, 6.5, 0.05, [1.0, 1.15, 1.2]);
    b.box(M.stucco, lm(l, x, 1.6, fz + 0.12), 2.0, 0.2, 0.25, [0.9, 0.92, 0.95]);
  }
  b.box(GREY, lm(l, 0, 6.6, fz - 0.4), 14, 13.2, 1.6, [1.25, 1.28, 1.35]);
  for (const x of [-4.2, 0, 4.2]) {
    b.box(M.glass, lm(l, x, 5.6, fz + 0.42), 3.2, 9.2, 0.05, [1.1, 1.25, 1.3]);
    for (let yy = 1.6; yy < 10.2; yy += 1.4) b.box(M.iron, lm(l, x, yy, fz + 0.45), 3.2, 0.06, 0.04, [0.4, 0.4, 0.4]);
  }
  b.box(M.dark, lm(l, 0, 1.3, fz + 0.43), 2.4, 2.6, 0.04);
  b.box(GREY, lm(l, 0, 14.4, fz - 0.2), 16, 2.4, 1, [1.1, 1.12, 1.18]);
  sign(b, X, SIGN.ostbahnhof, lm(l, 0, 14.4, fz + 0.32), 15, 1.88);
  for (const x of [-5.5, 5.5]) b.light(lp(l, x, 3.5, fz + 2.2), 0xffb060, 14, 11, 0.1, 3.5);
  b.shadowBox(lm(l, 0, SY / 2, fz - 0.4), W, SY, 0.8);
  b.shadowBox(lm(l, 0, SY + rise / 2, vz), W, rise, 2 * half);
}
