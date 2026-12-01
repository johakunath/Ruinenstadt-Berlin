// City West step 4 sights: Bahnhof Zoologischer Garten (1882), the Löwentor and the Elefantentor.
import { CircleGeometry, ConeGeometry, Matrix4, Vector3 } from 'three';
import { OPEN_PARTS } from '../../data/map';
import { cached, pane, sub } from '../landmarks';
import type { RGB } from '../charlottenburg-world';
import { ROW, T, cell } from './citywest-atlas';
import { type K, archWin, beam, bills, blob, bx, cy, lantern, opening, post, quad, rubble, scraps, sign } from './citywest-helpers';

// ---------------------------------------------------------------- Bahnhof Zoologischer Garten (1882)

/**
 * Stadtbahn station of 1882 on the brick viaduct. Photos: a single iron hall over two tracks and the island
 * platform, segmental lattice arches springing from cast-iron posts on the viaduct edge, a ventilating lantern
 * along the ridge, glazed end lunettes with radiating bars, enamel name boards on the platform*, gas lanterns*,
 * the brick viaduct below with round-arched windows and a stone band* toward the Hardenbergplatz.
 * Game (E8): the glass is gone (bare ribs, the hero stays visible), the deck is the terrace at 6.5 m.
 * Local frame: z along the rail (north-east), +x the train side (north-west), −x the platform and the camera.
 */
