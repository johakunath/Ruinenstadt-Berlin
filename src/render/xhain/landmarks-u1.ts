// Xhain (M15) landmarks: U1 stations with Schlesisches Tor, St.-Thomas-Kirche, and the cutaway caps.
import { CircleGeometry, ConeGeometry, CylinderGeometry, RingGeometry, SphereGeometry } from 'three';
import type { Landmark, LandmarkKind, Pt, Viaduct } from '../../data/map';
import { rectPoly } from '../../data/cut';
import { type ChunkBuilder, gableEnds, gableRoof, lm, lp, steppedGable, walls } from '../map-world';
import { type Ctx, type RGB, alongRot, archOpening, cached, emblem, frame, k3, nearestOn, ringGeo, scaled, sign } from './helpers';
import { SIGN } from './mats';

/** U1 station on the viaduct (walk under): side platforms, steel and glass hall, gabled glass roof, names. */
export function buildU1Station(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  const M = c.mm, X = c.X;
  const v = c.m.viaducts?.find((q) => q.kind === 'hochbahn');
  if (!v) return;
  const p = nearestOn(v.pts, l.x, l.z), f = frame(p.x, p.z, alongRot(p.ux, p.uz));
  if (l.name === 'Schlesisches Tor') { buildSchlesischesTor(c, b, f, v, l.name); return; }
  const h = v.h, L = Math.max(24, l.hx * 2), D = v.width + 2.4, PH = h + 0.9, RH = PH + 4.2;
  const row = SIGN[l.name as 'Kottbusser Tor'] ?? SIGN['Kottbusser Tor'];
  for (const side of [-1, 1]) {
    const z = side * (D / 2 - 1.2);
    b.box(M.concrete, lm(f, 0, PH - 0.45, z), L, 0.9, 2.4, [1.0, 1.0, 0.96]);
    b.box(M.enamel, lm(f, 0, PH + 0.01, z - side * 1.08), L, 0.02, 0.2, [1.4, 1.2, 0.3]);
    // Outer wall: steel posts, a low panel, a glass band, the name boards and U emblems.
    for (let x = -L / 2; x <= L / 2 + 0.01; x += 4) b.box(X.steel, lm(f, x, (PH + RH) / 2, side * D / 2), 0.25, RH - PH, 0.25);
    b.box(X.steel, lm(f, 0, PH + 0.6, side * D / 2), L, 1.2, 0.1, [0.8, 0.85, 0.8]);
    b.box(M.glass, lm(f, 0, PH + 2.4, side * D / 2), L, 2.4, 0.05, [1.15, 1.35, 1.3]);
    for (const x of [-L / 4, L / 4]) sign(b, X, row, lm(f, x, PH + 0.6, side * (D / 2 + 0.07), side > 0 ? 0 : Math.PI), 6, 0.75);
    emblem(b, X, 'U', lm(f, 0, PH + 0.65, side * (D / 2 + 0.07), side > 0 ? 0 : Math.PI), 1);
    b.box(X.steel, lm(f, 0, RH, side * D / 2), L + 0.4, 0.3, 0.35, [0.7, 0.75, 0.7]);
  }
  for (const end of [-1, 1]) {
    b.box(X.steel, lm(f, end * L / 2, (PH + RH) / 2, 0), 0.3, RH - PH, D, [0.75, 0.8, 0.75]);
    b.box(M.glass, lm(f, end * L / 2, RH + 0.2, 0), 0.05, 0.4, D, [1.1, 1.3, 1.25]);
  }
  b.geo(M.glass, gableRoof(L, D, 2.2), lm(f, 0, RH, 0), [0.95, 1.1, 1.1]);
  b.geo(X.steel, gableEnds(L, D, 2.2), lm(f, 0, RH, 0), [0.8, 0.85, 0.8]);
  b.box(X.steel, lm(f, 0, RH + 2.2, 0), L + 0.8, 0.25, 0.4, [0.7, 0.75, 0.7]);
  for (let x = -L / 2; x <= L / 2 + 0.01; x += 4) b.geo(X.steel, cached(`u1-roofrib-${D}`, () => gableEnds(0.08, D + 0.8, 2.25)), lm(f, x, RH, 0), [0.7, 0.75, 0.7]);
  // Warm light from the platform hall, seen through the glass (one spot, like a door lamp).
  b.light(lp(f, 0, PH + 2, 0), 0xffc890, 10, 10, 0.05, 4);
}

