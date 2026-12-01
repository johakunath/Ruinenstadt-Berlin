// City West step 4 sights in the Zoo: Musikpavillon, Aquarium and Antilopenhaus.
import { ConeGeometry, Matrix4, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { cached, frustum, pane } from '../landmarks';
import { type RGB, scaffold, tarp } from '../charlottenburg-world';
import { ROW, T, cell } from './citywest-atlas';
import { type K, beam, bills, blob, bx, cy, opening, post, rubble, scraps, sign } from './citywest-helpers';

// ---------------------------------------------------------------- Zoo buildings

/**
 * Musikpavillon in the concert garden. Built without a photo of this pavilion (none could be fetched): the usual
 * cast-iron bandstand of the period, octagonal on a stone base with steps*, slender columns with lace brackets*, a frieze, an ogee zinc roof with
 * a finial, music stands and chairs inside*. Built worn: one column bent, chairs knocked over, sheets on the floor.
 */
export function musikpavillon(k: K): void {
  const { b, M, l } = k, R = l.hx - 0.4, BASE = 1.0, CH = 3.0, ZINC: RGB = [0.95, 1.0, 1.06];
  b.geo(M.stucco, cy(R, R + 0.1, BASE, 8), k.F(0, BASE / 2, 0), T.sandDark);
  b.geo(M.stucco, cy(R + 0.15, R + 0.15, 0.12, 8), k.F(0, BASE + 0.06, 0), T.stone);
  // Steps on the south (camera) side.
  for (let i = 0; i < 3; i++) bx(k, M.stucco, 0, 0, l.hz - 0.2 - (i + 0.5) * 0.3, 2.0, (BASE * (i + 1)) / 3, 0.32, T.stone);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, x = Math.sin(a) * R, z = Math.cos(a) * R;
    const bent = i === 5;
    if (bent) b.geo(M.iron, cy(0.08, 0.1, CH, 6), k.F(x, BASE + CH / 2, z, 0, 0.12, 0.08), T.ironDark);
    else post(k, M.iron, x, BASE, z, 0.1, CH, T.ironDark, 6, 0.08);
    // Lace brackets: two short diagonals into the frieze.
    const nx = Math.sin(a + Math.PI / 8) * (R - 0.02), nz = Math.cos(a + Math.PI / 8) * (R - 0.02);
    beam(k, M.iron, new Vector3(x, BASE + CH - 0.7, z), new Vector3((x + nx) / 2, BASE + CH, (z + nz) / 2), 0.05, 0.05, T.iron);
    // Railing between the columns, open at the steps.
    const a1 = a + Math.PI / 4, x1 = Math.sin(a1) * R, z1 = Math.cos(a1) * R;
    if (i !== 7) {
      beam(k, M.iron, new Vector3(x, BASE + 0.9, z), new Vector3(x1, BASE + 0.9, z1), 0.05, 0.05, T.iron);
      for (let j = 1; j < 6; j++) { const t = j / 6; bx(k, M.iron, x + (x1 - x) * t, BASE, z + (z1 - z) * t, 0.03, 0.9, 0.03, T.iron); }
    }
  }
  // Frieze ring, the ogee roof (a flared skirt, a bell, a finial), the hole on the north-west side.
  b.geo(M.iron, cy(R + 0.1, R + 0.1, 0.45, 8, true), k.F(0, BASE + CH + 0.22, 0), T.iron);
  b.geo(M.slate, cy(R - 0.6, R + 0.6, 0.7, 8), k.F(0, BASE + CH + 0.8, 0), ZINC);
  b.geo(M.slate, cached('cw-bell', () => { const g = new SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2); return g; }), k.F(0, BASE + CH + 1.15, 0).multiply(new Matrix4().makeScale(R - 0.6, 1.6, R - 0.6)), ZINC);
  post(k, M.enamel, 0, BASE + CH + 2.7, 0, 0.12, 0.6, T.copper, 6, 0.03);
  blob(k, M.enamel, k.F(0, BASE + CH + 2.75, 0), 0.2, 0.2, 0.2, T.copper, 6);
  // Inside: stands and chairs, two of them toppled, sheets on the floor.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.sin(a) * 1.7, z = Math.cos(a) * 1.7 - 0.3, down = i === 1 || i === 4;
    bx(k, M.darkWood, x, BASE + (down ? 0 : 0.45), z, 0.45, down ? 0.45 : 0.05, 0.45, T.wood, a + (down ? 1.4 : 0));
    if (!down) bx(k, M.darkWood, x, BASE, z, 0.4, 0.45, 0.4, T.ironDark, a);
    post(k, M.iron, x * 0.7, BASE, z * 0.7 + 0.1, 0.02, 1.1, T.ironDark, 4);
    k.b.box(M.linen, k.F(x * 0.7, BASE + 1.15, z * 0.7 + 0.1, a, -0.5), 0.45, 0.32, 0.02, T.pearl);
  }
  // 2026-11-19: a tarp thrown over the east railing, a loose roof sheet on the floor.
  { const a = Math.PI * 0.5, r = R * Math.cos(Math.PI / 8) + 0.05; tarp(k, k.F(Math.sin(a) * r, BASE + 0.98, Math.cos(a) * r, a), 1.9, 0.82, [0.6, 0.62, 0.5]); }
  k.b.box(M.slate, k.F(-1.2, BASE + 0.04, -1.0, 0.7), 1.1, 0.03, 0.8, ZINC);
  for (let i = 0; i < 6; i++) k.b.box(M.linen, k.F(k.rng.range(-2, 2), BASE + 0.14, k.rng.range(-2, 2), k.rng.range(0, 3)), 0.3, 0.01, 0.42, T.pearl);
}