export function zoobahnhof(k: K): void {
  const { b, M, l } = k, Y = 6.5, X = 5.3, P = 3.4, R = 3.6, L = l.hz - 0.4;
  /** Point on the arch: t 0 … 1 from the south-east post to the north-west one. */
  const arc = (t: number, off = 0): Vector3 => {
    const a = Math.PI * (1 - t), span = X + off * 0.4;
    return new Vector3(Math.cos(a) * span, Y + P + Math.sin(a) * (R + off), 0);
  };
  const ribs: number[] = [];
  for (let z = -L; z <= L + 0.01; z += (2 * L) / 6) ribs.push(z);
  ribs.forEach((z, ri) => {
    const end = ri === 0 || ri === ribs.length - 1, n = 10;
    // Wear: the third rib lost a piece of its north-west half (hangs short).
    const lost = ri === 2 ? 7 : n;
    for (const s of [-1, 1]) {
      post(k, M.iron, s * X, Y, z, 0.15, P, T.ironDark, 8, 0.12);
      bx(k, M.iron, s * X, Y, z, 0.46, 0.25, 0.46, T.ironDark);
      bx(k, M.iron, s * X, Y + P - 0.25, z, 0.42, 0.3, 0.42, T.iron);
      // Bracket from the post into the arch.
      beam(k, M.iron, new Vector3(s * X, Y + P - 0.9, z), new Vector3(s * (X - 0.9), Y + P + 0.2, z), 0.1, 0.1, T.iron);
    }
    for (let i = 0; i < lost; i++) {
      const p0 = arc(i / n), p1 = arc((i + 1) / n), q0 = arc(i / n, 0.55), q1 = arc((i + 1) / n, 0.55);
      for (const [a, c] of [[p0, p1], [q0, q1]] as const) beam(k, M.iron, a.clone().setZ(z), c.clone().setZ(z), 0.16, 0.12, T.iron);
      // Lattice: one diagonal per segment.
      beam(k, M.iron, (i % 2 ? p0 : q0).clone().setZ(z), (i % 2 ? q1 : p1).clone().setZ(z), 0.06, 0.06, T.iron);
    }
    if (lost < n) {
      const p = arc(lost / n);
      beam(k, M.iron, p.clone().setZ(z), p.clone().setZ(z).add(new Vector3(-0.3, -1.8, 0.2)), 0.14, 0.1, T.iron);
    }
    // End arches: the lunette with radiating glazing bars, a tie bar with the station clock.
    if (end) {
      for (let i = 1; i < 8; i++) {
        const p = arc(i / 8);
        beam(k, M.iron, new Vector3(0, Y + P + 0.1, z), p.clone().setZ(z), 0.05, 0.05, T.iron);
      }
      bx(k, M.iron, 0, Y + P, z, 2 * X, 0.18, 0.14, T.iron);
      const out = z < 0 ? -1 : 1;
      k.b.geo(M.clock, cached('cw-clock', () => new CircleGeometry(0.55, 16)), k.F(0, Y + P - 0.75, z + out * 0.1, out < 0 ? Math.PI : 0));
      bx(k, M.iron, 0, Y + P - 1.4, z, 1.3, 1.3, 0.1, T.ironDark);
      bx(k, M.iron, 0, Y + P - 0.15, z, 0.08, 0.2, 0.08, T.iron);
    }
  });
  // Purlins: eaves, two on each slope, the ridge lantern.
  for (const t of [0.0, 0.18, 0.34, 0.66, 0.82, 1.0]) {
    const p = arc(t, 0.55);
    bx(k, M.iron, p.x, p.y - 0.08, 0, 0.14, 0.14, 2 * L, T.iron);
  }
  const top = Y + P + R + 0.55;
  for (const s of [-1, 1]) bx(k, M.iron, s * 0.9, top - 0.1, 0, 0.1, 0.1, 2 * L, T.iron);
  for (const z of ribs) for (const s of [-1, 1]) bx(k, M.iron, s * 0.9, top - 0.1, z, 0.1, 0.9, 0.1, T.iron);
  bx(k, M.iron, 0, top + 0.75, 0, 2.2, 0.12, 2 * L, T.ironDark);
  // A strip of zinc roof survives along the north-west eave and a few panes hang there, away from the camera.
  {
    const p0 = arc(0.86, 0.6), p1 = arc(1, 0.6);
    const m = new Vector3().addVectors(p0, p1).multiplyScalar(0.5), ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    k.b.box(M.slate, k.F(m.x, m.y, 0, 0, 0, ang), Math.hypot(p1.x - p0.x, p1.y - p0.y), 0.06, 2 * L - 2, T.slate);
  }
  for (const [t, z] of [[0.72, -6], [0.78, 3.5], [0.7, 7.5]] as const) {
    const p = arc(t, 0.6), ang = Math.atan2(Math.cos(Math.PI * (1 - t)) * -1, 1);
    k.b.box(M.glass, k.F(p.x, p.y - 0.05, z, 0, 0, -ang * 0.4 - 0.5), 1.4, 0.03, 2.2);
  }
  // Platform furniture on the deck (thin, out of the walking line): name boards on posts by the platform edge,
  // gas lanterns, two benches, the stationmaster's hut at the south-west end, luggage and fallen glass.
  for (const z of [-6.5, 4.5]) {
    for (const dz of [-1.3, 1.3]) post(k, M.iron, 1.1, Y, z + dz, 0.05, 3.0, T.ironDark, 6);
    bx(k, M.enamel, 1.1, Y + 2.25, z, 0.1, 0.62, 3.0, T.ironDark);
    for (const s of [-1, 1]) sign(k, k.F(1.1 + s * 0.06, Y + 2.56, z, s * Math.PI / 2), 2.8, 0.5, cell(ROW.station));
  }
  for (const z of [-9, -1.5, 8]) lantern(k, 1.1, z, 3.2, Y);
  for (const z of [-3.5, 1.8]) {
    bx(k, M.darkWood, -0.6, Y + 0.42, z, 0.45, 0.06, 1.8, T.wood);
    bx(k, M.darkWood, -0.8, Y + 0.5, z, 0.06, 0.5, 1.8, T.wood);
    for (const dz of [-0.75, 0.75]) bx(k, M.iron, -0.6, Y, z + dz, 0.4, 0.42, 0.06, T.ironDark);
  }
  bx(k, M.darkWood, -3.8, Y, -9.0, 1.6, 2.4, 1.6, T.wood);
  bx(k, M.slate, -3.8, Y + 2.4, -9.0, 1.9, 0.12, 1.9, T.slate);
  pane(b, k.F(-3.8, Y + 1.5, -8.18), 0.8, 0.8, k.rng, 0.4);
  bx(k, M.burlap, -1.0, Y, 9.2, 0.9, 0.55, 0.6, [0.9, 0.8, 0.65]);
  bx(k, M.darkWood, -0.9, Y + 0.55, 9.3, 0.7, 0.4, 0.5, T.wood);
  for (let i = 0; i < 12; i++) k.b.box(M.glass, k.F(k.rng.range(-4.4, 0.8), Y + 0.02, k.rng.range(-9, 9), k.rng.range(0, 3)), k.rng.range(0.12, 0.4), 0.02, k.rng.range(0.12, 0.4));
  // Street level: the viaduct face toward the Hardenbergplatz (−x): a sandstone band, round-arched windows of
  // the booking hall, the entrance with the name board over it (the stair lands at local z ≈ −1).
  const fx = -5.02;
  bx(k, M.stucco, fx - 0.06, 4.6, 0, 0.14, 0.4, 2 * l.hz, T.sand);
  bx(k, M.stucco, fx - 0.06, 0, 0, 0.14, 0.7, 2 * l.hz, T.sandDark);
  for (const z of [-10.5, -8, 5.5, 10.5]) archWin(k, k.F(fx - 0.02, 1.2, z, -Math.PI / 2), 1.5, 3.0, 0.5, { mat: M.stucco, t: T.sand });
  opening(k, k.F(fx - 0.02, 0, 8, -Math.PI / 2), 2.4, 3.6, { mat: M.stucco, t: T.sand });
  sign(k, k.F(fx - 0.14, 3.95, 8, -Math.PI / 2), 2.4, 0.42, cell(ROW.shops, 4, 6));
  sign(k, k.F(fx - 0.22, 5.15, -8.5, -Math.PI / 2), 4.4, 0.62, cell(ROW.station));
  // A bill wall between the booking-hall windows (2026-11-19): period posters, torn scraps.
  const wf = k.F(fx - 0.02, 0, 0, -Math.PI / 2);
  bills(k, wf, [['sechstage', -5.8, 1.75, 1.3], ['boxen', -5.1, 1.7, 1.3, 0.03], ['kino', -4.35, 1.8, 1.3], ['revue', 1.2, 1.75, 1.3], ['zoo', 1.95, 1.7, 1.3, -0.04], ['variete', 2.7, 1.8, 1.3], ['weissewoche', 3.45, 1.72, 1.3, 0.02]]);
  scraps(k, wf, [['kabarett', -3.55, 1.5, 0.5, 0.7, [0, 0.4, 0.8, 1]], ['revue', -2.9, 2.0, 0.45, 0.4, [0.1, 0, 0.9, 0.4]], ['boxen', 0.3, 1.4, 0.4, 0.6, [0.2, 0.5, 1, 1]], ['kino', -0.4, 2.1, 0.5, 0.35, [0, 0.1, 1, 0.4]]]);
  b.shadowBox(k.F(0, Y + P + 1.5, 0), 2 * X, 3, 2 * L);
}