/** U-Bahnhof Schlesisches Tor (1902): brick and sandstone hall on the viaduct, steep slate roof, Dutch gables, corner turret. */
function buildSchlesischesTor(c: Ctx, b: ChunkBuilder, f: Landmark, v: Viaduct, name: string): void {
  const M = c.mm, X = c.X, h = v.h, L = 30, D = v.width + 3, Y0 = h - 1.6, Y1 = h + 5.6;
  const SAND: RGB = [1.25, 1.05, 0.8], RED: RGB = [0.95, 0.58, 0.48];
  b.box(M.brick, lm(f, 0, (Y0 + Y1) / 2, 0), L, Y1 - Y0, D, RED);
  for (const y of [Y0 + 0.25, h + 0.95, Y1 - 0.2]) b.box(M.stucco, lm(f, 0, y, 0), L + 0.3, 0.45, D + 0.3, SAND);
  // Tall arched windows (lit glass) on both long sides, sandstone rings.
  for (const side of [-1, 1]) {
    for (let x = -L / 2 + 2.5; x < L / 2 - 1; x += 3.3) {
      archOpening(b, lm(f, x, h + 1.3, side * (D / 2 + 0.02), side > 0 ? 0 : Math.PI), 1.7, 3.6, M.glass, [1.6, 1.25, 0.8], M.stucco, SAND);
    }
    // Under the hall: sandstone soffit band and arched portals over the street between the pillars.
    for (let x = -L / 2 + 3.75; x < L / 2; x += 7.5) b.geo(M.brick, ringGeo(2.6, 0.5), lm(f, x, Y0 - 0.1, side * (D / 2 + 0.02), side > 0 ? 0 : Math.PI), SAND);
  }
  b.box(M.stucco, lm(f, 0, Y0 - 0.15, 0), L + 0.2, 0.3, D + 0.2, k3(SAND, 0.8));
  // Steep slate roof, stepped (Dutch) gables at both ends and two cross gables to the street.
  b.geo(M.roof, gableRoof(L, D, 6), lm(f, 0, Y1, 0), [0.42, 0.46, 0.55]);
  b.geo(M.brick, gableEnds(L, D, 6), lm(f, 0, Y1, 0), RED);
  for (const end of [-1, 1]) steppedGable(b, f, end * (L / 2 + 0.2), Y1, 0, D * 0.8, Math.PI / 2);
  for (const x of [-L / 4, L / 4]) for (const side of [-1, 1]) {
    b.box(M.brick, lm(f, x, Y1 + 1.4, side * (D / 2 - 0.5)), 5, 2.8, 1.2, RED);
    steppedGable(b, f, x, Y1 + 2.8, side * (D / 2 - 0.5), 5);
    archOpening(b, lm(f, x, Y1 + 0.4, side * (D / 2 + 0.11), side > 0 ? 0 : Math.PI), 1.4, 2.2, M.glass, [1.5, 1.2, 0.8], M.stucco, SAND);
  }
  // Corner turret toward the Oberbaumstraße with a needle spire.
  const tx = L / 2 - 1.5, tz = D / 2 + 0.5;
  b.geo(M.brick, cached('st-turret', () => new CylinderGeometry(1.8, 1.8, 1, 8)), scaled(lm(f, tx, (Y0 + Y1 + 5) / 2, tz), 1, Y1 + 5 - Y0), RED);
  b.geo(M.stucco, cached('st-turret-band', () => new CylinderGeometry(1.95, 1.95, 0.4, 8)), lm(f, tx, Y1 + 0.2, tz), SAND);
  b.geo(M.roof, cached('st-spire', () => new ConeGeometry(2.1, 7, 8)), lm(f, tx, Y1 + 5 + 3.5, tz), [0.42, 0.46, 0.55]);
  b.geo(M.stucco, cached('ob-ball', () => new SphereGeometry(0.35, 8, 6)), lm(f, tx, Y1 + 12.2, tz), [1.6, 1.25, 0.45]);
  // Name boards and U emblems over the street on both sides.
  for (const side of [-1, 1]) {
    sign(b, X, SIGN[name as 'Schlesisches Tor'] ?? SIGN['Schlesisches Tor'], lm(f, -3, h - 0.55, side * (D / 2 + 0.06), side > 0 ? 0 : Math.PI), 7, 0.88);
    emblem(b, X, 'U', lm(f, 2.5, h - 0.55, side * (D / 2 + 0.06), side > 0 ? 0 : Math.PI), 1.1);
  }
  b.light(lp(f, 0, h - 2, D / 2 + 1), 0xffb060, 12, 10, 0.05, 4);
  b.shadowBox(lm(f, 0, (Y0 + Y1) / 2, 0), L, Y1 - Y0, D);
}