/**
 * Aquarium (Zaar & Vahl, 1913) on the Budapester Straße. Photos (the front as rebuilt, true to 1913) and the 1913
 * posters: a long low front in green-grey render between pilasters, terracotta relief panels with prehistoric
 * animals and fish at eye level*, a round-arched entrance with the name over it*, a glazed roof and a corner
 * pavilion with a steep roof. Built worn: soot, boarded panes, a panel fallen out, rubble. Small footprint at the
 * map edge: one bay each side of the door, the corner pavilion to the west.
 */
export function aquarium(k: K): void {
  const { b, M, l } = k, H = 7.2, GR: RGB = [0.76, 0.98, 0.9], LT: RGB = [1.08, 1.1, 1.04], FZ = l.hz - 0.4, cz = (FZ - l.hz) / 2, D = FZ + l.hz;
  bx(k, M.stucco, 0, 0, cz, 2 * l.hx, H, D, GR);
  bx(k, M.stucco, 0, 0, cz, 2 * l.hx + 0.1, 0.7, D + 0.1, T.sandDark);
  bx(k, M.stucco, 0, H, cz, 2 * l.hx + 0.3, 0.4, D + 0.3, LT);
  b.shadowBox(k.F(0, H / 2, cz), 2 * l.hx, H, D);
  // Glazed roof: a low hip of blue-grey panes on iron bars.
  b.geo(M.slate, frustum(2 * l.hx - 0.2, D - 0.2, 1.4, 2 * l.hx - 2.6, 1.0), k.F(0.4, H + 0.4, cz), [0.62, 0.8, 1.15]);
  // Pilasters and the relief panels between them; the fish band above; one panel has fallen out.
  for (const x of [-3.3, -1.25, 1.25, 3.3]) bx(k, M.stucco, x, 0.7, FZ + 0.12, 0.5, H - 0.7, 0.24, LT);
  for (const [x, i] of [[-2.27, 0], [2.27, 2]] as const) {
    if (x > 0) { b.box(M.dark, k.F(x, 2.9, FZ + 0.02), 1.5, 1.1, 0.03); rubble(k, x - 0.6, x + 0.6, FZ + 0.2, l.hz - 0.1, 3, [0.7, 0.4, 0.3]); continue; }
    bx(k, M.stucco, x, 2.2, FZ + 0.04, 1.7, 1.4, 0.08, [0.75, 0.6, 0.5]);
    sign(k, k.F(x, 2.9, FZ + 0.09), 1.5, 1.2, cell(ROW.reliefs, i, 4));
  }
  for (const [x, i] of [[-2.27, 1], [2.27, 3]] as const) sign(k, k.F(x, 5.4, FZ + 0.02), 1.5, 0.75, cell(ROW.reliefs, i, 4));
  // Entrance: projecting round-arched portal, the name over it, steps.
  bx(k, M.stucco, 0, 0, FZ + 0.2, 2.3, 5.2, 0.4, LT);
  opening(k, k.F(0, 0.0, FZ + 0.41), 1.5, 3.5, { mat: M.stucco, t: [0.7, 0.42, 0.32] });
  sign(k, k.F(0, 4.5, FZ + 0.42), 2.1, 0.5, cell(ROW.pair, 1, 2));
  for (let i = 0; i < 2; i++) bx(k, M.stucco, 0, 0, FZ + 0.6 + i * 0.3, 2.6 - i * 0.4, 0.15 * (2 - i), 0.3, T.sandDark);
  for (const x of [-2.27, 2.27]) pane(b, k.F(x, 4.3, FZ + 0.01), 1.2, 0.8, k.rng, 0.3);
  for (const s of [-1, 1]) for (const z of [-2.6, -0.4]) pane(b, k.F(s * (l.hx + 0.01), 3.4, z, s * Math.PI / 2), 1.0, 1.6, k.rng, 0.3);
  // West corner pavilion: one storey higher with a steep pyramid roof.
  const px = -l.hx + 1.1;
  bx(k, M.stucco, px, H, cz - 0.4, 2.2, 3.0, D - 1.2, LT);
  pane(b, k.F(px, H + 1.5, FZ - 0.59), 0.9, 1.4, k.rng, 0.3);
  b.geo(M.slate, frustum(2.5, D - 0.9, 2.6, 0.2, 0.3), k.F(px, H + 3.0, cz - 0.4), T.slate);
  // 2026-11-19: boards nailed over the fallen-out panel, a Zoo bill on each side wall below the panes.
  for (let i = 0; i < 3; i++) b.box(M.darkWood, k.F(2.27, 2.55 + i * 0.36, FZ + 0.06, 0, 0, [0.08, -0.1, 0.05][i]!), 1.7, 0.2, 0.04, T.wood);
  for (const s of [-1, 1]) {
    const sm = k.F(s * (l.hx + 0.01), 0, -1.5, (s * Math.PI) / 2);
    bills(k, sm, [[s > 0 ? 'zoo' : 'variete', 0, 1.55, 1.2]]);
    scraps(k, sm, [['zoo', 0.65, 1.3, 0.35, 0.55, [0.1, 0.45, 0.9, 1]]]);
  }
  rubble(k, -3.2, -1.2, FZ + 0.3, l.hz - 0.1, 4);
}