// ---------------------------------------------------------------- Zoo gates

/** A lion couchant on `m` (facing +z): body, mane, head, forepaws, tail. Sandstone. */
function lion(k: K, m: Matrix4, t: RGB, head = true): void {
  const M = k.M;
  blob(k, M.stucco, sub(m, 0, 0.42, -0.25), 0.4, 0.38, 0.85, t);
  blob(k, M.stucco, sub(m, 0, 0.7, 0.5), 0.5, 0.52, 0.42, t);
  if (head) {
    blob(k, M.stucco, sub(m, 0, 0.8, 0.82), 0.25, 0.27, 0.27, [t[0] * 1.05, t[1] * 1.05, t[2] * 1.05]);
    k.b.box(M.stucco, sub(m, 0, 0.72, 1.04), 0.2, 0.14, 0.14, t);
  }
  for (const s of [-1, 1]) k.b.box(M.stucco, sub(m, s * 0.2, 0.12, 0.85), 0.18, 0.22, 0.7, t);
  k.b.box(M.stucco, sub(m, 0.3, 0.12, -0.95, 0.5), 0.1, 0.1, 0.7, t);
}

/**
 * Löwentor (main gate on the Hardenbergplatz). Photos (pre-1914 postcards): two heavy rusticated sandstone
 * pillars* with a cornice, a recumbent lion on each, a wrought-iron arch with the gilt name between them*,
 * lanterns on the pillars*, open iron gate leaves folded back*. Built worn: one lion lost its head (on the
 * ground), soot, the arch slightly bent. The passage stays open (`OPEN_PARTS.loewentor`). Local +z faces west.
 */