/** St.-Thomas-Kirche: yellow brick, nave and transept, drum and copper dome over the crossing, two west towers, apse. */
export function buildThomaskirche(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  const M = c.mm, X = c.X, Y = X.yellow;
  const at = (x: number, z: number): { x: number; z: number } => { const p = lp(l, x, 0, z); return { x: p.x, z: p.z }; };
  const NW = 9, NH = 13, SLATE: RGB = [0.48, 0.52, 0.6], COPPER: RGB = [0.7, 1.2, 0.98], GLASS: RGB = [1.5, 1.05, 0.65];
  // Nave (front part toward the towers) and transept.
  walls(b, { ...at(0, 2.5), rot: l.rot, w: NW, d: 10 }, Y, NH, [], 1869);
  b.geo(M.roof, gableRoof(10, NW, 4.5), lm(l, 0, NH, 2.5, Math.PI / 2), SLATE);
  walls(b, { ...at(0, -3.5), rot: l.rot, w: 16, d: 6 }, Y, NH, [], 1865);
  b.geo(M.roof, gableRoof(16, 6, 3.5), lm(l, 0, NH, -3.5), SLATE);
  b.geo(Y, gableEnds(16, 6, 3.5), lm(l, 0, NH, -3.5));
  // Tall round-arched windows with warm glass (two rows on the transept ends, one row along the nave).
  for (const side of [-1, 1]) {
    for (const z of [0.5, 4.5]) archOpening(b, lm(l, side * (NW / 2 + 0.02), 3, z, side * Math.PI / 2), 1.6, 6.5, M.glass, GLASS, M.stucco, [1.2, 1.05, 0.85]);
    archOpening(b, lm(l, side * 8.02, 2.5, -3.5, side * Math.PI / 2), 2.4, 8, M.glass, GLASS, M.stucco, [1.2, 1.05, 0.85]);
    b.geo(M.glass, cached('tk-rose', () => new CircleGeometry(1.2, 16)), lm(l, side * 8.03, NH + 1.3, -3.5, side * Math.PI / 2), GLASS);
  }
  // Apse.
  b.geo(Y, cached('tk-apse', () => new CylinderGeometry(3.6, 3.6, 1, 14, 1, false, Math.PI / 2, Math.PI)), scaled(lm(l, 0, 5.5, -6.5), 1, 11));
  b.geo(M.roof, cached('tk-apse-roof', () => new SphereGeometry(3.7, 14, 6, Math.PI / 2, Math.PI, 0, Math.PI / 2)), scaled(lm(l, 0, 11, -6.5), 1, 0.7), SLATE);
  // Crossing: octagonal drum with windows, copper dome, lantern and cross.
  b.geo(Y, cached('tk-drum', () => new CylinderGeometry(4.4, 4.4, 1, 8)), scaled(lm(l, 0, NH + 3.5, -3.5), 1, 7));
  b.geo(M.stucco, cached('tk-drum-band', () => new CylinderGeometry(4.6, 4.6, 0.5, 8)), lm(l, 0, NH + 7.1, -3.5), [1.1, 1.0, 0.85]);
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (Math.PI / 4), r = 4.4 * Math.cos(Math.PI / 8) + 0.03;
    archOpening(b, lm(l, Math.sin(a) * r, NH + 1.6, -3.5 + Math.cos(a) * r, a), 1.1, 3.4, M.glass, GLASS, null);
  }
  b.geo(X.steel, cached('tk-dome', () => new SphereGeometry(4.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), scaled(lm(l, 0, NH + 7.3, -3.5), 1, 1.25), COPPER);
  b.geo(X.steel, cached('tk-lantern', () => new CylinderGeometry(0.9, 1.0, 2.4, 8)), lm(l, 0, NH + 13.9, -3.5), COPPER);
  b.geo(X.steel, cached('tk-lantern-cap', () => new ConeGeometry(1.1, 2.2, 8)), lm(l, 0, NH + 16.2, -3.5), COPPER);
  b.box(M.stucco, lm(l, 0, NH + 18.1, -3.5), 0.14, 1.6, 0.14, [1.6, 1.25, 0.45]);
  b.box(M.stucco, lm(l, 0, NH + 18.4, -3.5), 0.8, 0.14, 0.14, [1.6, 1.25, 0.45]);
  // West front between the towers: gable with rose window, portal.
  b.geo(Y, gableEnds(0.01, NW, 4.5), lm(l, 0, NH, 7.5, Math.PI / 2));
  b.geo(M.glass, cached('tk-rose-front', () => new CircleGeometry(1.5, 16)), lm(l, 0, NH - 2.4, 7.52), GLASS);
  b.geo(M.stucco, cached('tk-rose-ring', () => new RingGeometry(1.5, 1.9, 16)), lm(l, 0, NH - 2.4, 7.53), [1.2, 1.05, 0.85]);
  archOpening(b, lm(l, 0, 0, 7.53), 2.8, 4.6, M.door, [0.6, 0.5, 0.45], M.stucco, [1.2, 1.05, 0.85]);
  // Two towers with belfries and slate pyramid spires.
  for (const x of [-5.6, 5.6]) {
    b.box(Y, lm(l, x, 12, 9.5), 3.8, 24, 4, [1, 1, 1], 0.5);
    b.box(M.stucco, lm(l, x, 17, 9.5), 4.1, 0.4, 4.3, [1.1, 1.0, 0.85]);
    b.box(M.stucco, lm(l, x, 24.1, 9.5), 4.3, 0.5, 4.5, [1.1, 1.0, 0.85]);
    for (const [ox, oz, ry] of [[0, 2.02, 0], [0, -2.02, Math.PI], [1.92, 0, Math.PI / 2], [-1.92, 0, -Math.PI / 2]] as Array<[number, number, number]>) {
      archOpening(b, lm(l, x + ox, 18.5, 9.5 + oz, ry), 1.3, 3.8, M.brick, [0.12, 0.09, 0.08], M.stucco, [1.1, 1.0, 0.85]);
      archOpening(b, lm(l, x + ox, 4, 9.5 + oz, ry), 0.9, 2.6, M.glass, GLASS, null);
    }
    b.geo(M.roof, cached('tk-spire', () => new ConeGeometry(3.1, 9, 4)), lm(l, x, 24.35 + 4.5, 9.5, Math.PI / 4), SLATE);
    b.box(M.stucco, lm(l, x, 34, 9.5), 0.12, 1.2, 0.12, [1.6, 1.25, 0.45]);
    b.shadowBox(lm(l, x, 12, 9.5), 3.8, 24, 4);
  }
  b.light(lp(l, 0, 3.5, 10.5), 0xffb060, 12, 10, 0.15, 3.5);
  b.shadowBox(lm(l, 0, NH / 2, 0), 16, NH, 20);
  b.shadowBox(lm(l, 0, NH + 6, -3.5), 9, 12, 9);
}