/**
 * Antilopenhaus (Ende & Böckmann, 1872), Moorish. Period drawings (front and side elevations, section, plan):
 * low wings with a row of horseshoe arches and cresting*, banded brick, a tall central portal block with a big
 * horseshoe arch and striped voussoirs* flanked by two slim minarets, the oval central hall under a glazed
 * iron dome, small cupolas at the wing ends. Built worn: most dome panes gone, one minaret top fallen, broken
 * panes, rubble. A side passage with a sleeping elite (it stays a closed block).
 */
export function antilopenhaus(k: K): void {
  const { b, M, l } = k, WH = 4.2, D = 2 * l.hz - 2.2, CX = 2.4, CH = 7.2, CD = 2 * l.hz - 1.4;
  const band = (x: number, w: number, h: number, d: number): void => {
    bx(k, M.brick, x, 0, 0, w, h, d, T.brick);
    for (let y = 0.9; y < h - 0.3; y += 0.7) bx(k, M.stucco, x, y, 0, w + 0.04, 0.2, d + 0.04, T.cream);
    bx(k, M.stucco, x, h, 0, w + 0.3, 0.3, d + 0.3, T.cream);
  };
  const rim = { mat: M.stucco, t: T.cream };
  // Wings: banded brick, horseshoe arcade windows, cresting, flat roofs; cupolas at the outer front corners.
  for (const s of [-1, 1]) {
    const x0 = s * CX, x1 = s * (l.hx - 0.6), xc = (x0 + x1) / 2, w = Math.abs(x1 - x0);
    band(xc, w, WH, D);
    b.geo(M.slate, frustum(w, D, 0.5, w - 0.8, D - 0.8), k.F(xc, WH + 0.3, 0), T.slate);
    for (let x = xc - w / 2 + 0.3; x <= xc + w / 2 - 0.2; x += 0.55) bx(k, M.stucco, x, WH + 0.3, D / 2 + 0.05, 0.28, 0.4, 0.18, T.cream);
    for (let i = 0; i < 4; i++) opening(k, k.F(xc - w / 2 + 0.6 + (i + 0.5) * ((w - 1.2) / 4), 0.9, D / 2 + 0.02), 0.75, 2.2, rim, true);
    opening(k, k.F(s * (l.hx - 0.6 + 0.02), 0.9, 0, s * Math.PI / 2), 0.9, 2.3, rim, true);
    const cx = s * (l.hx - 0.9), cz = D / 2 - 0.3;
    post(k, M.brick, cx, WH + 0.3, cz, 0.5, 1.1, T.brick, 8);
    blob(k, M.enamel, k.F(cx, WH + 1.6, cz), 0.52, 0.6, 0.52, T.copper, 8);
    b.geo(M.enamel, cached('cw-tip', () => new ConeGeometry(0.18, 0.6, 6)), k.F(cx, WH + 2.4, cz), T.copper);
  }
  // Central portal block with the big horseshoe arch and its striped voussoirs.
  band(0, 2 * CX, CH, CD);
  b.shadowBox(k.F(0, CH / 2, 0), 2 * l.hx, CH, CD);
  const fz = CD / 2 + 0.02;
  opening(k, k.F(0, 0, fz), 2.2, 4.6, rim, true);
  for (let i = 0; i < 11; i++) {
    const a = -0.35 + ((Math.PI + 0.7) * (i + 0.5)) / 11, r = 1.38;
    b.box(M.stucco, k.F(Math.cos(a) * r, 3.5 + Math.sin(a) * r, fz + 0.08, 0, 0, a), 0.42, 0.5, 0.06, i % 2 ? T.red : T.cream);
  }
  for (const x of [-1.6, 1.6]) post(k, M.stucco, x, 0, fz + 0.15, 0.13, 3.3, T.cream, 8);
  for (let x = -CX + 0.3; x <= CX - 0.2; x += 0.5) bx(k, M.stucco, x, CH + 0.3, fz - 0.05, 0.26, 0.45, 0.18, T.cream);
  for (const x of [-1.2, 0, 1.2]) opening(k, k.F(x, 5.4, fz), 0.5, 1.2, undefined, true);
  // Minarets at the front corners of the portal block (the east one lost its top).
  for (const s of [-1, 1]) {
    const x = s * CX, z = CD / 2 + 0.05, broken = s > 0, h = broken ? 7.8 : 10.5;
    post(k, M.brick, x, 0, z, 0.42, h, T.brick, 8, 0.38);
    for (let y = 1.2; y < h - 0.3; y += 1.0) post(k, M.stucco, x, y, z, 0.44, 0.18, T.cream, 8);
    if (broken) { rubble(k, x - 0.5, x + 0.4, z - 0.2, l.hz - 0.1, 4, T.brickDark); continue; }
    post(k, M.stucco, x, h, z, 0.6, 0.18, T.cream, 8);
    post(k, M.brick, x, h + 0.18, z, 0.3, 0.8, T.brick, 8);
    blob(k, M.enamel, k.F(x, h + 1.2, z), 0.36, 0.45, 0.36, T.copper, 8);
    b.geo(M.enamel, cached('cw-tip2', () => new ConeGeometry(0.12, 0.5, 6)), k.F(x, h + 1.8, z), T.copper);
  }
  // The glazed iron dome over the oval hall: drum, ribs, rings, a few panes left, a lantern.
  const R = 2.9, dz = -0.6, dy = CH + 0.3;
  b.geo(M.brick, cy(R, R, 0.7, 14), k.F(0, dy + 0.35, dz), T.brick);
  b.geo(M.stucco, cy(R + 0.1, R + 0.1, 0.18, 14), k.F(0, dy + 0.75, dz), T.cream);
  const y1 = dy + 0.84;
  for (let i = 0; i < 12; i++) b.geo(M.iron, cached('cw-arib', () => new TorusGeometry(R, 0.06, 3, 8, Math.PI / 2)), k.F(0, y1, dz, (i * Math.PI) / 6), T.iron);
  for (const a of [0.45, 0.9]) b.geo(M.iron, cached(`cw-aring${a}`, () => new TorusGeometry(R * Math.cos(a), 0.05, 3, 18)), k.F(0, y1 + R * Math.sin(a), dz, 0, Math.PI / 2), T.iron);
  for (const [phi, th] of [[0.3, 0.8], [1.9, 1.05], [3.4, 0.55], [4.4, 1.0], [5.6, 0.7]] as const) {
    b.geo(M.glass, cached(`cw-apane${phi}`, () => new SphereGeometry(R - 0.03, 3, 2, phi, 0.5, th, 0.34)), k.F(0, y1, dz));
  }
  post(k, M.iron, 0, y1 + R - 0.1, dz, 0.35, 0.5, T.iron, 8);
  blob(k, M.enamel, k.F(0, y1 + R + 0.6, dz), 0.3, 0.38, 0.3, T.copper, 8);
  // 2026-11-19: a timber scaffold with a tarp on the west wing front (inside the footprint), never on the portal.
  scaffold(k, k.F(-(CX + l.hx - 0.6) / 2, 0, D / 2 + 0.02), 3.6, WH + 0.6, 0.62);
  rubble(k, -l.hx + 1, l.hx - 1, D / 2 + 0.3, l.hz - 0.1, 7, T.cream);
}