export function loewentor(k: K): void {
  const { M } = k, H = 4.2, ST = T.sand;
  for (const p of OPEN_PARTS.loewentor!) {
    const w = p.hx * 2, d = p.hz * 2;
    bx(k, M.stone, p.x, 0, p.z, w + 0.2, 0.9, d + 0.2, T.sandDark);
    bx(k, M.stone, p.x, 0.9, p.z, w, H - 0.9, d, ST);
    // Rustication joints.
    for (let y = 1.5; y < H - 0.4; y += 0.6) bx(k, M.stone, p.x, y, p.z, w + 0.04, 0.06, d + 0.04, T.sandDark);
    bx(k, M.stone, p.x, H, p.z, w + 0.3, 0.35, d + 0.3, T.stone);
    bx(k, M.stone, p.x, H + 0.35, p.z, w - 0.2, 0.35, d - 0.2, ST);
    const headless = p.x > 0;
    const m = k.F(p.x, H + 0.7, p.z);
    lion(k, m, T.stone, !headless);
    if (headless) {
      // The head lies at the pillar foot; a broken stump in its place.
      k.b.box(M.stone, sub(m, 0, 0.85, 0.82), 0.34, 0.3, 0.3, T.sandDark);
      blob(k, M.stone, k.F(p.x + p.hx + 0.12, 0.2, p.z + 1.0), 0.2, 0.2, 0.22, T.stone);
    }
    // Lanterns on brackets at the passage side.
    const s = -Math.sign(p.x), lx = p.x + s * (p.hx + 0.25);
    bx(k, M.iron, lx - s * 0.12, 3.0, 0, 0.3, 0.06, 0.06, T.ironDark);
    k.b.geo(M.lampGlass, cy(0.14, 0.1, 0.42, 6), k.F(lx, 2.86, 0));
    k.b.geo(M.iron, cy(0.02, 0.19, 0.2, 6), k.F(lx, 3.17, 0), T.ironDark);
    // Gate leaf folded back flat against the pillar's passage face.
    const fx = p.x + s * (p.hx + 0.06);
    for (const yy of [0.25, 2.3]) bx(k, M.iron, fx, yy, 0, 0.05, 0.08, 2.6, T.ironDark);
    for (let i = 0; i < 10; i++) bx(k, M.iron, fx, 0.2, -1.2 + i * 0.27, 0.035, 2.4, 0.035, T.ironDark);
  }
  // The arch with the gilt name, both faces.
  const ix = OPEN_PARTS.loewentor![1]!.x - OPEN_PARTS.loewentor![1]!.hx;
  for (let i = 0; i < 8; i++) {
    const a0 = Math.PI * (i / 8), a1 = Math.PI * ((i + 1) / 8);
    beam(k, M.iron, new Vector3(-Math.cos(a0) * ix, 4.9 + Math.sin(a0) * 0.8 - (i < 3 ? 0.06 * i : 0), 0), new Vector3(-Math.cos(a1) * ix, 4.9 + Math.sin(a1) * 0.8, 0), 0.1, 0.1, T.ironDark);
  }
  bx(k, M.iron, 0, 4.85, 0, ix * 2, 0.1, 0.1, T.ironDark);
  sign(k, k.F(0, 5.22, 0), 3.8, 0.42, cell(ROW.ubahn, 1, 2), true);
  // 2026-11-19: bills on the outer pillar faces (local ±x, the camera sees +x), moss on the lions' backs.
  for (const s of [-1, 1]) {
    const om = k.F(s * (3.6 + 1.1 + 0.02), 0, 0, (s * Math.PI) / 2);
    bills(k, om, s > 0 ? [['zoo', -0.5, 2.1, 1.3], ['sechstage', 0.35, 2.0, 1.2, 0.04]] : [['kabarett', 0.2, 2.1, 1.2]]);
    scraps(k, om, [['boxen', s > 0 ? 0.95 : -0.6, 2.5, 0.4, 0.5, [0, 0, 0.8, 0.5]]]);
    blob(k, M.stone, k.F(s * 3.6, H + 1.32, -0.3), 0.36, 0.12, 0.6, [0.52, 0.66, 0.42], 6);
  }
  rubble(k, -5, -2.6, -1.4, 1.4, 6, T.sand);
}