/**
 * V1 B cutaway lids (landmark frame: x, z centre, w along x, d along z) of the flagged landmarks, next to
 * their builders. Thomaskirche: nave, transept, two towers and the apse as a half disc.
 */
const CAPS: Partial<Record<LandmarkKind, Array<{ x: number; z: number; w: number; d: number }>>> = {
  thomaskirche: [{ x: 0, z: 2.5, w: 9, d: 10 }, { x: 0, z: -3.5, w: 16, d: 6 }, { x: -5.6, z: 9.5, w: 3.8, d: 4 }, { x: 5.6, z: 9.5, w: 3.8, d: 4 }],
  bethanien: [{ x: 0, z: 0, w: 12, d: 20 }],
  // Walk-under stations: no lid, the hero stands under the cut.
  u1station: [],
};

/** Cap polygons of a flagged landmark (world ground plane); unlisted kinds get their footprint. */
export function landmarkCaps(l: Landmark): Pt[][] {
  const rect = (x: number, z: number, w: number, d: number): Pt[] => { const p = lp(l, x, 0, z); return rectPoly({ x: p.x, z: p.z, rot: l.rot, hw: w / 2, hd: d / 2 }); };
  const out = (CAPS[l.kind] ?? [{ x: 0, z: 0, w: l.hx * 2, d: l.hz * 2 }]).map((c) => rect(c.x, c.z, c.w, c.d));
  if (l.kind === 'thomaskirche') {
    // Apse: half disc of radius 3.6 behind the transept (local -z).
    const apse: Pt[] = [];
    for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + (i / 8) * Math.PI, p = lp(l, 3.6 * Math.sin(a), 0, -6.5 + 3.6 * Math.cos(a)); apse.push([p.x, p.z]); }
    out.push(apse);
  }
  return out;
}