/** A kneeling elephant on `m` (facing +z): body, head, ears, trunk, tusks, folded legs. */
function elephant(k: K, m: Matrix4, t: RGB): void {
  const M = k.M, b = k.b;
  blob(k, M.stucco, sub(m, 0, 1.05, -0.35), 0.72, 0.7, 1.05, t, 10);
  blob(k, M.stucco, sub(m, 0, 1.45, 0.65), 0.5, 0.52, 0.48, t);
  for (const s of [-1, 1]) {
    blob(k, M.stucco, sub(m, s * 0.55, 1.42, 0.5, s * 0.4), 0.09, 0.6, 0.5, [t[0] * 0.95, t[1] * 0.95, t[2] * 0.95], 6);
    // Folded forelegs reach forward, hind legs tucked.
    b.box(M.stucco, sub(m, s * 0.32, 0.2, 0.55), 0.38, 0.4, 0.85, t);
    b.box(M.stucco, sub(m, s * 0.5, 0.3, -0.95), 0.42, 0.55, 0.75, t);
    // Tusks.
    b.geo(M.enamel, cached('cw-tusk', () => new ConeGeometry(0.06, 0.6, 5)), sub(m, s * 0.2, 1.08, 1.0, 0, 1.2), T.pearl);
  }
  // Trunk in three pieces curling to the ground.
  b.geo(M.stucco, cy(0.13, 0.17, 0.6, 7), sub(m, 0, 1.15, 1.02, 0, 0.35), t);
  b.geo(M.stucco, cy(0.1, 0.13, 0.55, 7), sub(m, 0, 0.62, 1.18, 0, 0.1), t);
  b.geo(M.stucco, cy(0.08, 0.1, 0.32, 6), sub(m, 0, 0.26, 1.3, 0, -0.9), t);
  // Saddle cloth under the column, berry with a pearl hem.
  b.box(M.linen, sub(m, 0, 1.72, -0.35, 0, 0, 0), 1.25, 0.12, 1.0, T.berry);
  for (const s of [-1, 1]) b.box(M.linen, sub(m, s * 0.68, 1.35, -0.35), 0.06, 0.75, 0.95, T.berry);
}

/**
 * Elefantentor (1899), the main gate on the Budapester Straße. Photos and period cards (about 1900 and 1910,
 * „Zoologischer Garten, Haupteingang“): two elephants kneeling on stone plinths*, each carrying a painted pillar
 * on its back, the pillars hold a tall convex pagoda hood with dark glazed tiles, a red underside with gilt
 * ornament, upturned eave tips and crests on the ridge; the name board on the beam*, lanterns under it*.
 * Built worn: a crest broken off (on the ground), a tusk missing, soot. Passage open (`OPEN_PARTS.elefantentor`).
 */
export function elefantentor(k: K): void {
  const { b, M } = k, ST = T.stone, LQ = M.carPaint, OCH: RGB = [0.86, 0.44, 0.24], TILE: RGB = [0.5, 0.95, 0.95];
  for (const p of OPEN_PARTS.elefantentor!) {
    bx(k, M.stone, p.x, 0, p.z, p.hx * 2, 0.85, p.hz * 2, T.sandDark);
    bx(k, M.stone, p.x, 0.85, p.z, p.hx * 2 + 0.12, 0.14, p.hz * 2 + 0.12, ST);
    elephant(k, k.F(p.x, 0.99, p.z + 0.05).multiply(new Matrix4().makeScale(1.1, 1.1, 1.1)), ST);
    // The painted pillar on its back: shaft, gilt rings, a bracket capital.
    bx(k, LQ, p.x, 2.85, p.z - 0.35, 0.72, 2.6, 0.72, OCH);
    for (const y of [3.0, 4.6]) bx(k, LQ, p.x, y, p.z - 0.35, 0.8, 0.12, 0.8, T.gold);
    bx(k, LQ, p.x, 5.45, p.z - 0.35, 1.1, 0.35, 1.1, T.red);
  }
  // Beam with the name board, gilt brackets and two lanterns hanging over the passage.
  const ry = 5.8, rz = -0.35;
  bx(k, LQ, 0, ry, rz, 9.6, 0.5, 0.55, T.red);
  bx(k, LQ, 0, ry + 0.5, rz, 9.4, 0.1, 0.6, T.gold);
  sign(k, k.F(0, ry + 0.25, rz + 0.29), 3.6, 0.4, cell(ROW.ubahn, 1, 2), true);
  for (const s of [-1, 1]) {
    b.box(LQ, k.F(s * 3.3, ry - 0.3, rz, 0, 0, s * 0.8), 0.16, 0.9, 0.2, T.gold);
    bx(k, M.iron, s * 1.5, ry - 0.6, rz, 0.03, 0.6, 0.03, T.ironDark);
    b.geo(M.lampGlass, cy(0.16, 0.12, 0.45, 6), k.F(s * 1.5, ry - 0.85, rz));
  }
  // The hood: a convex ridge over the span, slopes front and back, red underside, upturned tips.
  const Y0 = ry + 0.6, half = 5.6, n = 10, segW = (2 * half) / n;
  const top = (x: number): number => Y0 + 0.5 + 2.0 * Math.sqrt(Math.max(0, 1 - (x / (half + 0.4)) ** 2));
  for (let i = 0; i < n; i++) {
    const x = -half + (i + 0.5) * segW, h0 = top(x - segW / 2), h1 = top(x + segW / 2), tilt = Math.atan2(h1 - h0, segW), hm = (h0 + h1) / 2;
    for (const sz of [-1, 1]) {
      const m = k.F(x, hm - 0.55, rz + sz * 1.0, 0, sz * 0.62, tilt);
      b.box(M.slate, m, segW + 0.08, 0.14, 2.5, TILE);
      b.box(LQ, sub(m, 0, -0.1, 0), segW + 0.06, 0.06, 2.4, T.red);
    }
    b.box(LQ, k.F(x, hm + 0.1, rz, 0, 0, tilt), segW + 0.06, 0.28, 0.3, T.red);
  }
  for (const s of [-1, 1]) for (const sz of [-1, 1]) {
    const tip = k.F(s * (half + 0.3), top(half) - 1.1, rz + sz * 1.95, 0, sz * 0.3, s * 0.6);
    b.box(M.slate, tip, 0.9, 0.12, 0.7, TILE);
    b.box(LQ, sub(tip, s * 0.5, 0.1, 0), 0.2, 0.35, 0.2, T.gold);
  }
  // Crests: a gilt ball and flame in the middle, two curled crests near the ends (the east one has fallen).
  blob(k, LQ, k.F(0, top(0) + 0.45, rz), 0.26, 0.26, 0.26, T.gold, 6);
  b.geo(LQ, cached('cw-flame', () => new ConeGeometry(0.16, 0.6, 5)), k.F(0, top(0) + 0.95, rz), T.gold);
  b.box(LQ, k.F(-3.8, top(-3.8) + 0.4, rz, 0, 0, 0.5), 0.25, 0.8, 0.22, T.red);
  b.box(LQ, k.F(-4.05, top(-3.8) + 0.85, rz, 0, 0, -0.6), 0.2, 0.45, 0.2, T.gold);
  b.box(LQ, k.F(4.2, 0.15, 1.1, 0.7, 0, 1.4), 0.25, 0.8, 0.22, T.red);
  // 2026-11-19: the lacquer flakes off the pillars (lighter faded ochre, raw grey wood).
  for (const p of OPEN_PARTS.elefantentor!) for (const [dx, y, w, h, t] of [[-0.12, 3.4, 0.3, 0.42, [1.05, 0.66, 0.42]], [0.18, 4.1, 0.22, 0.3, [0.52, 0.46, 0.4]], [0.05, 2.5, 0.36, 0.22, [1.0, 0.6, 0.38]], [-0.2, 5.0, 0.2, 0.3, [0.5, 0.44, 0.38]]] as const) {
    quad(k, LQ, k.F(p.x + dx * (p.x > 0 ? -1 : 1), y, p.z - 0.35 + 0.37), w, h, [0, 0, 1, 1], t as unknown as RGB);
  }
  rubble(k, 3.0, 5.4, 0.4, 1.4, 4, TILE);
}
